ALTER TABLE lab_delivery_settings
  ADD COLUMN IF NOT EXISTS public_landlines text[] NOT NULL DEFAULT '{}';

ALTER TABLE equipment_rental_shops
  ADD COLUMN IF NOT EXISTS public_landlines text[] NOT NULL DEFAULT '{}';
