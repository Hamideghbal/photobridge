CREATE TABLE IF NOT EXISTS photographer_rental_queue_receipts (
  actor_id uuid NOT NULL,
  request_id uuid NOT NULL,
  payload_hash text NOT NULL,
  response jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(actor_id,request_id)
);
