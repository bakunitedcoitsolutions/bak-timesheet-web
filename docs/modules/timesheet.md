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
- **Update** button: saves only the rows edited since they were loaded, in one all-or-nothing transaction. With no edits it shows "Nothing to save". **Refresh** reloads the page data.
- **Row save** (save icon or Enter in Remarks): the icon is disabled with a spinner while that row saves, and repeated clicks or Enter presses are ignored.
- Unsaved edits in other rows are kept when the table reloads after a save.
- **Bulk upload** ("Upload Timesheets"): Excel or CSV upload with a result report.

### Bulk upload file format
- Required columns: **Date**, **Employee Code**. Others: Project 1 ID, Project 1 Hours, Project 1 Overtime, Project 2 ID, Project 2 Hours, Project 2 Overtime, Description.
- Dates must be **`DD-MMM-YYYY`** (e.g. `20-Feb-2026`) and are parsed strictly as UTC.
- Per-row validation:
  - The employee exists and is **Active**.
  - For branch users, the employee belongs to their branch.
  - **Project 1 ID is required.** Each project must exist, be active and, for branch users, belong to their branch.
  - The same hours rules as the grid (Project 2 required when its hours are entered, max total hours).
- An existing record **with hours** for that employee and date is **skipped** ("Timesheet already exists with hours"). An existing record with zero hours is overwritten.

## Business rules
- One `Timesheet` row per employee per date. `totalHours` is stored alongside the per-project fields and is calculated on the server.
- **No duplicates:** saves find the existing row by **(employeeId, date)**, never by the `timesheetId` the page sends. The check and the write run inside a transaction holding a Postgres advisory lock on (employeeId, day), so double-clicks, retries, two users or an upload running at the same time update one row instead of inserting two. If an old duplicate still exists, the **newest** row (highest id) is the one shown and updated. The database also enforces it: a partial unique index on `(employeeId, date)` for dates from **2026-11-01** rejects any second row (shown to users as "Attendance already exists for this employee on this date…"). Older months aren't covered yet (see [gap.md](../gap.md) D6).
- **Hours rules** (`getTimesheetRowError` in `timesheet.schemas.ts`, enforced on the page and the server):
  - A project is required when that project's hours or overtime are entered.
  - Total hours may not exceed **(days in that month) × the designation's hours per day**: 31, 30, or 28/29 for February (leap years handled). If the designation has no hours per day, 24 is used. This allows whole-month entries, e.g. 300 hours on the 30th for fixed employees.
  - Above **24 hours** on one date the page asks for confirmation ("monthly total or accumulated overtime?"). Users legitimately enter monthly totals and accumulated OT on one date.
- **Dates:** the server converts any input to the Asia/Riyadh calendar day stored as UTC midnight (`startOfDayUTC`, `getDayRange`). The client works with `YYYY-MM-DD` strings. Don't change this, because it fixed a "one-day-off" bug.
- Saving from the grid sets `isLocked: true` and `isManual: true` on the row.
- A grid save is a single transaction (60 s timeout): either every row is saved or none is.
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
