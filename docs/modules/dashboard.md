# Dashboard

## Purpose
The landing page after login: headline numbers, workforce mix, yearly salary spend and per-project cost for management. Restricted users get quick links to their allowed features instead.

## Access
Every logged-in user. The content depends on the role:
- **Roles 1, 2 and 3:** `NormalDashboard`
- **Roles 4 and 5:** `AccessEnabledDashboard`

## Features

### Normal dashboard
1. **Stats grid**
   - **Active Projects:** projects with `isActive`.
   - **Active Users:** users with `isActive`.
   - **Active Loans:** LOAN records whose month has **no posted payroll** yet.
   - **Active Violations:** CHALLAN records whose month has no posted payroll.
2. **Employee breakdown** (active employees, optionally per branch)
   - Labour: `isFixed = false`
   - Salaried: `isFixed = true, isDeductable = false`
   - Salaried Deductable: `isFixed = true, isDeductable = true`
3. **Financial overview chart:** monthly salary expense for the selected year, card plus cash salary from `PayrollSummary`.
4. **Expenses table:** per-project cost for a selected month, taken from the **Site-Wise report** service. It has a branch filter ("All Branches") and a status filter group.

### Access-enabled dashboard
A tile grid of `menuItems` filtered by `canAccess(feature)`, linking to each permitted module.

## Business rules
- Loan and violation counts exclude months that are already posted. The check is by month and year only, not by branch.
- Branch-scoped users get counts filtered by their branch where a `branchId` is passed.

## Code map
- Page: `src/app/(admin)/page.tsx`
- Components: `src/components/custom/home/*` (`stats-grid`, `employees-breakdown`, `financial-overview`, `chart-section`, `expenses-table`, `expenses-filter`, `status-filter-group`, `access-enabled-dashboard`)
- Service: `src/lib/db/services/dashboard/` (`getDashboardStats`, `getEmployeeBreakdown`, `getFinancialOverview`)

## Known issues / notes
- `expenses-table.tsx` still imports the `ProjectExpense` type from `utils/dummy`.
- Dates in the loan and challan filter use `getMonth()` and `getFullYear()`, which follow the server's local timezone.
