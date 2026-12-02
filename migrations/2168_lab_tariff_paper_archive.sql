ALTER TABLE lab_tariff_papers ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE lab_tariff_papers DROP CONSTRAINT IF EXISTS lab_tariff_papers_lab_id_name_key_key;
CREATE UNIQUE INDEX IF NOT EXISTS lab_tariff_papers_active_name
    ON lab_tariff_papers (lab_id, name_key) WHERE archived_at IS NULL;
