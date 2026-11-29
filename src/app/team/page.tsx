"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download, ShieldAlert, UserPlus, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import { formatMonthLabel } from "@/lib/dateUtils";
import { round1 } from "@/lib/kpiCalculator";

export default function TeamMonitoringPage() {
  const {
    isAdminOrLead,
    currentMonth,
    teamUsers,
    getSummaryForUserMonth,
    allWawasanLogs,
    allAspectEvaluations,
    projects,
    settings,
    globalSearch,
    openInviteModal,
    saveAspectEvaluation,
    pushToast,
  } = useKpi();

  const activeMembers = useMemo(
    () => teamUsers.filter((u) => u.is_active),
    [teamUsers]
  );

  const memberSummaries = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return activeMembers
      .map((user) => ({
        user,
        summary: getSummaryForUserMonth(user.id, currentMonth),
      }))
      .filter(({ user }) => {
        if (!q) return true;
        return `${user.full_name} ${user.job_title} ${user.email}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.summary.overall_score - a.summary.overall_score);
  }, [activeMembers, getSummaryForUserMonth, currentMonth, globalSearch]);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [inspectorDismissed, setInspectorDismissed] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewDs, setReviewDs] = useState(80);
  const [reviewSop, setReviewSop] = useState(80);
  const [reviewAbs, setReviewAbs] = useState(90);

  useEffect(() => {
    if (memberSummaries.length === 0) {
      setSelectedUserId(null);
      return;
    }
    if (inspectorDismissed) return;
    if (
      !selectedUserId ||
      !memberSummaries.some((m) => m.user.id === selectedUserId)
    ) {
      setSelectedUserId(memberSummaries[0].user.id);
    }
  }, [memberSummaries, selectedUserId, inspectorDismissed]);

  const selected = useMemo(
    () => memberSummaries.find((m) => m.user.id === selectedUserId) ?? null,
    [memberSummaries, selectedUserId]
  );

  useEffect(() => {
    if (!selected) return;
    setReviewOpen(false);
    setReviewDs(selected.summary.design_system_score);
    setReviewSop(selected.summary.sop_score);
    setReviewAbs(selected.summary.absensi_score);
  }, [selected]);

  const teamAvg = useMemo(() => {
    if (memberSummaries.length === 0) return 0;
    const total = memberSummaries.reduce(
      (s, m) => s + m.summary.overall_score,
      0
    );
    return round1(total / memberSummaries.length);
  }, [memberSummaries]);

  const passedCount = memberSummaries.filter((m) => m.summary.is_passed).length;
  const totalDoneTasks = memberSummaries.reduce(
    (s, m) => s + m.summary.done_tasks,
    0
  );
  const totalDelayedTasks = memberSummaries.reduce(
    (s, m) => s + m.summary.delayed_tasks,
    0
  );

  const handleExportMemberExcel = async () => {
    if (!selected) return;
    try {
      setExportingId(selected.user.id);
      const { exportMonthlyKpiExcel } = await import("@/lib/excelExporter");
      const wawasanLogs = allWawasanLogs.filter(
        (w) => w.user_id === selected.user.id && w.month === currentMonth
      );
      const aspectEval =
        allAspectEvaluations.find(
          (e) => e.user_id === selected.user.id && e.month === currentMonth
        ) ?? null;

      await exportMonthlyKpiExcel({
        month: currentMonth,
        user: selected.user,
        summary: selected.summary,
        wawasanLogs,
        aspectEval,
        projects,
        settings,
      });
      pushToast({
        title: `Excel KPI ${selected.user.full_name} diunduh`,
        tone: "success",
      });
    } finally {
      setExportingId(null);
    }
  };

  const handleSaveMemberReview = async () => {
    if (!selected) return;
    const existing = allAspectEvaluations.find(
      (e) => e.user_id === selected.user.id && e.month === currentMonth
    );
    await saveAspectEvaluation(
      {
        design_system_score: reviewDs,
        design_system_notes: existing?.design_system_notes ?? "",
        design_system_links: existing?.design_system_links ?? {},
        sop_score: reviewSop,
        sop_notes: existing?.sop_notes ?? "",
        absensi_score: reviewAbs,
        absensi_notes: existing?.absensi_notes ?? "",
      },
      selected.user.id
    );
    setReviewOpen(false);
  };

  if (!isAdminOrLead) {
    return (
      <AppShell
        subtitle="AKSES TERBATAS"
        title="Monitoring KPI Tim"
        showExportButton={false}
      >
        <div className="flex flex-col items-center rounded-2xl border border-line-subtle bg-panel p-12 text-center">
          <ShieldAlert className="h-10 w-10 text-status-warning" />
          <h2 className="mt-3 text-[16px] font-semibold text-ink-primary">
            Halaman Khusus Admin &amp; Lead
          </h2>
          <p className="mt-1 max-w-md text-[13px] text-ink-secondary">
            Role akun kamu saat ini adalah <strong>Member</strong>. Data KPI
            anggota tim lain terlindungi oleh kebijakan Row Level Security (RLS).
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      subtitle="WORKSPACE TIM · KHUSUS ADMIN & LEAD"
      title={`Monitoring KPI Tim · ${formatMonthLabel(currentMonth)}`}
      showExportButton={false}
      headerActions={
        <button
          type="button"
          onClick={openInviteModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand hover:bg-brand-hover"
        >
          <UserPlus className="h-4 w-4" />
          <span>Undang Anggota</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        {/* LEFT PANEL */}
        <div className="min-w-0 flex-1 space-y-4 rounded-2xl border border-line-subtle bg-panel p-5">
          {/* 4 Team Summary Metrics */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                RATA-RATA KPI TIM
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-brand-text">
                {teamAvg.toFixed(1)}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                LULUS TARGET (≥{settings.min_overall_score})
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-status-success">
                {passedCount} / {memberSummaries.length}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                TASK SELESAI TIM
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
                {totalDoneTasks}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                TOTAL DELAY TIM
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-status-warning">
                {totalDelayedTasks}
              </p>
            </div>
          </div>

          {/* Member Performance List */}
          <div className="space-y-2.5">
            {memberSummaries.map(({ user, summary }) => {
              const isSelected = user.id === selected?.user.id;
              const initials = user.full_name
                .split(" ")
                .map((s) => s[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

              return (
                <div
                  key={user.id}
                  onClick={() => {
                    setInspectorDismissed(false);
                    setSelectedUserId(user.id);
                  }}
                  className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5 transition-all ${
                    isSelected
                      ? "bg-brand text-ink-on-brand shadow-brand"
                      : "border border-line-subtle bg-card text-ink-primary hover:bg-card-hover"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        isSelected
                          ? "bg-brand-hover text-white"
                          : "bg-brand-soft text-brand-text"
                      }`}
                    >
                      {initials}
                    </span>
                    <div>
                      <p
                        className={`text-[13px] font-semibold ${
                          isSelected ? "text-white" : "text-ink-primary"
                        }`}
                      >
                        {user.full_name}
                      </p>
                      <p
                        className={`text-[12px] ${
                          isSelected ? "text-white/85" : "text-ink-secondary"
                        }`}
                      >
                        {user.job_title} · {summary.done_tasks}/{summary.total_tasks}{" "}
                        done · {summary.delayed_tasks} delay
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                        isSelected
                          ? "bg-brand-hover text-white"
                          : summary.is_passed
                          ? "bg-status-success-bg text-status-success"
                          : "bg-status-warning-bg text-status-warning"
                      }`}
                    >
                      {summary.performance_grade.split(" (")[0]}
                    </span>
                    <span
                      className={`min-w-[44px] text-right text-[18px] font-bold tabular-nums ${
                        isSelected ? "text-white" : "text-ink-primary"
                      }`}
                    >
                      {summary.overall_score.toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT INSPECTOR DRILL-DOWN PANEL (356px) */}
        {selected && (
          <aside className="w-full shrink-0 space-y-5 rounded-2xl border border-line-subtle bg-panel p-5 xl:sticky xl:top-20 xl:w-[360px]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-white shadow-brand">
                  {selected.user.full_name
                    .split(" ")
                    .map((s) => s[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
                    DRILL-DOWN · {formatMonthLabel(currentMonth).toUpperCase()}
                  </p>
                  <h2 className="truncate text-[16px] font-semibold text-ink-primary">
                    {selected.user.full_name}
                  </h2>
                  <p className="truncate text-[12px] text-ink-muted">
                    {selected.user.job_title} · {selected.user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectorDismissed(true);
                  setSelectedUserId(null);
                }}
                className="rounded p-1 text-ink-muted hover:bg-card hover:text-ink-primary"
                title="Tutup panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-brand-border bg-brand-soft px-4 py-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
                  OVERALL KPI
                </p>
                <p className="text-[22px] font-bold tabular-nums text-ink-primary">
                  {selected.summary.overall_score.toFixed(1)}{" "}
                  <span className="text-[12px] font-normal text-ink-muted">/ 100</span>
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  selected.summary.is_passed
                    ? "bg-status-success-bg text-status-success"
                    : "bg-status-warning-bg text-status-warning"
                }`}
              >
                {selected.summary.performance_grade.split(" (")[0]}
              </span>
            </div>

            <div className="space-y-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                BREAKDOWN 6 ASPEK KPI
              </p>
              {selected.summary.aspects.map((asp) => (
                <div key={asp.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-ink-secondary">
                      {asp.shortLabel} ({asp.weight}%)
                    </span>
                    <span className="font-semibold tabular-nums text-ink-primary">
                      {asp.score.toFixed(1)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, asp.score))}%`,
                        backgroundColor: asp.colorVar,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Inline Non-Task Review for Lead/Admin */}
            {reviewOpen && (
              <div className="space-y-2.5 rounded-xl border border-line-default bg-card p-3.5">
                <p className="text-[11px] font-semibold text-ink-primary">
                  Review Skor Non-Task ({selected.user.full_name})
                </p>
                {[
                  { label: "Design System", val: reviewDs, set: setReviewDs },
                  { label: "SOP & Handoff", val: reviewSop, set: setReviewSop },
                  { label: "Absensi", val: reviewAbs, set: setReviewAbs },
                ].map((f) => (
                  <div
                    key={f.label}
                    className="flex items-center justify-between text-[12px]"
                  >
                    <span className="text-ink-secondary">{f.label}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={f.val}
                      onChange={(e) => f.set(Number(e.target.value))}
                      className="w-16 rounded border border-line-default bg-input px-2 py-1 text-right font-semibold tabular-nums text-ink-primary"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleSaveMemberReview}
                  className="w-full rounded-lg bg-brand py-1.5 text-[12px] font-semibold text-ink-on-brand"
                >
                  Simpan Review Non-Task
                </button>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleExportMemberExcel}
                disabled={exportingId === selected.user.id}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[12px] font-semibold text-ink-on-brand shadow-brand hover:bg-brand-hover disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {exportingId === selected.user.id
                    ? "Menyiapkan..."
                    : `Ekspor Excel 6-Sheet (${selected.user.full_name})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setReviewOpen((v) => !v)}
                className="w-full rounded-lg border border-brand-border py-2 text-[12px] font-medium text-ink-primary hover:bg-brand-soft"
              >
                {reviewOpen ? "Tutup Form Review" : "Review Aspek Non-Task Anggota"}
              </button>
            </div>
          </aside>
        )}
      </div>
    </AppShell>
  );
}
