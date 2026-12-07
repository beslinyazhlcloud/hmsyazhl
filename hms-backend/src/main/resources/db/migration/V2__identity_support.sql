ALTER TABLE users DROP CONSTRAINT users_status_check;
ALTER TABLE users ADD CONSTRAINT users_status_check CHECK (status IN ('ACTIVE','INACTIVE','LOCKED','SUSPENDED'));
ALTER TABLE users ADD COLUMN version bigint NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN failed_login_attempts integer NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0);
ALTER TABLE roles ADD COLUMN system_defined boolean NOT NULL DEFAULT false;
ALTER TABLE roles ADD COLUMN version bigint NOT NULL DEFAULT 0;
ALTER TABLE departments ADD COLUMN code varchar(50);
ALTER TABLE departments ADD COLUMN description varchar(500);
ALTER TABLE departments ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE departments ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE departments ADD COLUMN version bigint NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX departments_code_unique ON departments (lower(code)) WHERE code IS NOT NULL;
ALTER TABLE audit_logs ADD COLUMN correlation_id uuid;
ALTER TABLE audit_logs ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE TABLE staff_department_assignments (
 id uuid PRIMARY KEY, staff_id uuid NOT NULL REFERENCES staff(id), department_id uuid NOT NULL REFERENCES departments(id),
 assigned_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz,
 CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);
CREATE UNIQUE INDEX active_staff_department_unique ON staff_department_assignments(staff_id, department_id) WHERE ended_at IS NULL;
CREATE TABLE password_reset_tokens (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), token_hash bytea NOT NULL UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, used_at timestamptz,
 CHECK (expires_at > created_at), CHECK (used_at IS NULL OR used_at >= created_at)
);
CREATE INDEX password_reset_user_idx ON password_reset_tokens(user_id);
