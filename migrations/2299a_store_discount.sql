-- Preserve existing values and align the database with the admin API and labs.
ALTER TABLE equipment_rental_shops
  DROP CONSTRAINT IF EXISTS equipment_rental_shops_subscription_discount_percent_chk,
  ADD CONSTRAINT equipment_rental_shops_subscription_discount_percent_chk
  CHECK (subscription_discount_percent BETWEEN 0 AND 100);
