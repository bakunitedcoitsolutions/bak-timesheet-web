# Employees

## Purpose
The master record for every worker: identity, contract and pay terms, documents, bank and GOSI details. Timesheets, payroll, loans, violations and reports all hang off this record.

## Access
- Feature key `employees` (`full / add / edit / view`).
- Branch-scoped users see and create employees only in their branch. On a new record, the branch is pre-filled with theirs.
- Delete is hidden for role 4. Edit is shown when the user has `edit`, or when the role is not 4.
- **Bulk Update** is limited to Admins and user id 24.

## Features

### 1. Employee list (`/employees`)
- Server-side paginated table (default 10 rows per page) with sorting.
- Global search by English or Arabic name, phone, or exact employee code.
- Status dropdown filter.
- Column filters: employee code, names, phone, ID card no., profession, nationality.
- Other filters: designation, payroll section, and **Zero Rate**, which finds fixed employees with salary 0 or hourly employees with hourly rate 0.
- Columns: #, Emp. Code (click to edit), Name En (with profile photo and a status dot: green = Active, orange = Vacation, red = status 7), Name Ar, Gender, ID No., Designation, Payroll Section, Profession, Hourly Rate, Salary, Branch, Sub Branch, Nationality, Contact No., Card Delivered?, ID Card (opens the card document through a signed URL), Actions.
- Actions: **New Employee**, **Bulk Update**, edit, delete (with a confirm dialog).

### 2. Add or edit employee (`/employees/new`, `/employees/[id]`): 5-step stepper
Each step saves on its own (`updateEmployeeStepN`). Step 1 creates the record.

| Step | Section | Fields |
|---|---|---|
| 1 | Basic info | Employee Code (unique, required), Full Name En/Ar, Birth Date, Mobile Number, Profile Picture |
| 2 | Contract details | Gender, Country, City (filtered by country), Employee Status, Branch, Sub Branch (only children of the selected branch), **Designation\***, **Payroll Section\***, Is Fixed?, Is Deductable?, Working Days, Salary, Hourly Rate, Breakfast Allowance (yes/no), Food, Mobile and Other Allowance, Joining Date, Contract Start/End Date, Contract Rem. Days (calculated), Contract End Reason, Contract Document |
| 3 | Identity | ID Card No., ID Card Expiry, ID Card Document, Profession, Nationality, Passport No., Passport Expiry, Passport Document |
| 4 | Bank and GOSI | Bank Name (from the bank constants list), Bank Code, IBAN, GOSI Salary, GOSI City |
| 5 | Bank card | Is Card Delivered?, Card Document |

Form behaviour in step 2:
- Turning on **Is Fixed** sets Hourly Rate to 0. Turning it off sets Salary to 0.
- When you leave the Salary field, the **hourly rate is derived**: `salary ÷ (workingDays or 30) ÷ (designation.hoursPerDay or 8)`, rounded to 2 decimals.
- Changing the country clears the city. Changing the branch clears a sub-branch that doesn't belong to it.

### 3. Bulk update (`/employees/bulk-update`)
- **Download Template:** pick columns (searchable checklist with example values) and get an Excel template.
- **Upload** a CSV or XLSX file. Headers are matched loosely (case and punctuation are ignored; `code`, `empcode` and `employeecode` map to the employee code).
- Rows are validated on the client before sending. Linked fields (country, city, branch, designation, status…) are resolved by name from global data, country and city are cross-checked, and phone numbers get a leading zero.
- The server updates **row by row**, each row in its own transaction, matched by employee code. A result report shows success, failed and skipped counts with a reason per row.

## Business rules
- Employee code must be unique (create and update).
- Designation and payroll section are required in step 2. All linked IDs are checked to exist.
- Dates are normalized to UTC date-only values.
- Every create, update or delete clears the `shared:employees` Redis cache.
- Changing `statusId` affects inclusion everywhere: only **status 1 (Active)** employees appear in new timesheet days, payroll runs and global dropdowns.
- Deleting an employee **cascades** to their timesheets, loans, challans, exit/re-entry records and payroll detail rows.

## Data
`Employee` (see the schema for all fields). Key pay fields: `isFixed`, `isDeductable`, `hourlyRate Decimal(10,2)`, `salary`, `workingDays`, `breakfastAllowance`, `foodAllowance`, `mobileAllowance`, `otherAllowance`. Document fields store **Supabase Storage paths** (bucket `employees`, avatars in the `avatars` folder) and are shown through signed URLs.

## Code map
- Pages: `src/app/(admin)/employees/` (`page.tsx`, `[id]/page.tsx`, `bulk-update/page.tsx` and `helpers.ts`, `components/`)
- Stepper: `src/components/custom/employee/step-1..5/` (each has `components/` and `hooks/use-stepN-logic.ts`)
- Service: `src/lib/db/services/employee/` (`employee.service.ts`, `bulk-update.service.ts`)
- File upload: `src/hooks/useFileUpload.ts`, `src/utils/helpers/file-upload-utils.ts`, `src/utils/constants/storage.ts`
- Bank list: `src/utils/constants/index.ts`

## Known issues / notes
- Bulk update has **no server-side branch check**. It relies on the page being limited to Admins and user 24.
- The user id 24 exception is hardcoded.
