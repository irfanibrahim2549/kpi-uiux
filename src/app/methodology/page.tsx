"use client";

import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import { PRIORITY_CONFIG } from "@/lib/kpiCalculator";

export default function MethodologyPage() {
  const { currentMonth, settings } = useKpi();

  const excelSheets = [
    {
      name: "Sheet 1 · Ringkasan KPI Overall",
      desc: "Metadata periode & designer, cross-sheet formula =SUM(F10:F15), predikat performa, serta Conditional Formatting hijau/merah.",
    },
    {
      name: "Sheet 2 · Detail Tasks (Kolom A–X)",
      desc: "23 kolom inti (A–W) + kolom X Tautan Pendukung Lainnya untuk multi-link (> 2 tautan) tanpa mengubah koordinat formula.",
    },
    {
      name: "Sheet 3 · Usability Testing",
      desc: 'Sinkron 100% dengan Web — pembagi multiplier hanya menghitung task berstatus Done="Yes" menggunakan SUMIFS.',
    },
    {
      name: "Sheet 4 · Peningkatan Wawasan",
      desc: "Rekap log wawasan beserta formula =SUM(...) dan =MIN(100, Total) serta tautan bukti.",
    },
    {
      name: "Sheet 5 · Aspek Non-Task",
      desc: "Evaluasi Design System (C4), Absensi (C5), SOP (C6) + daftar clickable hyperlink Figma Design System per Relasi Project.",
    },
    {
      name: "Sheet 6 · Metodologi & Parameter",
      desc: "Referensi dinamis Fair Priority Delay P1–P5 & rubrik kualitas UI Design vs UX Research sesuai standar tim aktif.",
    },
  ];

  return (
    <AppShell
      subtitle="TRANSPARANSI FORMULA · MEMBACA BOBOT & RUBRIK TIM AKTIF SECARA DINAMIS"
      title="Dasar Rumus & Metodologi KPI"
      showExportButton={false}
    >
      <div className="space-y-5 rounded-2xl border border-line-subtle bg-panel p-5">
        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/settings?month=${currentMonth}`}
            className="rounded-lg bg-subtle px-3.5 py-2 text-[12px] font-medium text-ink-secondary hover:text-ink-primary"
          >
            ← Kembali ke Standar Bobot & Rubrik
          </Link>
          <span className="rounded-lg bg-brand px-3.5 py-2 text-[12px] font-medium text-ink-on-brand shadow-brand">
            Dasar Rumus & Metodologi
          </span>
        </div>

        {/* SECTION 1: FAIR PRIORITY DELAY ENGINE (P1-P5) */}
        <div className="space-y-3 rounded-xl border border-line-subtle bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
            1 · FAIR PRIORITY DELAY ENGINE (P1–P5) &amp; SKOR TASK
          </p>
          <p className="text-[13px] text-ink-secondary">
            <code className="rounded bg-panel px-2 py-0.5 font-mono text-[12px] text-ink-primary">
              Final Score = round₁(Quality Score × (100 − min(100, Delay Days × Penalty Rate)) / 100)
            </code>{" "}
            — Task In Progress bernilai 0 namun tetap masuk penyebut multiplier bulanan.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-y-1.5 text-left text-[13px]">
              <thead>
                <tr className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3 py-1">Prioritas</th>
                  <th className="px-3 py-1">Label</th>
                  <th className="px-3 py-1">Multiplier</th>
                  <th className="px-3 py-1">Penalti / Hari</th>
                  <th className="px-3 py-1">Simulasi Delay 2 Hari</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(PRIORITY_CONFIG).map((p) => (
                  <tr key={p.level} className="bg-panel">
                    <td className="rounded-l-lg border-y border-l border-line-subtle px-3 py-2.5 font-semibold text-brand-text">
                      {p.level}
                    </td>
                    <td className="border-y border-line-subtle px-3 py-2.5 text-ink-primary">
                      {p.label}
                    </td>
                    <td className="border-y border-line-subtle px-3 py-2.5 font-semibold tabular-nums text-ink-primary">
                      {p.multiplier}x
                    </td>
                    <td className="border-y border-line-subtle px-3 py-2.5 font-semibold tabular-nums text-status-danger">
                      -{p.penaltyRate.toFixed(1)}% / hari
                    </td>
                    <td className="rounded-r-lg border-y border-r border-line-subtle px-3 py-2.5 tabular-nums text-ink-secondary">
                      -{p.twoDayImpact.toFixed(1)}% nilai task
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 2: ADAPTIVE QUALITY RUBRIC (LIVE FROM SETTINGS!) */}
        <div className="space-y-3 rounded-xl border border-line-subtle bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
            2 · PERBANDINGAN RUBRIK KUALITAS ADAPTIF AKTIF (TOTAL 100 POIN)
          </p>
          <div className="grid gap-3 md:grid-cols-4">
            {[
              {
                label: "Business Validation",
                ui: settings.ui_bizval_weight,
                ux: settings.ux_bizval_weight,
                note: "Usability 95%",
              },
              {
                label: "Negative Case Covered",
                ui: settings.ui_negcase_weight,
                ux: settings.ux_negcase_weight,
                note: "Error & Edge Case",
              },
              {
                label: "Usability Testing (UT)",
                ui: settings.ui_ut_weight,
                ux: settings.ux_ut_weight,
                note: "Usability 5%",
              },
              {
                label: "Prototype Link (Figma)",
                ui: settings.ui_proto_weight,
                ux: settings.ux_proto_weight,
                note: "≥ 1 link prototype",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-line-subtle bg-panel p-3.5"
              >
                <p className="text-[12px] font-semibold text-ink-primary">
                  {item.label}
                </p>
                <p className="text-[11px] text-ink-muted">{item.note}</p>
                <div className="mt-3 flex items-center justify-between border-t border-line-subtle pt-2.5 text-[12px] tabular-nums">
                  <span className="text-ink-secondary">
                    UI: <strong className="text-ink-primary">{item.ui} pt</strong>
                  </span>
                  <span className="text-ink-secondary">
                    UX: <strong className="text-brand-text">{item.ux} pt</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SECTION 3 & 4: OVERALL FORMULA + 6-SHEET EXCEL */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-line-subtle bg-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
              3 · FORMULA OVERALL 6 PILAR &amp; PREDIKAT PERFORMA
            </p>
            <p className="text-[12px] leading-relaxed text-ink-secondary">
              Bobot aktif: Task <strong>{settings.task_weight}%</strong> + DS{" "}
              <strong>{settings.design_system_weight}%</strong> + Usability{" "}
              <strong>{settings.usability_weight}%</strong> + SOP{" "}
              <strong>{settings.sop_weight}%</strong> + Wawasan{" "}
              <strong>{settings.wawasan_weight}%</strong> + Absensi{" "}
              <strong>{settings.absensi_weight}%</strong> = <strong>100%</strong>.
            </p>
            <div className="space-y-2">
              {[
                {
                  range: "≥ 90.0",
                  grade: "Exceeds Target (Sangat Baik)",
                  cls: "bg-status-success-bg text-status-success",
                },
                {
                  range: `${settings.min_overall_score.toFixed(1)} – 89.9`,
                  grade: "Achieved (Memenuhi Target)",
                  cls: "bg-brand-soft text-brand-text",
                },
                {
                  range: `65.0 – ${(settings.min_overall_score - 0.1).toFixed(1)}`,
                  grade: "Under Target (Perlu Peningkatan)",
                  cls: "bg-status-warning-bg text-status-warning",
                },
                {
                  range: "< 65.0",
                  grade: "Action Required (Perlu Perhatian Khusus)",
                  cls: "bg-status-danger-bg text-status-danger",
                },
              ].map((g) => (
                <div
                  key={g.grade}
                  className="flex items-center justify-between rounded-lg bg-panel px-3.5 py-2.5"
                >
                  <span className="text-[13px] font-semibold tabular-nums text-ink-primary">
                    {g.range}
                  </span>
                  <span className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${g.cls}`}>
                    {g.grade}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-line-subtle bg-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
              4 · ARSITEKTUR EKSPOR EXCEL 6-SHEET DINAMIS (.XLSX)
            </p>
            <div className="space-y-2">
              {excelSheets.map((sh) => (
                <div
                  key={sh.name}
                  className="rounded-lg bg-panel px-3.5 py-2.5"
                >
                  <p className="text-[12px] font-semibold text-ink-primary">
                    {sh.name}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                    {sh.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
