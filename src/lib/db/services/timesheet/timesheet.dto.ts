/**
 * Timesheet Service DTOs
 * Type definitions for timesheet page data (merged employees + timesheet records)
 */

export interface GetTimesheetPageDataParams {
  date: Date;
  /** Optional: filter employees by payroll section */
  payrollSectionId?: number | null;
  /** Optional: filter employees by designation */
  designationId?: number | null;
  page?: number;
  limit?: number;
  search?: string;
  branchId?: number | null;
}

/** Single row for the timesheet table (keys aligned with DB: Employee + Timesheet) */
export interface TimesheetPageRow {
  id: number;
  employeeId: number;
  timesheetId: number | null;
  rowNumber: number;
  employeeCode: number;
  nameEn: string;
  designationNameEn: string;
  /** Designation hours per day, used for the max-hours rule */
  hoursPerDay: number | null;
  isFixed: boolean;
  isLocked: boolean;
  project1Id: number | null;
  project1Hours: number | null;
  project1Overtime: number | null;
  project2Id: number | null;
  project2Hours: number | null;
  project2Overtime: number | null;
  totalHours: number | null;
  description: string | null;
}

export interface GetTimesheetPageDataResponse {
  rows: TimesheetPageRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/** Single entry payload for bulk save (create or update) */
export interface SaveTimesheetEntryItem {
  employeeId: number;
  timesheetId: number | null;
  project1Id: number | null;
  project1Hours: number | null;
  project1Overtime: number | null;
  project2Id: number | null;
  project2Hours: number | null;
  project2Overtime: number | null;
  totalHours: number | null;
  description: string | null;
}

export interface SaveTimesheetEntriesParams {
  date: Date;
  entries: SaveTimesheetEntryItem[];
}

export interface SaveTimesheetEntriesResponse {
  saved: number;
  /** The row each employee's entry was written to (created or updated) */
  entries: { employeeId: number; timesheetId: number }[];
}

// ---------------------------------------------------------------------------
// Bulk Upload (from CSV/Excel file)
// ---------------------------------------------------------------------------

export interface BulkUploadTimesheetRow {
  date: Date | string;
  employeeCode: number;
  project1Id?: number | null;
  project1Hours?: number | null;
  project1Overtime?: number | null;
  project2Id?: number | null;
  project2Hours?: number | null;
  project2Overtime?: number | null;
  description?: string | null;
}

export interface BulkUploadTimesheetData {
  entries: BulkUploadTimesheetRow[];
  branchId?: number | null;
}

export interface BulkUploadTimesheetResult {
  success: number;
  failed: number;
  skipped: number;
  details: Array<{
    row: number;
    employeeCode: number;
    date: string | Date;
    status: "success" | "failed" | "skipped";
    message?: string;
  }>;
  /** @deprecated use details array instead */
  errors: Array<{
    row: number;
    data: BulkUploadTimesheetRow;
    error: string;
  }>;
}
export interface GetMonthlyTimesheetReportParams {
  month: number;
  year: number;
  employeeId?: number | null;
  employeeCodes?: string[] | null;
  projectId?: number | null;
  designationId?: number | null;
  payrollSectionId?: number | null;
  showAbsents?: boolean;
  showFixedSalary?: boolean;
  branchId?: number | null;
}

export interface DailyTimesheetRecord {
  date: string;
  day: number;
  project1Id: number | null;
  project1Name: string | null;
  project1Hours: number;
  project1Overtime: number;
  project2Id: number | null;
  project2Name: string | null;
  project2Hours: number;
  project2Overtime: number;
  totalHours: number;
  description: string | null;
  isFriday: boolean;
  remarks: string | null;
}

export interface EmployeeMonthlyReport {
  employeeId: number;
  employeeCode: number;
  nameEn: string;
  nameAr: string | null;
  designationName: string | null;
  idCardNo: string | null;
  isFixed: boolean;
  sectionName: string | null;
  dailyRecords: DailyTimesheetRecord[];
  totalHours: number;
  totalOT: number;
  grandTotal: number;
}

export interface GetMonthlyTimesheetReportResponse {
  reports: EmployeeMonthlyReport[];
}

export interface GetDailyTimesheetReportParams {
  date: Date;
  employeeCodes?: string[] | null;
  projectId?: number | null;
  designationId?: number | null;
  payrollSectionId?: number | null;
  showAbsents?: boolean;
  showFixedSalary?: boolean;
  branchId?: number | null;
}
