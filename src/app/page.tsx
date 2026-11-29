"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Check,
  ExternalLink,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import {
  formatDateId,
  formatMonthLabel,
  getGreetingByHour,
} from "@/lib/dateUtils";
import type { CalculatedTask } from "@/types/kpi";

export default function OverviewPage() {
  const {
    currentUser,
    currentMonth,
    currentMonthSummary,
    currentMonthWawasan,
    sixMonthTrend,
    settings,
    globalSearch,
    openTaskModal,
    openWawasanModal,
    toggleTaskDone,
    deleteTask,
  } = useKpi();

  const [taskFilter, setTaskFilter] = useState<"all" | "done" | "progress" | "delayed">("all");
  const [openLinkPopoverId, setOpenLinkPopoverId] = useState<string | null>(null);
  const celebratedRef = useRef<string | null>(null);

  // Subtle confetti celebration when target is achieved on current month
  useEffect(() => {
    if (
      currentMonthSummary.has_data &&
      currentMonthSummary.is_passed &&
      celebratedRef.current !== currentMonth
    ) {
      celebratedRef.current = currentMonth;
      import("canvas-confetti")
        .then((mod) => {
          mod.default({
            particleCount: 42,
            spread: 60,
            origin: { y: 0.72 },
            colors: ["#7E6BF2", "#6366F1", "#38BDF8", "#34D399"],
          });
        })
        .catch(() => {
          // ignore confetti errors in headless browsers
        });
    }
  }, [currentMonth, currentMonthSummary.has_data, currentMonthSummary.is_passed]);

  const greeting = useMemo(() => getGreetingByHour(), []);

  const filteredTasks = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return currentMonthSummary.tasks.filter((t) => {
      if (taskFilter === "done" && !t.is_done) return false;
      if (taskFilter === "progress" && t.is_done) return false;
      if (taskFilter === "delayed" && !t.is_delayed) return false;
      if (q) {
        const hay = `${t.title} ${t.project_relation} ${t.pic_validation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [currentMonthSummary.tasks, taskFilter, globalSearch]);

  const recentDoneTasks = useMemo(
    () => currentMonthSummary.tasks.filter((t) => t.is_done).slice(0, 3),
    [currentMonthSummary.tasks]
  );
  const recentWawasan = useMemo(
    () => currentMonthWawasan.slice(0, 2),
    [currentMonthWawasan]
  );

  // Radial gauge SVG calculation
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const progressPct = Math.min(100, Math.max(0, currentMonthSummary.overall_score));
  const strokeDashoffset = circumference - (progressPct / 100) * circumference;

  // 6-Month Area Trend Chart SVG points (dynamic baseline = settings.min_overall_score!)
  const chartW = 620;
  const chartH = 156;
  const padX = 28;
  const padTop = 18;
  const padBot = 16;
  const innerH = chartH - padTop - padBot;
  const yForScore = (score: number) =>
    padTop + innerH - (Math.min(100, Math.max(0, score)) / 100) * innerH;

  const trendPoints = sixMonthTrend.map((pt, idx) => {
    const x =
      padX +
      (idx / Math.max(1, sixMonthTrend.length - 1)) * (chartW - padX * 2);
    const y = yForScore(pt.overall_score);
    return { ...pt, x, y };
  });

  const linePath = trendPoints
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    trendPoints.length > 0
      ? `${linePath} L ${trendPoints[trendPoints.length - 1].x.toFixed(1)} ${chartH - padBot} L ${trendPoints[0].x.toFixed(1)} ${chartH - padBot} Z`
      : "";
  const baselineY = yForScore(settings.min_overall_score);

  const completionPct =
    currentMonthSummary.total_tasks > 0
      ? Math.round(
          (currentMonthSummary.done_tasks / currentMonthSummary.total_tasks) * 100
        )
      : 0;

  return (
    <AppShell
      subtitle={`${greeting.toUpperCase()} · ${currentUser.job_title.toUpperCase()}`}
      title="Overview Dashboard"
      headerMeta={
        <div className="hidden items-center gap-5 md:flex">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              STATUS KELULUSAN
            </p>
            <span
              className={`mt-1 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-semibold tabular-nums ${
                !currentMonthSummary.has_data
                  ? "bg-subtle text-ink-muted"
                  : currentMonthSummary.is_passed
                  ? "bg-status-success-bg text-status-success"
                  : "bg-status-warning-bg text-status-warning"
              }`}
            >
              ●{" "}
              {!currentMonthSummary.has_data
                ? "Belum ada data"
                : currentMonthSummary.is_passed
                ? `Memenuhi Target · ${currentMonthSummary.overall_score.toFixed(1)} / ${settings.min_overall_score.toFixed(1)}`
                : `Perlu Evaluasi · ${currentMonthSummary.overall_score.toFixed(1)} / ${settings.min_overall_score.toFixed(1)}`}
            </span>
          </div>
        </div>
      }
      headerActions={
        <button
          type="button"
          onClick={() => openTaskModal(null)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand transition hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Task</span>
        </button>
      }
    >
      {/* Main Nested Rounded Panel */}
      <div className="space-y-5 rounded-2xl border border-line-subtle bg-panel p-5">
        {/* ROW 1: SPOTLIGHT 3 COLUMNS */}
        <div className="grid gap-4 xl:grid-cols-12">
          {/* 1A. Overall KPI Card */}
          <div className="flex flex-col items-center justify-between rounded-xl border border-line-subtle bg-card p-5 xl:col-span-3">
            <div className="flex w-full items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                OVERALL KPI
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  !currentMonthSummary.has_data
                    ? "bg-subtle text-ink-muted"
                    : currentMonthSummary.is_passed
                    ? "bg-status-success-bg text-status-success"
                    : "bg-status-warning-bg text-status-warning"
                }`}
              >
                {!currentMonthSummary.has_data
                  ? "Belum ada data"
                  : currentMonthSummary.is_passed
                  ? "Memenuhi Target"
                  : "Perlu Evaluasi"}
              </span>
            </div>

            <div className="relative my-3 flex h-36 w-36 items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 144 144">
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="var(--bg-brand-soft)"
                  strokeWidth="12"
                />
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="var(--bg-brand)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-[28px] font-bold leading-none tabular-nums text-ink-primary">
                  {currentMonthSummary.overall_score.toFixed(1)}
                </span>
                <span className="mt-1 text-[11px] text-ink-muted">dari 100.0</span>
              </div>
            </div>

            <div className="flex w-full items-center justify-between rounded-lg bg-subtle px-3 py-2 text-[12px]">
              <span className="text-ink-secondary tabular-nums">
                Target Min: {settings.min_overall_score.toFixed(1)}
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  currentMonthSummary.overall_score >= settings.min_overall_score
                    ? "text-status-success"
                    : "text-status-danger"
                }`}
              >
                {currentMonthSummary.overall_score >= settings.min_overall_score
                  ? "+"
                  : ""}
                {(
                  currentMonthSummary.overall_score - settings.min_overall_score
                ).toFixed(1)}{" "}
                pt
              </span>
            </div>
          </div>

          {/* 1B. Enam Aspek KPI Berbobot (Harmonious Palette) */}
          <div className="flex flex-col justify-between rounded-xl border border-line-subtle bg-card p-5 xl:col-span-6">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                ENAM ASPEK KPI BERBOBOT
              </span>
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                100% bobot
              </span>
            </div>

            <div className="my-3 space-y-3">
              {currentMonthSummary.aspects.map((asp) => (
                <div
                  key={asp.key}
                  className="grid grid-cols-[160px_1fr_44px_36px] items-center gap-3 sm:grid-cols-[185px_1fr_48px_38px]"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: asp.colorVar }}
                    />
                    <span className="truncate text-[12px] font-medium text-ink-primary">
                      {asp.shortLabel}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, asp.score))}%`,
                        backgroundColor: asp.colorVar,
                      }}
                    />
                  </div>
                  <span
                    className={`text-right text-[12px] font-semibold tabular-nums ${
                      asp.passed ? "text-ink-primary" : "text-status-warning"
                    }`}
                  >
                    {asp.score.toFixed(1)}
                  </span>
                  <span className="text-right text-[11px] tabular-nums text-ink-muted">
                    {asp.weight}%
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-line-subtle pt-2.5 text-[11px] text-ink-muted">
              <span>Predikat: {currentMonthSummary.performance_grade}</span>
              <Link
                href={`/methodology?month=${currentMonth}`}
                className="font-medium text-brand-text hover:underline"
              >
                Lihat Rumus →
              </Link>
            </div>
          </div>

          {/* 1C. Fokus Bulan Ini & Quick Action Hub */}
          <div className="flex flex-col justify-between rounded-xl border border-line-subtle bg-card p-5 xl:col-span-3">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                FOKUS BULAN INI
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[28px] font-bold tabular-nums text-ink-primary">
                  {currentMonthSummary.done_tasks} / {currentMonthSummary.total_tasks}
                </span>
                <span className="text-[12px] text-ink-secondary">task selesai</span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-subtle">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <p className="mt-2.5 text-[12px] leading-relaxed text-ink-secondary">
                {currentMonthSummary.total_tasks === 0
                  ? `Belum ada task tercatat di ${formatMonthLabel(currentMonth)}.`
                  : currentMonthSummary.done_tasks === currentMonthSummary.total_tasks
                  ? `Semua task di ${formatMonthLabel(currentMonth)} telah diselesaikan!`
                  : `${
                      currentMonthSummary.total_tasks -
                      currentMonthSummary.done_tasks
                    } task masih In Progress — selesaikan tepat waktu agar skor Pilar 1 optimal.`}
              </p>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => openWawasanModal(null)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-line-subtle bg-subtle py-2 text-[12px] font-medium text-ink-primary transition hover:border-brand"
              >
                <BookOpen className="h-3.5 w-3.5 text-brand-text" />
                <span>+ Log Wawasan Baru</span>
              </button>
              <Link
                href={`/aspects?month=${currentMonth}`}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-line-subtle bg-subtle py-2 text-[12px] font-medium text-brand-text transition hover:border-brand"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Nilai Aspek Non-Task →</span>
              </Link>
            </div>
          </div>
        </div>

        {/* ROW 2: 4 QUICK METRIC CARDS */}
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              TASK SELESAI
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {currentMonthSummary.done_tasks} / {currentMonthSummary.total_tasks}
            </p>
            <p className="mt-1 text-[12px] text-status-success tabular-nums">
              {completionPct}% selesai bulan ini
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              TEPAT WAKTU
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {currentMonthSummary.on_time_percentage.toFixed(1)}%
            </p>
            <p
              className={`mt-1 text-[12px] ${
                currentMonthSummary.delayed_tasks > 0
                  ? "text-status-warning"
                  : "text-status-success"
              }`}
            >
              {currentMonthSummary.delayed_tasks} task mengalami delay
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              POIN WAWASAN
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {currentMonthSummary.wawasan_total_points} pt
            </p>
            <p className="mt-1 text-[12px] text-brand-text tabular-nums">
              {currentMonthWawasan.length} sesi tercatat · skor {currentMonthSummary.wawasan_score.toFixed(1)}
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              SKOR NON-TASK
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {currentMonthSummary.avg_non_task}
            </p>
            <p className="mt-1 text-[12px] text-ink-secondary">
              Rata-rata DS, SOP & Absensi
            </p>
          </div>
        </div>

        {/* ROW 3: 6-MONTH TREND CHART + RECENT ACTIVITY */}
        <div className="grid gap-4 xl:grid-cols-12">
          {/* 3A. 6-Month Area Trend Chart */}
          <div className="rounded-xl border border-line-subtle bg-card p-5 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  TREN PERFORMA 6 BULAN
                </p>
                <h2 className="text-[14px] font-semibold text-ink-primary">
                  {sixMonthTrend[0]?.shortLabel} – {formatMonthLabel(currentMonth)}
                </h2>
              </div>
              <div className="flex items-center gap-4 text-[11px]">
                <span className="font-medium text-brand-text">● Skor Overall</span>
                <span className="text-ink-muted tabular-nums">
                  --- Target Min ({settings.min_overall_score.toFixed(1)})
                </span>
              </div>
            </div>

            <div className="mt-3 w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-[164px] w-full min-w-[440px]"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="kpixTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--bg-brand)" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="var(--bg-brand)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {/* Dynamic Target Baseline (Audit Bug #7 Fixed!) */}
                <line
                  x1={padX}
                  y1={baselineY}
                  x2={chartW - padX}
                  y2={baselineY}
                  stroke="var(--text-muted)"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                  strokeDasharray="5 5"
                />
                {areaPath && <path d={areaPath} fill="url(#kpixTrendGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="var(--bg-brand)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {trendPoints.map((pt) => {
                  const isActive = pt.month === currentMonth;
                  return (
                    <g key={pt.month}>
                      {isActive && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="9"
                          fill="var(--bg-brand)"
                          fillOpacity="0.28"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? "5" : "3.5"}
                        fill="var(--bg-brand)"
                        stroke={isActive ? "#FFFFFF" : "none"}
                        strokeWidth={isActive ? "2" : "0"}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-2 grid grid-cols-6 gap-2 text-center">
              {sixMonthTrend.map((pt) => {
                const active = pt.month === currentMonth;
                return (
                  <div key={pt.month}>
                    <p
                      className={`text-[11px] ${
                        active ? "font-semibold text-brand-text" : "text-ink-muted"
                      }`}
                    >
                      {pt.shortLabel}
                    </p>
                    <p
                      className={`text-[12px] font-semibold tabular-nums ${
                        active ? "text-brand-text" : "text-ink-secondary"
                      }`}
                    >
                      {pt.overall_score.toFixed(1)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3B. Recent Activity */}
          <div className="flex flex-col justify-between rounded-xl border border-line-subtle bg-card p-5 xl:col-span-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  AKTIVITAS TERBARU
                </span>
                <Link
                  href={`/tasks?month=${currentMonth}`}
                  className="text-[12px] font-medium text-brand-text hover:underline"
                >
                  Lihat semua →
                </Link>
              </div>

              <div className="mt-3 space-y-2.5">
                {recentDoneTasks.length === 0 && recentWawasan.length === 0 ? (
                  <p className="rounded-lg bg-subtle p-4 text-center text-[12px] text-ink-muted">
                    Belum ada aktivitas selesai pada periode ini.
                  </p>
                ) : (
                  <>
                    {recentDoneTasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center gap-3 rounded-lg bg-subtle px-3 py-2.5"
                      >
                        <span className="shrink-0 rounded bg-status-success-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-status-success">
                          DONE
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-medium text-ink-primary">
                            {t.title}
                          </p>
                          <p className="text-[11px] tabular-nums text-ink-muted">
                            {t.priority} · {t.final_score.toFixed(1)} pt ·{" "}
                            {formatDateId(t.completed_date)}
                          </p>
                        </div>
                      </div>
                    ))}
                    {recentWawasan.map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center gap-3 rounded-lg bg-subtle px-3 py-2.5"
                      >
                        <span className="shrink-0 rounded bg-brand-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-brand-text">
                          WAWASAN
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-medium text-ink-primary">
                            {w.title}
                          </p>
                          <p className="text-[11px] tabular-nums text-ink-muted">
                            +{w.points} pt · {formatDateId(w.activity_date)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ROW 4: TASK PERFORMANCE MANAGER TABLE */}
        <div className="rounded-xl border border-line-subtle bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                TASK PERFORMANCE MANAGER
              </span>
              {[
                { key: "all" as const, label: `Semua (${currentMonthSummary.total_tasks})` },
                { key: "done" as const, label: `Done (${currentMonthSummary.done_tasks})` },
                {
                  key: "progress" as const,
                  label: `In Progress (${
                    currentMonthSummary.total_tasks - currentMonthSummary.done_tasks
                  })`,
                },
                {
                  key: "delayed" as const,
                  label: `Delayed (${currentMonthSummary.delayed_tasks})`,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTaskFilter(tab.key)}
                  className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition ${
                    taskFilter === tab.key
                      ? "bg-brand text-ink-on-brand"
                      : "bg-subtle text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              href={`/tasks?month=${currentMonth}`}
              className="text-[12px] font-medium text-brand-text hover:underline"
            >
              Buka Halaman Task Lengkap →
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[920px] border-separate border-spacing-y-2 text-left">
              <thead>
                <tr className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3 py-1">Task & Relasi Project</th>
                  <th className="px-2 py-1">Tipe</th>
                  <th className="px-2 py-1">Prioritas</th>
                  <th className="px-2 py-1">Multi-Link</th>
                  <th className="px-2 py-1">Timeline</th>
                  <th className="px-2 py-1">Kualitas</th>
                  <th className="px-2 py-1 text-right">Skor</th>
                  <th className="px-2 py-1 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="rounded-lg bg-panel px-4 py-8 text-center text-[13px] text-ink-muted"
                    >
                      Belum ada task yang sesuai filter pada {formatMonthLabel(currentMonth)}.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((t: CalculatedTask) => {
                    const extraCount = Math.max(0, t.task_links.length - 2);
                    const checks = [
                      t.business_validation,
                      t.negative_case,
                      t.usability_testing,
                      t.has_prototype_link,
                    ];
                    return (
                      <tr
                        key={t.id}
                        className="rounded-lg bg-panel text-[13px] transition hover:bg-card-hover"
                      >
                        <td className="rounded-l-lg border-y border-l border-line-subtle px-3 py-3">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => toggleTaskDone(t.id)}
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                                t.is_done
                                  ? "border-brand bg-brand text-white"
                                  : "border-line-default bg-input"
                              }`}
                              title="Toggle selesai"
                            >
                              {t.is_done && <Check className="h-3 w-3" />}
                            </button>
                            <div className="min-w-0">
                              <p className="font-medium text-ink-primary">{t.title}</p>
                              <p className="text-[11px] text-ink-muted">
                                {t.project_relation} · PIC: {t.pic_validation || "-"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="border-y border-line-subtle px-2 py-3">
                          <span className="rounded bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-text">
                            {t.project_type}
                          </span>
                        </td>
                        <td className="border-y border-line-subtle px-2 py-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                              t.priority === "P1"
                                ? "bg-status-danger-bg text-status-danger"
                                : t.priority === "P2"
                                ? "bg-status-warning-bg text-status-warning"
                                : "bg-brand-soft text-brand-text"
                            }`}
                          >
                            {t.priority} · {t.priority_multiplier}x
                          </span>
                        </td>
                        <td className="relative border-y border-line-subtle px-2 py-3">
                          <div className="flex flex-wrap items-center gap-1">
                            {t.task_links.slice(0, 2).map((lnk) => (
                              <a
                                key={lnk.id}
                                href={lnk.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded bg-subtle px-2 py-0.5 text-[11px] font-medium text-brand-text hover:bg-brand-soft"
                              >
                                <span className="capitalize">{lnk.type}</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            ))}
                            {extraCount > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenLinkPopoverId(
                                    openLinkPopoverId === t.id ? null : t.id
                                  )
                                }
                                className="rounded bg-brand-soft px-1.5 py-0.5 text-[11px] font-semibold text-brand-text"
                              >
                                +{extraCount} link
                              </button>
                            )}
                          </div>
                          {openLinkPopoverId === t.id && (
                            <div className="absolute left-0 top-12 z-20 w-64 space-y-1 rounded-xl border border-line-default bg-panel p-2.5 shadow-modal">
                              <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                                Semua Tautan ({t.task_links.length})
                              </p>
                              {t.task_links.map((lnk) => (
                                <a
                                  key={lnk.id}
                                  href={lnk.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center justify-between rounded-md bg-card px-2.5 py-1.5 text-[11px] text-ink-primary hover:bg-brand-soft"
                                >
                                  <span className="truncate">
                                    {lnk.label || lnk.type}
                                  </span>
                                  <ExternalLink className="h-3 w-3 shrink-0 text-brand-text" />
                                </a>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="border-y border-line-subtle px-2 py-3 text-[12px]">
                          {t.is_delayed ? (
                            <span className="font-medium text-status-danger tabular-nums">
                              Delay {t.delay_days}h (-{t.delay_penalty_total}%)
                            </span>
                          ) : t.is_done ? (
                            <span className="font-medium text-status-success">
                              Tepat waktu
                            </span>
                          ) : (
                            <span className="text-ink-secondary">
                              Due {formatDateId(t.end_date)}
                            </span>
                          )}
                        </td>
                        <td className="border-y border-line-subtle px-2 py-3">
                          <div className="flex items-center gap-1.5">
                            {checks.map((ok, i) => (
                              <span
                                key={i}
                                className={`h-2 w-2 rounded-full ${
                                  ok ? "bg-status-success" : "bg-subtle"
                                }`}
                              />
                            ))}
                            <span className="ml-1 text-[11px] tabular-nums text-ink-secondary">
                              {t.quality_score.toFixed(0)}pt
                            </span>
                          </div>
                        </td>
                        <td className="border-y border-line-subtle px-2 py-3 text-right tabular-nums">
                          <p className="font-semibold text-ink-primary">
                            {t.final_score.toFixed(1)}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {t.is_done ? `${t.weighted_score.toFixed(1)}w` : "In Progress"}
                          </p>
                        </td>
                        <td className="rounded-r-lg border-y border-r border-line-subtle px-2 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openTaskModal(t)}
                              className="rounded p-1.5 text-ink-muted hover:bg-subtle hover:text-ink-primary"
                              title="Edit task"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTask(t.id)}
                              className="rounded p-1.5 text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"
                              title="Hapus task"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
