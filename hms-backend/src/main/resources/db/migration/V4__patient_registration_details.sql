-- Additional registration data. V3 patient rows remain valid without a details row.
-- No permission or role assignments are created by this migration.
CREATE TABLE patient_registration_details (
    patient_id uuid PRIMARY KEY REFERENCES patient_registration(id),
    first_name varchar(100) NOT NULL CHECK (length(trim(first_name)) > 0),
    middle_name varchar(100), last_name varchar(100),
    estimated_age integer CHECK (estimated_age BETWEEN 0 AND 130),
    gender varchar(40), blood_group varchar(10), marital_status varchar(40),
    occupation varchar(200), preferred_language varchar(80),
    alternate_mobile varchar(30), email varchar(254),
    address_line_1 varchar(255), address_line_2 varchar(255),
    village varchar(100), city varchar(100), district varchar(100), state varchar(100),
    postal_code varchar(20), country varchar(80), patient_category varchar(80),
    referral_source varchar(80), identity_type varchar(80), identity_name varchar(200),
    identity_last_four varchar(4), identity_notes varchar(1000),
    reminders boolean NOT NULL DEFAULT false, sms_notifications boolean NOT NULL DEFAULT false,
    email_notifications boolean NOT NULL DEFAULT false, health_tips boolean NOT NULL DEFAULT false,
    festival_greetings boolean NOT NULL DEFAULT false,
    CHECK (identity_last_four IS NULL OR identity_last_four ~ '^[A-Za-z0-9]{4}$')
);

CREATE TABLE patient_emergency_contacts (
    id uuid PRIMARY KEY, patient_id uuid NOT NULL REFERENCES patient_registration(id),
    contact_name varchar(200) NOT NULL CHECK (length(trim(contact_name)) > 0),
    relationship varchar(80) NOT NULL CHECK (length(trim(relationship)) > 0),
    mobile varchar(30) NOT NULL CHECK (length(trim(mobile)) > 0),
    alternate_mobile varchar(30), address varchar(500)
);
CREATE INDEX patient_emergency_contacts_patient_idx ON patient_emergency_contacts(patient_id);

-- Patient-reported, longitudinal information; not a verified clinical assessment.
CREATE TABLE patient_reported_history (
    patient_id uuid PRIMARY KEY REFERENCES patient_registration(id),
    allergy_status varchar(16) NOT NULL CHECK (allergy_status IN ('UNKNOWN', 'NONE_REPORTED', 'REPORTED')),
    allergies text[] NOT NULL DEFAULT '{}', conditions text, medications text,
    surgeries text, assistance text, notes text,
    CHECK ((allergy_status = 'REPORTED' AND cardinality(allergies) > 0)
        OR (allergy_status <> 'REPORTED' AND cardinality(allergies) = 0))
);

CREATE TABLE patient_visits (
    id uuid PRIMARY KEY, patient_id uuid NOT NULL REFERENCES patient_registration(id),
    initial_department varchar(150), visit_reason varchar(1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (initial_department IS NOT NULL OR visit_reason IS NOT NULL)
);
CREATE INDEX patient_visits_patient_idx ON patient_visits(patient_id, created_at DESC);
