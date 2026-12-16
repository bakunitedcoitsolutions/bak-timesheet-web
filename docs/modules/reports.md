# Reports

## Purpose
Printable and exportable views over timesheets, payroll and employee data for management, accounts and site supervisors.

## Access
- Feature key `reports`. For roles 4 and 5, each report must also be enabled individually (`privileges.reports.items[].enabled`). Otherwise the proxy redirects to `/reports`.
- **Restricted users** (role 4 or 5 without `reports.full`) must enter **at least one employee code** before the Payroll, Salary Slips, Monthly Timesheet, Daily Timesheet and Employee Cards reports will run. The field shows `*` and a toast explains the rule.
- Branch-scoped users get data for their branch only.

`/reports` shows a tile menu of the reports below (`reportOptions` in `utils/user.utility.ts`).

---

## Site Wise Report (`/reports/site-wise`)
**Purpose:** spread each employee's monthly payroll cost across the projects (sites) they worked on.
- **Filters:** month, projects (multi-select, default "All Projects"), employee codes, and a **Summarized / Detailed** toggle.
- **Requires a payroll for the month.** Otherwise it shows "No payroll found for <Month>".
- **Detailed view:** one row per employee × project. Columns: Emp. Code, Employee Name, Project Name, Month, Hourly Rate, Project Hours, Project OT, Total Hours, Salary (before allowances), Brf. Alw., Other Alw., Total Alw., Total Salary. Exports group rows by project.
- **Summarized view:** one row per project with totals.
- **Rules:** rates and allowance shares use the employee's **true monthly total hours** (all projects), even when filtering by project. Other allowances are split by hours. Breakfast (10) is given per day when the **daily total** reaches designation hours, credited to the first project of that day. Trip and OT allowances come from `PayrollDetails`. Mismatches between timesheet and payroll hours are logged. **Totals must reconcile with the Payroll Report.**
- **Output:** Print, CSV, Excel (`export-site-wise-report.ts`, `print-site-wise-report.ts`).
- **Code:** `reports/site-wise/` (`detailed-table.tsx`, `summarized-table.tsx`, `filter-section.tsx`); service `lib/db/services/site-wise/`.

## Payroll Report (`/reports/payroll`)
**Purpose:** a printable payroll sheet for a month, grouped by payroll section.
- **Filters:** month, payroll sections, payment methods, employee codes.
- **Columns:** #, Code, Full Name, Designation, ID No, Work Days, Project Hours, Over Time, Total Hours, Hourly Rate, Base Salary, Brf. Alw., Alw., Trip Alw., OT Alw., Total Alw., Total Salary, Prev./Curr. Adv., Loan Ded., Net Loan, Prev./Curr. Traff., Traff. Ded., Net Traff., Net Salary, Card Salary, Cash Salary, Remarks. Groups are ordered by the section's `displayOrderKey` ("Unassigned" last), with section subtotals and a grand total.
- **Output:** Print, CSV, Excel (`export-payroll-report.ts`, `print-payroll-report.ts`).
- **Code:** `reports/payroll/` (`utils/payroll-report.utils.ts` keeps the `NUMERIC_KEYS` used for totals); service `payroll-details.service.ts → getPayrollReport`.

## Salary Slips (`/reports/salary-slips`)
**Purpose:** a printable salary slip per employee for a month.
- **Filters:** month (required), section/designation, payment method, employee codes.
- **Data source:** if **every** selected employee has a saved `PayrollDetails` row for that month, those rows are used. Otherwise the slip is **calculated live** with the same formulas as payroll, which gives a preview before payroll is run.
- **Output:** a grid of `components/reports/salary-slip.tsx` cards. Print through react-to-print.
- **Code:** `reports/salary-slips/`; service `payroll-summary/salary-slip.service.ts`.

## Daily Timesheet (`/reports/daily-timesheet`)
**Purpose:** everyone's hours on one date.
- **Filters:** date, project, section/designation, employee codes (comma-separated input allowed).
- **Columns:** #, Code, Employee Name, Project 1, Hrs, OT, Project 2, Hrs, OT, Total, Remarks.
- **Dates** are passed as `YYYY-MM-DD` strings to avoid timezone shifts.
- **Output:** Print (`print-daily-timesheet.ts`).
- **Code:** `reports/daily-timesheet/`; service `timesheet.service.ts → getDailyTimesheetReportData`.

## Monthly Timesheet (`/reports/monthly-timesheet`)
**Purpose:** a day-by-day attendance card per employee for a month.
- **Filters:** month, project, section/designation, employee codes.
- **Layout:** one block per employee with rows per date (Date, Project 1, Hrs, OT, Project 2, Hrs, OT, Total, Remarks) and per-employee totals. The report's signature styling uses row grouping and a vertical accent.
- **Output:** "See Print View" modal and Print (`print-timesheet.ts`).
- **Code:** `reports/monthly-timesheet/` (`utils/monthly-timesheet.utils.ts`, `components/print-view-modal.tsx`); service `getMonthlyTimesheetReportData`.

## Employees Report (`/reports/employees`)
**Purpose:** a configurable employee master listing.
- **Filters:** status, section/designation, employee codes, and **Select Columns** (choose which of ~45 columns to show and export).
- **Columns available:** every employee field, from personal, contract and pay details through allowances, documents, bank, GOSI, card delivery, and contract remaining days.
- Pagination at the top.
- **Output:** Print, CSV, Excel (`export-employees-report.ts`).
- **Code:** `reports/employees/` (`utils/employees-report.utils.ts`).

## Employee Cards (`/reports/employee-cards`)
**Purpose:** print ID-style cards for employees.
- **Filters:** section/designation, employee codes.
- **Card content** (`components/custom/EmployeeCard.tsx`): employee code, name, designation (defaults to "EMPLOYEE"), ID card number, photo.
- **Output:** Print, with print-specific layout fixes.
- **Code:** `reports/employee-cards/`.

## Employee Leave Statement (`/reports/employee-leave-statement`)
**Purpose:** check whether an employee has earned vacation.
- **Input:** one employee code.
- **Cycles:** built from Exit/Re-entry history (ENTRY → EXIT). The current cycle starts at `lastEntryDate`, then the latest ENTRY, then `joiningDate`, then `2026-01-01`.
- **Working day:** daily total hours (P1 + OT + P2 + OT) ≥ designation `hoursPerDay`.
- **Eligibility** (latest cycle only):
  - Status **Vacation** → "Employee has already gone on vacation on <date>".
  - Any other non-Active status → not eligible.
  - Active and ≥ **624** working days → eligible, showing the extra days.
  - Active and fewer → not eligible, showing the remaining days.
- **Output:** summary card, monthly working-days table per cycle, Print (`print-leave-eligibility-report.ts`).
- **Code:** `reports/employee-leave-statement/`; service `lib/db/services/leave-eligibility/`.

## Master Payroll (`/reports/master-payroll`)
**Not implemented.** The page renders only a placeholder ("Master Payroll Report").
