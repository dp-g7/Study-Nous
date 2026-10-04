ALTER TABLE chat_threads
  ADD COLUMN IF NOT EXISTS study_session_id uuid REFERENCES study_sessions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS chat_threads_session_updated_idx
  ON chat_threads (study_session_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_thread_materials (
  thread_id uuid NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  attached_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, material_id)
);

INSERT INTO chat_thread_materials (thread_id, material_id)
SELECT id, material_id
FROM chat_threads
WHERE material_id IS NOT NULL
ON CONFLICT DO NOTHING;
