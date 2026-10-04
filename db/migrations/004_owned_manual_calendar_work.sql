ALTER TABLE materials
  ADD COLUMN IF NOT EXISTS owner_profile_id uuid;

ALTER TABLE study_goals
  ADD COLUMN IF NOT EXISTS owner_profile_id uuid;

ALTER TABLE study_sessions
  ADD COLUMN IF NOT EXISTS owner_profile_id uuid,
  ADD COLUMN IF NOT EXISTS is_manual_calendar_event boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS work_type text,
  ADD COLUMN IF NOT EXISTS calendar_date date,
  ADD COLUMN IF NOT EXISTS calendar_time time;

ALTER TABLE study_sessions
  DROP CONSTRAINT IF EXISTS study_sessions_work_type_check;
ALTER TABLE study_sessions
  ADD CONSTRAINT study_sessions_work_type_check
    CHECK (work_type IS NULL OR work_type IN ('review','practice','quiz','flashcards','teach_me','general_study'));

ALTER TABLE flashcard_decks
  ADD COLUMN IF NOT EXISTS owner_profile_id uuid,
  ADD COLUMN IF NOT EXISTS study_session_id uuid REFERENCES study_sessions(id) ON DELETE SET NULL;

ALTER TABLE quiz_sets
  ADD COLUMN IF NOT EXISTS owner_profile_id uuid,
  ADD COLUMN IF NOT EXISTS study_session_id uuid REFERENCES study_sessions(id) ON DELETE SET NULL;

ALTER TABLE chat_threads
  ADD COLUMN IF NOT EXISTS owner_profile_id uuid;

CREATE INDEX IF NOT EXISTS study_sessions_profile_calendar_idx
  ON study_sessions (owner_profile_id, calendar_date, scheduled_at)
  WHERE is_manual_calendar_event;

CREATE INDEX IF NOT EXISTS study_goals_profile_idx
  ON study_goals (owner_profile_id, status, deadline);

CREATE INDEX IF NOT EXISTS materials_profile_idx
  ON materials (owner_profile_id, processing_status, created_at DESC);

CREATE INDEX IF NOT EXISTS chat_threads_profile_updated_idx
  ON chat_threads (owner_profile_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS quiz_sets_session_idx
  ON quiz_sets (study_session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS flashcard_decks_session_idx
  ON flashcard_decks (study_session_id, created_at DESC);
