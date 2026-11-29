
ALTER TABLE upload_health_timeline_events
 ADD COLUMN IF NOT EXISTS order_id uuid,
 ADD COLUMN IF NOT EXISTS server_file_id uuid,
 ADD COLUMN IF NOT EXISTS source text,
 ADD COLUMN IF NOT EXISTS observed_ms bigint,
 ADD COLUMN IF NOT EXISTS last_progress_ms bigint,
 ADD COLUMN IF NOT EXISTS end_event text,
 ADD COLUMN IF NOT EXISTS provider_code text,
 ADD COLUMN IF NOT EXISTS provider_request_id text,
 ADD COLUMN IF NOT EXISTS verified_bytes bigint;
CREATE INDEX IF NOT EXISTS upload_health_timeline_order_idx ON upload_health_timeline_events(order_id,received_at);
CREATE INDEX IF NOT EXISTS upload_health_timeline_attempt_idx ON upload_health_timeline_events(attempt_id,received_at);
CREATE INDEX IF NOT EXISTS upload_health_sessions_order_idx ON upload_health_sessions(order_id);

ALTER TABLE upload_health_timeline_events ADD COLUMN IF NOT EXISTS verification text, ADD COLUMN IF NOT EXISTS provider_http_status integer;
