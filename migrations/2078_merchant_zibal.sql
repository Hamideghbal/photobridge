ALTER TABLE equipment_rental_bookings ADD COLUMN IF NOT EXISTS merchant_hold_until timestamptz;
CREATE TABLE IF NOT EXISTS merchant_zibal_payments (
 id uuid PRIMARY KEY,
 kind text NOT NULL CHECK (kind IN ('lab','shop')),
 owner_id uuid NOT NULL,
 customer_id uuid NOT NULL,
 target_id uuid NOT NULL,
 request_id uuid,
 return_host text,
 encrypted_merchant text NOT NULL,
 amount bigint NOT NULL CHECK (amount > 0),
 gateway_amount bigint NOT NULL CHECK (gateway_amount > 0),
 track_id text NOT NULL UNIQUE,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','needs_review','cancelled')),
 reference_number text,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now() + interval '20 minutes',
 verified_at timestamptz,
 next_check_at timestamptz NOT NULL DEFAULT now() + interval '2 minutes',
 UNIQUE (kind, owner_id, customer_id, request_id)
);
CREATE INDEX IF NOT EXISTS merchant_zibal_target_idx ON merchant_zibal_payments(kind,target_id,created_at DESC);
CREATE INDEX IF NOT EXISTS merchant_zibal_pending_idx ON merchant_zibal_payments(next_check_at) WHERE status='pending';
