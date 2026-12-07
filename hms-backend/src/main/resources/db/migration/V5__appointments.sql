-- Appointments reference the existing patient identity; no patient data is copied.
-- Permissions and staff assignments must be provisioned separately by an operator.
CREATE TABLE appointments (
    id uuid PRIMARY KEY,
    patient_id uuid NOT NULL REFERENCES patient_registration(id),
    department_id uuid NOT NULL REFERENCES departments(id),
    doctor_staff_id uuid NOT NULL REFERENCES staff(id),
    starts_at timestamptz NOT NULL,
    visit_type varchar(16) NOT NULL CHECK (visit_type IN ('NEW', 'FOLLOW_UP')),
    visit_mode varchar(16) NOT NULL CHECK (visit_mode IN ('SCHEDULED', 'WALK_IN')),
    referral_source varchar(80),
    priority varchar(16) NOT NULL CHECK (priority IN ('ROUTINE', 'URGENT')),
    reason varchar(1000) NOT NULL CHECK (length(trim(reason)) > 0),
    notes varchar(2000),
    status varchar(16) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'CANCELLED')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX appointments_patient_idx ON appointments(patient_id, starts_at DESC);
CREATE UNIQUE INDEX appointments_doctor_start_unique ON appointments(doctor_staff_id, starts_at) WHERE status = 'SCHEDULED';
