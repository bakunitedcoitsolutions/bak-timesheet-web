# Timesheet (Attendance Sheet)

## Purpose
Record, for each employee and day, which project(s) they worked on and how many regular and overtime hours. This is the main input to payroll, the site-wise cost report, the timesheet reports and leave eligibility.

## Access
- Feature key `timesheet` (`full / add / edit / view`).
- Branch-scoped users see only their branch's employees, and their uploads are restricted to their branch's employees and projects.
- Row locking (`app/(admin)/timesheet/helpers.tsx → isLocked`):
  - The selected month's payroll is **Posted** (status 3) → every row is locked for everyone.
  - Role 4 or 5 with `full` → editable.
  - Role 4 or 5 without `edit` → existing rows are locked.
  - Role 4 or 5 without `add` → empty (new) rows are locked.

## Features

### Attendance grid (`/timesheet`, title "ATTENDANCE SHEET")
- **Date picker:** one day at a time. The month's payroll status is fetched and shown, which drives locking.
- **Filters:** payroll section, designation, and a debounced search by name or code. Search ignores the section and designation filters.
- **Pagination:** 50 employees per page, server-side, ordered by employee code.
- **Rows:** all **active** employees, plus any non-active employee who already has a record on that date.
- **Columns:** #, Code, Emp. Name (with designation), Project 1, Hrs., O/T, Project 2, Hrs., O/T, Total Hrs., Remarks, Actions (save the row).
- **Update** button: saves all changed rows in one go. **Refresh** reloads the page data.
- **Bulk upload** ("Upload Timesheets"): Excel or CSV upload with a result report.

### Bulk upload file format
- Required columns: **Date**, **Employee Code**. Others: Project 1 ID, Project 1 Hours, Project 1 Overtime, Project 2 ID, Project 2 Hours, Project 2 Overtime, Description.
- Dates must be **`DD-MMM-YYYY`** (e.g. `20-Feb-2026`) and are parsed strictly as UTC.
- Per-row validation:
  - The employee exists and is **Active**.
  - For branch users, the employee belongs to their branch.
  - **Project 1 ID is required.** Each project must exist, be active and, for branch users, belong to their branch.
- An existing record **with hours** for that employee and date is **skipped** ("Timesheet already exists with hours"). An existing record with zero hours is overwritten.

## Business rules
- One `Timesheet` row per employee per date. `totalHours` is stored alongside the per-project fields.
- **Dates:** the server converts any input to the Asia/Riyadh calendar day stored as UTC midnight (`startOfDayUTC`, `getDayRange`). The client works with `YYYY-MM-DD` strings. Don't change this, because it fixed a "one-day-off" bug.
- Saving from the grid sets `isLocked: true` and `isManual: true` on the row.
- Saves run in batches of **50 rows per transaction** with a 20 s timeout.
- **Payroll side effect:** after a grid save or bulk upload, `refreshPayrollForEmployeesIfActive` recalculates the affected employees' payroll rows if that month's payroll is Pending or Revision.

## How hours are used downstream

| Consumer | Uses |
|---|---|
| Payroll | duty = P1 + P2 hours; OT = P1 OT + P2 OT; breakfast needs `project1Hours == designation.hoursPerDay` |
| Site-wise | per-project hours and OT; breakfast if the **daily total** ≥ designation hours |
| Leave eligibility | working day if the daily total (incl. OT) ≥ designation hours |

## Data
`Timesheet`: `employeeId`, `date @db.Date`, `project1Id/Hours/Overtime`, `project2Id/Hours/Overtime`, `totalHours`, `description`, `isLocked`, `isManual`. Deleting a project or employee **cascades** to its timesheets.

## Code map
- Page: `src/app/(admin)/timesheet/` (`page.tsx`, `helpers.tsx`, `components/TimesheetHeader|Actions|Table|Dialogs.tsx`)
- Service: `src/lib/db/services/timesheet/` (`getTimesheetPageData`, `saveTimesheetEntries`, `bulkUploadTimesheets`, `getMonthlyTimesheetReportData`, `getDailyTimesheetReportData`)
- Parsing: `src/lib/db/services/timesheet/bulk-upload-utils.ts`
