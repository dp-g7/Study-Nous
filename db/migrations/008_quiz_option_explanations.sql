ALTER TABLE quiz_questions
  ADD COLUMN IF NOT EXISTS option_explanations jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'quiz_questions_option_explanations_shape_check'
      AND conrelid = 'quiz_questions'::regclass
  ) THEN
    ALTER TABLE quiz_questions
      ADD CONSTRAINT quiz_questions_option_explanations_shape_check
      CHECK (
        CASE
          WHEN jsonb_typeof(option_explanations) = 'array'
            THEN jsonb_array_length(option_explanations) IN (0, 4)
          ELSE false
        END
      );
  END IF;
END;
$$;
