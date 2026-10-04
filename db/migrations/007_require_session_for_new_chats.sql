-- Preserve legacy sessionless threads, but require a fixed session for every
-- newly created chat. The API returns a friendly validation error first; this
-- trigger closes direct database/API bypasses without rewriting old chats.
CREATE OR REPLACE FUNCTION require_session_for_new_chat_thread()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.study_session_id IS NULL THEN
    RAISE EXCEPTION 'new chat threads require a study session';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS chat_threads_require_session_on_insert ON chat_threads;
CREATE TRIGGER chat_threads_require_session_on_insert
BEFORE INSERT ON chat_threads
FOR EACH ROW EXECUTE FUNCTION require_session_for_new_chat_thread();
