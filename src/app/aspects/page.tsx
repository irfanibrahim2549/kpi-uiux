"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import { formatMonthLabel, isSafeHttpUrl } from "@/lib/dateUtils";

export default function AspectsPage() {
  const {
    currentMonth,
    currentMonthAspectEval,
    projects,
    settings,
    saveAspectEvaluation,
  } = useKpi();

  const [dsScore, setDsScore] = useState(0);
  const [dsNotes, setDsNotes] = useState("");
  const [dsLinks, setDsLinks] = useState<Record<string, string>>({});
  const [sopScore, setSopScore] = useState(0);
  const [sopNotes, setSopNotes] = useState("");
  const [absScore, setAbsScore] = useState(0);
  const [absNotes, setAbsNotes] = useState("");
  const [customProjectName, setCustomProjectName] = useState("");
  const [saving, setSaving] = useState(false);

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === "active"),
    [projects]
  );

  const lastSyncKeyRef = useRef<string>("");

  useEffect(() => {
    const syncKey = `${currentMonth}:${currentMonthAspectEval?.id ?? "none"}:${currentMonthAspectEval?.updated_at ?? ""}`;
    if (lastSyncKeyRef.current === syncKey) return;
    lastSyncKeyRef.current = syncKey;

    setDsScore(currentMonthAspectEval?.design_system_score ?? 0);
    setDsNotes(currentMonthAspectEval?.design_system_notes ?? "");
    setDsLinks(currentMonthAspectEval?.design_system_links ?? {});
    setSopScore(currentMonthAspectEval?.sop_score ?? 0);
    setSopNotes(currentMonthAspectEval?.sop_notes ?? "");
    setAbsScore(currentMonthAspectEval?.absensi_score ?? 0);
    setAbsNotes(currentMonthAspectEval?.absensi_notes ?? "");
  }, [currentMonthAspectEval, currentMonth]);

  const allLinkProjectKeys = useMemo(() => {
    const names = new Set<string>(activeProjects.map((p) => p.name));
    Object.keys(dsLinks).forEach((k) => names.add(k));
    return Array.from(names);
  }, [activeProjects, dsLinks]);

  const masterProjectNames = useMemo(
    () => new Set(activeProjects.map((p) => p.name)),
    [activeProjects]
  );

  const dsPassed = dsScore >= settings.min_design_system_score;
  const sopPassed = sopScore >= settings.min_sop_score;
  const absPassed = absScore >= settings.min_absensi_score;
  const passCount = [dsPassed, sopPassed, absPassed].filter(Boolean).length;
  const avgScore = ((dsScore + sopScore + absScore) / 3).toFixed(1);

  const handleAddCustomProject = () => {
    const trimmed = customProjectName.trim();
    if (!trimmed) return;
    setDsLinks((prev) => ({ ...prev, [trimmed]: prev[trimmed] ?? "" }));
    setCustomProjectName("");
  };

  const handleRemoveCustomLink = (key: string) => {
    setDsLinks((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    await saveAspectEvaluation({
      design_system_score: Math.min(100, Math.max(0, Number(dsScore) || 0)),
      design_system_notes: dsNotes,
      design_system_links: dsLinks,
      sop_score: Math.min(100, Math.max(0, Number(sopScore) || 0)),
      sop_notes: sopNotes,
      absensi_score: Math.min(100, Math.max(0, Number(absScore) || 0)),
      absensi_notes: absNotes,
    });
    setSaving(false);
  };

  return (
    <AppShell
      subtitle={`PILAR 2 (${settings.design_system_weight}%) · PILAR 4 (${settings.sop_weight}%) · PILAR 6 (${settings.absensi_weight}%)`}
      title={`Evaluasi Aspek Non-Task · ${formatMonthLabel(currentMonth)}`}
      headerActions={
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand transition hover:bg-brand-hover disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Menyimpan..." : "Simpan Evaluasi Bulanan"}</span>
        </button>
      }
    >
      <div className="space-y-5 rounded-2xl border border-line-subtle bg-panel p-5">
        {/* Summary Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-border bg-brand-soft px-4 py-3 text-[13px]">
          <span className="font-medium text-ink-primary tabular-nums">
            Ringkasan Non-Task: Design System {dsScore.toFixed(1)} · SOP{" "}
            {sopScore.toFixed(1)} · Absensi {absScore.toFixed(1)}
          </span>
          <span
            className={`font-semibold tabular-nums ${
              passCount === 3 ? "text-status-success" : "text-status-warning"
            }`}
          >
            Rata-rata: {avgScore} · {passCount}/3 PASS
          </span>
        </div>

        {/* CARD 1: KELENGKAPAN DESIGN SYSTEM + PROJECT LINKS */}
        <div className="space-y-4 rounded-xl border border-line-subtle bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--aspect-ds)" }}
              >
                PILAR 2 · BOBOT {settings.design_system_weight}% · TARGET MIN{" "}
                {settings.min_design_system_score.toFixed(1)}
              </p>
              <h2 className="mt-0.5 text-[16px] font-semibold text-ink-primary">
                Kelengkapan Design System
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums ${
                  dsPassed
                    ? "bg-status-success-bg text-status-success"
                    : "bg-status-danger-bg text-status-danger"
                }`}
              >
                {dsPassed
                  ? `PASS · +${(dsScore - settings.min_design_system_score).toFixed(1)} pt`
                  : `FAIL · ${(dsScore - settings.min_design_system_score).toFixed(1)} pt`}
              </span>
              <input
                type="number"
                min={0}
                max={100}
                value={dsScore}
                onChange={(e) => setDsScore(Number(e.target.value))}
                className="w-20 rounded-lg border border-brand-border bg-input px-3 py-1.5 text-center text-[16px] font-bold tabular-nums text-ink-primary focus:outline-none"
              />
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={dsScore}
            onChange={(e) => setDsScore(Number(e.target.value))}
            className="kpix-slider w-full"
          />

          {/* Design System Figma Links per Project */}
          <div className="space-y-3 rounded-xl border border-line-subtle bg-panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                TAUTAN FIGMA DESIGN SYSTEM PER RELASI PROJECT
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customProjectName}
                  onChange={(e) => setCustomProjectName(e.target.value)}
                  placeholder="Nama project custom..."
                  className="h-7 rounded-md border border-line-subtle bg-input px-2.5 text-[12px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomProject}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-brand-soft px-2.5 text-[11px] font-semibold text-brand-text hover:bg-brand hover:text-ink-on-brand"
                >
                  <Plus className="h-3 w-3" />
                  Tambah Project Lain
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {allLinkProjectKeys.map((projName) => {
                const url = dsLinks[projName] ?? "";
                const isCustom = !masterProjectNames.has(projName);
                return (
                  <div
                    key={projName}
                    className="flex flex-wrap items-center gap-3 sm:flex-nowrap"
                  >
                    <span className="w-44 shrink-0 truncate text-[12px] font-medium text-ink-primary">
                      {projName}
                      {isCustom && (
                        <span className="ml-1 text-[10px] text-ink-muted">
                          (Custom)
                        </span>
                      )}
                    </span>
                    <input
                      type="url"
                      value={url}
                      onChange={(e) =>
                        setDsLinks((prev) => ({
                          ...prev,
                          [projName]: e.target.value,
                        }))
                      }
                      placeholder="https://www.figma.com/design/..."
                      className="min-w-0 flex-1 rounded-lg border border-line-subtle bg-input px-3 py-1.5 text-[12px] text-brand-text placeholder:text-ink-muted focus:border-brand focus:outline-none"
                    />
                    {isSafeHttpUrl(url) && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-text hover:opacity-80"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomLink(projName)}
                        className="text-ink-muted hover:text-status-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <textarea
            rows={2}
            value={dsNotes}
            onChange={(e) => setDsNotes(e.target.value)}
            placeholder="Catatan pembuktian kelengkapan Design System bulan ini..."
            className="w-full rounded-lg border border-line-subtle bg-input px-3.5 py-2.5 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
        </div>

        {/* ROW 2: SOP & ABSENSI SIDE-BY-SIDE */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* CARD 2: SOP & HANDOFF */}
          <div className="space-y-3.5 rounded-xl border border-line-subtle bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--aspect-sop)" }}
                >
                  PILAR 4 · BOBOT {settings.sop_weight}% · TARGET MIN{" "}
                  {settings.min_sop_score.toFixed(1)}
                </p>
                <h2 className="mt-0.5 text-[15px] font-semibold text-ink-primary">
                  Kualitas Desain & Ketaatan SOP
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    sopPassed
                      ? "bg-status-success-bg text-status-success"
                      : "bg-status-danger-bg text-status-danger"
                  }`}
                >
                  {sopPassed ? "PASS" : "FAIL"}
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={sopScore}
                  onChange={(e) => setSopScore(Number(e.target.value))}
                  className="w-16 rounded-lg border border-line-default bg-input px-2 py-1 text-center text-[15px] font-bold tabular-nums text-ink-primary"
                />
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={sopScore}
              onChange={(e) => setSopScore(Number(e.target.value))}
              className="kpix-slider w-full"
            />
            <p className="text-[11px] text-ink-muted">
              Panduan: 0 (sering di-reject) · 70 (revisi minor) · 100 (checklist
              handoff 100% lolos)
            </p>
            <textarea
              rows={3}
              value={sopNotes}
              onChange={(e) => setSopNotes(e.target.value)}
              placeholder="Catatan kerapian frame, naming layer, auto-layout, dan handoff dev..."
              className="w-full rounded-lg border border-line-subtle bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          {/* CARD 3: ABSENSI & DISIPLIN */}
          <div className="space-y-3.5 rounded-xl border border-line-subtle bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--aspect-absensi)" }}
                >
                  PILAR 6 · BOBOT {settings.absensi_weight}% · TARGET MIN{" "}
                  {settings.min_absensi_score.toFixed(1)}
                </p>
                <h2 className="mt-0.5 text-[15px] font-semibold text-ink-primary">
                  Disiplin, Absensi & Ownership
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    absPassed
                      ? "bg-status-success-bg text-status-success"
                      : "bg-status-danger-bg text-status-danger"
                  }`}
                >
                  {absPassed ? "PASS" : "FAIL"}
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={absScore}
                  onChange={(e) => setAbsScore(Number(e.target.value))}
                  className="w-16 rounded-lg border border-line-default bg-input px-2 py-1 text-center text-[15px] font-bold tabular-nums text-ink-primary"
                />
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={absScore}
              onChange={(e) => setAbsScore(Number(e.target.value))}
              className="kpix-slider w-full"
            />
            <p className="text-[11px] text-ink-muted">
              Panduan: 0 (&lt;80% hadir) · 75 (90% hadir) · 100 (100% tepat waktu
              &amp; hadir)
            </p>
            <textarea
              rows={3}
              value={absNotes}
              onChange={(e) => setAbsNotes(e.target.value)}
              placeholder="Catatan kehadiran standup, sprint ceremony, dan ownership..."
              className="w-full rounded-lg border border-line-subtle bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
