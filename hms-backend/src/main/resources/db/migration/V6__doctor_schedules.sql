-- Existing appointments retain an unknown end time; do not infer historical durations.
-- A later booking implementation must fail closed when an existing duration is unknown.
CREATE TABLE hospital_scheduling_settings (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    timezone varchar(80) NOT NULL CHECK (length(trim(timezone)) > 0),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0)
);
INSERT INTO hospital_scheduling_settings(singleton, timezone) VALUES (true, 'Asia/Kolkata');

CREATE TABLE doctor_schedules (
    id uuid PRIMARY KEY,
    doctor_staff_id uuid NOT NULL REFERENCES staff(id),
    department_id uuid NOT NULL REFERENCES departments(id),
    day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    starts_at time NOT NULL,
    ends_at time NOT NULL,
    slot_minutes smallint NOT NULL CHECK (slot_minutes BETWEEN 1 AND 1440),
    effective_from date NOT NULL,
    effective_to date,
    active boolean NOT NULL DEFAULT true,
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    CHECK (starts_at < ends_at),
    CHECK (effective_to IS NULL OR effective_to >= effective_from),
    CHECK (extract(epoch FROM (ends_at - starts_at)) >= slot_minutes * 60)
);
CREATE INDEX doctor_schedules_lookup_idx ON doctor_schedules(doctor_staff_id, department_id, day_of_week, effective_from) WHERE active;
ALTER TABLE appointments ADD COLUMN ends_at timestamptz;
ALTER TABLE appointments ADD CONSTRAINT appointments_valid_duration CHECK (ends_at IS NULL OR ends_at > starts_at);
