# Appointment management

## Start and configure

Run `npm run dev:api` and `npm run dev` in separate terminals. Flyway V5 extends existing tables; it does not replace patient records. PostgreSQL must support `btree_gist` and the database role must be allowed to create the extension, or a database administrator must install it first.

Open Appointments > Scheduling setup. Save the real hospital name, address, phone, timezone, and slip instructions. Add actual departments and their default consultation fees. Add doctors assigned to departments, optional fee overrides, follow-up fees/windows, and weekly working hours. Add approved leave or blocked times where needed. No mock clinicians, departments, appointments, payments, or queue records are seeded.

Hospital profile changes in Settings also persist to the database; appearance and logos remain browser-local. The untouched foundation hospital label is reset to ?Hospital? by V5. Hospital timezone cannot be changed after appointments have been created.

## Booking and queue

Booking selects or registers a real patient, then chooses a department, assigned doctor, date, available slot, visit details, and confirmation. Registration returns to the wizard. Walk-ins use available working slots when enabled in hospital policy. Urgent flags request staff review; queue ordering remains arrival/token based and does not perform clinical triage.

States: Scheduled -> Confirmed -> Checked in -> Waiting -> In consultation -> Completed. Arrival can also be recorded directly from Scheduled. Waiting patients can be marked Absent and returned to the queue with their existing token. Eligible states can be Cancelled or marked No show; future appointments cannot be marked No show. Queue actions require the hospital-local appointment day. Call next requires a selected doctor and refuses to start a second simultaneous consultation for that doctor.

Tokens are unique across the hospital per local appointment date. A reschedule on the same date retains the token; a different date issues a token for the new date. Token gaps are expected after cancellations. Completed/cancelled/no-show records cannot be reopened through the status endpoints. There is no hard deletion endpoint for appointments.

PostgreSQL exclusion constraints prevent overlapping doctor or patient appointments. Doctor/patient row locks coordinate booking and rescheduling; approved leave cannot overlap pending bookings. Working-hour removal requires resolving future bookings first. Creation and payment keys provide safe retry behavior. Mutation versions reject stale edits. Every state, billing, or booking change records history and audit attribution.

## Fees, payment and printing

An unpaid consultation invoice is created once per appointment. New visits use the doctor fee (or department default at doctor creation). Follow-up fees require a completed consultation with the same doctor within that clinician's configured window. Administrators can authorize discounts no greater than the unpaid fee.

Cash, UPI and card actions record money staff have already confirmed. UPI/card require a transaction reference. These endpoints do not charge a card, validate an external UPI transaction, or send money. Receipts, net payment status, and refund ledger entries are persisted transactionally with idempotency keys. Refund recording requires a cancelled appointment and cannot exceed its remaining recorded payments. This is a consultation billing ledger; the project has no separate completed OP accounting/payment-gateway module to integrate.

Details include status timestamps and audit history. Printing records an audit event before opening the browser print dialog. A4 and 80mm thermal layouts include hospital, appointment, token, patient, clinician, invoice and payment details. Clinical complaints, symptoms and private notes are deliberately excluded. Select the matching paper size and printer in the browser dialog; physical output depends on the installed driver. Optional QR codes are not generated.

## Access mode

At the owner's explicit request, the current workspace has no login and uses the shared hospital-administrator identity. JWT login was not reintroduced. Service permissions distinguish administration, reception, nursing, doctors, and billing; doctor-only contexts are scoped to their own appointments. In the selected no-login deployment, callers all have the shared administrator role, and audit entries do not identify individual staff.

## API

- GET `/api/v1/appointments/config`: hospital, departments, doctors, schedules and blocks.
- POST `/api/v1/appointments/departments`, `/doctors`, `/schedules`, `/exceptions`: administration setup.
- DELETE `/api/v1/appointments/schedules/{id}`, `/exceptions/{id}`: authorized schedule/block removal.
- PUT `/api/v1/appointments/hospital`: profile, timezone and walk-in policy.
- GET `/api/v1/doctors/{id}/slots?date=YYYY-MM-DD`: slot states.
- GET/POST `/api/v1/appointments`: paginated filters or transactional booking.
- GET `/api/v1/appointments/dashboard?date=YYYY-MM-DD`: status and department/doctor aggregates.
- GET `/api/v1/appointments/queue?date=YYYY-MM-DD`: queue, optionally scoped by departmentId/doctorId.
- POST `/api/v1/appointments/queue/call-next?doctorId=...`: atomically start the next waiting consultation.
- GET/PATCH `/api/v1/appointments/{id}`: details or permitted visit-field edits.
- POST `/api/v1/appointments/{id}/{action}`: confirm, check-in, waiting, absent, return, start, complete, cancel or no-show.
- POST `/api/v1/appointments/{id}/reschedule`, `/discount`, `/payments`, `/refunds`, `/print`.
- GET `/api/v1/appointments/export`: role-checked CSV using list filters, limited to 20,000 matching records per export, with spreadsheet-formula protection and audit logging.

List filters: query, from/to (hospital dates), departmentId, doctorId, status, visitType, source, page, size, sort (date/patient/token/status), direction. Queue/calendar/overview refresh every ten seconds, with errors displayed and no fabricated fallback data.

## Validation

`npm test` checks department-scoped doctor cards, unavailable-slot controls, print privacy, CSV safety, age calculations and timezone date boundaries. `npm run test:api` runs workflow permission/unit tests and a real PostgreSQL integration flow covering migrations, retries, conflicts, concurrency, leave, billing/refunds, rescheduling, exports, printing audit, and consultation queue completion. Test records exist only in a generated temporary schema and are removed at suite completion.

Physical printer output and a full interactive browser walkthrough are not automated by these tests.
