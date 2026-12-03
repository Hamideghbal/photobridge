CREATE TABLE IF NOT EXISTS lab_remote_archive_jobs (
 id uuid PRIMARY KEY, lab_id uuid NOT NULL REFERENCES labs(id), source_order_id uuid NOT NULL REFERENCES orders(id),
 device_id text NOT NULL, target_revision text, kind text NOT NULL CHECK(kind IN ('reprint','restore')),
 invoice_required boolean NOT NULL DEFAULT false, note text, selection jsonb,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','running','done','review')),
 claim_token uuid, claimed_at timestamptz, result_order_id uuid, error_code text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lab_remote_archive_jobs_poll ON lab_remote_archive_jobs(lab_id,device_id,state,created_at);
