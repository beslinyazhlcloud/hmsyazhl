# Active workflow inventory

This is a development system. Do not enter real patient information. Workflows without a connected backend are shown as read-only frontend previews; their controls are disabled and they do not represent persisted records.

| Page or workflow | Current status |
| --- | --- |
| Staff login | Server-side session API with CSRF, database account status and permissions. |
| Departments | Search, create and version-checked update use PostgreSQL; inactive departments are excluded from appointment options. Deactivation is blocked while future scheduled appointments exist. |
| Clinically authorized staff | `GET /api/v1/doctors`, `POST /api/v1/doctors`, and `POST /api/v1/doctors/{id}` require `doctors.read`, `doctors.create`, and `doctors.update` respectively. Creation links an existing active account and active department; it does not create an account or verify professional qualifications. Updates require the returned version and reject deactivation or primary department changes while future scheduled appointments exist. No permissions are granted automatically. |
| Secondary staff assignments | `GET /api/v1/staff-assignments?staffId=...`, `POST /api/v1/staff-assignments`, and `POST /api/v1/staff-assignments/{id}/end` require `assignments.read`, `assignments.create`, and `assignments.update` respectively. Assignment creation requires active clinically authorized staff and an active secondary department; ending is blocked by future scheduled appointments in that department. No permissions are granted automatically. |
| Users, roles, permissions and schedules | Management pages unavailable. |
| Patients | Full registration, name search and details use the patient API. Visit and case-sheet workflows beyond registration are unavailable. |
| Appointments | Existing appointments can be read by reference with permission. Booking, lists, edits and queue are unavailable. |
| OPD, consultation, diagnoses, vitals and prescriptions | Unavailable; no connected API workflow. |
| Pharmacy, medicine catalog, inventory and dispensing | Unavailable; no connected API workflow. |
| Billing, payments, admissions, beds and discharge | Unavailable; no connected API workflow. |
| Emergency, laboratory, nursing, reporting, insurance, purchases, accounts, settings and other preview pages | Unavailable. |

The existing endpoints are `/api/v1/auth/{csrf,login,me,logout}`, `/api/v1/patients`, `/api/v1/patients/full`, `/api/v1/patients/{id}`, `/api/v1/patients/{id}/full`, `/api/v1/appointments`, `/api/v1/appointments/{id}`, and appointment `/departments` and `/doctors` options. Department operations use `GET /api/v1/departments`, `POST /api/v1/departments`, and `POST /api/v1/departments/{id}` with explicit `departments.read`, `departments.create`, and `departments.update` permissions respectively. Writes require a session and CSRF; updates require the last-read version. No permissions or role grants are seeded. An operator must review role membership and assign permissions only to approved roles. The backend denies other routes by default.

V6 adds a timezone settings row, schedule records and a nullable appointment end time. Existing appointments retain unknown end times; a future booking implementation must fail closed when it cannot determine a duration. V6 has been applied only to `localhost:5433/hms_security_test`; local `hms` remains at V5. Automatic Flyway startup remains disabled. The frontend does not make the remaining workflows production-ready; secure management APIs, complete clinical audit, safeguards, operational review, and end-to-end validation remain necessary.

On the V6 test schema the timezone begins as `Asia/Kolkata`. Session-only `GET /api/v1/scheduling/settings` and `POST /api/v1/scheduling/settings` require `scheduling.settings.read` and `scheduling.settings.update`; writes require CSRF and a version and reject timezone changes when future appointments exist. No role receives these permissions automatically. The endpoints require V6 and must not be used against the V5 application database. Schedule management APIs and availability checks remain unimplemented. The V5 unique index prevents identical start times for one clinician, but does not prevent overlapping appointments with different start times. `POST /api/v1/appointments` is denied for all users and the booking button is disabled until schedule validation and overlap-safe concurrent writes have been implemented and reviewed. Existing appointment read access is unchanged.
