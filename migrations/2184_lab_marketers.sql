CREATE TABLE lab_marketers (
    id uuid DEFAULT gen_random_uuid(),
    lab_id uuid NOT NULL REFERENCES labs(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
    mobile text NOT NULL CHECK (mobile ~ '^09[0-9]{9}$'),
    notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
    PRIMARY KEY (lab_id, id),
    UNIQUE (lab_id, mobile)
);

CREATE TABLE lab_marketer_assignments (
    lab_id uuid NOT NULL,
    photographer_id uuid NOT NULL,
    marketer_id uuid NOT NULL,
    rate numeric(5,2) NOT NULL CHECK (rate BETWEEN 0 AND 100),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz CHECK (ends_at >= starts_at),
    PRIMARY KEY (lab_id, photographer_id, starts_at),
    FOREIGN KEY (lab_id, marketer_id) REFERENCES lab_marketers(lab_id, id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX lab_marketer_one_current_assignment
    ON lab_marketer_assignments(lab_id, photographer_id) WHERE ends_at IS NULL;
CREATE INDEX lab_marketer_assignment_account
    ON lab_marketer_assignments(lab_id, marketer_id, photographer_id);
