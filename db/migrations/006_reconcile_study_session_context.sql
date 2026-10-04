-- Recover abandoned work without deleting the plan, session, or its chat history.
UPDATE study_sessions
SET status = 'planned', updated_at = now()
WHERE status = 'in_progress'
  AND updated_at < now() - interval '12 hours';

-- Keep the most recently active step for each owner and return any older
-- concurrent steps to planned before installing the uniqueness guard.
WITH ranked_active_sessions AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY owner_profile_id
           ORDER BY updated_at DESC, scheduled_at DESC, id DESC
         ) AS position
  FROM study_sessions
  WHERE status = 'in_progress'
)
UPDATE study_sessions AS session
SET status = 'planned', updated_at = now()
FROM ranked_active_sessions AS ranked
WHERE session.id = ranked.id
  AND ranked.position > 1;

-- NULL owners are legacy shared-demo data; enforce a single active row there too.
CREATE UNIQUE INDEX IF NOT EXISTS study_sessions_one_active_per_owner_idx
  ON study_sessions (COALESCE(owner_profile_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE status = 'in_progress';

-- Repair only denormalized goal drift on linked threads; preserve all messages
-- and leave legacy sessionless threads untouched.
UPDATE chat_threads AS thread
SET goal_id = session.goal_id
FROM study_sessions AS session
WHERE thread.study_session_id = session.id
  AND thread.goal_id IS DISTINCT FROM session.goal_id;

-- A chat may be sessionless (general conversation) or fixed to exactly one
-- session. It must never inherit a different session's goal/context later.
CREATE OR REPLACE FUNCTION enforce_chat_thread_session_id()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  session_profile_id uuid;
  session_goal_id uuid;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.owner_profile_id IS NULL THEN
    RAISE EXCEPTION 'chat threads require a profile';
  END IF;

  IF TG_OP = 'UPDATE' AND (
    NEW.study_session_id IS DISTINCT FROM OLD.study_session_id
    OR NEW.owner_profile_id IS DISTINCT FROM OLD.owner_profile_id
    OR NEW.goal_id IS DISTINCT FROM OLD.goal_id
  ) THEN
    RAISE EXCEPTION 'chat thread session, profile, and goal are immutable';
  END IF;

  IF NEW.study_session_id IS NULL THEN
    IF NEW.goal_id IS NOT NULL THEN
      RAISE EXCEPTION 'sessionless chat threads cannot carry a study goal';
    END IF;
  ELSE
    SELECT owner_profile_id, goal_id
      INTO session_profile_id, session_goal_id
    FROM study_sessions
    WHERE id = NEW.study_session_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'chat thread study session does not exist';
    END IF;
    IF session_profile_id IS NOT NULL AND session_profile_id IS DISTINCT FROM NEW.owner_profile_id THEN
      RAISE EXCEPTION 'chat thread profile does not match its study session';
    END IF;
    IF NEW.goal_id IS DISTINCT FROM session_goal_id THEN
      RAISE EXCEPTION 'chat thread goal does not match its study session';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS chat_threads_session_immutable ON chat_threads;
CREATE TRIGGER chat_threads_session_immutable
BEFORE INSERT OR UPDATE OF study_session_id, owner_profile_id, goal_id ON chat_threads
FOR EACH ROW EXECUTE FUNCTION enforce_chat_thread_session_id();
