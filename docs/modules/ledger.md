# Ledger

## Purpose
A running statement per employee of everything owed and paid since 1 Jan 2026: loans, traffic fines, salaries and the deductions taken from salary. It answers "what is this employee's balance and how did it get there?".

## Access
- Feature key `ledger` (`full`).
- Branch-scoped users can only look up employees in their branch ("Access Denied: The requested employee belongs to another branch.").

## Features (`/ledger`)
- **Search by employee code.**
- **Employee info card:** code, names, designation, ID card no.
- **Ledger table:** date, description, debit/credit columns and running balance, with print support (`utils/helpers/print-ledger-report.ts`).

## Business rules
- **Start date is fixed at 2026-01-01** (`targetYear = 2026` is hardcoded).
- **Opening balance** = January 2026 payroll row's `previousLoan + previousChallan`. If there is no January row, it is 0.
- Entries:

| Source | Description | Side |
|---|---|---|
| Loan (LOAN) | "Loan (remarks)" | Debit |
| Loan (RETURN) | "Loan (remarks)" | Credit |
| Challan (CHALLAN) | "Violation (description)" / "Traffic Violation" | Credit (as coded) |
| Challan (RETURN) | same | Debit (as coded) |
| Posted payroll | "Salary (Mon-YY)", amount = `netSalaryPayable` | Credit |
| Payroll loan deduction | "Deduction From Salary (Mon-YY) (Loan)" | Credit |
| Payroll challan deduction | "Deduction From Salary (Mon-YY) (Violation)" | Debit (as coded) |

- Only **Posted** payroll months (summary status 3) are included. Payroll entries are dated the last day of the month and ordered salary, then loan deduction, then challan deduction.

## Code map
- Page: `src/app/(admin)/ledger/` (`page.tsx`, `helpers.tsx`, `components/LedgerHeader|Search|EmployeeInfo|Table.tsx`)
- Service: `src/lib/db/services/ledger/ledger.service.ts` (`getLedgerByEmployeeCode`)

## Known issues / notes
- The `Ledger` table was dropped (migration `remove_ledger_table`). The ledger is computed on the fly.
- Challan debit/credit sides are the reverse of loans in code. Confirm this with the business before changing it.
- The year is hardcoded, so the opening balance will need rework for a new year.
