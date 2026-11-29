"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import { WAWASAN_CATEGORIES } from "@/lib/kpiCalculator";
import { formatDateId, formatMonthLabel, isSafeHttpUrl } from "@/lib/dateUtils";
import type { WawasanCategory } from "@/types/kpi";

export default function WawasanPage() {
  const {
    currentMonth,
    currentMonthWawasan,
    currentMonthSummary,
    settings,
    globalSearch,
    openWawasanModal,
    deleteWawasan,
  } = useKpi();

  const [catFilter, setCatFilter] = useState<"ALL" | WawasanCategory>("ALL");

  const filteredLogs = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return currentMonthWawasan.filter((log) => {
      if (catFilter !== "ALL" && log.category !== catFilter) return false;
      if (q) {
        const hay = `${log.title} ${log.category} ${log.key_takeaways}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [currentMonthWawasan, catFilter, globalSearch]);

  const wawasanAspect = currentMonthSummary.aspects.find((a) => a.key === "wawasan");
  const progressPct = Math.min(100, currentMonthSummary.wawasan_score);

  return (
    <AppShell
      subtitle={`PILAR 5 (${settings.wawasan_weight}%) · CAP MAKSIMAL 100 POIN PER BULAN`}
      title="Peningkatan Wawasan & Learning"
      headerActions={
        <button
          type="button"
          onClick={() => openWawasanModal(null)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand transition hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Log Wawasan Baru</span>
        </button>
      }
    >
      <div className="space-y-5 rounded-2xl border border-line-subtle bg-panel p-5">
        {/* 3 Metric Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              TOTAL AKUMULASI POIN
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {currentMonthSummary.wawasan_total_points} / 100 pt
            </p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: "var(--aspect-wawasan)",
                }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              SKOR ASPEK WAWASAN (BOBOT {settings.wawasan_weight}%)
            </p>
            <p
              className={`mt-1 text-[22px] font-bold tabular-nums ${
                wawasanAspect?.passed ? "text-status-success" : "text-status-warning"
              }`}
            >
              {currentMonthSummary.wawasan_score.toFixed(1)} / 100
            </p>
            <p
              className={`mt-1 text-[12px] font-medium ${
                wawasanAspect?.passed ? "text-status-success" : "text-status-warning"
              }`}
            >
              {wawasanAspect?.passed
                ? `PASS · Melebihi target min ${settings.min_wawasan_score.toFixed(1)}`
                : `Di bawah target min ${settings.min_wawasan_score.toFixed(1)}`}
            </p>
          </div>

          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              SESI DICATAT · {formatMonthLabel(currentMonth).toUpperCase()}
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {currentMonthWawasan.length} Aktivitas
            </p>
            <p className="mt-1 text-[12px] text-ink-secondary">
              Sharing, Workshop, Benchmark, Critique, Article
            </p>
          </div>
        </div>

        {/* 5 Category Filter Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCatFilter("ALL")}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
              catFilter === "ALL"
                ? "bg-brand text-ink-on-brand shadow-brand"
                : "bg-subtle text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Semua Kategori ({currentMonthWawasan.length})
          </button>
          {WAWASAN_CATEGORIES.map((c) => {
            const count = currentMonthWawasan.filter(
              (l) => l.category === c.category
            ).length;
            const active = catFilter === c.category;
            return (
              <button
                key={c.category}
                type="button"
                onClick={() => setCatFilter(c.category)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  active
                    ? "bg-brand text-ink-on-brand shadow-brand"
                    : "bg-subtle text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {c.category} ({c.defaultPoints}pt){count > 0 ? ` · ${count}` : ""}
              </button>
            );
          })}
        </div>

        {/* Feed Cards */}
        <div className="space-y-3">
          {filteredLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-default bg-card p-10 text-center">
              <p className="text-[14px] font-medium text-ink-primary">
                Belum ada log wawasan untuk {formatMonthLabel(currentMonth)}
              </p>
              <p className="mt-1 text-[12px] text-ink-muted">
                Catat sharing session, workshop, benchmark, atau case study untuk mengumpulkan hingga 100 poin.
              </p>
              <button
                type="button"
                onClick={() => openWawasanModal(null)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[12px] font-medium text-ink-on-brand"
              >
                <Plus className="h-3.5 w-3.5" />
                Catat Wawasan Pertama
              </button>
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="space-y-3 rounded-xl border border-line-subtle bg-card p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                      {log.category}
                    </span>
                    <span className="text-[12px] tabular-nums text-ink-muted">
                      {formatDateId(log.activity_date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-status-success-bg px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-status-success">
                      +{log.points} pt
                    </span>
                    <button
                      type="button"
                      onClick={() => openWawasanModal(log)}
                      className="rounded p-1 text-ink-muted hover:bg-subtle hover:text-ink-primary"
                      title="Edit wawasan"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteWawasan(log.id)}
                      className="rounded p-1 text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"
                      title="Hapus wawasan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="text-[15px] font-semibold text-ink-primary">
                  {log.title}
                </h3>

                <div className="rounded-lg border border-line-subtle bg-panel p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    KEY TAKEAWAYS
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
                    {log.key_takeaways}
                  </p>
                </div>

                {isSafeHttpUrl(log.proof_url) && (
                  <a
                    href={log.proof_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-text hover:underline"
                  >
                    <span>Bukti / Dokumentasi: {log.proof_url}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
