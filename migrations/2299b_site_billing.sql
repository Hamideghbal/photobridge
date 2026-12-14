-- Only renewals created with a separately quoted website fee have nonzero amounts.
ALTER TABLE subscription_renewals
  ADD COLUMN IF NOT EXISTS site_setup_amount bigint NOT NULL DEFAULT 0 CHECK (site_setup_amount >= 0),
  ADD COLUMN IF NOT EXISTS site_maintenance_amount bigint NOT NULL DEFAULT 0 CHECK (site_maintenance_amount >= 0);
ALTER TABLE equipment_rental_subscription_renewals
  ADD COLUMN IF NOT EXISTS site_setup_amount bigint NOT NULL DEFAULT 0 CHECK (site_setup_amount >= 0),
  ADD COLUMN IF NOT EXISTS site_maintenance_amount bigint NOT NULL DEFAULT 0 CHECK (site_maintenance_amount >= 0);

-- A failed/rejected payment releases the reservation. Unsubmitted receipt uploads
-- acquire it only on submission. An approved renewal consumes it permanently.
CREATE UNIQUE INDEX IF NOT EXISTS lab_site_setup_once ON subscription_renewals(lab_id)
  WHERE site_setup_amount > 0 AND status IN ('pending','payment_pending','approved');
CREATE UNIQUE INDEX IF NOT EXISTS shop_site_setup_once ON equipment_rental_subscription_renewals(shop_id)
  WHERE site_setup_amount > 0 AND status IN ('pending','payment_pending','approved');

CREATE TABLE IF NOT EXISTS site_setup_exemptions (
  kind text NOT NULL CHECK(kind IN ('lab','shop')),
  owner_id uuid NOT NULL,
  PRIMARY KEY(kind,owner_id)
);
-- Snapshot existing active sites once, including labs with admin-granted site access.
WITH first_run AS (
  INSERT INTO platform_settings(key,value,updated_at)
  VALUES ('site_setup_snapshot_v1','true'::jsonb,now()) ON CONFLICT(key) DO NOTHING RETURNING key
)
INSERT INTO site_setup_exemptions(kind,owner_id)
SELECT 'lab',l.id FROM labs l JOIN platform_settings s ON s.key='lab_optional_features:'||l.id::text
WHERE s.value->'siteEnabled'='true'::jsonb AND EXISTS(SELECT 1 FROM first_run)
UNION
SELECT 'shop',shop_id FROM equipment_store_domains
WHERE shop_id IS NOT NULL AND active AND verified_at IS NOT NULL AND routed_at IS NOT NULL
  AND released_at IS NULL AND EXISTS(SELECT 1 FROM first_run)
ON CONFLICT DO NOTHING;
