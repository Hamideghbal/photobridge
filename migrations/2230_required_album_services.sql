ALTER TABLE lab_album_extras
    ADD COLUMN required boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT lab_album_required_service_is_flat CHECK (NOT required OR pricing_mode = 'flat');
