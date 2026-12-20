# CLAUDE.md

Project context for Claude Code. The shared agent guide below is the source of truth. Keep project rules there, not here, so every AI tool reads the same rules.

@AGENTS.md

For system design, the data model and payroll formulas, read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before you touch payroll, reports, auth or the schema.

## Claude-specific notes

- **Database safety first:** never run Prisma migrate/push/seed or DB-writing scripts without explicit approval, and never run `npm run connect` or `npm run env:prod` (production). Prefer DEV (`npm run env:dev`, `npm run connect:dev`) and check `NEXT_PUBLIC_APP_ENV` in `.env` before any write. Any debug API route must 404 in production and require an Admin session.
- Verify with `npm run build` and `npm run lint`. There are no tests. Don't start `npm run dev` unless asked; the user usually has it running.
- Prefer editing the existing service module (`src/lib/db/services/<entity>/`) over new files. Follow `project/` as the template.
- When a change affects money (payroll, allowances, loans, challans, site-wise), show the before and after formula in your reply.
- Commit only when asked. Use Conventional Commit messages (`feat:`, `fix:`, `refactor:`, `chore:`).
