ALTER TABLE labs ADD COLUMN marketers_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE lab_marketer_access (
    lab_id uuid NOT NULL,
    marketer_id uuid NOT NULL,
    mobile text NOT NULL,
    invite_hash text UNIQUE,
    invite_expires_at timestamptz NOT NULL,
    session_hash text UNIQUE,
    session_expires_at timestamptz,
    PRIMARY KEY (lab_id, marketer_id),
    FOREIGN KEY (lab_id, marketer_id) REFERENCES lab_marketers(lab_id, id) ON DELETE CASCADE
);
