"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import { formatDateId, formatMonthLabel } from "@/lib/dateUtils";
import type { PriorityLevel, ProjectType } from "@/types/kpi";

export default function TasksPage() {
  const {
    currentMonth,
    currentMonthSummary,
    projects,
    settings,
    globalSearch,
    openTaskModal,
    toggleTaskDone,
    deleteTask,
  } = useKpi();

  const [localSearch, setLocalSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "done" | "progress" | "delayed">("all");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | PriorityLevel>("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | ProjectType>("ALL");
  const [projectFilter, setProjectFilter] = useState<string>("ALL");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [inspectorDismissed, setInspectorDismissed] = useState(false);

  const filteredTasks = useMemo(() => {
    const q = `${localSearch} ${globalSearch}`.trim().toLowerCase();
    return currentMonthSummary.tasks.filter((t) => {
      if (statusFilter === "done" && !t.is_done) return false;
      if (statusFilter === "progress" && t.is_done) return false;
      if (statusFilter === "delayed" && !t.is_delayed) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (typeFilter !== "ALL" && t.project_type !== typeFilter) return false;
      if (projectFilter !== "ALL" && t.project_relation !== projectFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.project_relation} ${t.pic_validation} ${t.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    currentMonthSummary.tasks,
    localSearch,
    globalSearch,
    statusFilter,
    priorityFilter,
    typeFilter,
    projectFilter,
  ]);

  // Auto-select first task only if user has not manually closed the inspector
  useEffect(() => {
    if (filteredTasks.length === 0) {
      setSelectedTaskId(null);
      return;
    }
    if (inspectorDismissed) return;
    if (!selectedTaskId || !filteredTasks.some((t) => t.id === selectedTaskId)) {
      setSelectedTaskId(filteredTasks[0].id);
    }
  }, [filteredTasks, selectedTaskId, inspectorDismissed]);

  const selectedTask = useMemo(
    () => filteredTasks.find((t) => t.id === selectedTaskId) ?? null,
    [filteredTasks, selectedTaskId]
  );

  const isSelectedUx = selectedTask?.project_type === "UX Research";

  return (
    <AppShell
      subtitle="PILAR 1 (35%) · FAIR PRIORITY DELAY ENGINE"
      title="Task & Kualitas Desain"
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
      {/* Split Workspace: Left Tasks List + Right Inspector Panel (Cocreate signature!) */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        {/* LEFT PANEL */}
        <div className="min-w-0 flex-1 space-y-4 rounded-2xl border border-line-subtle bg-panel p-5">
          {/* 4 Metric Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                TOTAL TASKS
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
                {currentMonthSummary.total_tasks}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                SELESAI (DONE)
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-status-success">
                {currentMonthSummary.done_tasks}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                MENGALAMI DELAY
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-status-danger">
                {currentMonthSummary.delayed_tasks}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-card p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                SKOR TASK RATA-RATA
              </p>
              <p className="mt-1 text-[22px] font-bold tabular-nums text-brand-text">
                {currentMonthSummary.task_score.toFixed(1)}
              </p>
            </div>
          </div>

          {/* Search & Multi-Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "all" as const, label: `Semua (${currentMonthSummary.total_tasks})` },
                { key: "done" as const, label: `Done (${currentMonthSummary.done_tasks})` },
                {
                  key: "progress" as const,
                  label: `In Progress (${
                    currentMonthSummary.total_tasks - currentMonthSummary.done_tasks
                  })`,
                },
                { key: "delayed" as const, label: `Delayed (${currentMonthSummary.delayed_tasks})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStatusFilter(t.key)}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                    statusFilter === t.key
                      ? "bg-brand text-ink-on-brand shadow-brand"
                      : "bg-subtle text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Filter judul / PIC..."
                  className="h-8 w-44 rounded-lg border border-line-subtle bg-input pl-8 pr-2.5 text-[12px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as "ALL" | PriorityLevel)}
                className="h-8 rounded-lg border border-line-subtle bg-card px-2.5 text-[12px] text-ink-secondary focus:border-brand focus:outline-none"
              >
                <option value="ALL">Semua Prioritas</option>
                <option value="P1">P1 (5x)</option>
                <option value="P2">P2 (4x)</option>
                <option value="P3">P3 (3x)</option>
                <option value="P4">P4 (2x)</option>
                <option value="P5">P5 (1x)</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as "ALL" | ProjectType)}
                className="h-8 rounded-lg border border-line-subtle bg-card px-2.5 text-[12px] text-ink-secondary focus:border-brand focus:outline-none"
              >
                <option value="ALL">Semua Tipe</option>
                <option value="UI Design">UI Design</option>
                <option value="UX Research">UX Research</option>
              </select>

              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="h-8 rounded-lg border border-line-subtle bg-card px-2.5 text-[12px] text-ink-secondary focus:border-brand focus:outline-none"
              >
                <option value="ALL">Semua Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Interactive Task Card Rows (Selected = Solid Electric Violet persis Cocreate!) */}
          <div className="space-y-2.5">
            {filteredTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-default bg-card p-10 text-center">
                <p className="text-[14px] font-medium text-ink-primary">
                  Tidak ada task ditemukan
                </p>
                <p className="mt-1 text-[12px] text-ink-muted">
                  Tambahkan task baru untuk periode {formatMonthLabel(currentMonth)} atau ubah filter pencarian.
                </p>
                <button
                  type="button"
                  onClick={() => openTaskModal(null)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[12px] font-medium text-ink-on-brand"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Task Pertama
                </button>
              </div>
            ) : (
              filteredTasks.map((t) => {
                const isSelected = t.id === selectedTask?.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      setInspectorDismissed(false);
                      setSelectedTaskId(t.id);
                    }}
                    className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5 transition-all ${
                      isSelected
                        ? "bg-brand text-ink-on-brand shadow-brand"
                        : "border border-line-subtle bg-card text-ink-primary hover:bg-card-hover"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTaskDone(t.id);
                        }}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          isSelected
                            ? t.is_done
                              ? "border-white/40 bg-brand-hover text-white"
                              : "border-white/50 bg-transparent"
                            : t.is_done
                            ? "border-brand bg-brand text-white"
                            : "border-line-default bg-input"
                        }`}
                        title="Toggle selesai"
                      >
                        {t.is_done && <Check className="h-3.5 w-3.5" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`truncate text-[13px] font-semibold ${
                              isSelected ? "text-white" : "text-ink-primary"
                            }`}
                          >
                            {t.title}
                          </span>
                        </div>
                        <p
                          className={`mt-0.5 truncate text-[12px] ${
                            isSelected ? "text-white/85" : "text-ink-secondary"
                          }`}
                        >
                          {t.project_relation} · {t.project_type} ·{" "}
                          {t.task_links.length} tautan · PIC: {t.pic_validation || "-"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          isSelected
                            ? "bg-brand-hover text-white"
                            : t.priority === "P1"
                            ? "bg-status-danger-bg text-status-danger"
                            : t.priority === "P2"
                            ? "bg-status-warning-bg text-status-warning"
                            : "bg-brand-soft text-brand-text"
                        }`}
                      >
                        {t.priority} · {t.priority_multiplier}x
                      </span>

                      <div className="min-w-[84px] text-right tabular-nums">
                        <p
                          className={`text-[13px] font-semibold ${
                            isSelected ? "text-white" : "text-ink-primary"
                          }`}
                        >
                          {t.final_score.toFixed(1)} pt
                        </p>
                        <p
                          className={`text-[11px] ${
                            isSelected
                              ? "text-white/85"
                              : t.is_delayed
                              ? "text-status-danger"
                              : "text-ink-muted"
                          }`}
                        >
                          {t.is_delayed
                            ? `Delay ${t.delay_days}h (-${t.delay_penalty_total}%)`
                            : t.is_done
                            ? "Tepat waktu"
                            : `Due ${formatDateId(t.end_date)}`}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT INSPECTOR PANEL (352px — 100% Cocreate signature!) */}
        {selectedTask && (
          <aside className="w-full shrink-0 space-y-5 rounded-2xl border border-line-subtle bg-panel p-5 xl:sticky xl:top-20 xl:w-[356px]">
            {/* Inspector Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
                  SELECTED TASK INSPECTOR
                </p>
                <h2 className="mt-1 text-[16px] font-semibold leading-snug text-ink-primary">
                  {selectedTask.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectorDismissed(true);
                  setSelectedTaskId(null);
                }}
                className="rounded p-1 text-ink-muted hover:bg-card hover:text-ink-primary"
                title="Tutup panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Score Summary Strip */}
            <div className="flex items-center justify-between rounded-xl border border-brand-border bg-brand-soft px-4 py-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
                  SKOR AKHIR TASK
                </p>
                <p className="mt-0.5 text-[22px] font-bold tabular-nums text-ink-primary">
                  {selectedTask.final_score.toFixed(1)}{" "}
                  <span className="text-[12px] font-normal text-ink-muted">/ 100</span>
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-[12px] font-semibold text-brand-text">
                  {selectedTask.weighted_score.toFixed(1)} weighted
                </p>
                <p
                  className={`text-[11px] ${
                    selectedTask.is_delayed
                      ? "text-status-danger"
                      : "text-status-success"
                  }`}
                >
                  Penalti delay: {selectedTask.delay_penalty_total}%
                </p>
              </div>
            </div>

            {/* DETAILS */}
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                DETAILS
              </p>
              {[
                { k: "Relasi Project", v: selectedTask.project_relation },
                { k: "Tipe Project", v: selectedTask.project_type, cls: "text-brand-text" },
                {
                  k: "Prioritas",
                  v: `${selectedTask.priority} · ${selectedTask.priority_multiplier}x (-${selectedTask.penalty_rate}%/hari)`,
                  cls: selectedTask.priority === "P1" ? "text-status-danger" : "text-ink-primary",
                },
                {
                  k: "Status",
                  v: selectedTask.is_done
                    ? selectedTask.is_delayed
                      ? `Done (Delay ${selectedTask.delay_days}h)`
                      : "Done · Tepat Waktu"
                    : "In Progress",
                  cls: selectedTask.is_done
                    ? selectedTask.is_delayed
                      ? "text-status-danger"
                      : "text-status-success"
                    : "text-status-warning",
                },
                { k: "PIC Validasi", v: selectedTask.pic_validation || "-" },
              ].map((row) => (
                <div
                  key={row.k}
                  className="flex items-center justify-between text-[12px]"
                >
                  <span className="text-ink-muted">{row.k}</span>
                  <span className={`font-medium ${row.cls ?? "text-ink-primary"}`}>
                    {row.v}
                  </span>
                </div>
              ))}
            </div>

            {/* DATES & PERIODE KPI */}
            <div className="space-y-2 border-t border-line-subtle pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                DATES & PERIODE KPI
              </p>
              {[
                { k: "Periode KPI", v: formatMonthLabel(selectedTask.month), cls: "text-brand-text" },
                { k: "Start Date", v: formatDateId(selectedTask.start_date) },
                { k: "End Date", v: formatDateId(selectedTask.end_date) },
                {
                  k: "Completed Date",
                  v: selectedTask.completed_date
                    ? formatDateId(selectedTask.completed_date)
                    : "Belum selesai",
                },
              ].map((row) => (
                <div
                  key={row.k}
                  className="flex items-center justify-between text-[12px]"
                >
                  <span className="text-ink-muted">{row.k}</span>
                  <span className={`font-medium tabular-nums ${row.cls ?? "text-ink-primary"}`}>
                    {row.v}
                  </span>
                </div>
              ))}
            </div>

            {/* DELIVERABLES (Multi-Link > 2) */}
            <div className="space-y-2 border-t border-line-subtle pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                DELIVERABLES · {selectedTask.task_links.length} TAUTAN
              </p>
              <div className="space-y-1.5">
                {selectedTask.task_links.map((lnk) => (
                  <a
                    key={lnk.id}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-lg border border-line-subtle bg-card px-3 py-2 transition hover:border-brand"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-[12px] font-medium text-ink-primary">
                        {lnk.label || lnk.url}
                      </p>
                      <p className="text-[11px] capitalize text-ink-muted">
                        {lnk.type}
                        {lnk.type === "prototype"
                          ? ` · +${isSelectedUx ? settings.ux_proto_weight : settings.ui_proto_weight} pt`
                          : ""}
                      </p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-brand-text" />
                  </a>
                ))}
              </div>
            </div>

            {/* QUALITY RUBRIC */}
            <div className="space-y-2 border-t border-line-subtle pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                RUBRIK KUALITAS ({selectedTask.quality_score.toFixed(1)} / 100 PT)
              </p>
              {[
                {
                  label: "Business Validation",
                  ok: selectedTask.business_validation,
                  pt: isSelectedUx
                    ? settings.ux_bizval_weight
                    : settings.ui_bizval_weight,
                },
                {
                  label: "Negative Case Covered",
                  ok: selectedTask.negative_case,
                  pt: isSelectedUx
                    ? settings.ux_negcase_weight
                    : settings.ui_negcase_weight,
                },
                {
                  label: "Usability Testing (UT)",
                  ok: selectedTask.usability_testing,
                  pt: isSelectedUx ? settings.ux_ut_weight : settings.ui_ut_weight,
                },
                {
                  label: "Prototype Link Figma",
                  ok: selectedTask.has_prototype_link,
                  pt: isSelectedUx
                    ? settings.ux_proto_weight
                    : settings.ui_proto_weight,
                },
              ].map((q) => (
                <div
                  key={q.label}
                  className="flex items-center justify-between text-[12px]"
                >
                  <span className={q.ok ? "text-ink-primary" : "text-ink-muted"}>
                    {q.ok ? "✓" : "○"} {q.label}
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      q.ok ? "text-status-success" : "text-ink-muted"
                    }`}
                  >
                    {q.ok ? `+${q.pt} pt` : "0 pt"}
                  </span>
                </div>
              ))}
            </div>

            {selectedTask.notes && (
              <div className="rounded-lg border border-line-subtle bg-card p-3 text-[12px] text-ink-secondary">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  CATATAN
                </p>
                {selectedTask.notes}
              </div>
            )}

            {/* Inspector Footer Actions */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openTaskModal(selectedTask)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand py-2 text-[12px] font-semibold text-ink-on-brand shadow-brand hover:bg-brand-hover"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Task
              </button>
              <button
                type="button"
                onClick={() => deleteTask(selectedTask.id)}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-status-danger-bg px-3.5 py-2 text-[12px] font-semibold text-status-danger hover:opacity-90"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </button>
            </div>
          </aside>
        )}
      </div>
    </AppShell>
  );
}
