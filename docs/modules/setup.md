# Setup (Master Data)

## Purpose
Maintain the reference lists used across the app: locations, branches, job designations, statuses, payroll sections, payment methods and allowance exclusion periods.

## Access
**Admin only** (roleId 1), enforced by `src/proxy.ts`. `/setup` shows a tile menu of the screens below.

## Common behaviour
Every screen is a paginated, searchable list (`/setup/<x>`) with a create/edit form (`/setup/<x>/new`, `/setup/<x>/[id]`) and delete. Records have Name (En), Arabic Name and Status (active). Changes clear the matching `shared:*` Redis key, so dropdowns refresh.

## Screens

| Screen | Route | Extra fields | Rules / notes |
|---|---|---|---|
| Countries | `/setup/countries` | — | Used for employee country and nationality |
| Cities | `/setup/cities` | Country | Unique name; the country must exist. The employee form filters cities by country |
| Branches | `/setup/branches` | Branch Type (main/sub), Parent Branch | Unique name. **Cannot delete** while users, employees or projects are assigned. Sub-branches (`parentBranchId`) are used for `Employee.subBranchId` |
| GOSI Cities | `/setup/gosi-cities` | — | Employee step 4 |
| Designation | `/setup/designation` | **Hours per day**, Display Order, Color | Unique name. `hoursPerDay` drives work days, breakfast eligibility, the hourly-rate derivation and leave eligibility. **Cannot delete** while employees or exit/re-entry records use it |
| Employee Statuses | `/setup/employee-statuses` | — | Code depends on id **1 = Active** and **4 = Vacation**. Don't renumber them |
| Payroll Sections | `/setup/payroll-sections` | Branch, Display Order | Unique name. **Cannot delete** while employees are assigned. Truck-house sections (ids 6, 15, 21, 22) have delete disabled. Display order sorts report groups |
| Payment Methods | `/setup/payment-methods` | — | The "Salary Method" on payroll rows and the payroll-report filter |
| Allowance Not Allowed | `/setup/allowance-not-available` | Allowance Type (BREAKFAST/FOOD/MOBILE/OTHER), Start date, End date, Description | Start ≤ end. Chosen as the "Exclusion Rule" when running payroll. Only **BREAKFAST** is applied by the payroll engine today |
| User Roles | `/setup/user-roles` | Description | Read-only list of the 5 roles. Ids are hardcoded throughout the code |

## Code map
- Pages: `src/app/(admin)/setup/<screen>/page.tsx` and `[id]/page.tsx`, plus the menu at `src/app/(admin)/setup/page.tsx` (items in `utils/user.utility.ts`)
- Services: `src/lib/db/services/{country,city,branch,gosi-city,designation,employee-status,payroll-section,payment-method,allowance-not-available,user-role}/`

## Known issues / notes
- **`/setup/banks` is an orphan page.** It isn't in the setup menu and it reads and writes the **Countries** table (it uses the country hooks). Bank names actually come from a constant list in `src/utils/constants/index.ts`.
- The FOOD, MOBILE and OTHER allowance types can be configured but are not applied by the payroll calculation.
