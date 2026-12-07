# Workflow status

This is a development system. Do not enter real patient information.

| Workflow | Active screen | Backend and database status |
| --- | --- | --- |
| Patients | Registration and name search | Session-protected `GET` and `POST /api/v1/patients`, backed by V3 `patient_registration`; each requires its own permission. Successful searches and creations write audit events. Detail, visit history and comprehensive access auditing remain incomplete. |
| Appointment booking | Patient search and booking API | V5 links appointments to registered patients; role permissions and eligible staff require operator provisioning. The appointment list and queue are previews. |
| Doctors and OPD | Preview screens | No independent doctor or OPD controllers. |
| Medicines and pharmacy | Preview screens | No catalog, stock or dispensing controllers or reviewed current migrations. |
| Billing | Preview screens | No invoice, charge, payment, refund or printing backend. |
| Inpatient admission and billing | Preview screens | No admission, bed allocation or inpatient billing backend. |

The active entry point is `src/main.tsx`, which mounts `AuthGate` and `DemoApp`. Its connected patient screen uses `patientSession.ts`; other screens include local preview components and are not production workflows. Backend authorization remains deny-by-default outside explicitly permitted session and patient operations. Successful patient search and creation are audited without logging search text or patient details; denied and failed requests are not yet covered.

The local `hms` database has V1?V5 applied through reviewed one-time migrations; future migrations require a separate schema, data, backup and migration review. The fresh Flyway test targets only `localhost:5433/hms_flyway_fresh_test`, uses V1–V3 without automatic cleanup or baselining, and refuses nonempty databases when applying migrations. That test database is for synthetic data only.
