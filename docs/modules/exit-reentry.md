# Exit & Re-entry

## Purpose
Log when an employee leaves Saudi Arabia on vacation (EXIT) and comes back (ENTRY). These events drive the employee's status and the leave-eligibility cycles.

## Access
- Feature key `exitReentry` (`full / add / edit / view`).
- Branch-scoped users can only create records for their branch's employees.

## Features
- **List (`/exit-reentry`):** paginated and filterable table of events.
- **Add/Edit (`/exit-reentry/new`, `/exit-reentry/[id]`):** Employee, Designation (optional), Date, Type (EXIT/ENTRY), Remarks.
- Delete.

## Business rules (side effects on the employee)

| Type | Employee update |
|---|---|
| EXIT | `statusId = 4` (Vacation), `lastExitDate = date` |
| ENTRY | `statusId = 1` (Active), `lastEntryDate = date` |

- Because of this, an EXIT **removes the employee from new timesheet days and payroll runs**, and an ENTRY puts them back.
- The leave-eligibility report builds its cycles from these records: ENTRY to the next EXIT. The current cycle starts at `lastEntryDate`.
- Editing an event applies the same status update again.

## Data
`ExitReentry`: `employeeId`, `designationId?`, `date @db.Date`, `type (EXIT|ENTRY)`, `remarks`.

## Code map
- Pages: `src/app/(admin)/exit-reentry/` (`page.tsx`, `[id]/page.tsx`)
- Service: `src/lib/db/services/exit-reentry/`

## Known issues / notes
- Deleting an event does not reverse the employee status change.
