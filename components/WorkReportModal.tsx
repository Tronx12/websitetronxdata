"use client";

import React, { useState, useEffect } from "react";
import {
  Download,
  Loader2,
  X,
  FileSpreadsheet,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface WorkReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: "weekly" | "monthly";
  teamId?: string | null;
  teamLeadId?: string | null;
}

function getIsoWeekStr(date: Date): string {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  );
  const dayNum = d.getUTCDay() || 7; // Mon=1..Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function parseIsoWeekToMondayUtc(weekStr: string): Date | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekStr.trim());
  if (!match) return null;

  const isoYear = Number(match[1]);
  const isoWeek = Number(match[2]);
  if (isoWeek < 1 || isoWeek > 53) return null;

  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));

  const targetMonday = new Date(week1Monday);
  targetMonday.setUTCDate(week1Monday.getUTCDate() + (isoWeek - 1) * 7);
  return targetMonday;
}

export default function WorkReportModal({
  isOpen,
  onClose,
  initialMode = "weekly",
  teamId,
  teamLeadId,
}: WorkReportModalProps) {
  const getCurrentMonthStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  };

  const getPreviousMonthStr = () => {
    const now = new Date();
    now.setMonth(now.getMonth() - 1);
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  };

  const getCurrentWeekStr = () => getIsoWeekStr(new Date());

  const getPreviousWeekStr = () => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return getIsoWeekStr(d);
  };

  const [mode, setMode] = useState<"weekly" | "monthly">(initialMode);
  const [selectedWeek, setSelectedWeek] = useState<string>(getCurrentWeekStr);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthStr);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const getMonthDisplayRange = (monthStr: string) => {
    try {
      const [yStr, mStr] = monthStr.split("-");
      const y = Number(yStr);
      const m = Number(mStr) - 1;
      const firstDate = new Date(y, m, 1);
      const lastDate = new Date(y, m + 1, 0);

      const format = (d: Date) =>
        d.toLocaleDateString("en-US", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });

      return `${format(firstDate)} — ${format(lastDate)}`;
    } catch {
      return "";
    }
  };

  const getWeekDisplayRange = (weekStr: string) => {
    try {
      const monday = parseIsoWeekToMondayUtc(weekStr);
      if (!monday) return "";
      const sunday = new Date(monday);
      sunday.setUTCDate(monday.getUTCDate() + 6);

      const format = (d: Date) =>
        d.toLocaleDateString("en-US", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        });

      return `${format(monday)} — ${format(sunday)}`;
    } catch {
      return "";
    }
  };

  const shiftWeek = (deltaWeeks: number) => {
    const monday = parseIsoWeekToMondayUtc(selectedWeek);
    if (!monday) {
      setSelectedWeek(getCurrentWeekStr());
      return;
    }
    monday.setUTCDate(monday.getUTCDate() + deltaWeeks * 7);
    const localDate = new Date(
      monday.getUTCFullYear(),
      monday.getUTCMonth(),
      monday.getUTCDate()
    );
    setSelectedWeek(getIsoWeekStr(localDate));
  };

  const shiftMonth = (deltaMonths: number) => {
    const [yStr, mStr] = selectedMonth.split("-");
    const y = Number(yStr);
    const m = Number(mStr) - 1;
    if (!Number.isFinite(y) || !Number.isFinite(m)) {
      setSelectedMonth(getCurrentMonthStr());
      return;
    }
    const d = new Date(y, m + deltaMonths, 1);
    setSelectedMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
  };

  const handleDownload = async () => {
    if (mode === "weekly" && !selectedWeek) {
      setError("Please select a week to download.");
      return;
    }
    if (mode === "monthly" && !selectedMonth) {
      setError("Please select a month to download.");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        range: mode,
      });

      if (mode === "weekly") {
        params.append("week", selectedWeek);
      } else {
        params.append("month", selectedMonth);
      }

      if (teamId && teamId !== "all") {
        params.append("teamId", teamId);
      }

      if (teamLeadId) {
        params.append("teamLeadId", teamLeadId);
      }

      const res = await fetch(`/api/survey/work-report?${params.toString()}`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!res.ok) {
        let msg = `Failed to generate ${mode} work report.`;
        try {
          const text = await res.text();
          try {
            const json = JSON.parse(text);
            if (json?.message) msg = json.message;
          } catch {
            if (text) msg = text;
          }
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      const blob = await res.blob();
      if (!blob.size) {
        throw new Error("The work report is empty.");
      }

      const disposition = res.headers.get("content-disposition");
      let filename = `work-report-${mode}-${
        mode === "weekly" ? selectedWeek : selectedMonth
      }.xlsx`;
      if (disposition && disposition.includes("filename=")) {
        const match = disposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) {
          filename = match[1].trim();
        }
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to generate work report");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl transition-all dark:bg-gray-900 border border-gray-100 dark:border-gray-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b pb-4 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {mode === "weekly" ? "Weekly Work Report" : "Monthly Work Report"}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {mode === "weekly"
                  ? "Download week-wise report (Monday to Sunday, IST)"
                  : "Download month-wise report (1st to last date of month, IST)"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Toggle Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
          <button
            type="button"
            onClick={() => {
              setMode("weekly");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
              mode === "weekly"
                ? "bg-white text-indigo-600 shadow-xs dark:bg-gray-900 dark:text-indigo-400"
                : "text-gray-600 hover:text-gray-900 dark:text-gray-400"
            }`}
          >
            <CalendarRange className="h-3.5 w-3.5" />
            Weekly Selection
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("monthly");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
              mode === "monthly"
                ? "bg-white text-indigo-600 shadow-xs dark:bg-gray-900 dark:text-indigo-400"
                : "text-gray-600 hover:text-gray-900 dark:text-gray-400"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Monthly Selection
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Body */}
        <div className="mt-5 space-y-4">
          {mode === "weekly" ? (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5">
                  Select Week
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => shiftWeek(-1)}
                    className="rounded-xl border border-gray-300 p-2.5 text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                    title="Previous Week"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <input
                    type="week"
                    value={selectedWeek}
                    onChange={(e) => setSelectedWeek(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-800 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                  />
                  <button
                    type="button"
                    onClick={() => shiftWeek(1)}
                    className="rounded-xl border border-gray-300 p-2.5 text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                    title="Next Week"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-gray-500">
                  Covering:{" "}
                  <strong className="text-gray-800 dark:text-gray-200">
                    {getWeekDisplayRange(selectedWeek) || selectedWeek}
                  </strong>
                </p>
              </div>

              {/* Quick Shortcuts */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">Quick Select:</span>
                <button
                  type="button"
                  onClick={() => setSelectedWeek(getCurrentWeekStr())}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    selectedWeek === getCurrentWeekStr()
                      ? "bg-indigo-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                  }`}
                >
                  Current Week
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedWeek(getPreviousWeekStr())}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    selectedWeek === getPreviousWeekStr()
                      ? "bg-indigo-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                  }`}
                >
                  Previous Week
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5">
                  Select Month
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    className="rounded-xl border border-gray-300 p-2.5 text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                    title="Previous Month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-800 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                  />
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    className="rounded-xl border border-gray-300 p-2.5 text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                    title="Next Month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-gray-500">
                  Covering:{" "}
                  <strong className="text-gray-800 dark:text-gray-200">
                    {getMonthDisplayRange(selectedMonth) || selectedMonth}
                  </strong>
                </p>
              </div>

              {/* Quick Shortcuts */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">Quick Select:</span>
                <button
                  type="button"
                  onClick={() => setSelectedMonth(getCurrentMonthStr())}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    selectedMonth === getCurrentMonthStr()
                      ? "bg-indigo-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                  }`}
                >
                  Current Month
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMonth(getPreviousMonthStr())}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    selectedMonth === getPreviousMonthStr()
                      ? "bg-indigo-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                  }`}
                >
                  Previous Month
                </button>
              </div>
            </>
          )}

          {/* Workbook sheets summary */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-800/40">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Included Report Worksheets:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["Survey Data", "Summary", "ID Summary"].map((sheet, idx) => (
                <span
                  key={sheet}
                  className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 shadow-2xs border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold">
                    {idx + 1}.
                  </span>
                  {sheet}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-6 flex items-center justify-end gap-3 border-t pt-4 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={
              loading ||
              (mode === "weekly" ? !selectedWeek : !selectedMonth)
            }
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Excel...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download {mode === "weekly" ? "Weekly" : "Monthly"} Report (.xlsx)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
