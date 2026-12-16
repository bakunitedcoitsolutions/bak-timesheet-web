# Payroll

## Purpose
Turn a month of timesheets, allowances, loans and challans into one salary row per active employee. Staff can then review and adjust deductions and the card/cash split, recalculate as source data changes, and finally **post** the month to lock it.

## Access
- Feature key `payroll`. Branch-scoped users only see and refresh detail rows for their branch.
- Truck-house allowance columns and the allowance upload only appear for truck-house payroll sections.

## Lifecycle

```
            Run Payroll             Refresh / Repost            Post
 (none) ───────────────► Pending(1) ───────────────► Revision(4) ─────────► Posted(3)
                            │                           ▲  │                    │
                            └────────── Post ───────────┼──┼──────────────────► │
                                                        └──┘ Refresh/edits      │
                                                        ◄──────── Unpost ───────┘
```

`repostPayroll` (used by Refresh and Unpost on the list and by Refresh on the detail page) **always sets the summary to 4 (Revision)**, even when it was Pending.

| Status | Meaning | Source data editable? |
|---|---|---|
| 1 Pending | Generated and being reviewed | yes. Loan, challan and timesheet changes auto-refresh rows |
| 4 Revision | Unposted to correct something | yes, same as Pending |
| 3 Posted | Final | no. Timesheet and loan screens lock that month |
| 2 Done | Status of each **detail row** after posting | — |

Rules:
- **Only one payroll can be Pending or Revision at a time.** Run and repost are refused while another is active.
- **Each month/year can be run only once.**

## Features

### Payroll list (`/payroll`)
- Year filter and search. One row per month.
- Columns: Period, Salary, Breakfast Allow., Other Allow., Prev./Curr. Advance, Loan Deduction, Net Loan, Prev./Curr. Traffic, Traffic Ded., Net Traffic, Net Salary, Card Sal., Cash Sal., Status, Actions.
- **Run Payroll** dialog: Year, Month, and an optional **Exclusion Rule** (an "Allowance Not Available" record, e.g. Ramadan, that stops breakfast allowance on those dates).
- Row menu by status (Pending or Revision: Recalculate, Post, Refresh; Posted: Unpost):
  - **View**: opens the detail page.
  - **Recalculate**: re-sums the summary totals from the detail rows.
  - **Post**: confirm, then lock.
  - **Refresh**: rebuild the detail rows while keeping manual edits.
  - **Unpost**: repost, which moves the month back to Revision.

### Payroll detail (`/payroll/[id]`)
- Header: period title, **payroll section / designation** group dropdown, status row filter, search (press Enter), **Refresh** (rebuild the rows in the current filter), **Save** (batch-save edited rows). For truck-house sections there is also **Upload Truck House Allowances**.
- Table columns (frozen key columns, chronological order): Emp. Code, Name, Designation, ID Number, Work Days, Over Time, Total Hours, Hourly Rate, [Trip Allow., OT Allow. for truck house only], Brkfst. Allow., Other Allow., Total Allow., Total Salary, Prev. Adv., Curr. Adv., **Loan Ded.** (editable), Net Loan, Prev. Traff., Curr. Traff., **Traff. Ded.** (editable), Net Traff., Net Salary, **Card Salary / Cash Salary** (editable), **Remarks** (editable), **Salary Method** (payment method, editable), **Status** (editable), Actions (refresh one row).
- Editing a deduction recalculates the row's Net Salary and Net Loan/Traffic on the client (`[id]/utils.ts`, `hooks/useSavePayrollRow.ts`) before saving.
- Truck-house allowance upload: an Excel file with Employee Code, Trip Allowance, Overtime Allowance columns.

## Calculation (per active employee, per month)

```
dutyHours  = Σ (P1 hours + P2 hours)
otHours    = Σ (P1 OT + P2 OT)
totalHours = dutyHours + otHours
workDays   = round(min(dutyHours / designation.hoursPerDay, 31))

breakfast  = 10 × days where: employee.breakfastAllowance
                               AND not Friday
                               AND P1 hours == designation.hoursPerDay
                               AND date not in the selected BREAKFAST exclusion range
otherAlw   = food + mobile + other   (fixed monthly amounts from the employee)
totalAlw   = breakfast + otherAlw + tripAllowance + overtimeAllowance

base       = (isFixed AND NOT isDeductable) ? hourlyRate × hoursPerDay × 30
                                            : hourlyRate × totalHours
salary     = base + totalAlw                         ("Total Salary", gross)

prevLoan   = last month's netLoan        currLoan  = Σ LOAN − Σ RETURN (this month)
netLoan    = prevLoan + currLoan − loanDeduction
(the same for challans → netChallan)

netSalary  = salary − loanDeduction − challanDeduction
card/cash  = new row → all card
             existing card-only or cash-only → keep that channel
             both set → cash stays fixed, card = net − cash
```

- Fixed, deductible employees and all hourly employees are paid by hours worked. Fixed, non-deductible employees get a full 30-day salary regardless of hours.
- On a fresh run the deductions are 0, so `netLoan` = the full outstanding balance. Staff then enter how much to deduct.
- **Refresh, repost and per-row refresh keep** `loanDeduction`, `challanDeduction`, `tripAllowance`, `overtimeAllowance` and the card/cash split. They recompute everything else. Employees newly active since the run are added as new Pending rows.
- **Posting** recalculates the summary totals, sets the summary to 3 and sets every detail row to 2.
- Balances carry over through the previous month's detail rows. A missing previous month means the opening balance is treated as 0.

## Automatic refresh
`refreshPayrollForEmployeesIfActive(employeeIds, date)` runs after loan, challan and timesheet changes. If that month's payroll is Pending or Revision, it recalculates those employees' rows (`refreshPayrollDetailRow`).

## Data
- `PayrollSummary`: month, year, status, branch, and `total*` fields (salary, breakfast, other, prev/curr/deduction/net loan and challan, net payable, card, cash), remarks.
- `PayrollDetails`: one row per employee and month. It holds every calculated and editable field above, plus `paymentMethodId`, `payrollStatusId`, `allowanceNotAvailableId` and `isLocked`. It cascades on delete of the summary or employee.

## Code map
- Pages: `src/app/(admin)/payroll/` (`page.tsx`, `helpers.tsx`, `RunPayrollDialog.tsx`, `components/PayrollActions|Filters|Header|Table.tsx`), `[id]/` (`page.tsx`, `utils.ts`, `components/PayrollHeader|PayrollTableColumns|ActionButtons|StatusRowFilter.tsx`)
- Services: `src/lib/db/services/payroll-summary/`
  - `payroll-actions.service.ts`: `runPayroll`, `repostPayroll`, `postPayroll`, `recalculatePayrollSummary`, `refreshPayrollDetailRow`, `refreshPayrollForEmployeesIfActive`, `updateMonthlyPayrollValues`
  - `payroll-details.service.ts`: `getPayrollDetails`, `savePayrollDetailsBatch`, `getPayrollReport`
  - `payroll-summary.service.ts`: list by year, status by month/year
  - `payroll-allowance-bulk-upload*.ts`: truck-house allowance upload
  - `salary-slip.service.ts`, `mappers.ts`
- Helpers: `src/utils/helpers/payroll.ts` (`isTruckHouseSection`: section ids 6, 15, 21, 22)

## Known issues / notes
- Heavy `console.log` tracing on purpose, plus a debug block for employee code 20007.
- `getMonthDateRange` is duplicated in `payroll-actions.service.ts` and `salary-slip.service.ts`.
- `runPayroll` includes **all** active employees. Branch scoping applies only when viewing or refreshing.
