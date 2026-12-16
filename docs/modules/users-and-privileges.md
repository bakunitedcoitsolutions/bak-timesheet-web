# Users & Privileges

## Purpose
Manage who can log in, their role, their branch, and (for Access-Enabled and Branch Users) exactly which features, actions and reports they can use.

## Access
**Admin only** (roleId 1), enforced by `src/proxy.ts`.

## Features

### Users list (`/users`)
Search and filters, plus a table of users (name, email, role, branch, active status) with edit and delete.

### Add/Edit user (`/users/new`, `/users/[id]`)
- **User form:** Name En/Ar, Email, Password (required on create, optional on edit), Role, Branch (required for Branch Manager and Branch User), Active.
- **Privileges section** (shown for role 4 Access-Enabled User and role 5 Branch User):
  - A matrix from `FEATURES_CONFIG`. Each feature has Full / Add / Edit / View checkboxes. Projects, Ledger and Reports offer Full only.
  - **Reports sub-section** (`components/custom/users/reports`): enable individual reports, and per report "Enable all filters".
  - State is handled by `users/[id]/hooks/useUserPrivileges.ts` and saved into `UserPrivilege.privileges` (JSON).

## Business rules
- Email must be unique. Passwords are hashed with bcrypt (cost 12).
- Branch Manager (3) and Branch User (5) **must** have a branch ("… must be assigned to a branch").
- Changing a role away from 3 or 5 clears the branch. Changing a role to 3 or 5 requires one (`utils/helpers/user-branch.ts → determineBranchIdForUpdate`).
- **Deactivating** a user invalidates their sessions and updates the Redis active flag, so they are logged out on their next request. Reactivating clears the invalidation.
- An admin changing another user's password invalidates that user's sessions.
- Privilege and role changes apply on the user's **next login**.
- Create, update and delete clear the `shared:user-privileges` cache.

## Data
`User`, `UserRole` (id, name, `access` string), `UserPrivilege` (`userId` unique, `privileges Json`).

## Code map
- Pages: `src/app/(admin)/users/` (`page.tsx`, `helpers.tsx`, `components/`, `[id]/page.tsx`, `[id]/components/UserForm|UserPrivilegesSection|UserActions.tsx`, `[id]/hooks/useUserPrivileges.ts`)
- UI: `src/components/custom/users/privilages`, `src/components/custom/users/reports`
- Service: `src/lib/db/services/user/`, `src/lib/db/services/user-role/`
- Config: `src/utils/constants/permissions.ts`, `src/utils/constants/reports.ts`, `src/utils/user.utility.ts`

## Known issues / notes
- User-management server actions don't check for Admin themselves; they rely on the route guard.
- Role 2 (Manager) is also blocked from `/users` by the proxy.
