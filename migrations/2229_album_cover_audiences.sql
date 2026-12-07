ALTER TABLE lab_album_cover_material_catalog
    ADD COLUMN group_palette jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE lab_album_cover_variant_prices
    ALTER COLUMN price DROP NOT NULL,
    ALTER COLUMN price DROP DEFAULT,
    ADD COLUMN walkin_price bigint CHECK (walkin_price >= 0);

UPDATE lab_album_cover_variant_prices SET walkin_price=price;

ALTER TABLE lab_album_cover_variant_prices
    ADD CONSTRAINT lab_album_cover_audience_price_present
    CHECK (price IS NOT NULL OR walkin_price IS NOT NULL);
