> Bed management update (17 Nov 2026): buildings/floors/wards/rooms/beds, visual occupancy, admission/allocation, reservations, transfers, discharge/cleaning verification, maintenance, room ledgers and reports are API-backed. See [bed-management.md](bed-management.md), including legacy rate review and current-capacity reporting limits. Older matrix entries below are historical.
>
> OPD update (17 Nov 2026): registration, live queues/statistics, clinical drafts/vitals/diagnoses, authorized prescriptions, investigation orders/results, dispensing handover, billing charges, referrals, finalization/amendments and linked follow-ups are now API-backed. See [opd-management.md](opd-management.md) for capabilities and limits. The matrix below is historical.
>
> Patient update (17 Nov 2026): the patient dashboard, filtered directory, extended registration, profile/history, clinical alerts, secure documents, cards, editing/status, identity review/merge, audit/access history and basic admission/bed lifecycle are API-backed. See [patient-management.md](patient-management.md). The historical audit and matrix below are superseded by this document and the appointment update.
>
> Appointment update (17 Nov 2026): appointments, scheduling configuration, leave blocks, queues, calendars, consultation billing, exports, printing and audit history are now API-backed. See [appointment-management.md](appointment-management.md) for the current implementation and tests. Older prototype labels below are historical and are superseded by that document.

> Current access mode (17 Nov 2026): the login UI and JWT authentication have been removed at the owner's request. All existing modules are visible in a shared workspace; supported API operations run as one shared administrator identity. Historical authentication checklist entries below describe the previous implementation, not the current access mode. Prototype and planned workflows remain unfinished.

# HMS page and workflow implementation checklist

Audited on 16 Nov 2026. Routes below are the target route map from the supplied brief. The current frontend is a single `src/App.tsx` screen switch with in-memory demo records; it does not yet use React Router. The backend currently has a Spring Boot foundation, JWT login, patient create/search endpoints, PostgreSQL migrations, and role tables. “Prototype” means a visible screen exists but it is not yet backed by the API.

## Existing project audit

- Frontend: React 19, TypeScript, Vite; one large `App.tsx`, one global stylesheet, no route tree or login guard.
- Existing screens: Dashboard, Patients, Appointments, OPD, Rooms & beds, Doctors, Laboratory, Pharmacy, Billing, Settings, and add forms; most rows and summary figures are local demo data.
- Backend: Spring Boot 3.5 / Java 21, PostgreSQL, Flyway, JWT login, roles, patient registration/search, health endpoint, Docker Compose scaffold.
- Current data gaps: appointments, beds, and later modules still include prototype data; patient editing and linked encounter history APIs are not implemented; backend runtime has not yet been built in this environment.
- Security gaps before real patient use: user provisioning and account lifecycle, permission matrix, lockout/session revocation, comprehensive audit coverage, sensitive-field authorization, operational hardening, and independent privacy/security review.

## Page implementation matrix

Status: **Prototype** = local demo screen; **Stage 1** = current implementation target; **Planned** = not implemented.

| Stage | Page / route | Roles | Main sections and fields | Main actions | API and database dependencies | Workflow connection | Status |
|---|---|---|---|---|---|---|---|
| 1 | Sign in `/login` | All staff | Username, password, API error, session expiry | Sign in, sign out | `POST /api/v1/auth/login`, `/auth/me`; users, roles, user_roles | Authenticates the application shell; expired 401 sessions return to sign-in | Stage 1 |
| 1 | Role dashboard `/dashboard` | Admin, reception, doctor, nurse, lab, pharmacy, billing, inventory | Role-specific queues, database counts, alerts | Navigate to authorized workflow | `/api/v1/dashboard/summary`; module tables | Landing point into role-filtered workflows; live summary counts | Stage 1 |
| 1 | Patient registration `/patients/new` | Admin, receptionist | Personal, contact, address, emergency, medical, insurance | Duplicate check, save, save and start OP/appointment, clear, cancel, print slip | `/patients`, `/patients/duplicates`; patients, contacts, allergies, history | API duplicate check, server-assigned patient number, then opens the record | Stage 1 |
| 1 | Patient directory `/patients` | Admin, receptionist, doctor, nurse, billing (scoped) | Search, status/date filters, paginated directory | View, edit, new OP, appointment, history, authorized export | `GET /patients`; patients, OP/IP/appointments | Paginated API search and opens protected patient details | Stage 1 |
| 1 | Patient profile `/patients/:id` | Authorized clinical/admin roles | Overview, OP/IP history, appointments, prescriptions, labs, billing, documents | Edit, new OP, book appointment, admit, print | `/patients/:id/**`; patient and encounter tables | Patient demographic/contact profile; encounter timeline awaits Stage 2+ APIs | Stage 1 (partial) |
| 2 | Appointments `/appointments`, `/appointments/new` | Admin, receptionist, doctor (own schedule) | Date, doctor, department, patient, slot, visit type, reason, status | Create, reschedule, cancel, check in, create OP | `/appointments`; appointments, doctors, departments | Check-in creates or links exactly one OP visit | Prototype |
| 2 | OP queue `/opd` and registration `/opd/new` | Reception, doctor, billing | Token, OP number, patient, department, doctor, fee, priority, payment status | Register, collect fee, print token, start, complete | `/opd/visits`; op_visits, op_tokens, invoices, payments | Registration → token → queue → consultation | Prototype |
| 2 | Doctor workspace `/doctor/queue`, `/doctor/consultation/:id` | Doctor | Queue; complaints, vitals, exam, diagnosis, prescription, lab orders, follow-up | Start, save draft, sign, order lab, prescribe, print | `/consultations`; consultations, diagnoses, vitals, prescriptions | Sends signed orders to pharmacy/lab and billable services | Planned |
| 3 | Service master `/services` | Admin, billing | Code, name, category, department, rate, tax, active | Create, edit, activate | `/services`; hospital_services | Defines chargeable services | Planned |
| 3 | Billing `/billing`, `/billing/invoices/new` | Billing, accountant, admin | Encounter charges, discounts, taxes, advance, insurance, balance | Draft, finalize, collect, print A4 | `/invoices`; invoices, invoice_items, services | Posts approved clinical/service charges once | Prototype |
| 3 | Payments `/billing/payments/new`, advances `/billing/advances`, refunds `/billing/refunds` | Cashier, accountant, approving admin | Amount, method, reference, date, reason/approval | Take partial/full payment, receipt, apply advance, approve refund | `/payments`, `/advances`, `/refunds`; payments, refunds, advances | Immutable ledger and balance updates | Planned |
| 4 | Inpatient `/ipd`, admission `/ipd/admissions/new` | Admin, doctor, receptionist | Patient, doctor, department, reason, ward, room, available bed, attendant, advance | Admit, allocate bed, transfer | `/admissions`; admissions, wards, rooms, beds, allocations | Transactional admission only into an available bed | Planned |
| 4 | Bed management `/beds` | Admin, nurse, bed manager | Ward/category/status filters, visual bed board | Reserve, allocate, transfer, mark cleaning/available | `/beds`; wards, rooms, beds, bed_allocations | Discharge moves bed to cleaning before available | Prototype |
| 4 | Nursing `/nursing` | Nurse, doctor (read) | Assigned patients, vitals, medication, notes, handover, intake/output | Record observation, administer, hand over | `/nursing/**`; vital_signs, nursing_notes, medication_administrations | Time- and author-stamped inpatient care | Prototype |
| 4 | IP detail `/ipd/admissions/:id` | Doctor, nurse, admin, billing | Overview, rounds, notes, vitals, medication, labs, procedures, transfers, bill, discharge | Record care, order, transfer, review bill, start discharge | `/admissions/:id/**`; inpatient clinical and billing tables | One encounter ties all inpatient activity together | Planned |
| 4 | Discharges `/discharges`, `/discharges/:id` | Doctor, nurse, billing, approving admin | Diagnosis, treatment summary, medication, follow-up, clearance | Initiate, approve, settle, print summary, release bed to cleaning | `/discharges`; discharge_summaries, invoices, bed allocations | Clinical + billing clearance then discharge | Planned |
| 5 | Laboratory `/laboratory` | Lab tech, doctor (order/read), verifier | Orders, collection, sample, processing, results, reference range | Collect, process, enter, verify, release, print | `/lab/orders/**`; lab_orders, samples, results, verification | Only verified results reach patient/doctor | Prototype |
| 6 | Pharmacy `/pharmacy` | Pharmacist, inventory, billing | Prescription queue, medicine, batch/expiry, stock, sale | Review, dispense, return, purchase, print receipt | `/pharmacy/**`; medicines, batches, sales, stock transactions | FEFO dispensing, stock decrement, charge posting | Prototype |
| 7 | Inventory `/inventory`, purchases `/purchases`, receipts `/purchases/receipts`, suppliers `/suppliers` | Inventory manager, purchasing, accountant | Item, supplier, PO lines, received quantities, batch, rate, tax | Create PO, receive, transfer, adjust, return | `/inventory/**`, `/purchases/**`; suppliers, purchase orders, stock ledger | Receipt updates stock with a traceable transaction | Prototype |
| 7 | Departments `/departments`, doctors `/doctors`, staff `/staff`, shifts `/staff/shifts` | Admin, HR | Department head, clinician qualifications/schedule, employee, role, shift, leave | Create/edit, assign, schedule, approve leave | `/departments`, `/doctors`, `/staff`; departments, staff, schedules | Drives scheduling, assignment, and role scope | Prototype |
| 7 | Reports `/reports` | Admin, finance, department leads | Date range, department, doctor, method, status, totals | Filter, export PDF/Excel, print | `/reports/**`; aggregates from operational tables | Reports use database results only | Prototype |
| 7 | Insurance `/insurance` | Billing, accountant, admin | Provider, policy, preauth, claim, approval, settlement | Submit, track, reconcile | `/insurance/**`; providers, policies, claims | Claim amount reduces patient balance after settlement | Planned |
| 7 | Accounts `/accounts` | Accountant, admin | Cashier closing, reconciliation, expenses, summaries | Reconcile, close, export | `/accounts/**`; payment/refund ledger | Reconciles receipts against immutable transactions | Planned |
| 8 | Hospital settings `/settings` | Hospital admin | Profile, departments, numbering, billing/tax, printing, security, system | Save, validate, preview print templates | `/settings/**`; hospital_settings, departments, services | All hospital-specific values replace hardcoded labels | Prototype |
| 8 | User management `/admin/users`, roles `/admin/roles` | Super admin, hospital admin | Staff account, role, scope, permission matrix, status | Create, assign, reset, lock/unlock, deactivate | `/admin/users/**`, `/admin/roles/**`; users, roles, permissions | Backend authorizes every protected operation | Planned |
| 8 | Audit `/admin/audit-logs` | Admin, auditor (read-only) | Actor, timestamp, action, module, record, outcome | Filter, authorized export | `/audit-logs`; audit_logs | Records access and changes without clinical payloads | Planned |
| 8 | Emergency `/emergency` | Emergency clinician, nurse, receptionist, billing | Triage, temporary identity, arrival, vitals, assessment, treatment | Stabilize, order, transfer to OP/IP, refer/discharge | `/emergency/**`; encounters, vitals, orders, admissions | Urgent care is not blocked by payment | Planned |
| 8 | Notifications `/notifications`, profile `/profile` | Authenticated staff | Assigned alerts; personal role/department/session details | Acknowledge, update profile, change password, end session | `/notifications`, `/users/me`; users, notification events, sessions | Keeps staff informed and supports safe session handling | Planned |

## Stage 1 execution checklist

- [x] Replace local-only access with sign-in and JWT session validation.
- [x] Protect application navigation and derive visible modules from authenticated roles.
- [x] Make dashboard role-aware and remove ungrounded fixed counts from the Stage 1 dashboard.
- [x] Connect patient directory paging/search to the patient API with loading, empty, and error states.
- [x] Connect registration to API validation, duplicate detection, generated patient number, and success navigation.
- [x] Add a protected patient profile view with demographics and a clear empty state for future linked encounters.
- [x] Record API-backed Stage 1 actions; later modules remain planned or prototype.
- [x] Frontend production build passes. Live sign-in/search/create/profile review needs a running API and seeded staff account.
