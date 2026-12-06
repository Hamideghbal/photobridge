-- Acknowledging a request is distinct from physical handover and final customer delivery.
ALTER TABLE lab_marketer_pickup_requests
 ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
 ADD COLUMN IF NOT EXISTS handover_confirmed_at timestamptz,
 ADD COLUMN IF NOT EXISTS handover_confirmed_by uuid;
ALTER TABLE lab_marketer_pickup_requests
 ADD CONSTRAINT lab_marketer_pickup_confirmation_order CHECK (
  handover_confirmed_at IS NULL OR (accepted_at IS NOT NULL AND handover_confirmed_at >= accepted_at AND handover_confirmed_by IS NOT NULL)
 );
