"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import { formatMonthLabel } from "@/lib/dateUtils";

export default function HistoryPage() {
  const {
    currentUser,
    currentMonth,
    realCurrentMonth,
    availableHistoryMonths,
    getSummaryForUserMonth,
    allWawasanLogs,
    allAspectEvaluations,
    projects,
    settings,
    setCurrentMonth,
    pushToast,
  } = useKpi();

  const [exportingMonth, setExportingMonth] = useState<string | null>(null);

  const handleDirectExport = async (monthKey: string) => {
    try {
      setExportingMonth(monthKey);
      const { exportMonthlyKpiExcel } = await import("@/lib/excelExporter");
      const summary = getSummaryForUserMonth(currentUser.id, monthKey);
      const wawasanLogs = allWawasanLogs.filter(
        (w) => w.user_id === currentUser.id && w.month === monthKey
      );
      const aspectEval =
        allAspectEvaluations.find(
          (e) => e.user_id === currentUser.id && e.month === monthKey
        ) ?? null;

      await exportMonthlyKpiExcel({
        month: monthKey,
        user: currentUser,
        summary,
        wawasanLogs,
        aspectEval,
        projects,
        settings,
      });
      pushToast({
        title: `Excel ${formatMonthLabel(monthKey)} diunduh`,
        tone: "success",
      });
    } finally {
      setExportingMonth(null);
    }
  };

  return (
    <AppShell
      subtitle="ARSIP HISTORIS BULANAN · LENGKAP 6 ASPEK KPI"
      title="Riwayat & Arsip KPI"
      showExportButton={false}
    >
      <div className="space-y-4 rounded-2xl border border-line-subtle bg-panel p-5">
        {availableHistoryMonths.map((monthKey) => {
          const summary = getSummaryForUserMonth(currentUser.id, monthKey);
          const isSelected = monthKey === currentMonth;
          const isRealCurrent = monthKey === realCurrentMonth;

          return (
            <div
              key={monthKey}
              className={`space-y-4 rounded-xl border bg-card p-5 transition ${
                isSelected ? "border-brand-border" : "border-line-subtle"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`flex h-14 min-w-[72px] items-center justify-center rounded-xl px-3 text-[22px] font-bold tabular-nums ${
                      summary.is_passed
                        ? "bg-brand-soft text-brand-text"
                        : "bg-status-danger-bg text-status-danger"
                    }`}
                  >
                    {summary.overall_score.toFixed(1)}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[16px] font-semibold text-ink-primary">
                        {formatMonthLabel(monthKey)}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          summary.is_passed
                            ? "bg-status-success-bg text-status-success"
                            : "bg-status-warning-bg text-status-warning"
                        }`}
                      >
                        {summary.performance_grade}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-muted">
                      {monthKey}
                      {isRealCurrent ? " · Bulan Berjalan" : ""}
                      {isSelected ? " · Sedang Aktif" : ""} · {summary.done_tasks}/
                      {summary.total_tasks} task selesai
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDirectExport(monthKey)}
                    disabled={exportingMonth === monthKey}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border px-3 py-1.5 text-[12px] font-medium text-ink-primary hover:bg-brand-soft disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5 text-brand-text" />
                    <span>
                      {exportingMonth === monthKey ? "Menyiapkan..." : "Ekspor Excel"}
                    </span>
                  </button>
                  <Link
                    href={`/?month=${monthKey}`}
                    onClick={() => setCurrentMonth(monthKey)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-[12px] font-medium text-ink-on-brand shadow-brand hover:bg-brand-hover"
                  >
                    <span>Buka / Edit Bulan Ini</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Complete 6-Aspect Breakdown (Audit Bug #5 Fixed!) */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {summary.aspects.map((asp) => (
                  <div
                    key={asp.key}
                    className="rounded-lg border border-line-subtle bg-panel px-3 py-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: asp.colorVar }}
                      />
                      <span className="truncate text-[11px] text-ink-muted">
                        {asp.shortLabel} ({asp.weight}%)
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[15px] font-semibold tabular-nums ${
                        asp.passed ? "text-ink-primary" : "text-status-warning"
                      }`}
                    >
                      {asp.score.toFixed(1)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
