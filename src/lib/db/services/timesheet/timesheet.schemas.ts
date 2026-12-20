/**
 * Timesheet Service Schemas (Client-Safe)
 * Zod schemas for frontend validation
 */

import { z } from "zod";

export const GetTimesheetPageDataSchema = z.object({
  date: z.coerce.date(),
  payrollSectionId: z.number().int().positive().optional().nullable(),
  designationId: z.number().int().positive().optional().nullable(),
  page: z.number().int().min(1).optional(),
  limit: z.number().int().min(1).optional(),
  search: z.string().optional(),
});

export type GetTimesheetPageDataInput = z.infer<
  typeof GetTimesheetPageDataSchema
>;

const SaveTimesheetEntryItemSchema = z.object({
  employeeId: z.number().int().positive(),
  timesheetId: z.number().int().positive().nullable(),
  project1Id: z.number().int().positive().nullable(),
  project1Hours: z.number().int().min(0).nullable(),
  project1Overtime: z.number().int().min(0).nullable(),
  project2Id: z.number().int().positive().nullable(),
  project2Hours: z.number().int().min(0).nullable(),
  project2Overtime: z.number().int().min(0).nullable(),
  totalHours: z.number().int().min(0).nullable(),
  description: z.string().nullable(),
});

// ---------------------------------------------------------------------------
// Hours rules (shared by the timesheet page and the server)
// ---------------------------------------------------------------------------

/** Above this many hours on one date the page asks the user to confirm (monthly total / accumulated OT). */
export const TIMESHEET_WARN_HOURS = 24;
/** Used when the employee's designation has no hoursPerDay. */
const FALLBACK_HOURS_PER_DAY = 24;

type TimesheetHoursInput = {
  project1Id?: number | null;
  project1Hours?: number | null;
  project1Overtime?: number | null;
  project2Id?: number | null;
  project2Hours?: number | null;
  project2Overtime?: number | null;
};

export const getTimesheetTotalHours = (row: TimesheetHoursInput): number =>
  (row.project1Hours ?? 0) +
  (row.project1Overtime ?? 0) +
  (row.project2Hours ?? 0) +
  (row.project2Overtime ?? 0);

/**
 * Days in the month of a date stored as UTC midnight (31, 30, 29 or 28).
 * Works for both the page (`new Date("YYYY-MM-DD")`) and the server (`startOfDayUTC`).
 */
export const getDaysInMonth = (date: Date): number =>
  new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)
  ).getUTCDate();

/** Hard limit = days in that month × the designation's hours per day (allows a whole-month entry). */
export const getTimesheetMaxHours = (
  date: Date,
  hoursPerDay?: number | null
): number =>
  getDaysInMonth(date) *
  (hoursPerDay && hoursPerDay > 0 ? hoursPerDay : FALLBACK_HOURS_PER_DAY);

/**
 * Returns a blocking error message for a timesheet row, or null when it is valid.
 * Rules: a project is required when its hours or overtime are entered, and the
 * total may not exceed (days in that month) × the designation's hours per day.
 */
export const getTimesheetRowError = (
  row: TimesheetHoursInput,
  date: Date,
  hoursPerDay?: number | null
): string | null => {
  if (
    ((row.project1Hours ?? 0) > 0 || (row.project1Overtime ?? 0) > 0) &&
    !row.project1Id
  ) {
    return "Project 1 is required when Project 1 hours or overtime are entered";
  }
  if (
    ((row.project2Hours ?? 0) > 0 || (row.project2Overtime ?? 0) > 0) &&
    !row.project2Id
  ) {
    return "Project 2 is required when Project 2 hours or overtime are entered";
  }
  const total = getTimesheetTotalHours(row);
  const days = getDaysInMonth(date);
  const max = getTimesheetMaxHours(date, hoursPerDay);
  if (total > max) {
    return `Total hours (${total}) exceed the maximum of ${max} for this month (${days} days × ${max / days} hours)`;
  }
  return null;
};

export const SaveTimesheetEntriesSchema = z.object({
  date: z.coerce.date(),
  entries: z.array(SaveTimesheetEntryItemSchema),
});

export type SaveTimesheetEntriesInput = z.infer<
  typeof SaveTimesheetEntriesSchema
>;

// Bulk Upload (totalHours is calculated server-side, not from file)
export const BulkUploadTimesheetRowSchema = z.object({
  date: z.coerce.date(),
  employeeCode: z.number().int().positive(),
  project1Id: z.number().int().positive().nullable().optional(),
  project1Hours: z.number().int().min(0).nullable().optional(),
  project1Overtime: z.number().int().min(0).nullable().optional(),
  project2Id: z.number().int().positive().nullable().optional(),
  project2Hours: z.number().int().min(0).nullable().optional(),
  project2Overtime: z.number().int().min(0).nullable().optional(),
  description: z.string().nullable().optional(),
});

export const BulkUploadTimesheetsSchema = z.object({
  entries: z
    .array(BulkUploadTimesheetRowSchema)
    .min(1, "At least one timesheet entry is required"),
});

export type BulkUploadTimesheetsInput = z.infer<
  typeof BulkUploadTimesheetsSchema
>;
export const GetMonthlyTimesheetReportSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  employeeId: z.number().int().positive().optional().nullable(),
  employeeCodes: z.array(z.string()).optional().nullable(),
  projectId: z.number().int().positive().optional().nullable(),
  designationId: z.number().int().positive().optional().nullable(),
  payrollSectionId: z.number().int().positive().optional().nullable(),
  showAbsents: z.boolean().optional(),
  showFixedSalary: z.boolean().optional(),
});

export type GetMonthlyTimesheetReportInput = z.infer<
  typeof GetMonthlyTimesheetReportSchema
>;

export const GetDailyTimesheetReportSchema = z.object({
  date: z.coerce.date(),
  employeeCodes: z.array(z.string()).optional().nullable(),
  projectId: z.number().int().positive().optional().nullable(),
  designationId: z.number().int().positive().optional().nullable(),
  payrollSectionId: z.number().int().positive().optional().nullable(),
  showAbsents: z.boolean().optional(),
  showFixedSalary: z.boolean().optional(),
});

export type GetDailyTimesheetReportInput = z.infer<
  typeof GetDailyTimesheetReportSchema
>;
