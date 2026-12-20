# Architecture

How BAK Timesheet is put together. Working rules for agents are in [AGENTS.md](../AGENTS.md).

## 1. System overview

```
 Browser (React 19 + PrimeReact)
   │  useQuery / useMutation  (zsa-react-query + TanStack Query)
   ▼
 Server Actions ("use server", zsa serverAction + Zod input)
   │  getServerAccessContext()  → branch scoping
   │  cache.delete(CACHE_KEYS…) → Redis invalidation
   ▼
 Services (*.service.ts, server-only business logic)
   │  getCurrentUser() → createdBy / updatedBy
   ▼
 Prisma 7 (adapter-pg, pg Pool max 20) ──► PostgreSQL (self-hosted Supabase on VPS)
 ioredis ───────────────────────────────► Redis (global-data cache, user-active flags)

 src/proxy.ts (Next 16 middleware) runs before every page: auth redirect and route privileges
```

- **No REST/API layer** for app data. The only route handlers are NextAuth (`api/auth/[...nextauth]`) and a debug endpoint. All reads and writes go through Server Actions.
- **Hosting:** a single Next.js server built with Nixpacks, on a VPS that also runs self-hosted Supabase (Postgres) and Redis in Docker. For local development, `scripts/connect-vps.sh` opens SSH tunnels to the **production** Postgres and Redis containers (`npm run connect`, which requires typing `SA`). A separate DEV database (`dev-supabase-bak-timesheet`) runs on the same VPS; `npm run db:sync-dev` (`scripts/sync-dev-db.sh`) replaces its app data (the `public` schema) with a copy of production. Supabase Storage files are not copied. Locally, `npm run connect:dev` tunnels to DEV on ports 5433/6380 and `npm run env:dev` / `env:prod` switch `.env` between `.env.dev` and `.env.prod`. The script stores the Coolify container names and looks up their current IPs over SSH each time, because Docker IPs change when containers restart. Backups use `pg_dump` (`scripts/backup.sh`), and `scripts/restore.sh` describes the restore steps.
- **Supabase** provides Postgres (accessed through Prisma) and **Storage**. Employee files (profile photos, ID card, passport, contract and bank card documents) are uploaded from the browser with the `supabase` JS client (`lib/db/supabase.ts`, `utils/helpers/file-upload-utils.ts`, `hooks/useFileUpload.ts`) to the bucket `employees` (avatars in the `avatars` folder). The DB stores only the storage path. Files are shown through signed URLs.

## 2. Request lifecycle

### 2.1 Authentication

- `lib/auth/config.ts`: Credentials provider looks up the user by email (with `userRole`, `branch` and `privileges`), rejects inactive users, and compares the bcrypt password.
- JWT strategy, 30-day max age. The token and session carry `id`, `name`, `role` (role access string), `roleId`, `branchId` and `privileges` (the JSON from `UserPrivilege`).
- `lib/auth/auth.config.ts` is the edge-safe config used by `proxy.ts`. On every JWT callback it calls `getUserActiveStatus(userId)`. That check hits Redis key `user:active:<id>` (24 h TTL) and falls back to the DB. Deactivating a user (`deactivateUser`) updates the cache immediately and sets `session:invalid:<id>`, so access is revoked on the next request.
- **Privileges are captured at login.** Changing a user's privileges takes effect when they log in again.

### 2.2 Authorization (three layers)

| Layer | Where | What |
|---|---|---|
| Route | `src/proxy.ts` | Redirects users without a session to `/login?callbackUrl=…`. `/setup` and `/users` are Admin-only (roleId 1). For roleId 4 and 5, maps the path to a feature via `ROUTE_FEATURE_MAP` and requires `view` or `full`; `/reports/<id>` also requires `privileges.reports.items[{reportId, enabled}]`. |
| Server | `getServerAccessContext()` in actions and services | `isBranchScoped = roleId ∈ {3 Branch Manager, 5 Branch User}`. Scoped users have `branchId` forced to their own on writes and get filtered reads (directly or through `employee.branchId`). Bulk uploads validate each row's employee branch. |
| UI | `<Access>` / `useAccess()` (`components/common/access`) | Hides or disables actions per `full/add/edit/view`. Also guards edit pages against URL tampering: it redirects with an "Access Denied" toast. |

The privilege shape is `UserPrivileges` in `utils/user.utility.ts`. Features: `employees, timesheet, projects, loans, trafficViolations, exitReentry, payroll, ledger, usersManagement, reports (with items and filters), setup, dashboard`. The editable matrix lives in `utils/constants/permissions.ts` (`FEATURES_CONFIG`).

### 2.3 Data access pattern

```
schemas.ts (Zod, client-safe) ─┬─► requests.ts (client hooks, queryKey, invalidation)
                               └─► actions.ts  (server; validates, scopes, invalidates Redis)
                                        └─► service.ts (Prisma, rules, audit fields)
```

- `lib/zsa/zsa-action.ts` reduces any thrown error (Error, Prisma error, string) to a message string for the UI.
- Query keys are plain arrays such as `["projects", input]` and `["project", id]`. Mutations invalidate the list keys in `onSuccess`.

### 2.4 Global data and caching

- `lib/db/services/shared/actions.ts` exposes cached reference lists: active employees, designations, projects, payroll sections, payroll statuses, user roles, privileges, branches, cities, countries, GOSI cities, employee statuses and payment methods. Keys are in `CACHE_KEYS` and the TTL is 1 day.
- `context/GlobalDataContext.tsx` loads them once for the `(admin)` layout and filters branch-owned lists (for example payroll sections) by the user's branch when the role is branch-scoped. Pages read from `useGlobalData()`.
- Actions that mutate this data delete the Redis key and re-warm it.

## 3. Data model (prisma/schema.prisma)

All tables have `id Int autoincrement`, `createdAt`, `updatedAt`, and nullable `createdBy` / `updatedBy` FKs to `User`.

```
Branch ─┬─< User (branchId; required for roles 3 and 5)
        ├─< Branch (parentBranchId: sub-branches)
        ├─< Employee (branchId, subBranchId)
        ├─< Project, PayrollSection (branchId default 1)
        └─< PayrollSummary, PayrollDetails

UserRole ─< User ─1:1─ UserPrivilege (privileges Json)

Employee ─┬─< Timesheet      (date @db.Date; project1/2 Id + Hours + Overtime; isLocked, isManual)
          ├─< Loan           (type LOAN | RETURN, amount Int)
          ├─< TrafficChallan (type CHALLAN | RETURN, amount Int)
          ├─< ExitReentry    (type EXIT | ENTRY)
          └─< PayrollDetails
Employee >─ Designation (hoursPerDay, displayOrderKey), EmployeeStatus, PayrollSection,
            Country (country and nationality), City, GosiCity

PayrollSummary (month, year, status, totals…) ─< PayrollDetails (one row per employee)
PayrollStatus, PaymentMethod, AllowanceNotAvailable (date range + AllowanceType)
```

Employee fields are grouped by the 5-step form (`components/custom/employee/step-1..5`):
1. identity: code (unique Int), names, DOB, phone, photo
2. employment: branch, sub-branch, designation, payroll section, status, `isFixed`, `isDeductable`, `hourlyRate`, salary, allowance flags and amounts, contract and joining dates
3. documents: ID card, passport, profession, nationality, last exit and entry
4. bank: bank name and code, IBAN, GOSI salary and city
5. card delivery

## 4. Feature modules

| Route | Purpose | Service(s) |
|---|---|---|
| `/` | Dashboard (charts) | `dashboard` |
| `/employees` | CRUD (5-step form), bulk upload, bulk update via CSV/XLSX | `employee`, `employee/bulk-update.service.ts` |
| `/timesheet` | Daily attendance grid for one date: paginated employees × project1/2 hours and OT, batch save, bulk upload. Shows the month's payroll status and locks the grid when posted. | `timesheet` |
| `/projects` | Sites, branch-owned | `project` |
| `/loans` | Advances (LOAN or RETURN), bulk upload, Excel/CSV export | `loan` |
| `/violations` | Traffic challans | `traffic-challan` |
| `/exit-reentry` | Exit and entry events | `exit-reentry` |
| `/payroll`, `/payroll/[id]` | Run, repost, post and recalculate payroll. Edit detail rows (deductions, card/cash, remarks, trip/OT allowance) with batch save. Bulk-upload allowances for truck-house sections. | `payroll-summary/*` |
| `/ledger` | Per-employee ledger | `ledger` |
| `/users` | Users, roles and privileges matrix (Admin only) | `user`, `user-role` |
| `/setup/*` | Master data: branches, cities, countries, GOSI cities, designations, employee statuses, payment methods, payroll sections, allowance-not-available, user roles | one service each |
| `/reports/*` | `site-wise`, `payroll`, `salary-slips`, `daily-timesheet`, `monthly-timesheet`, `master-payroll`, `employee-cards`, `employees`, `employee-leave-statement` | `site-wise`, `payroll-summary`, `timesheet`, `employee`, `leave-eligibility` |

Detailed per-module feature docs: [README.md](README.md).

Reports render with PrimeReact tables and export through `utils/helpers/export-*.ts` (xlsx/CSV) and `print-*.ts` (print HTML / jsPDF).

## 5. Payroll engine

Code: `lib/db/services/payroll-summary/payroll-actions.service.ts`.

### 5.1 Lifecycle

```
runPayroll(month, year, allowanceNotAvailableId?)
  ├─ reject if any PayrollSummary has status 1 (Pending) or 4 (Revision)
  ├─ reject if month/year already exists
  ├─ create PayrollSummary (status 1, zero totals)
  └─ calculateAndSavePayroll → createMany PayrollDetails and update summary totals

Pending/Revision ──(loan/challan/timesheet change)──► refreshPayrollForEmployeesIfActive → refreshPayrollDetailRow
                 ──(user edits rows)────────────────► savePayrollDetailsBatch / recalculatePayrollSummary
any status ─repostPayroll (Refresh / Unpost)─► rebuild rows (optionally by designation/section), keep manual
                                              fields, add newly active employees, summary → 4 (Revision)
postPayroll(id) ─► recalculate with summary status 3 (Posted); all detail rows → status 2 (Done)
```

Status ids: `1` Pending, `2` Done, `3` Posted, `4` Revision. A Posted month locks timesheet and loan edits in the UI.

### 5.2 Per-employee calculation (active employees only, `statusId = 1`)

For the month range (UTC month bounds):

```
dutyHours   = Σ (project1Hours + project2Hours)
otHours     = Σ (project1Overtime + project2Overtime)
totalHours  = dutyHours + otHours
workDays    = round(min(dutyHours / designation.hoursPerDay, 31))

breakfast   = 10 × count(days where employee.breakfastAllowance
                          AND day ≠ Friday
                          AND project1Hours == designation.hoursPerDay
                          AND day ∉ AllowanceNotAvailable(BREAKFAST) range)
fixedAlw    = food + mobile + other                (employee fields)
totalAlw    = breakfast + fixedAlw (+ trip + overtime allowance, manual, truck-house sections)

base        = isFixed && !isDeductable ? hourlyRate × hoursPerDay × 30
                                       : hourlyRate × totalHours
salary      = base + totalAlw                       (gross)

previousLoan = last month's PayrollDetails.netLoan
currentLoan  = Σ LOAN − Σ RETURN this month
netLoan      = previousLoan + currentLoan − loanDeduction   (loanDeduction is 0 on a fresh run, then edited per row)
(challans: same shape with CHALLAN / RETURN → netChallan, challanDeduction)

netSalaryPayable = salary − loanDeduction − challanDeduction
card / cash split (getSalarySplit): new row → all card; existing card-only or cash-only keeps
                                    that channel; both → cash fixed, card = net − cash
```

Balances carry forward month to month through `netLoan` / `netChallan` on the previous month's detail row. Running months out of order breaks the carry-forward.

Truck-house payroll sections (ids 6, 15, 21, 22; `utils/helpers/payroll.ts → isTruckHouseSection`) enable the trip and OT allowance columns and the allowance bulk upload. Those sections are protected from deletion in setup.

### 5.3 Site-wise report (`site-wise.service.ts`)

Spreads each employee's payroll cost across the projects worked that month, and **must reconcile with the payroll report**:
- Hours come from timesheets for all projects. Project filtering happens in memory so the per-hour rates use the true monthly total.
- Other allowances are distributed by `allowance / totalMonthlyHours × projectHours`.
- Breakfast is awarded per day when the **daily total** reaches the designation hours, and goes to the first project worked that day.
- A mismatch between timesheet totals and `PayrollDetails` (`totalHours`, `overTime`) is logged as a warning.

### 5.4 Leave eligibility (`leave-eligibility.service.ts`)

Counts working days (daily total hours >= designation hours) from `lastEntryDate`, then `joiningDate`, then `2026-01-01`. The threshold is **624** working days, and the report shows days extra or remaining per month.

## 6. Timesheet specifics

- One `Timesheet` row per employee per date, with up to two projects, each with regular and OT hours. `totalHours` is stored as well.
- The page loads `getTimesheetPageData(date, page, limit=50, search)` and merges active employees with existing rows.
- Saves run in batches of 50 per transaction (20 s timeout). Saved rows get `isLocked: true` and `isManual: true`.
- Date normalization: `startOfDayUTC` / `getDayRange` convert any input to the Riyadh calendar day stored as UTC midnight. The frontend passes `YYYY-MM-DD` strings.

## 7. Bulk operations

Shared UI: `components/common/bulk-upload-dialog`, `bulk-upload-option` and `bulk-upload-report-dialog`. Parsers and validators live in `*/bulk-upload-utils.ts` per entity (timesheet, loan, traffic-challan, payroll allowance). Employee bulk update (`employee/bulk-update.service.ts`) maps flexible CSV headers, cross-validates country and city, and reports per-row errors. Branch-scoped users get a per-row branch check.

## 8. Cross-cutting

| Concern | Implementation |
|---|---|
| Audit trail | `createdBy` / `updatedBy` set in services from `getCurrentUser()` |
| Errors | throw `Error(msg)` → zsa shapes the message → toast |
| Toasts | `ToastContext` / `toastService` (`lib/toast.tsx`) |
| Timezone | `TZ=Asia/Riyadh`; `lib/dayjs.ts` sets the default tz |
| Theming | `src/prime-react-theme/lara-light-red`, Tailwind 4, `globals.css` |
| Breadcrumbs | `utils/breadcrumb.utility.ts` + `components/common/bread-crumb` |
| Prisma client | generated to `prisma/generated/prisma`; import `PrismaClient` and enums from there |

## 9. Environment variables (`env.example`)

`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXTAUTH_URL`, `AUTH_TRUST_HOST`, `NEXT_AUTH_SECRET`, `REDIS_HOST` / `REDIS_PORT` / `REDIS_USERNAME` / `REDIS_PASSWORD` (or `REDIS_URL`), `TZ`, `NEXT_PUBLIC_APP_TZ`.
