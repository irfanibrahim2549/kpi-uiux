"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import type { ProjectStatus, ProjectType } from "@/types/kpi";

export default function ProjectsPage() {
  const {
    projects,
    currentMonthTasks,
    globalSearch,
    isAdminOrLead,
    openProjectModal,
    deleteProject,
  } = useKpi();

  const [localSearch, setLocalSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | ProjectType>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ProjectStatus>("ALL");

  const activeCount = useMemo(
    () => projects.filter((p) => p.status === "active").length,
    [projects]
  );
  const uiCount = useMemo(
    () => projects.filter((p) => p.default_type === "UI Design").length,
    [projects]
  );
  const uxCount = useMemo(
    () => projects.filter((p) => p.default_type === "UX Research").length,
    [projects]
  );

  const filtered = useMemo(() => {
    const q = `${localSearch} ${globalSearch}`.trim().toLowerCase();
    return projects.filter((p) => {
      if (typeFilter !== "ALL" && p.default_type !== typeFilter) return false;
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, localSearch, globalSearch, typeFilter, statusFilter]);

  return (
    <AppShell
      subtitle="MASTER KATALOG SERAGAM SE-TIM · DIKELOLA ADMIN & LEAD"
      title="Relasi Project & Modul"
      showExportButton={false}
      headerActions={
        isAdminOrLead ? (
          <button
            type="button"
            onClick={() => openProjectModal(null)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand transition hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Master Project</span>
          </button>
        ) : (
          <span className="rounded-full bg-brand-soft px-3 py-1.5 text-[12px] font-medium text-brand-text">
            Katalog Bersama (Read-Only Member)
          </span>
        )
      }
    >
      <div className="space-y-5 rounded-2xl border border-line-subtle bg-panel p-5">
        {/* 4 Metric Cards */}
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              TOTAL MASTER PROJECT
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {projects.length}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              {activeCount} aktif · {projects.length - activeCount} arsip
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              FOKUS UI DESIGN
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {uiCount}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              Default rubrik UI Design
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              FOKUS UX RESEARCH
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {uxCount}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              Default rubrik UX Research
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              TASK BULAN INI
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-brand-text">
              {currentMonthTasks.length}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              Terpetakan ke master tim
            </p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: `Semua (${projects.length})`, t: "ALL" as const, s: "ALL" as const },
              { label: `UI Design (${uiCount})`, t: "UI Design" as const, s: "ALL" as const },
              { label: `UX Research (${uxCount})`, t: "UX Research" as const, s: "ALL" as const },
              { label: `Aktif (${activeCount})`, t: "ALL" as const, s: "active" as const },
              {
                label: `Arsip (${projects.length - activeCount})`,
                t: "ALL" as const,
                s: "archived" as const,
              },
            ].map((pill) => {
              const active = typeFilter === pill.t && statusFilter === pill.s;
              return (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() => {
                    setTypeFilter(pill.t);
                    setStatusFilter(pill.s);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                    active
                      ? "bg-brand text-ink-on-brand shadow-brand"
                      : "bg-subtle text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Cari nama atau deskripsi project..."
              className="h-9 w-64 rounded-lg border border-line-subtle bg-input pl-9 pr-3 text-[12px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        {/* Project Cards Grid */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((proj) => {
            const linkedCount = currentMonthTasks.filter(
              (t) =>
                t.project_relation_id === proj.id ||
                t.project_relation.toLowerCase() === proj.name.toLowerCase()
            ).length;

            return (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-xl border border-line-subtle bg-card p-5 transition hover:border-line-default"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                      {proj.default_type}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        proj.status === "active"
                          ? "bg-status-success-bg text-status-success"
                          : "bg-subtle text-ink-muted"
                      }`}
                    >
                      {proj.status === "active" ? "Aktif" : "Arsip"}
                    </span>
                  </div>

                  <h2 className="mt-3 text-[16px] font-semibold text-ink-primary">
                    {proj.name}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-secondary">
                    {proj.description || "Belum ada deskripsi modul."}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-line-subtle pt-3 text-[12px]">
                  <span className="font-medium text-ink-primary tabular-nums">
                    {linkedCount} task bulan ini
                  </span>
                  {isAdminOrLead && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openProjectModal(proj)}
                        className="inline-flex items-center gap-1 font-medium text-brand-text hover:underline"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Hapus master project "${proj.name}"?`)) {
                            void deleteProject(proj.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-ink-muted hover:text-status-danger"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
