# Traffic Violations (Challans)

## Purpose
Record traffic fines (CHALLAN) the company pays on an employee's behalf, and repayments (RETURN). The balance carries into payroll and is recovered through "Traffic Deduction". This module mirrors [Loans](loans.md).

## Access
- Feature key `trafficViolations` (`full / add / edit / view`).
- Branch scoping, URL guarding and locking work as in Loans: locked when the month is Posted, and roles 4 and 5 have no delete action.

## Features
- **List (`/violations`):** month picker, search, paginated table (Date, Employee, Type, Amount, Description, Actions).
- **Add/Edit (`/violations/new`, `/violations/[id]`):** Employee, Date, Type (CHALLAN/RETURN), Amount, Description.
- **Bulk upload** ("Upload Violations"): Employee Code, Date (`DD-MMM-YYYY`), Type, Amount, Description (aliases: Remarks, Note).
- **Export:** CSV or Excel for the selected month (`traffic-challan-export-utils.ts`). The month range is computed so the previous month's last day is not included.

## Business rules
- Same payroll side effect as loans (`refreshPayrollForEmployeesIfActive`).
- In payroll: `currentChallan = Σ CHALLAN − Σ RETURN`; `netChallan = previousChallan + currentChallan − challanDeduction`.

## Data
`TrafficChallan`: `employeeId`, `date @db.Date`, `type (CHALLAN|RETURN)`, `amount Int`, `description`.

## Code map
- Pages: `src/app/(admin)/violations/` (`page.tsx`, `helpers.tsx`, `components/`, `[id]/`)
- Service: `src/lib/db/services/traffic-challan/`
