-- One timesheet row per employee per date, enforced by the database for dates
-- from 2026-11-01 onward. Older months still contain duplicates in posted
-- payrolls (see docs/gap.md D6), so the index is partial for now.
--
-- This index was first created by hand in production on 2026-12-20.
-- IF NOT EXISTS makes this migration a no-op there and creates it everywhere else.
--
-- Prisma 7 cannot express partial indexes in schema.prisma. If a future
-- `prisma migrate dev` generates `DROP INDEX "Timesheet_employeeId_date_key_from_2026_11"`,
-- remove that line from the generated migration.
CREATE UNIQUE INDEX IF NOT EXISTS "Timesheet_employeeId_date_key_from_2026_11"
  ON "Timesheet" ("employeeId", "date")
  WHERE "date" >= DATE '2026-11-01';
