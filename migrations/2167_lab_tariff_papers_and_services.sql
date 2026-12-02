CREATE TABLE IF NOT EXISTS lab_tariff_papers (
    id uuid PRIMARY KEY,
    lab_id uuid NOT NULL REFERENCES labs(id) ON DELETE CASCADE,
    name text NOT NULL,
    name_key text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (lab_id, name_key)
);

ALTER TABLE lab_prices ADD COLUMN IF NOT EXISTS extra_tariff_prices jsonb NOT NULL DEFAULT '{}';
ALTER TABLE walkin_prices ADD COLUMN IF NOT EXISTS extra_tariff_prices jsonb NOT NULL DEFAULT '{}';
