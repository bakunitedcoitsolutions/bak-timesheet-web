# BAK Timesheet: Module Documentation

Feature-level documentation for each module of the app. For agent working rules see [../AGENTS.md](../AGENTS.md). For system design see [../ARCHITECTURE.md](../ARCHITECTURE.md).

| Module | Route(s) | Doc |
|---|---|---|
| Authentication & access control | `/login`, all routes | [modules/auth-and-access.md](modules/auth-and-access.md) |
| Dashboard | `/` | [modules/dashboard.md](modules/dashboard.md) |
| Employees | `/employees`, `/employees/[id]`, `/employees/bulk-update` | [modules/employees.md](modules/employees.md) |
| Timesheet (Attendance Sheet) | `/timesheet` | [modules/timesheet.md](modules/timesheet.md) |
| Projects (Sites) | `/projects`, `/projects/[id]` | [modules/projects.md](modules/projects.md) |
| Loans (Advances) | `/loans`, `/loans/[id]` | [modules/loans.md](modules/loans.md) |
| Traffic Violations (Challans) | `/violations`, `/violations/[id]` | [modules/traffic-violations.md](modules/traffic-violations.md) |
| Exit & Re-entry | `/exit-reentry`, `/exit-reentry/[id]` | [modules/exit-reentry.md](modules/exit-reentry.md) |
| Payroll | `/payroll`, `/payroll/[id]` | [modules/payroll.md](modules/payroll.md) |
| Ledger | `/ledger` | [modules/ledger.md](modules/ledger.md) |
| Users & privileges | `/users`, `/users/[id]` | [modules/users-and-privileges.md](modules/users-and-privileges.md) |
| Setup (master data) | `/setup/*` | [modules/setup.md](modules/setup.md) |
| Reports | `/reports/*` | [modules/reports.md](modules/reports.md) |

**Gap analysis:** known security holes, bugs, missing features and tech debt, with severity and suggested fixes: [gap.md](gap.md).

## Each doc follows the same outline

1. **Purpose**: what the module is for in the business.
2. **Access**: who can open it and what each permission allows.
3. **Features**: what a user can do on each screen.
4. **Business rules**: validations, calculations and side effects.
5. **Data**: tables and important fields.
6. **Code map**: where the code lives.
7. **Known issues / notes**: quirks found while documenting.

## Shared glossary

| Term | Meaning |
|---|---|
| Employee code | Unique numeric staff number (`Employee.employeeCode`). Used everywhere for search and bulk files. |
| Designation | Job title. `hoursPerDay` defines a full working day for that job. |
| Payroll section | Payroll grouping of employees (e.g. Truck House). It drives report grouping and truck-house allowances. |
| Project / site | A work location that hours are booked against. |
| Advance / loan | Money given to an employee and recovered from salary. |
| Challan / violation | Traffic fine paid by the company and recovered from the employee. |
| Allowance Not Available | A date range (e.g. Ramadan) during which an allowance type is not paid. |
| Posted | A payroll month that is final (summary status 3). Its source data is locked. |
| Branch-scoped user | Role 3 (Branch Manager) or 5 (Branch User). Sees only their branch's data. |
| Restricted user | Role 4 or 5 without `full` on a feature. Must enter employee codes to run most reports. |

## Status IDs used in code

| Table | id | Meaning |
|---|---|---|
| EmployeeStatus | 1 | Active. Included in timesheets, payroll and global data. |
| EmployeeStatus | 4 | Vacation. Set automatically by an EXIT record. |
| EmployeeStatus | 7 | Shown with a red dot on the profile picture. The name was not confirmed from code; check the DB. |
| PayrollStatus | 1 | Pending |
| PayrollStatus | 2 | Done (detail rows after posting) |
| PayrollStatus | 3 | Posted |
| PayrollStatus | 4 | Revision |
| UserRole | 1–5 | Admin, Manager, Branch Manager, Access-Enabled User, Branch User |
