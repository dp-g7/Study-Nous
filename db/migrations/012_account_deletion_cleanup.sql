CREATE TABLE IF NOT EXISTS account_deletion_storage_jobs (
  owner_profile_id uuid NOT NULL,
  storage_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_profile_id, storage_key)
);

CREATE INDEX IF NOT EXISTS account_deletion_storage_jobs_created_idx
  ON account_deletion_storage_jobs (created_at);
