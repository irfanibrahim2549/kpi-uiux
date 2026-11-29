"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";
import { useKpi } from "@/context/KpiProvider";

interface AppShellProps {
  subtitle: string;
  title: string;
  headerMeta?: React.ReactNode;
  headerActions?: React.ReactNode;
  showExportButton?: boolean;
  children: React.ReactNode;
}

/**
 * Lightweight per-page Header + Main Content slot.
 * Sidebar, TopBar, Modals, and Toasts live persistently in root layout
 * (PersistentFrame + GlobalOverlays) so route switches never remount the shell.
 */
export function AppShell({
  subtitle,
  title,
  headerMeta,
  headerActions,
  showExportButton = true,
  children,
}: AppShellProps) {
  const {
    currentMonth,
    currentUser,
    currentMonthSummary,
    currentMonthWawasan,
    currentMonthAspectEval,
    projects,
    settings,
    pushToast,
  } = useKpi();

  const [exporting, setExporting] = useState(false);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const { exportMonthlyKpiExcel } = await import("@/lib/excelExporter");
      await exportMonthlyKpiExcel({
        month: currentMonth,
        user: currentUser,
        summary: currentMonthSummary,
        wawasanLogs: currentMonthWawasan,
        aspectEval: currentMonthAspectEval,
        projects,
        settings,
      });
      pushToast({
        title: "Laporan Excel 6-Sheet diunduh",
        description: `KPI_Report_${currentMonth}_${currentUser.full_name.replace(/\s+/g, "_")}.xlsx`,
        tone: "success",
      });
    } catch (err) {
      pushToast({
        title: "Gagal mengekspor Excel",
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
        tone: "danger",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-5 lg:px-7">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              {subtitle}
            </p>
            <h1 className="mt-0.5 text-[20px] font-semibold tracking-tight text-ink-primary">
              {title}
            </h1>
          </div>
          {headerMeta}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {showExportButton && (
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-lg border border-brand-border bg-transparent px-3.5 py-2 text-[13px] font-medium text-ink-primary transition hover:bg-brand-soft disabled:opacity-60"
            >
              <Download className="h-4 w-4 text-brand-text" />
              <span>{exporting ? "Menyiapkan..." : "Ekspor Excel (.xlsx)"}</span>
            </button>
          )}
          {headerActions}
        </div>
      </div>

      <main className="flex-1 px-4 pb-8 lg:px-7">{children}</main>
    </>
  );
}
