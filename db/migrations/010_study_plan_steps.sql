CREATE TABLE IF NOT EXISTS study_plan_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES study_goals(id) ON DELETE CASCADE,
  source_session_id uuid NOT NULL UNIQUE REFERENCES study_sessions(id) ON DELETE CASCADE,
  step_number integer NOT NULL CHECK (step_number BETWEEN 1 AND 20),
  title text NOT NULL,
  objective text NOT NULL DEFAULT '',
  execution_objective text,
  estimated_minutes integer NOT NULL CHECK (estimated_minutes BETWEEN 1 AND 720),
  instructions jsonb CHECK (instructions IS NULL OR jsonb_typeof(instructions) = 'array'),
  completion_condition text,
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','completed')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (goal_id, step_number)
);

CREATE INDEX IF NOT EXISTS study_plan_steps_goal_order_idx ON study_plan_steps (goal_id, step_number);

ALTER TABLE focus_sessions ADD COLUMN IF NOT EXISTS plan_step_id uuid REFERENCES study_plan_steps(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS focus_sessions_plan_step_idx ON focus_sessions (plan_step_id) WHERE plan_step_id IS NOT NULL;

INSERT INTO study_plan_steps (goal_id, source_session_id, step_number, title, objective, estimated_minutes, status, started_at, completed_at)
SELECT ranked.goal_id, ranked.id, ranked.step_number, ranked.title, ranked.description, ranked.estimated_minutes,
       CASE ranked.status WHEN 'in_progress' THEN 'in_progress' WHEN 'completed' THEN 'completed' ELSE 'not_started' END,
       CASE WHEN ranked.status = 'in_progress' THEN ranked.updated_at END,
       ranked.completed_at
FROM (
  SELECT s.id, s.goal_id, s.title, s.description, s.estimated_minutes, s.status, s.updated_at, s.completed_at,
         row_number() OVER (PARTITION BY s.goal_id ORDER BY s.scheduled_at, s.created_at, s.id)::integer AS step_number
  FROM study_sessions s
  WHERE s.goal_id IS NOT NULL AND s.is_manual_calendar_event = false AND s.status <> 'cancelled'
) AS ranked
WHERE ranked.step_number <= 20
ON CONFLICT (source_session_id) DO NOTHING;
