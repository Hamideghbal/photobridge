-- Quotes are snapshots, independent of invoices, postings and payment sequences.
CREATE TABLE IF NOT EXISTS lab_proformas (
 lab_id uuid NOT NULL REFERENCES labs(id),
 id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 valid_days integer NOT NULL CHECK(valid_days BETWEEN 1 AND 3650),
 customer_name text NOT NULL CHECK(length(customer_name) BETWEEN 1 AND 160),
 items jsonb NOT NULL CHECK(jsonb_typeof(items)='array' AND jsonb_array_length(items) BETWEEN 1 AND 100),
 total_toman bigint NOT NULL CHECK(total_toman BETWEEN 0 AND 9007199254740991),
 note text NOT NULL DEFAULT '',
 PRIMARY KEY(lab_id,id)
);
CREATE INDEX IF NOT EXISTS lab_proformas_recent ON lab_proformas(lab_id,created_at DESC,id);
