ALTER TABLE lab_marketers
    ADD COLUMN national_id text CHECK (national_id ~ '^[0-9]{10}$'),
    ADD COLUMN address text NOT NULL DEFAULT '' CHECK (char_length(address) <= 500);

ALTER TABLE lab_marketer_assignments
    ADD COLUMN photographer_mobile text CHECK (photographer_mobile ~ '^9[0-9]{9}$');

-- Capture only unambiguous numbers for pre-existing assignments.
WITH pilot_labs AS (SELECT DISTINCT lab_id FROM lab_marketer_assignments),
profiles AS (
    SELECT DISTINCT l.lab_id,u.id,
      right(regexp_replace(translate(COALESCE(u.mobile,''),'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789'),'[^0-9]','','g'),10) AS mobile
    FROM pilot_labs l JOIN users u ON (
        EXISTS (SELECT 1 FROM lab_memberships m WHERE m.lab_id=l.lab_id AND m.user_id=u.id AND m.role='customer')
        OR EXISTS (SELECT 1 FROM lab_marketer_assignments a WHERE a.lab_id=l.lab_id AND a.photographer_id=u.id))
    JOIN photographer_profiles p ON p.user_id=u.id
), unique_mobiles AS (
    SELECT lab_id,mobile,(array_agg(id))[1] AS photographer_id
    FROM profiles WHERE mobile ~ '^9[0-9]{9}$' GROUP BY lab_id,mobile HAVING count(*)=1
)
UPDATE lab_marketer_assignments a SET photographer_mobile=m.mobile
FROM unique_mobiles m WHERE m.lab_id=a.lab_id AND m.photographer_id=a.photographer_id;

CREATE INDEX lab_marketer_assignment_mobile
    ON lab_marketer_assignments(lab_id, photographer_mobile, starts_at)
    WHERE photographer_mobile IS NOT NULL;

CREATE TABLE lab_marketer_payments (
    lab_id uuid NOT NULL,
    id uuid NOT NULL,
    marketer_id uuid NOT NULL,
    amount bigint NOT NULL CHECK (amount BETWEEN 1 AND 999999999999999),
    method text NOT NULL CHECK (method IN ('transfer', 'cash', 'card', 'cheque', 'other')),
    reference text NOT NULL DEFAULT '' CHECK (char_length(reference) <= 120),
    note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
    paid_on date NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (lab_id, id),
    FOREIGN KEY (lab_id, marketer_id) REFERENCES lab_marketers(lab_id, id) ON DELETE CASCADE
);
CREATE INDEX lab_marketer_payments_statement
    ON lab_marketer_payments(lab_id, marketer_id, paid_on DESC, created_at DESC, id DESC);
