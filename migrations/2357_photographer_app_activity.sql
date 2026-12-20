-- Account-level observations only. No device identifiers, IPs or push tokens.
CREATE TABLE IF NOT EXISTS photographer_app_activity (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('android','windows')),
  first_used_at timestamptz,
  last_used_at timestamptz,
  last_version text,
  download_requested_at timestamptz,
  PRIMARY KEY (user_id, platform),
  CHECK ((first_used_at IS NULL) = (last_used_at IS NULL)),
  CHECK (first_used_at IS NULL OR first_used_at <= last_used_at),
  CHECK (last_used_at IS NOT NULL OR download_requested_at IS NOT NULL)
);
