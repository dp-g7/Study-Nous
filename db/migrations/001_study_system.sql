CREATE TABLE IF NOT EXISTS schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  original_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
  storage_key text NOT NULL UNIQUE,
  summary text NOT NULL DEFAULT '',
  extracted_text text,
  processing_status text NOT NULL DEFAULT 'uploaded' CHECK (processing_status IN ('uploaded','processing','ready','failed')),
  processing_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS study_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subject text NOT NULL DEFAULT '',
  objective text NOT NULL DEFAULT '',
  deadline date NOT NULL,
  minutes_per_day integer NOT NULL CHECK (minutes_per_day BETWEEN 10 AND 720),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid REFERENCES study_goals(id) ON DELETE SET NULL,
  material_id uuid REFERENCES materials(id) ON DELETE SET NULL,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  mastery numeric(5,4) NOT NULL DEFAULT 0 CHECK (mastery BETWEEN 0 AND 1),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  correct_attempts integer NOT NULL DEFAULT 0 CHECK (correct_attempts >= 0),
  interval_days integer NOT NULL DEFAULT 0 CHECK (interval_days >= 0),
  ease_factor numeric(4,2) NOT NULL DEFAULT 2.30 CHECK (ease_factor BETWEEN 1.30 AND 3.00),
  repetitions integer NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  next_review_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS goal_materials (
  goal_id uuid NOT NULL REFERENCES study_goals(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  PRIMARY KEY (goal_id, material_id)
);

CREATE TABLE IF NOT EXISTS study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid REFERENCES study_goals(id) ON DELETE CASCADE,
  topic_id uuid REFERENCES topics(id) ON DELETE SET NULL,
  material_id uuid REFERENCES materials(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('learn','practice','review','focus')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  scheduled_at timestamptz NOT NULL,
  estimated_minutes integer NOT NULL CHECK (estimated_minutes BETWEEN 1 AND 720),
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','in_progress','completed','missed','cancelled')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flashcard_decks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid REFERENCES study_goals(id) ON DELETE SET NULL,
  material_id uuid REFERENCES materials(id) ON DELETE SET NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flashcards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id uuid NOT NULL REFERENCES flashcard_decks(id) ON DELETE CASCADE,
  topic_id uuid REFERENCES topics(id) ON DELETE SET NULL,
  front text NOT NULL,
  back text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  interval_days integer NOT NULL DEFAULT 0 CHECK (interval_days >= 0),
  ease_factor numeric(4,2) NOT NULL DEFAULT 2.30 CHECK (ease_factor BETWEEN 1.30 AND 3.00),
  repetitions integer NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  due_at timestamptz NOT NULL DEFAULT now(),
  last_reviewed_at timestamptz
);

CREATE TABLE IF NOT EXISTS flashcard_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flashcard_id uuid NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
  rating text NOT NULL CHECK (rating IN ('again','hard','good','easy')),
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  next_due_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid REFERENCES study_goals(id) ON DELETE SET NULL,
  material_id uuid REFERENCES materials(id) ON DELETE SET NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES quiz_sets(id) ON DELETE CASCADE,
  topic_id uuid REFERENCES topics(id) ON DELETE SET NULL,
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  correct_index integer NOT NULL CHECK (correct_index >= 0),
  hint text NOT NULL DEFAULT '',
  explanation text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES quiz_sets(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score >= 0),
  total integer NOT NULL CHECK (total > 0),
  answers jsonb NOT NULL CHECK (jsonb_typeof(answers) = 'array'),
  completed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mode text NOT NULL CHECK (mode IN ('productive','socratic','research')),
  title text NOT NULL DEFAULT 'Study conversation',
  goal_id uuid REFERENCES study_goals(id) ON DELETE SET NULL,
  material_id uuid REFERENCES materials(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  study_session_id uuid REFERENCES study_sessions(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  planned_seconds integer NOT NULL CHECK (planned_seconds > 0),
  focused_seconds integer NOT NULL DEFAULT 0 CHECK (focused_seconds >= 0),
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','paused','abandoned'))
);

CREATE TABLE IF NOT EXISTS research_breaks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  study_session_id uuid REFERENCES study_sessions(id) ON DELETE SET NULL,
  question text NOT NULL,
  findings text NOT NULL DEFAULT '',
  sources jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sources) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  returned_at timestamptz
);

CREATE TABLE IF NOT EXISTS sound_preferences (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  sound_name text NOT NULL DEFAULT 'Soft blue',
  volume integer NOT NULL DEFAULT 34 CHECK (volume BETWEEN 0 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  entity_id uuid,
  minutes integer NOT NULL DEFAULT 0 CHECK (minutes >= 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS materials_created_at_idx ON materials (created_at DESC);
CREATE INDEX IF NOT EXISTS study_sessions_schedule_idx ON study_sessions (scheduled_at, status);
CREATE INDEX IF NOT EXISTS topics_review_idx ON topics (next_review_at) WHERE next_review_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS topics_title_idx ON topics (lower(title));
CREATE INDEX IF NOT EXISTS flashcards_due_idx ON flashcards (due_at);
CREATE INDEX IF NOT EXISTS quiz_questions_quiz_position_idx ON quiz_questions (quiz_id, position);
CREATE INDEX IF NOT EXISTS chat_messages_thread_created_idx ON chat_messages (thread_id, created_at);
CREATE INDEX IF NOT EXISTS focus_sessions_started_idx ON focus_sessions (started_at DESC);
CREATE INDEX IF NOT EXISTS activity_events_occurred_idx ON activity_events (occurred_at DESC);
