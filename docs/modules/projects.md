# Projects (Sites)

## Purpose
The work sites that employees book hours against. Projects feed the timesheet dropdowns and are the unit of the site-wise cost report.

## Access
- Feature key `projects` (`full` only).
- Branch-scoped users list only their branch's projects, and new or edited projects are forced into their branch.

## Features
- **List (`/projects`):** paginated and sortable, with search and column filters (Name En, Name Ar, Description) and an active/inactive filter. Columns include the branch name.
- **Add/Edit (`/projects/new`, `/projects/[id]`):** Name (En, required), Name (Ar), Branch, Description, Active.
- **Delete** with confirmation.
- **Export:** all active projects to CSV or Excel, with branch names and serial numbers (`utils/helpers/export-projects-report.ts`).

## Business rules
- `nameEn` must be unique ("Project name already exists").
- The branch must exist.
- Any change clears the `shared:projects` cache and re-warms global data. Timesheet dropdowns only show **active** projects.
- ⚠️ Deleting a project **cascades** to every timesheet row that references it, as project 1 or project 2. Prefer deactivating.

## Data
`Project`: `nameEn`, `nameAr`, `branchId`, `description`, `isActive`.

## Code map
- Pages: `src/app/(admin)/projects/` (`page.tsx`, `helpers.tsx`, `components/ProjectHeader|Filters|Table.tsx`, `[id]/components/ProjectForm.tsx`)
- Service: `src/lib/db/services/project/` (the reference implementation of the module pattern)
