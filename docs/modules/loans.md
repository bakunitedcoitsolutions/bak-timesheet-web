# Loans (Advances)

## Purpose
Track cash advances given to employees (LOAN) and repayments outside payroll (RETURN). Balances carry into payroll, where they are recovered through the "Loan Deduction" column.

## Access
- Feature key `loans` (`full / add / edit / view`).
- Branch-scoped users see and create loans only for employees in their branch. The employee dropdown is filtered, and opening another branch's loan by URL redirects with "Access Denied".
- Roles 4 and 5 never get the delete action.
- Rows are **locked** when the selected month's payroll is Posted. Role 4 or 5 without `edit` also sees them locked, unless they have `full`.

## Features
- **List (`/loans`):** month picker (shows that month's loans), search (remarks, employee name, or code), paginated table.
  - Columns: #, Date, Employee, Type (LOAN/RETURN), Amount, Remarks, Actions.
- **Add/Edit (`/loans/new`, `/loans/[id]`):** Employee, Date, Type, Amount (> 0), Remarks.
- **Bulk upload** ("Upload Loans", Excel or CSV):
  - Columns: Employee Code (aliases: Code, Emp Code…), Date (`DD-MMM-YYYY`), Type (`LOAN`/`RETURN`), Amount, Remarks (aliases: Description, Note).
  - Each row is validated: the employee must exist and, for branch users, belong to their branch.
- **Export:** CSV or Excel in the **"Labour Advance"** format ("Advances (Loans) – MMM-YYYY"). Columns: Sr. #, Date, Code, Employee, Designation, Loan Amount (RETURN shown negative), Remarks.

## Business rules
- Amount is a positive integer. The direction comes from `type`.
- **Payroll side effect:** create, update, delete and bulk upload call `refreshPayrollForEmployeesIfActive(employeeIds, date)`. If that month's payroll is Pending or Revision, the employee's payroll row is recalculated immediately.
- In payroll: `currentLoan = Σ LOAN − Σ RETURN` for the month; `previousLoan` = last month's `netLoan`; `netLoan = previous + current − loanDeduction`.
- In the ledger: LOAN is a debit to the employee and RETURN is a credit.

## Data
`Loan`: `employeeId`, `date @db.Date`, `type LoanType(LOAN|RETURN)`, `amount Int`, `remarks`.

## Code map
- Pages: `src/app/(admin)/loans/` (`page.tsx`, `helpers.tsx`, `components/LoansHeader|Filters|Table.tsx`, `[id]/page.tsx`, `[id]/components/LoanForm|LoanFormActions.tsx`)
- Service: `src/lib/db/services/loan/` (`loan.service.ts`, `bulk-upload-utils.ts`, `loan-export-utils.ts`)
