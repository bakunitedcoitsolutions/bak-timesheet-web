# Gap Analysis

Known gaps in BAK Timesheet: security holes, logic bugs, unfinished features, data-integrity risks and tech debt. Every item was found by reading the code (December 2026). Each one names the file, the effect and a suggested fix.

**Severity:** 🔴 High: can expose or corrupt data, or give wrong money figures · 🟠 Medium: wrong behaviour in some cases or a weak safeguard · 🟡 Low: cleanup, inconsistency or missing nice-to-have.

**Ordering:** records are sorted by severity (High → Medium → Low → Resolved), then by ID. The ID prefix shows the area: **S** Security, **P** Payroll, **D** Data integrity, **F** Features, **T** Tech debt & docs. IDs are permanent, so don't renumber them when you re-sort.

**Status:** all items are **Open** unless marked. When you fix one, move it to [Resolved](#-resolved) and update the matching module doc in [modules/](modules/).

## Summary

| # | Gap | Area | Severity |
|---|---|---|---|
| S3 | User-management server actions have no admin check | Security | 🔴 High |
| P1 | Payroll run/repost not wrapped in a transaction | Payroll | 🔴 High |
| D2 | Deleting a project or employee cascades to timesheets and payroll | Data integrity | 🔴 High |
| D6 | Duplicate timesheet rows for the same employee and date (fixed from Nov 2026; old posted months open) | Data integrity | 🔴 High |
| S4 | Employee bulk update has no server-side permission or branch check | Security | 🟠 Medium |
| S5 | Admin access for user id 24 hardcoded in the UI only | Security | 🟠 Medium |
| S6 | `hasPermission()` helper is broken | Security | 🟠 Medium |
| P2 | Refresh moves a Pending payroll to Revision | Payroll | 🟠 Medium |
| P3 | Only BREAKFAST exclusions are applied | Payroll | 🟠 Medium |
| P4 | Payroll run ignores branch scope | Payroll | 🟠 Medium |
| P5 | Carry-forward breaks if a month is skipped or run out of order | Payroll | 🟠 Medium |
| P6 | Duplicate calculation code (run, repost, row refresh, salary slip) | Payroll | 🟠 Medium |
| D1 | Deleting an Exit/Re-entry record doesn't restore employee status | Data integrity | 🟠 Medium |
| D3 | Ledger year hardcoded to 2026 | Ledger | 🟠 Medium |
| D4 | Ledger debit/credit for traffic challans is the reverse of loans | Ledger | 🟠 Medium (confirm) |
| F1 | Master Payroll report not implemented | Reports | 🟠 Medium |
| F2 | `/setup/banks` is an orphan page writing to Countries | Setup | 🟠 Medium |
| F3 | No automated tests | Quality | 🟠 Medium |
| S7 | Privilege and role changes apply only after re-login | Security | 🟡 Low |
| P7 | Hardcoded truck-house section ids and status ids | Payroll | 🟡 Low |
| D5 | Dashboard "active" loans and challans ignore branch and use server timezone | Dashboard | 🟡 Low |
| F4 | No audit history (only createdBy/updatedBy) | Compliance | 🟡 Low |
| T1 | Verbose and debug logging in production code | Tech debt | 🟡 Low |
| T2 | Leftover mock and dummy code | Tech debt | 🟡 Low |
| T3 | Out-of-date README | Docs | 🟡 Low |
| T4 | Unknown name for employee status 7 | Docs | 🟡 Low |
| S1 | ~~Debug route `/api/debug/reset-sequences` is public~~ | Security | ✅ Resolved (false positive) |
| S2 | ~~Local dev tunnel points at production DB and Redis~~ | Ops / Security | ✅ Resolved |

**Open:** 3 High · 14 Medium · 8 Low · **Resolved:** 2

---

## 🔴 High

### S3. User management unprotected on the server · Security
- **Where:** `src/lib/db/services/user/actions.ts` (`createUserAction`, `updateUserAction`, `deleteUserAction`, `listUsersAction`, `getUserByIdAction`).
- **Effect:** the only guard is the `/users` route check in `proxy.ts`. Server Actions can be called directly by any logged-in user, who could create admins or change passwords.
- **Fix:** at the start of each action, reject unless `roleId === 1`. Apply the same to setup master-data actions.

### P1. No transaction around payroll runs · Payroll
- **Where:** `payroll-actions.service.ts` (`runPayroll`, `calculateAndSavePayroll`, `repostPayroll`). The file contains no `$transaction`.
- **Effect:** `runPayroll` creates the summary (status Pending) and **then** calculates the rows. If the calculation fails, an empty Pending payroll is left behind. That blocks every future run ("There is active payroll…") and blocks re-running the month ("already generated"). Repost updates rows one at a time, so a failure leaves a half-updated month.
- **Fix:** wrap the create, the calculation and the summary update in an interactive transaction with a raised timeout (or batches), as the timesheet save does.

### D2. Destructive cascades · Data integrity
- **Where:** `prisma/schema.prisma`: `Timesheet.project1/project2 onDelete: Cascade`; `Employee →` timesheets, loans, challans, exit/re-entry and payroll details all `Cascade`.
- **Effect:** deleting one project wipes every timesheet row that used it, including historical and posted months. Deleting an employee erases their financial history.
- **Fix:** switch to `Restrict` (or soft delete) and block deletes with a clear message, as Branch and Designation already do.

---

### D6. Duplicate timesheet rows for the same employee and date · Data integrity
- **Was:** `Timesheet` has no unique constraint on `(employeeId, date)`, and the grid save created a new row whenever the page sent no `timesheetId`. Double-clicking the row Save icon, pressing Enter twice in Remarks, saving again before the table reloaded, or a partly failed Save All all inserted a second row. Payroll, salary slip, site-wise and leave eligibility add up every row, so the day's hours were counted twice, while the grid showed only one of the rows.
- **Found (20 Dec 2026):** 241 extra rows. 215 came from the February 2026 data import (`createdBy` null), 26 from the grid. November 2026 (Revision) was cleaned and re-run. 233 extra rows remain in **Posted** months (2022 – October 2026), waiting for a client decision. A backup of every duplicate group is in the table `Timesheet_dup_backup_20261220`.
- **Done (code):** saves find the row by (employeeId, date) under a Postgres advisory lock, Save All is one transaction and sends only edited rows, the row Save button is disabled while saving, and hours rules are enforced. See [modules/timesheet.md](modules/timesheet.md).
- **Done (database, 20 Dec 2026):** partial unique index `Timesheet_employeeId_date_key_from_2026_11` on `(employeeId, date)` for dates from 2026-11-01, created in production and recorded in migration `20261220120000_timesheet_unique_employee_date_from_2026_11` (`IF NOT EXISTS`, so it's a no-op there).
- **Still open:** dates before November 2026 aren't covered. Once the client decides about the 233 posted-month duplicates, archive them and replace the partial index with `@@unique([employeeId, date])`.

## 🟠 Medium

### S4. Employee bulk update unprotected on the server · Security
- **Where:** `src/lib/db/services/employee/bulk-update.service.ts`, `employee/actions.ts`.
- **Effect:** the Admin / user-24 check exists only in the page. The action accepts any logged-in caller, and doesn't restrict branch-scoped users to their own branch.
- **Fix:** check the permission and apply the branch scope in the action, as the loan and timesheet uploads do.

### S5. Hardcoded user id 24 · Security
- **Where:** `src/app/(admin)/employees/components/EmployeeHeader.tsx`, `employees/bulk-update/page.tsx`.
- **Effect:** access is tied to a database row id, invisible in the privileges UI, and UI-only (see S4).
- **Fix:** add a `bulkUpdate` permission under `employees` in `UserPrivileges` / `FEATURES_CONFIG`, and check it on the client and the server.

### S6. `hasPermission()` doesn't work · Security
- **Where:** `src/lib/auth/helpers.ts`.
- **Effect:** it reads `Number(user.role)`, but `role` is the access **string** (e.g. "Admin"), so every comparison fails. Any future caller gets wrong answers.
- **Fix:** use `user.roleId`, or delete the helper in favour of `getServerAccessContext()` plus a privilege check.

### P2. Refresh changes Pending to Revision · Payroll
- **Where:** `repostPayroll` always sets `payrollStatusId: 4`.
- **Effect:** a never-posted payroll shows "Revision" after a simple refresh, which blurs the meaning of the status.
- **Fix:** keep the current status when it is Pending, and only go to Revision when unposting.

### P3. Allowance exclusions only apply to breakfast · Payroll
- **Where:** `calculateAndSavePayroll` / `refreshPayrollDetailRow` check `exclusionData.type === "BREAKFAST"` only.
- **Effect:** Setup lets users create FOOD, MOBILE and OTHER exclusion rules, but they do nothing. Users may believe an allowance was stopped when it wasn't.
- **Fix:** implement pro-rata exclusion for the fixed allowances, or restrict the Type dropdown to BREAKFAST.

### P4. Payroll run is company-wide · Payroll
- **Where:** `runPayroll` selects all `statusId: 1` employees. `PayrollSummary.branchId` is never set on a run.
- **Effect:** a branch can't close its payroll on its own, and `branchId` filters on summaries (for example the dashboard financial overview) match nothing.
- **Fix:** decide whether payroll is per company or per branch. Either remove the unused `branchId` or implement per-branch runs.

### P5. Fragile month-to-month carry-forward · Payroll
- **Where:** `previousLoan` / `previousChallan` come only from the **previous month's** `PayrollDetails`.
- **Effect:** if a month has no payroll, or an employee had no row last month (on vacation, newly re-activated), their outstanding balance resets to 0 and the debt silently disappears from payroll.
- **Fix:** take the opening balance from the employee's latest prior row (any month), or keep a running balance table. Block running month N+1 before month N is posted.

### P6. Calculation logic copied in four places · Payroll
- **Where:** `calculateAndSavePayroll`, `repostPayroll`, `refreshPayrollDetailRow` (in `payroll-actions.service.ts`), `salary-slip.service.ts`, plus the site-wise variant. `getMonthDateRange` is duplicated too.
- **Effect:** a rule change made in one copy and not the others gives different numbers on payroll, slips and reports.
- **Fix:** extract one pure `calculateEmployeePayroll(emp, timesheets, loans, challans, prev, exclusion)` function and use it everywhere. It is the ideal first target for unit tests (F3).

### D1. Exit/Re-entry delete doesn't revert status · Data integrity
- **Where:** `exit-reentry.service.ts → deleteExitReentry`.
- **Effect:** deleting a mistaken EXIT leaves the employee on Vacation, so they disappear from timesheets and payroll.
- **Fix:** on delete, recompute `statusId`, `lastExitDate` and `lastEntryDate` from the employee's remaining records.

### D3. Ledger year hardcoded · Ledger
- **Where:** `ledger.service.ts` (`targetYear = 2026`, opening balance from the January 2026 payroll).
- **Effect:** from 2027 onward the statement still starts in 2026 and grows without limit. There is no way to view a date range.
- **Fix:** add from/to date filters and compute the opening balance at the "from" date.

### D4. Challan debit/credit direction · Ledger (confirm with business)
- **Where:** `ledger.service.ts`. A CHALLAN is recorded as **CREDIT** and its RETURN or deduction as **DEBIT**, while a LOAN is DEBIT and its RETURN or deduction CREDIT.
- **Effect:** if a fine is meant to be money the employee owes, like a loan, the running balance is wrong for anyone with violations.
- **Fix:** confirm the intended direction, then align it and add a reconciliation check against `PayrollDetails.netChallan`.

### F1. Master Payroll report · Reports
`src/app/(admin)/reports/master-payroll/page.tsx` renders only a placeholder, but it is listed in the reports menu and in the privilege options. Implement it or hide it.

### F2. Orphan Banks setup page · Setup
`src/app/(admin)/setup/banks/*` uses the **country** hooks, so saving a "bank" creates a Country. It isn't linked from the Setup menu. Bank names actually come from a constant list (`utils/constants/index.ts`). Either build a real `Bank` table with its service and link it to `Employee.bankName`, or delete the page.

### F3. No automated tests · Quality
There is no test runner or tests, and nothing runs in CI. Payroll, site-wise reconciliation, date normalization and the bulk-upload parsers are high-risk and currently verified by hand.
**Start with:** Vitest unit tests for the extracted payroll calculation (P6), `startOfDayUTC`, the bulk-upload row parsers and `isLocked`.

---

## 🟡 Low

### S7. Stale privileges in the JWT · Security
- **Where:** `src/lib/auth/config.ts` (`jwt` callback copies privileges only at sign-in).
- **Effect:** reducing a user's privileges or role has no effect until they log in again (up to 30 days).
- **Fix:** call `invalidateUserSessions()` when role or privileges change, or reload privileges from Redis in the callback.

### P7. Magic ids · Payroll
- **Where:** truck-house sections `6, 15, 21, 22` (`utils/helpers/payroll.ts`); employee status `1`/`4`/`7`; payroll status `1–4`; role ids `1–5`; breakfast rate `10`; leave threshold `624`; ledger start `2026`.
- **Fix:** move them into a constants module (or flags on the master tables, e.g. `PayrollSection.isTruckHouse`, `Designation.breakfastRate`).

### D5. Dashboard counts · Dashboard
- **Where:** `dashboard.service.ts → getDashboardStats`.
- **Effect:** the posted-month check ignores branch, and `getMonth()` uses the server's local timezone, which can be off around month boundaries.
- **Fix:** use the dayjs Riyadh timezone, and include the branch if payroll becomes per-branch (P4).

### F4. No change history · Compliance
Only `createdBy` and `updatedBy` (the last editor) are kept. Payroll edits, deductions and salary changes have no before/after history. Consider an audit log table for payroll details, employee pay fields and user privileges.

### T1. Logging · Tech debt
`payroll-actions.service.ts` logs every step plus a debug block for employee code 20007. The timesheet bulk upload logs every row. Replace this with a levelled logger and remove the employee-specific debug code.

### T2. Leftover sample code · Tech debt
`src/mock/*` (CustomerService, NodeService, ProductService), `src/utils/dummy.ts` (still imported for a type by the dashboard expenses table), `components/forms/table/examples.tsx`, and the unused `@auth/supabase-adapter` / `@auth/prisma-adapter` and stray `i` dependency in `package.json`.

### T3. README is wrong · Docs
It mentions Upstash Redis (the app uses ioredis), `.env.example` (the file is `env.example`) and old env variable names. Point it to AGENTS.md, ARCHITECTURE.md and `docs/`.

### T4. Unknown status name · Docs
Employee status id 7 is shown with a red dot, but its name isn't in the code or seed. Confirm it in the DB and record it in [README.md](README.md#status-ids-used-in-code).

---

## ✅ Resolved

### S1. Debug route is public · Security (false positive)
- **Finding:** `src/app/api/debug/reset-sequences/` was an **empty, untracked folder** with no `route.ts`. The endpoint never existed and was never committed.
- **Done:** removed the empty folder. Added AGENTS.md hard rule 3: any `/api/debug/*` route must return 404 when `NODE_ENV === "production"` and require an Admin session, because `/api/*` is not covered by `proxy.ts`.

### S2. Local development hits production · Ops / Security
- **Was:** the active line in `connect-vps.sh` (now `scripts/connect-vps.sh`) was the Production tunnel, so `npm run connect` exposed live payroll data to local dev.
- **Done:** local work can now use the **DEV** database: `npm run env:dev` + `npm run connect:dev` (ports 5433/6380, so a DEV config can't reach production), refreshed from production with `npm run db:sync-dev`. `npm run connect` (production) prints a warning and aborts unless you type the confirmation word, and so does `npm run env:prod`. The script stores Coolify container names (`supabase-db-rs2kv928lff8zouacnsxpttk`, `pghbgmtj7e7vfr1dxf0tg4mp`) and looks up their current IPs over SSH. This fixed the Redis `ECONNRESET` loop caused by hardcoded IPs that had moved to other containers.
- **Remaining risk (accepted):** local work writes to live data. Mitigations to consider: a visible "PRODUCTION DATA" banner in the app when running locally, and a read-only DB user for local browsing.

---

## Suggested order

1. **S3, P1, D2**: the open High items. Close the user-management permission hole, make payroll runs atomic, stop destructive cascades.
2. **S4**: server-side check on employee bulk update (small change, closes a permission hole).
3. **P6 + F3**: extract the payroll calculation into one function and add tests around it.
4. **P5, D1, D4**: fix balance carry-forward, exit deletion and ledger direction (needs business confirmation).
5. The remaining Medium items, then Low, as capacity allows.
