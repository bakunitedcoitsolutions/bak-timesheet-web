# Authentication & Access Control

## Purpose
Let only active staff accounts sign in, and limit each user to the features, actions and branch data their role and privileges allow.

## Access
- `/login` is public. Every other page requires a session.
- `/setup/*` and `/users/*` are **Admin only** (roleId 1).

## Features

### Login (`/login`)
- Email and password form (`utils/schemas/login.ts`).
- `signInAction` pre-checks credentials so the form can show a clear error ("Invalid email or password", "Account is inactive…"). NextAuth `signIn` then creates the session.
- After login the user is sent back to `callbackUrl`, or to `/`.
- A logged-in user who opens `/login` is redirected to `/`.

### Session
- NextAuth v5, JWT strategy, 30-day lifetime, refreshed every 24 h. The cookie is `__Secure-next-auth.session-token` in production.
- The token carries `id`, `name`, `role`, `roleId`, `branchId` and `privileges`.
- **Live deactivation:** every request checks `user:active:<id>` in Redis (24 h TTL, falls back to the DB). Deactivating a user updates that key at once, so they are logged out on their next request.
- **Privileges and role are captured at login.** After an admin changes them, the user must log in again for them to apply.
- Changing another user's password invalidates that user's sessions (`session:invalid:<id>`).

### Roles

| id | Role | Data scope | Feature access |
|---|---|---|---|
| 1 | Admin | all branches | everything |
| 2 | Manager | all branches | everything except users and setup (blocked by route) |
| 3 | Branch Manager | own branch | all features except users and setup |
| 4 | Access-Enabled User | all branches | only features granted in privileges |
| 5 | Branch User | own branch | only features granted in privileges |

### Privileges (roles 4 and 5)
Stored as JSON in `UserPrivilege.privileges`. Each feature has `full / add / edit / view` flags. Reports also have a per-report `items[]` list (`{ reportId, enabled, filters }`).

| Feature key | Route | Permissions offered |
|---|---|---|
| employees | /employees | full, add, edit, view |
| timesheet | /timesheet | full, add, edit, view |
| projects | /projects | full |
| loans | /loans | full, add, edit, view |
| trafficViolations | /violations | full, add, edit, view |
| exitReentry | /exit-reentry | full, add, edit, view |
| ledger | /ledger | full |
| reports | /reports | full, plus a per-report enable flag and an "Enable all filters" option |
| payroll, usersManagement, setup, dashboard | — | defined in the types; check `FEATURES_CONFIG` for what the UI offers |

## Business rules

Access is enforced in three layers:

1. **Route (`src/proxy.ts`)**
   - No session → redirect to `/login?callbackUrl=<path>`.
   - roleId ≠ 1 → `/setup` and `/users` redirect to `/`.
   - roleId 4 or 5 → the path is mapped to a feature (`ROUTE_FEATURE_MAP`) and requires `view` or `full`. `/reports/<id>` also requires that report to be enabled; otherwise the user is sent back to `/reports`.
2. **Server (`getServerAccessContext()`)**
   - `isBranchScoped` = roleId 3 or 5. Actions override `branchId` with the user's branch on writes and filter reads by it.
   - Services reject cross-branch records ("Employee does not belong to your branch", "Access Denied: … belongs to another branch").
3. **UI (`<Access>` / `useAccess()`)**
   - Hides buttons and menu items. `can(feature, perm)`, `canAccess(feature)`, `isAdmin`, `role`, `userId`, `branchId`, `isBranchScoped`.
   - Edit pages redirect with an "Access Denied" toast when a branch user opens another branch's record by URL.
   - Restricted users (role 4 or 5 without `full`) must enter employee codes before the payroll, salary-slip, daily/monthly timesheet and employee-cards reports will run.
   - Roles 4 and 5 can never delete loans or violations, and role 4 cannot delete employees, even with `full`.

### Special case
User **id 24** can use Employee Bulk Update even though they are not an admin (`EmployeeHeader.tsx`, `employees/bulk-update/page.tsx`).

## Data
`User` (email unique, bcrypt password with cost 12, `userRoleId`, `branchId`, `isActive`), `UserRole`, `UserPrivilege` (1:1, JSON).

## Code map
- `src/proxy.ts`: route guard
- `src/lib/auth/config.ts`: Credentials provider and callbacks (Node)
- `src/lib/auth/auth.config.ts`: edge-safe config used by the proxy
- `src/lib/auth/helpers.ts`: `getCurrentUser`, `getServerAccessContext`, `hasPermission`
- `src/lib/auth/security.ts`, `user-status.ts`: Redis active flags and session invalidation
- `src/components/common/access/index.tsx`: `<Access>`, `useAccess`
- `src/utils/user.utility.ts`: `USER_ROLES`, `UserPrivileges`, menu and report options
- `src/utils/constants/permissions.ts`: `FEATURES_CONFIG` (privilege matrix UI)

## Known issues / notes
- `/api/*` skips the proxy entirely, so any API route must check the session itself. Debug routes must also return 404 in production (AGENTS.md hard rule 3). There are none today.
- User-management server actions do not check the role themselves; only the `/users` route guard protects them.
- `hasPermission()` in `helpers.ts` compares `user.role` (an access string) with numeric role ids, so treat it as unreliable. Use `getServerAccessContext()` and `useAccess()` instead.
