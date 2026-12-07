-- Apply to a dedicated test database before exercising the patient API.
-- Production rollout requires an approved migration and backup procedure.
CREATE TABLE patient_registration (
    id uuid PRIMARY KEY,
    full_name varchar(200) NOT NULL,
    date_of_birth date,
    mobile varchar(30),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX patient_registration_name_idx ON patient_registration (lower(full_name));
