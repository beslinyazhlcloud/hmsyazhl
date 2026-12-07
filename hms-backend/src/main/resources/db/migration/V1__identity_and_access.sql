CREATE TABLE departments (
 id uuid PRIMARY KEY, name varchar(150) NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true
);
CREATE TABLE users (
 id uuid PRIMARY KEY, username varchar(100) NOT NULL, password_hash varchar(255) NOT NULL,
 status varchar(16) NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE', 'LOCKED')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT users_username_not_blank CHECK (length(trim(username)) > 0)
);
CREATE UNIQUE INDEX users_username_unique ON users (lower(username));
CREATE TABLE roles (
 id uuid PRIMARY KEY, name varchar(100) NOT NULL UNIQUE, description varchar(255)
);
CREATE TABLE permissions (
 id uuid PRIMARY KEY, name varchar(100) NOT NULL UNIQUE, description varchar(255)
);
CREATE TABLE user_roles (
 user_id uuid NOT NULL REFERENCES users(id), role_id uuid NOT NULL REFERENCES roles(id), PRIMARY KEY(user_id, role_id)
);
CREATE TABLE role_permissions (
 role_id uuid NOT NULL REFERENCES roles(id), permission_id uuid NOT NULL REFERENCES permissions(id), PRIMARY KEY(role_id, permission_id)
);
CREATE TABLE staff (
 id uuid PRIMARY KEY, user_id uuid NOT NULL UNIQUE REFERENCES users(id), department_id uuid NOT NULL REFERENCES departments(id),
 display_name varchar(200) NOT NULL, profession varchar(80) NOT NULL, clinical_authorized boolean NOT NULL DEFAULT false,
 active boolean NOT NULL DEFAULT true
);
CREATE TABLE audit_logs (
 id uuid PRIMARY KEY, occurred_at timestamptz NOT NULL DEFAULT now(), actor_user_id uuid REFERENCES users(id),
 action varchar(100) NOT NULL, target_type varchar(80), target_id uuid, outcome varchar(20) NOT NULL,
 CONSTRAINT audit_outcome_check CHECK (outcome IN ('SUCCESS','DENIED','FAILURE'))
);
CREATE INDEX audit_logs_occurred_idx ON audit_logs (occurred_at DESC);
CREATE TABLE patient_assignments (
 id uuid PRIMARY KEY, patient_id uuid NOT NULL, staff_id uuid NOT NULL REFERENCES staff(id),
 assigned_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz,
 CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);
CREATE UNIQUE INDEX active_patient_assignment_unique ON patient_assignments(patient_id, staff_id) WHERE ended_at IS NULL;
