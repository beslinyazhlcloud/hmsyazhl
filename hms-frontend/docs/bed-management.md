# Rooms, wards and bed management

Open **Rooms & beds** for the dashboard, visual board, searchable bed register, infrastructure, admissions/allocations, reservations, transfers, housekeeping, maintenance, room billing and reports. **IP Management** opens admissions; **Billing > IPD room ledger** opens room statements. Patient profile admission/discharge remains connected to the same tables and housekeeping workflow.

## Configure actual capacity

Use Infrastructure to create buildings, floors, dynamic ward types, wards, room categories, rooms and beds. Existing ward/room/bed IDs are reused. Existing locations without a building/floor display as unassigned; no fictional hospital infrastructure or rates are inserted. Room and bed numbers retain the existing uniqueness rules (within ward and room respectively).

Ward configuration supports department association, gender/age restrictions, isolation capability and written placement requirements. Floor department association is inherited when a ward has no department. Written placement requirements need documented clinical approval during allocation. Isolation-required admissions cannot enter a non-isolation ward. Actual equipment and staffing must be checked separately: amenities describe room capabilities, not equipment availability guarantees.

Location deactivation or relocation is blocked while active patients or live reservations remain. Administrators may restrict an occupied room without altering its bed's occupied state. Room restrictions, inactive ancestors and categories independently prevent allocation even when an individual bed's physical status says Available. Rates can change while occupied; existing allocations retain their own prices.

## Allocation, reservations and transfer

Search/select an existing patient or register one through the patient workflow. New admission and initial allocation are atomic because the existing IPD model requires a bed on admission. Confirm doctor/department, patient identity, clinical placement, rate and billing policy. Patients already admitted use Transfers instead of creating a second admission. The board shows building/floor/ward/room/bed, patient identity for permitted staff, admission and expected discharge details, rate, restrictions and history.

Reservations hold a bed immediately for an expected admission, with a later expiry, requested category and reason. Confirm, cancel, expire or convert to an admission. Automatic expiry is configurable and checked once per minute; disabling it retains expired holds until an authorized staff action. Conversion validates patient, bed, department and expiry again in the allocation transaction.

Transfers are requests followed by explicit clinical placement approval and administrative execution. The critical update closes the previous allocation, opens the new allocation at its saved rate/policy, updates the IPD bed pointer and creates cleaning for the vacated bed in one transaction. No patient is admitted or moved merely by creating a recommendation/request. Expected discharge dates can be updated independently.

All capacity-changing paths serialize on a database transaction lock. Active allocation/admission unique indexes and an allocation time-range exclusion constraint provide additional concurrency protection. Database admission triggers enforce placement and create allocation history even when the older patient admission API is used.

## Discharge and return to service

Clinical and administrative clearance can be recorded separately. Final release requires both confirmations and the current admission version. The shared administrator may attest to both in the final action. A positive room balance requires an administrator's recorded exceptional-discharge reason; discharge does not mark the bill paid. Actual discharge closes the allocation, finalizes its room charge and creates a housekeeping task.

Cleaning follows Required → Assigned → In progress → Pending verification → Completed. Only authorized verification records the cleaned time. The old direct 'mark ready' endpoint cannot skip this workflow. Maintenance follows Reported → Assigned → In progress → Resolved → Verified and may cover a bed or whole room. Occupancy remains visible while an occupied bed has an operational restriction.

After cleaning/maintenance verification, the server derives bed state from remaining occupancy, bed/infection blocks, maintenance, cleaning and reservations. A location restriction can still make an otherwise Available bed ineligible. Clearing one restriction never bypasses the others. Pre-existing reserved/maintenance beds or occupied beds without a linked admission remain restricted pending review rather than silently becoming available.

## Room ledger

Each allocation saves its actual timestamps, rate, billing mode, grace period, hospital timezone and location labels/IDs. Renaming or moving a bed later does not rewrite an old statement. Historical transfers before this module were not recorded and are not reconstructed.

Billing supports started 24-hour periods or hospital-local calendar days, with a configurable grace period, **per allocation**. Transfers start a new rounding period; review this hospital policy before use. Exact end-at-midnight does not add an extra calendar day. Charges have one row per allocation, so recalculation/retries do not add duplicate rows. Closed charges stay final. Open verified allocations accrue on reads and a one-minute background job.

Pre-existing allocations receive a provisional known rate/location snapshot and are explicitly marked unverified. An administrator must confirm the actual historical rate with a reason before billing or discharge; automatic accrual skips them. No previous hospital rate is invented.

Administrator discounts/corrections are append-only signed adjustments, retaining original charges. Staff record confirmed cash/UPI/card payments or refunds with idempotent request keys and receipts. These actions **record transactions that staff confirm have occurred**; they do not initiate a bank/card/UPI transaction. This ledger covers room/bed charges only, separately from OPD and other clinical services. A4 statements show allocation details; thermal summaries show compact charges and room receipts. Both exclude clinical notes, discharge summaries, government identifiers and patient contact information.

## Reports and access

Dashboard statistics include capacity, operational availability, occupancy, reservations, cleaning/maintenance/infection blocks, today's admissions/discharges, expected discharges, pending transfers and cleaning tasks. Distribution panels show floors, wards, categories and departments. Housekeeping includes pending, progress, verification, completed-today and turnaround metrics.

Authorized CSV reports contain daily allocations, distinct beds used, occupied bed hours, occupancy against **current capacity**, admissions/discharges, turnover, length of stay, cleaning turnaround, maintenance bed downtime, room collections and finalized room charges. Maintenance intervals are clipped to the report period and overlapping restrictions on the same bed are merged. Historical capacity percentages are labelled as a current-capacity baseline because no prior capacity census exists. Current ward/category utilization is included separately in the export.

The owner's no-login shared administrator mode is preserved. Backend capability checks cover configuration, allocation, clinical approval, operational work, verification and billing. Housekeeping/maintenance role callers are limited to their assigned work; shared workspace mode cannot identify individual staff. Do not interpret shared actor records as independently authenticated staff signatures.

Flyway V8 extends wards, rooms, beds and patient_admissions and adds infrastructure, allocations, reservations, transfer, housekeeping, maintenance, rate, room-ledger and event tables. Existing patient, appointment and OPD relationships are preserved. Configuration changes, location/rate history, operational actions, authorizations, exports and print requests are audited. APIs are under `/api/v1/bed-management`; endpoint documentation is exposed through the existing Swagger UI.

## Validation

Run `npm run build`, `npm run lint`, `npm test`, and `npm run test:api`. PostgreSQL tests create and remove only unique temporary schemas; scheduled jobs are disabled in those test contexts. Coverage includes infrastructure and uniqueness, reservation conflict/conversion/expiry, concurrent allocation, protected deactivation, transfer approvals, immutable rate/location snapshots, legacy rate review, discharge, cleaning/maintenance gates, ledger retries, billing boundaries, role denial and audit/report access. React rendering tests validate readable bed statuses, location restrictions and print privacy. Interactive browser behavior and physical A4/thermal printer output still need operator validation.
