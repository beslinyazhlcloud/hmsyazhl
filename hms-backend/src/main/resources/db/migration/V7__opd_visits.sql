-- OPD registration and queue state. No permissions are granted by this migration.
CREATE TABLE opd_visits (
    id uuid PRIMARY KEY,
    patient_id uuid NOT NULL REFERENCES patient_registration(id),
    department_id uuid NOT NULL REFERENCES departments(id),
    doctor_staff_id uuid NOT NULL REFERENCES staff(id),
    visit_type varchar(16) NOT NULL CHECK (visit_type IN ('NEW', 'FOLLOW_UP')),
    reason varchar(1000) NOT NULL CHECK (length(trim(reason)) > 0),
    status varchar(16) NOT NULL DEFAULT 'REGISTERED' CHECK (status IN ('REGISTERED','WAITING','CANCELLED')),
    version bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX opd_visits_created_idx ON opd_visits(created_at DESC, id);
CREATE INDEX opd_visits_patient_idx ON opd_visits(patient_id, created_at DESC);
