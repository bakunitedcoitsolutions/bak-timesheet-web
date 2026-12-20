"use client";
import { formatNum, isTruckHouseSection } from "@/utils/helpers";
import { PayrollDetailEntry } from "@/lib/db/services/payroll-summary/mappers";
import { classNames } from "primereact/utils";
import { useMemo } from "react";
import dayjs from "@/lib/dayjs";

interface SalarySlipProps {
  entry: PayrollDetailEntry;
  monthYear?: string;
}

export const SalarySlip = ({
  entry,
  monthYear = "December 2025",
}: SalarySlipProps) => {
  const isForTruckHouse = isTruckHouseSection(entry?.payrollSectionId);
  // Current date and time (Riyadh) when the slip is generated, e.g. "20-Dec-2026 02:15 PM"
  const generatedOn = useMemo(
    () => dayjs().tz().format("DD-MMM-YYYY hh:mm A"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entry]
  );
  return (
    <div
      className="w-full bg-white border border-gray-300 p-3 mb-0 text-[10px] relative mx-auto"
      style={{ maxWidth: "784px" }}
    >
      {/* Header Section */}
      <div className="flex justify-between items-start mb-2">
        <div className="w-full">
          <div className="flex items-start justify-between w-full max-w-[78%]">
            <h1
              className={classNames(
                "text-xl font-bold mb-2",
                isForTruckHouse ? "text-albarq-primary" : "text-primary"
              )}
            >
              Salary Slip
            </h1>
            <span className="self-end mb-2 text-[9px] text-gray-400">
              Generated on {generatedOn}
            </span>
          </div>

          {/* Employee Info Grid */}
          <div className="grid grid-cols-[auto_1fr_auto_100px] gap-x-2 gap-y-1 items-center w-full max-w-[78%]">
            {/* Row 1 */}
            <span className="font-bold text-gray-800">Employee:</span>
            <div
              className={classNames(
                "border border-gray-200 px-2 py-0.5 uppercase whitespace-nowrap overflow-hidden text-ellipsis text-black font-semibold",
                isForTruckHouse ? "bg-albarq-primary/5" : "bg-primary-light/50"
              )}
            >
              {entry.name || "N/A"}
            </div>
            <span className="font-bold text-gray-800 text-right">Code:</span>
            <div
              className={classNames(
                "border border-gray-200 px-2 py-0.5 text-center text-black font-semibold",
                isForTruckHouse ? "bg-albarq-primary/5" : "bg-primary-light/50"
              )}
            >
              {entry.empCode}
            </div>

            {/* Row 2 */}
            <span className="font-bold text-gray-800">Designation:</span>
            <div
              className={classNames(
                "border border-gray-200 px-2 py-0.5 col-span-3 text-black font-semibold",
                isForTruckHouse ? "bg-albarq-primary/5" : "bg-primary-light/50"
              )}
            >
              {entry.designation || "N/A"}
            </div>

            {/* Row 3 */}
            <span className="font-bold text-gray-800">Month:</span>
            <div
              className={classNames(
                "border border-gray-200 px-2 py-0.5 text-black font-semibold",
                isForTruckHouse ? "bg-albarq-primary/5" : "bg-primary-light/50"
              )}
            >
              {monthYear}
            </div>
            <span className="font-bold text-gray-800 text-right">ID No:</span>
            <div
              className={classNames(
                "border text-black font-semibold border-gray-200 px-2 py-0.5 text-center",
                isForTruckHouse ? "bg-albarq-primary/5" : "bg-primary-light/50"
              )}
            >
              {entry.idNumber || "N/A"}
            </div>
          </div>
        </div>

        {/* Logo Section */}
        <div className="absolute right-9 top-5 flex flex-col items-center justify-start w-30">
          <div className="w-16 h-16 mb-1">
            <img
              alt={isForTruckHouse ? "Al-Barq Logo" : "BAK Logo"}
              className="w-full h-full object-contain"
              src={
                isForTruckHouse
                  ? "/assets/images/albarq_transparent_logo.png"
                  : "/assets/images/bak_transparent_logo.png"
              }
            />
          </div>
          {isForTruckHouse ? (
            <h2 className="font-bold text-black text-[10px] text-center leading-tight">
              Al-Barq
              <br />
              Transport Co.
            </h2>
          ) : (
            <h2 className="font-bold text-black text-[10px] text-center leading-tight">
              BAK United
              <br />
              Contracting Co.
            </h2>
          )}
        </div>
      </div>

      {/* Red Divider Line */}
      <div
        className={classNames(
          "w-full h-0.5 mt-0.5 mb-2.5",
          isForTruckHouse ? "bg-albarq-primary" : "bg-primary"
        )}
      ></div>

      <div className="w-full flex gap-2.5">
        <div className="w-[78%]">
          <div className="w-full">
            {/* Earnings Table */}
            <table className="text-center border-collapse border border-gray-300 table-fixed w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="border border-gray-300 py-0.5 px-1 font-bold text-gray-700 w-[11%]">
                    Work Days
                  </th>
                  <th className="border border-gray-300 py-0.5 px-1 font-bold text-gray-700 w-[11%]">
                    Over Time
                  </th>
                  <th className="border border-gray-300 py-0.5 px-1 font-bold text-gray-700 w-[11%]">
                    Total Hours
                  </th>
                  <th className="border border-gray-300 py-0.5 px-1 font-bold text-gray-700 w-[11%]">
                    Rate/Hour
                  </th>
                  <th className="border border-gray-300 py-0.5 px-1 font-bold text-gray-700 w-[11%]">
                    {isForTruckHouse ? "Trip Alw." : "Breakfast Alw."}
                  </th>
                  <th className="border border-gray-300 py-0.5 px-1 font-bold text-gray-700 w-[11%]">
                    {isForTruckHouse ? "Overtime Alw." : "Allowance"}
                  </th>
                  <th className="border border-gray-300 py-0.5 px-1 font-bold text-gray-700 w-[11%]">
                    Salary
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-gray-300 py-0.5 px-1 h-6">
                    {formatNum(entry.workDays)}
                  </td>
                  <td className="border border-gray-300 py-0.5 px-1">
                    {formatNum(entry.overTime)}
                  </td>
                  <td className="border border-gray-300 py-0.5 px-1">
                    {formatNum(entry.totalHours)}
                  </td>
                  <td className="border border-gray-300 py-0.5 px-1">
                    {formatNum(entry.hourlyRate, 2)}
                  </td>
                  <td className="border border-gray-300 py-0.5 px-1">
                    {isForTruckHouse
                      ? formatNum(entry.tripAllowance)
                      : formatNum(entry.breakfastAllowance)}
                  </td>
                  <td className="border border-gray-300 py-0.5 px-1">
                    {isForTruckHouse
                      ? formatNum(
                          Number(entry.overtimeAllowance || 0) +
                            Number(entry.otherAllowances || 0)
                        )
                      : formatNum(entry.otherAllowances || 0)}
                  </td>
                  <td className="border border-gray-300 py-0.5 px-1 font-bold">
                    {formatNum(entry.totalSalary)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Deductions: Loans & Traffic */}
            <div className="grid grid-cols-2 gap-2.5 mt-2.5">
              {/* Loans */}
              <div className="border border-gray-300 flex flex-col h-full">
                <div
                  className={classNames(
                    "border-b border-gray-300 py-0.5 px-1 font-bold text-center text-[9px]",
                    isForTruckHouse
                      ? "bg-albarq-secondary/10 text-albarq-primary"
                      : "bg-primary-light text-primary"
                  )}
                >
                  Advances / Loans
                </div>
                <div className="grid grid-cols-3 text-center border-b border-gray-300 bg-gray-50 text-[9px]">
                  <div className="border-r border-gray-300 py-0.5 font-semibold text-gray-600">
                    Previous
                  </div>
                  <div className="border-r border-gray-300 py-0.5 font-semibold text-gray-600">
                    Current
                  </div>
                  <div className="py-0.5 font-semibold text-gray-600">
                    Deduction
                  </div>
                </div>
                <div className="grid grid-cols-3 text-center border-b border-gray-300 flex-1 items-center">
                  <div className="border-r border-gray-300 py-0.5">
                    {formatNum(entry.previousAdvance)}
                  </div>
                  <div className="border-r border-gray-300 py-0.5">
                    {formatNum(entry.currentAdvance)}
                  </div>
                  <div className="py-0.5 text-red-600">
                    {formatNum(entry.loanDeduction)}
                  </div>
                </div>
                <div className="grid grid-cols-3 text-center items-center py-0.5 bg-gray-50">
                  <div className="col-span-2 border-r border-gray-300 py-0.5 font-bold text-gray-700 text-right text-[9px] pr-2">
                    Net Advance / Loan Balance:
                  </div>
                  <div className="py-0.5 font-bold">
                    {formatNum(entry.netLoan)}
                  </div>
                </div>
              </div>

              {/* Traffic Violations */}
              <div className="border border-gray-300 flex flex-col h-full">
                <div
                  className={classNames(
                    " border-b border-gray-300 py-0.5 px-1 font-bold text-center text-[9px]",
                    isForTruckHouse
                      ? "bg-albarq-secondary/10 text-albarq-primary"
                      : "text-primary bg-primary-light/50"
                  )}
                >
                  Traffic Violations
                </div>
                <div className="grid grid-cols-3 text-center border-b border-gray-300 bg-gray-50 text-[9px]">
                  <div className="border-r border-gray-300 py-0.5 font-semibold text-gray-600">
                    Previous
                  </div>
                  <div className="border-r border-gray-300 py-0.5 font-semibold text-gray-600">
                    Current
                  </div>
                  <div className="py-0.5 font-semibold text-gray-600">
                    Deduction
                  </div>
                </div>
                <div className="grid grid-cols-3 text-center border-b border-gray-300 flex-1 items-center">
                  <div className="border-r border-gray-300 py-0.5">
                    {formatNum(entry.previousChallan)}
                  </div>
                  <div className="border-r border-gray-300 py-0.5">
                    {formatNum(entry.currentChallan)}
                  </div>
                  <div className="py-0.5 text-red-600">
                    {formatNum(entry.challanDeduction)}
                  </div>
                </div>
                <div className="grid grid-cols-3 text-center items-center py-0.5 bg-gray-50">
                  <div className="col-span-2 border-r border-gray-300 py-0.5 font-bold text-gray-700 text-right text-[9px] pr-2">
                    Net Traffic Violation Balance:
                  </div>
                  <div className="py-0.5 font-bold text-xs">
                    {formatNum(entry.netChallan)}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer: Net Salary */}
            <div className="border border-gray-300 mt-2.5">
              <div className="flex bg-gray-100">
                <div className="py-1 px-4 flex-1 flex items-center justify-start">
                  <span className="font-bold text-xs mr-2">
                    Cash: {formatNum(entry.cashSalary)} | Card:{" "}
                    {formatNum(entry.cardSalary)}
                  </span>
                </div>
                <div className="py-1 px-4 flex-1 flex items-center justify-end">
                  <span className="font-bold text-gray-800 mr-2 text-xs">
                    Net Salary:
                  </span>
                  <span className="font-bold text-sm text-black">
                    {formatNum(entry.netSalaryPayable)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="flex-1 border border-gray-300 h-auto relative flex items-center justify-center">
          <span className="text-gray-300 text-[9px]">Thumb Impression</span>
        </div>
      </div>
    </div>
  );
};
