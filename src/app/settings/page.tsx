"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { RotateCcw, Save } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import {
  DEFAULT_KPI_SETTINGS,
  validateKpiSettings,
} from "@/lib/kpiCalculator";
import type { KpiSettings } from "@/types/kpi";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function SettingsPage() {
  const {
    currentMonth,
    currentUser,
    isAdminOrLead,
    isCloudConnected,
    settings,
    saveSettings,
    saveProfile,
    pushToast,
  } = useKpi();

  const [activeTab, setActiveTab] = useState<"weights" | "profile">("weights");
  const [draft, setDraft] = useState<KpiSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Profile & password state
  const [fullName, setFullName] = useState(currentUser.full_name);
  const [jobTitle, setJobTitle] = useState(currentUser.job_title);
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const lastSettingsKeyRef = useRef<string>("");
  const lastProfileKeyRef = useRef<string>("");

  useEffect(() => {
    const key = JSON.stringify(settings);
    if (lastSettingsKeyRef.current === key) return;
    lastSettingsKeyRef.current = key;
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    const key = `${currentUser.id}:${currentUser.full_name}:${currentUser.job_title}`;
    if (lastProfileKeyRef.current === key) return;
    lastProfileKeyRef.current = key;
    setFullName(currentUser.full_name);
    setJobTitle(currentUser.job_title);
  }, [currentUser]);

  const validation = useMemo(() => validateKpiSettings(draft), [draft]);

  const setNum = (key: keyof KpiSettings, val: string) => {
    const parsed = parseFloat(val);
    setDraft((prev) => ({
      ...prev,
      [key]: Number.isNaN(parsed) ? 0 : parsed,
    }));
  };

  const handleSaveSettings = async () => {
    if (!validation.isValid || !isAdminOrLead) return;
    setSavingSettings(true);
    await saveSettings(draft);
    setSavingSettings(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    await saveProfile({ full_name: fullName, job_title: jobTitle });

    if (newPassword.trim()) {
      if (newPassword.length < 8) {
        pushToast({
          title: "Password baru minimal 8 karakter",
          tone: "danger",
        });
      } else {
        const supabase = createClient();
        if (supabase && isSupabaseConfigured() && isCloudConnected) {
          const { error } = await supabase.auth.updateUser({
            password: newPassword,
          });
          if (error) {
            pushToast({
              title: "Gagal mengubah password",
              description: error.message,
              tone: "danger",
            });
          } else {
            pushToast({ title: "Password berhasil diperbarui", tone: "success" });
            setNewPassword("");
          }
        } else {
          pushToast({
            title: "Password diperbarui (Preview Mode)",
            tone: "info",
          });
          setNewPassword("");
        }
      }
    }
    setSavingProfile(false);
  };

  return (
    <AppShell
      subtitle="STANDAR SERAGAM SE-TIM · EDITABLE ADMIN/LEAD · READ-ONLY MEMBER"
      title="Bobot & Rumus KPI"
      showExportButton={false}
      headerMeta={
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
            isCloudConnected
              ? "bg-status-success-bg text-status-success"
              : "bg-brand-soft text-brand-text"
          }`}
        >
          ● {isCloudConnected ? "Supabase Cloud Connected" : "Local Preview Mode"}
        </span>
      }
      headerActions={
        activeTab === "weights" && isAdminOrLead ? (
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={!validation.isValid || savingSettings}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{savingSettings ? "Menyimpan..." : "Simpan Standar Tim"}</span>
          </button>
        ) : null
      }
    >
      <div className="space-y-5 rounded-2xl border border-line-subtle bg-panel p-5">
        {/* Cocreate Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("weights")}
            className={`rounded-lg px-3.5 py-2 text-[12px] font-medium transition ${
              activeTab === "weights"
                ? "bg-brand text-ink-on-brand shadow-brand"
                : "bg-subtle text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Standar Bobot & Rubrik Tim
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`rounded-lg px-3.5 py-2 text-[12px] font-medium transition ${
              activeTab === "profile"
                ? "bg-brand text-ink-on-brand shadow-brand"
                : "bg-subtle text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Profil & Keamanan Akun
          </button>
          <Link
            href={`/methodology?month=${currentMonth}`}
            className="rounded-lg bg-subtle px-3.5 py-2 text-[12px] font-medium text-ink-secondary transition hover:text-ink-primary"
          >
            Dasar Rumus & Metodologi →
          </Link>
        </div>

        {activeTab === "weights" ? (
          <div className="space-y-5">
            {!isAdminOrLead && (
              <div className="rounded-xl border border-brand-border bg-brand-soft px-4 py-3 text-[12px] text-brand-text">
                Mode Read-Only: Standar bobot & rubrik KPI berlaku seragam se-tim
                dan hanya dapat diubah oleh Admin atau Design Lead.
              </div>
            )}

            {/* CARD 1: 6 ASPECT WEIGHTS (Audit Bug #1 Fixed — Sums all 6!) */}
            <div className="space-y-4 rounded-xl border border-line-subtle bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    KONFIGURASI BOBOT 6 ASPEK KPI (%)
                  </p>
                  <p className="mt-0.5 text-[12px] text-ink-secondary">
                    Total bobot ke-6 pilar wajib bernilai tepat 100% dan berlaku
                    seragam untuk seluruh anggota tim.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold tabular-nums ${
                      Math.abs(validation.totalAspectWeight - 100) < 0.01
                        ? "bg-status-success-bg text-status-success"
                        : "bg-status-danger-bg text-status-danger"
                    }`}
                  >
                    Total: {validation.totalAspectWeight}%{" "}
                    {Math.abs(validation.totalAspectWeight - 100) < 0.01
                      ? "✓ Valid"
                      : "✗ Harus 100%"}
                  </span>
                  {isAdminOrLead && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...DEFAULT_KPI_SETTINGS })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle bg-subtle px-3 py-1.5 text-[12px] font-medium text-ink-secondary hover:text-ink-primary"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Default
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { key: "task_weight" as const, label: "Task & Kualitas", col: "var(--aspect-task)" },
                  { key: "design_system_weight" as const, label: "Design System", col: "var(--aspect-ds)" },
                  { key: "usability_weight" as const, label: "Usability & Biz", col: "var(--aspect-usability)" },
                  { key: "sop_weight" as const, label: "SOP & Handoff", col: "var(--aspect-sop)" },
                  { key: "wawasan_weight" as const, label: "Wawasan", col: "var(--aspect-wawasan)" },
                  { key: "absensi_weight" as const, label: "Absensi", col: "var(--aspect-absensi)" },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="space-y-2 rounded-lg border border-line-subtle bg-panel p-3"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.col }}
                      />
                      <span className="truncate text-[11px] font-medium text-ink-secondary">
                        {item.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 rounded-md border border-line-default bg-input px-2.5 py-1.5">
                      <input
                        type="number"
                        step="1"
                        min={0}
                        max={100}
                        disabled={!isAdminOrLead}
                        value={draft[item.key]}
                        onChange={(e) => setNum(item.key, e.target.value)}
                        className="w-full bg-transparent text-[15px] font-semibold tabular-nums text-ink-primary focus:outline-none disabled:opacity-70"
                      />
                      <span className="text-[12px] text-ink-muted">%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CARD 2: ADAPTIVE QUALITY RUBRIC UI vs UX (Step 0.5, Total = 100) */}
            <div className="grid gap-4 lg:grid-cols-2">
              {[
                {
                  title: "Rubrik Kualitas — UI Design",
                  total: validation.totalUiRubric,
                  fields: [
                    { key: "ui_bizval_weight" as const, label: "Business Validation" },
                    { key: "ui_negcase_weight" as const, label: "Negative Case Covered" },
                    { key: "ui_ut_weight" as const, label: "Usability Testing (UT)" },
                    { key: "ui_proto_weight" as const, label: "Prototype Link (Figma)" },
                  ],
                },
                {
                  title: "Rubrik Kualitas — UX Research",
                  total: validation.totalUxRubric,
                  fields: [
                    { key: "ux_bizval_weight" as const, label: "Business Validation (Utama)" },
                    { key: "ux_negcase_weight" as const, label: "Negative Case Covered" },
                    { key: "ux_ut_weight" as const, label: "Usability Testing (UT)" },
                    { key: "ux_proto_weight" as const, label: "Prototype Link (Figma)" },
                  ],
                },
              ].map((rub) => {
                const ok = Math.abs(rub.total - 100) < 0.01;
                return (
                  <div
                    key={rub.title}
                    className="space-y-3 rounded-xl border border-line-subtle bg-card p-5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-[14px] font-semibold text-ink-primary">
                        {rub.title}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          ok
                            ? "bg-status-success-bg text-status-success"
                            : "bg-status-danger-bg text-status-danger"
                        }`}
                      >
                        Total: {rub.total.toFixed(1)} pt {ok ? "✓" : "✗"}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {rub.fields.map((f) => (
                        <div
                          key={f.key}
                          className="flex items-center justify-between rounded-lg border border-line-subtle bg-panel px-3.5 py-2"
                        >
                          <span className="text-[12px] font-medium text-ink-secondary">
                            {f.label}
                          </span>
                          <div className="flex items-center gap-1 rounded-md border border-line-default bg-input px-2.5 py-1">
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={100}
                              disabled={!isAdminOrLead}
                              value={draft[f.key]}
                              onChange={(e) => setNum(f.key, e.target.value)}
                              className="w-16 bg-transparent text-right text-[13px] font-semibold tabular-nums text-ink-primary focus:outline-none disabled:opacity-70"
                            />
                            <span className="text-[11px] text-ink-muted">pt</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* CARD 3: 7 PASSING GRADES */}
            <div className="space-y-3 rounded-xl border border-line-subtle bg-card p-5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                TARGET NILAI MINIMAL (PASSING GRADE · 0–100)
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {[
                  { key: "min_overall_score" as const, label: "Overall KPI", highlight: true },
                  { key: "min_task_score" as const, label: "Task" },
                  { key: "min_design_system_score" as const, label: "Design Sys" },
                  { key: "min_usability_score" as const, label: "Usability" },
                  { key: "min_sop_score" as const, label: "SOP" },
                  { key: "min_wawasan_score" as const, label: "Wawasan" },
                  { key: "min_absensi_score" as const, label: "Absensi" },
                ].map((pg) => (
                  <div
                    key={pg.key}
                    className={`rounded-lg border p-3 ${
                      pg.highlight
                        ? "border-brand-border bg-brand-soft"
                        : "border-line-subtle bg-panel"
                    }`}
                  >
                    <p
                      className={`text-[11px] font-medium ${
                        pg.highlight ? "text-brand-text" : "text-ink-muted"
                      }`}
                    >
                      {pg.label}
                    </p>
                    <input
                      type="number"
                      step="1"
                      min={0}
                      max={100}
                      disabled={!isAdminOrLead}
                      value={draft[pg.key]}
                      onChange={(e) => setNum(pg.key, e.target.value)}
                      className="mt-1 w-full bg-transparent text-[16px] font-bold tabular-nums text-ink-primary focus:outline-none disabled:opacity-70"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* PROFILE & SECURITY TAB */
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl space-y-4 rounded-xl border border-line-subtle bg-card p-6"
          >
            <div>
              <h2 className="text-[16px] font-semibold text-ink-primary">
                Profil & Keamanan Akun
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-secondary">
                Nama dan jabatan digunakan pada header dashboard serta metadata
                ekspor Excel 6-Sheet.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Email Akun
              </label>
              <input
                type="email"
                disabled
                value={currentUser.email}
                className="w-full rounded-lg border border-line-subtle bg-subtle px-3 py-2 text-[13px] text-ink-muted"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                  Jabatan (Job Title)
                </label>
                <input
                  type="text"
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Ganti Password (Opsional, min. 8 karakter)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kosongkan jika tidak ingin mengganti password"
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[12px] text-ink-muted">
                Role Akses:{" "}
                <strong className="uppercase text-brand-text">
                  {currentUser.account_role}
                </strong>
              </span>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand hover:bg-brand-hover disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? "Menyimpan..." : "Simpan Profil"}
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
