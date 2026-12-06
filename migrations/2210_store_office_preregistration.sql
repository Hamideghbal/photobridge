ALTER TABLE equipment_rental_shop_memberships
  ADD COLUMN office_preregistration_name text,
  ADD CONSTRAINT rental_office_preregistration_is_inactive CHECK (
    office_preregistration_name IS NULL OR
    (role = 'photographer' AND NOT active AND char_length(btrim(office_preregistration_name)) BETWEEN 1 AND 140)
  );
