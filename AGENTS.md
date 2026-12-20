# AGENTS.md

Operating guide for AI coding agents (Claude Code, Gemini/Antigravity, Codex, Cursor, …) working in this repository. Read this first. For the system design and data flow, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). For detailed per-module features and rules, see [docs/README.md](docs/README.md). Read the relevant module doc before you change a module, and update it when you change that module's behaviour.

## What this project is

**BAK Timesheet**: an internal HR, timesheet and payroll system for a Saudi-based labour contracting company with multiple branches. Staff record daily hours per employee per project (site). The app turns those hours, plus allowances, loans (advances) and traffic challans (fines), into a monthly payroll, salary slips and reports (site-wise cost, payroll, monthly/daily timesheets, leave eligibility).

- Currency is SAR. Amounts are stored as **integers** (no decimals), except `hourlyRate`, which is `Decimal(10,2)`.
- Business timezone is **Asia/Riyadh** (`TZ`, `NEXT_PUBLIC_APP_TZ`).
- Most records carry `nameEn` and an optional `nameAr`.

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript 6 |
| Runtime | Node >= 24 |
| DB | PostgreSQL (self-hosted Supabase on a VPS), **Prisma 7** with `@prisma/adapter-pg` |
| Server calls | Server Actions wrapped with **zsa** (`serverAction`), consumed through **zsa-react-query** + TanStack Query |
| Validation | Zod 4 |
| Auth | NextAuth v5 beta, Credentials provider, JWT sessions |
| Cache | Redis through **ioredis** (not Upstash, whatever the README says) |
| UI | PrimeReact 10 (custom theme `src/prime-react-theme`), Tailwind 4, Sass, Font Awesome light icons (`fa-light …`) |
| Forms | react-hook-form + @hookform/resolvers |
| Export/print | xlsx, jspdf + jspdf-autotable, file-saver, react-to-print |
| Dates | dayjs with utc and timezone plugins (`src/lib/dayjs.ts`) |

## Commands

```bash
npm run dev          # next dev
npm run build        # next build (the only full type check; run it before you call work done)
npm run lint         # eslint
npm run lint:fix
npm run format       # prettier --write .
npm run connect      # SSH tunnel to the PRODUCTION Postgres/Redis on localhost:5432/6379. Asks you to type SA. Agents: never run this.
npm run connect:dev  # SSH tunnel to the DEV Postgres/Redis on localhost:5433/6380.
npm run env:dev      # .env = .env.dev  (local app uses DEV; restart npm run dev)
npm run env:prod     # .env = .env.prod (local app uses PRODUCTION; asks you to type SA)
npm run db:sync-dev  # Replace the DEV database's app data (public schema) with a copy of PRODUCTION, on the VPS. Reads prod only; asks you to type DEV. Agents: only with the user's approval.

npm run db:generate  # prisma generate (also runs on postinstall)
npm run db:migrate   # prisma migrate dev
npm run db:push      # prisma db push
npm run db:studio
npm run db:seed
```

There is **no automated test suite**. Verify a change with `npm run build`, `npm run lint`, and by reasoning through the affected flow. Say plainly what you did not verify.

## ⚠️ Hard rules: production safety

1. **Prefer the DEV database for local work.** `.env.dev` and `.env.prod` (git-ignored) hold the two configurations; `npm run env:dev|env:prod` copies one to `.env`. DEV is reached through `npm run connect:dev` on ports 5433/6380 (Coolify `dev-supabase-bak-timesheet` and Redis `jooc6we7uvz3uhph80e5fysl`), so a DEV config can't reach production. Refresh DEV with `npm run db:sync-dev`. Check which one is active (`NEXT_PUBLIC_APP_ENV` in `.env`) before any write. `npm run connect` tunnels to the **production** Postgres and Redis (Coolify containers `supabase-db-rs2kv928lff8zouacnsxpttk` and `pghbgmtj7e7vfr1dxf0tg4mp`; their IPs are looked up at connect time) and requires typing `SA`. Never run it yourself. Whenever the user's local app is connected, every local DB read and write hits **live payroll data**.
2. **Never run** `db:push`, `db:migrate`, `db:seed`, `prisma migrate reset`, raw SQL writes or bulk scripts without the user's explicit, in-the-moment approval and a confirmation of which database is connected.
3. **Debug and maintenance endpoints are development-only.** Any route under `src/app/api/debug/` must begin with `if (process.env.NODE_ENV === "production") return new Response("Not Found", { status: 404 });` and must also require an Admin session. `/api/*` is not covered by `proxy.ts`, so a route without these checks is public.
4. **Schema changes** go through a new Prisma migration in `prisma/migrations/` (`npm run db:migrate -- --name <snake_case_description>`). Never edit an applied migration.
5. Never commit secrets. `.env*` is git-ignored. Do not copy credentials, hostnames or IPs from `.env`, `scripts/backup.sh` or `scripts/connect-vps.sh` into code or docs.
6. Do not change payroll calculation logic, payroll status IDs or allowance rules casually. These are money calculations that users reconcile against reports. Confirm the business rule with the user first.

## Repository map

```
prisma/
  schema.prisma            # data model (Prisma 7: datasource URL lives in prisma.config.ts)
  migrations/              # chronological SQL migrations
  generated/prisma/        # generated client: import from here, NOT from "@prisma/client"
  seed.ts, seed-employees.ts
src/
  proxy.ts                 # Next 16 middleware ("proxy"): login redirect and route-level privilege checks
  app/
    login/
    (admin)/               # all authenticated pages, wrapped by GlobalDataProvider and AdminLayout
      employees/ timesheet/ projects/ loans/ violations/ exit-reentry/
      payroll/ ledger/ users/ setup/<master-data>/ reports/<report-id>/
    api/auth/[...nextauth]/  # the only API route; app data goes through Server Actions
  lib/
    db/prisma.ts           # Prisma singleton (server-only; throws in the browser)
    db/services/<entity>/  # ALL data access and business logic (see the module pattern)
    db/services/shared/    # cached "global data" actions and CACHE_KEYS
    auth/                  # NextAuth config, helpers (getCurrentUser, getServerAccessContext), security
    redis/ioredis.ts       # redis client and the `cache` helper (get/set/delete, JSON-aware)
    zsa/                   # serverAction (error shaping) and useQuery/useMutation hooks
    dayjs.ts               # dayjs with the Asia/Riyadh default tz
  components/
    common/                # Access/useAccess, dialogs, bulk upload, export, headers
    forms/                 # Input, Dropdown, Table, Stepper, etc. (PrimeReact wrappers)
    custom/                # employee 5-step form, charts, user privileges UI
    layout/                # AdminLayout, Header, Sidebar
  context/                 # GlobalDataContext, ToastContext, StepperFormContext
  utils/
    user.utility.ts        # USER_ROLES, UserPrivileges types, reportOptions
    constants/             # permissions (FEATURES_CONFIG), reports, storage
    helpers/               # export-*, print-*, payroll, date, number, filter helpers
  helpers/entity-mode.ts   # getEntityModeFromParam: "new" vs numeric id route param
```

## Conventions

### Service module pattern (follow it for any new entity)

Each folder in `src/lib/db/services/<entity>/` has:

| File | Role | Runs on |
|---|---|---|
| `<entity>.schemas.ts` | Zod input schemas and inferred types. **Client-safe, no server imports.** | both |
| `<entity>.dto.ts` | TS interfaces for params and responses | both |
| `<entity>.service.ts` | Prisma queries and business rules. **Server-only.** | server |
| `actions.ts` | `"use server"`; `serverAction.input(Schema).handler(...)`; applies branch scope, calls the service, invalidates Redis caches | server |
| `requests.ts` | Client hooks: `useQuery(action, { queryKey, input })` / `useMutation(action, { onSuccess: invalidate })` | client |
| `index.ts` | Barrel exporting schemas, dto, actions and requests. **Never export `*.service.ts` from it** (keeps Prisma out of client bundles). | — |

Reference implementation: `src/lib/db/services/project/`.

Rules inside services:

- **Audit fields.** On every mutation: `const userId = (await getCurrentUser())?.id;` then `...(userId && { createdBy: userId })` on create and `...(userId && { updatedBy: userId })` on update (both blocks for an upsert). `getCurrentUser()` already casts the id to a number.
- Multi-step writes use `prisma.$transaction(async (tx) => …)`. For large batches, chunk the input (the timesheet save uses batches of 50 with `{ timeout: 20000 }`).
- Throw `new Error("human readable message")`. The zsa `serverAction` turns it into the string the UI shows in a toast.
- After mutating master data that appears in global data (employees, projects, designations, branches, payroll sections, …), `await cache.delete(CACHE_KEYS.X)` in the action and re-warm it (see `project/actions.ts`).

### Pages

- List page: `app/(admin)/<feature>/page.tsx`, with `components/` (`<Feature>Header`, `<Feature>Filters`, `<Feature>Table`) and `helpers.tsx` for column and action builders.
- Create/edit page: `app/(admin)/<feature>/[id]/page.tsx`, where `id` is `"new"` or a numeric id; parse it with `getEntityModeFromParam`.
- Large pages are being split into components, hooks and utils folders (reports, ledger, loans, payroll). Keep new work modular in the same way.
- Read dropdown data (employees, projects, designations, payroll sections, statuses, branches…) from `useGlobalData()`. Don't add new fetches for it. Global data is cached in Redis for 1 day and filtered by branch for branch-scoped users.
- Use the shared components from `@/components` (`Button`, `Input`, `Dropdown`, `Table`, `Access`, `useAccess`, …) and `toastService` for feedback.
- Import alias `@/*` maps to `src/*`.

### Access control (enforce on all three layers)

Roles (`USER_ROLES` in `src/utils/user.utility.ts`):

| id | Role | Scope |
|---|---|---|
| 1 | Admin | everything; the only role allowed into `/setup` and `/users` |
| 2 | Manager | everything except user management |
| 3 | Branch Manager | full features, **limited to their `branchId`** |
| 4 | Access-Enabled User | per-feature privileges (`full/add/edit/view`) from the `UserPrivilege.privileges` JSON |
| 5 | Branch User | per-feature privileges **and** limited to their branch |

1. **Route:** `src/proxy.ts` redirects users without a session, blocks `/setup` and `/users` for every role except 1, and for roles 4 and 5 checks `privileges[feature].view|full` plus per-report `reports.items[].enabled`. Add any new top-level route to `ROUTE_FEATURE_MAP`.
2. **Server:** every action that lists or mutates branch-owned data must call `getServerAccessContext()`. When `isBranchScoped`, force `branchId = userBranchId` on inputs and filter queries by it, through the employee relation where needed. Never trust a `branchId` sent by the client.
3. **UI:** wrap buttons and sections with `<Access feature="…" permission="…">` or `useAccess().can(...)`. Restricted users (roles 4 and 5 without `full`) **must enter at least one Employee Code** before running the payroll, salary-slip, monthly/daily timesheet or employee-cards reports.

Known special case: user **id 24** gets admin-like access to employee bulk update (`EmployeeHeader.tsx`, `employees/bulk-update/page.tsx`). Compare ids as strings: `userId?.toString() === "24"`.

### Dates (a source of past "one-day-off" bugs)

- DB date columns are `@db.Date`. Store them as **UTC midnight of the Riyadh calendar day**.
- On the server, normalize with the helpers in `timesheet.service.ts`: `dayjs.utc(dayjs(d).tz().format("YYYY-MM-DD"))`.
- On the client, keep selected dates as `"YYYY-MM-DD"` strings and send `new Date("YYYY-MM-DD")`. Don't pass local `Date` objects around.
- Month ranges use `Date.UTC(year, month-1, 1)` through `Date.UTC(year, month, 0, 23:59:59.999)`.

### Style

- Prettier: double quotes, semicolons, 2 spaces, `trailingComma: es5`. Format on save is on.
- ESLint: `next/core-web-vitals` + `next/typescript` + `prettier`.
- Commits use Conventional Commits: `feat: …`, `fix: …`, `refactor: …`, `chore: …`, with a lowercase imperative summary.
- Add new domain words (Arabic names, "Challan", "Gosi", …) to `cSpell.words` in `.vscode/settings.json`.

## Domain rules agents must respect

Summarized here; full detail is in [docs/ARCHITECTURE.md § Payroll engine](docs/ARCHITECTURE.md#5-payroll-engine).

- **Employee status `1` = Active.** Payroll and global data only include active employees.
- **Payroll status ids:** `1` Pending, `2` Done (detail rows after posting), `3` Posted, `4` Revision. Only one payroll can be in status 1 or 4 at a time, and each month/year can be run only once.
- **A posted month (summary status 3) is locked.** The UI disables timesheet and loan edits for that month.
- Creating, editing or deleting a loan or traffic challan, and saving or uploading timesheets, automatically recalculates the affected employees' payroll rows if the month's payroll is Pending or Revision (`refreshPayrollForEmployeesIfActive`). Keep that call in any new mutation path for those entities.
- Refresh/Repost (`repostPayroll`) always moves the payroll to status 4 (Revision). It keeps manual fields: deductions, trip/OT allowance and the card/cash split.
- An EXIT record sets the employee to status 4 (Vacation). An ENTRY sets status 1 (Active).
- Employee files live in **Supabase Storage** (bucket `employees`). The DB stores paths only.
- Breakfast allowance is 10 SAR a day, and only when the employee has `breakfastAllowance`, the day is not a Friday, `project1Hours === designation.hoursPerDay`, and the date is not inside an active `AllowanceNotAvailable` BREAKFAST period.
- Trip and overtime allowances are entered manually, and only for **truck-house payroll sections** (ids 6, 15, 21, 22; `isTruckHouseSection`). They are preserved on recalculation.
- The site-wise report must reconcile with the payroll report. If you change either, check that the totals still match.
- Leave eligibility: a working day means daily total hours >= designation hours. An employee is eligible at **624** working days since `lastEntryDate`, falling back to `joiningDate`, then `2026-01-01`.

## Known quirks (don't "fix" these without asking)

- **Partial unique index on `Timesheet`:** `Timesheet_employeeId_date_key_from_2026_11` (unique `employeeId, date` WHERE `date >= 2026-11-01`, migration `20261220120000_…`). Prisma 7 can't express it in `schema.prisma`, so `prisma migrate dev` may generate a `DROP INDEX` for it: **delete that line** from the generated migration. It will be replaced by `@@unique([employeeId, date])` once the old posted-month duplicates are resolved (docs/gap.md D6).

- `payroll-actions.service.ts` logs heavily with `console.log` on purpose, and includes a debug block for employee code 20007.
- `README.md` mentions Upstash and `.env.example`. The real cache is ioredis and the template is `env.example`.
- An old plan (May 2026) to remove Prisma was never carried out. Prisma is the ORM.
- `src/mock/` and `utils/dummy.ts` are leftover samples. Don't import from them.
- `/api/*` is not covered by `proxy.ts`, so every API route must check the session itself. Debug routes must also be development-only (see hard rule 3).

## Working agreement

- Keep changes focused. Match the patterns above instead of introducing new libraries or abstractions.
- When you touch money math, list the formulas you changed and give an example calculation in your summary.
- Update this file or docs/ARCHITECTURE.md when you change a convention, a role, a status id or a business rule.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
