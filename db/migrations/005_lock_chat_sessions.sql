-- Keep prior sessionless chats intact while requiring a fixed session for all new chats.
ALTER TABLE chat_threads
  DROP CONSTRAINT IF EXISTS chat_threads_study_session_id_fkey;

ALTER TABLE chat_threads
  ADD CONSTRAINT chat_threads_study_session_id_fkey
  FOREIGN KEY (study_session_id) REFERENCES study_sessions(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION enforce_chat_thread_session_id()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  session_profile_id uuid;
BEGIN
  IF TG_OP = 'INSERT' AND (NEW.study_session_id IS NULL OR NEW.owner_profile_id IS NULL) THEN
    RAISE EXCEPTION 'chat threads require a study session and profile';
  END IF;
  IF TG_OP = 'UPDATE' AND (
    NEW.study_session_id IS DISTINCT FROM OLD.study_session_id
    OR NEW.owner_profile_id IS DISTINCT FROM OLD.owner_profile_id
  ) THEN
    RAISE EXCEPTION 'chat thread session and profile are immutable';
  END IF;
  IF NEW.study_session_id IS NOT NULL THEN
    SELECT owner_profile_id INTO session_profile_id
    FROM study_sessions WHERE id = NEW.study_session_id;
    IF session_profile_id IS NOT NULL AND session_profile_id IS DISTINCT FROM NEW.owner_profile_id THEN
      RAISE EXCEPTION 'chat thread profile does not match its study session';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS chat_threads_session_immutable ON chat_threads;
CREATE TRIGGER chat_threads_session_immutable
BEFORE INSERT OR UPDATE OF study_session_id, owner_profile_id ON chat_threads
FOR EACH ROW EXECUTE FUNCTION enforce_chat_thread_session_id();
