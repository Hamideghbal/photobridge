ALTER TABLE lab_marketer_access
    ADD COLUMN password_hash text,
    ADD COLUMN login_attempts integer NOT NULL DEFAULT 0,
    ADD COLUMN login_window_at timestamptz,
    ADD COLUMN invite_sent_at timestamptz;

ALTER TABLE lab_marketer_assignments ADD COLUMN handles_pickup boolean NOT NULL DEFAULT false;

CREATE TABLE lab_marketer_pickup_requests (
    lab_id uuid NOT NULL,
    marketer_id uuid NOT NULL,
    order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    requested_at timestamptz NOT NULL DEFAULT now(),
    sms_attempted_at timestamptz,
    sms_sent_at timestamptz,
    PRIMARY KEY (lab_id, marketer_id, order_id),
    FOREIGN KEY (lab_id, marketer_id) REFERENCES lab_marketers(lab_id, id) ON DELETE CASCADE
);
