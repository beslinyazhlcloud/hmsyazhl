-- Review existing databases for a separately-created patient_registration table before applying.
-- This deliberately fails if that table already exists; reconcile it manually, do not baseline blindly.
CREATE TABLE patient_registration (
    id uuid PRIMARY KEY,
    full_name varchar(200) NOT NULL,
    date_of_birth date,
    mobile varchar(30),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX patient_registration_name_idx ON patient_registration (lower(full_name));
