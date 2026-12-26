ALTER TABLE focus_sessions
  ADD COLUMN owner_profile_id uuid;

ALTER TABLE topics
  ADD COLUMN owner_profile_id uuid;

ALTER TABLE activity_events
  ADD COLUMN owner_profile_id uuid;

ALTER TABLE sound_preferences
  ADD COLUMN owner_profile_id uuid;

ALTER TABLE sound_preferences
  DROP CONSTRAINT sound_preferences_pkey;

CREATE UNIQUE INDEX sound_preferences_owner_uidx
  ON sound_preferences (owner_profile_id);

CREATE INDEX focus_sessions_owner_active_idx
  ON focus_sessions (owner_profile_id, started_at DESC)
  WHERE status IN ('running','paused');

CREATE INDEX activity_events_owner_occurred_idx
  ON activity_events (owner_profile_id, occurred_at DESC);

CREATE INDEX topics_owner_title_idx
  ON topics (owner_profile_id, lower(title));

ALTER TABLE materials
  ADD CONSTRAINT materials_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE study_goals
  ADD CONSTRAINT study_goals_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE study_sessions
  ADD CONSTRAINT study_sessions_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE flashcard_decks
  ADD CONSTRAINT flashcard_decks_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE quiz_sets
  ADD CONSTRAINT quiz_sets_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE chat_threads
  ADD CONSTRAINT chat_threads_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE focus_sessions
  ADD CONSTRAINT focus_sessions_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE topics
  ADD CONSTRAINT topics_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE activity_events
  ADD CONSTRAINT activity_events_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;

ALTER TABLE sound_preferences
  ADD CONSTRAINT sound_preferences_owner_required CHECK (owner_profile_id IS NOT NULL) NOT VALID;
