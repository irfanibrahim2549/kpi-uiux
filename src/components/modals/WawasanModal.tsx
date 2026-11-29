"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useKpi } from "@/context/KpiProvider";
import type { WawasanCategory } from "@/types/kpi";
import { WAWASAN_CATEGORIES } from "@/lib/kpiCalculator";
import {
  formatMonthLabel,
  getSmartDefaultDateForMonth,
  isSafeHttpUrl,
} from "@/lib/dateUtils";

export function WawasanModal() {
  const {
    wawasanModalState,
    closeWawasanModal,
    currentMonth,
    saveWawasan,
  } = useKpi();
  const { open, editing } = wawasanModalState;

  const [category, setCategory] = useState<WawasanCategory>("Sharing Session");
  const [title, setTitle] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const [points, setPoints] = useState(40);
  const [keyTakeaways, setKeyTakeaways] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg("");
    if (editing) {
      setCategory(editing.category);
      setTitle(editing.title);
      setActivityDate(editing.activity_date);
      setPoints(editing.points);
      setKeyTakeaways(editing.key_takeaways);
      setProofUrl(editing.proof_url);
    } else {
      setCategory("Sharing Session");
      setTitle("");
      setActivityDate(getSmartDefaultDateForMonth(currentMonth));
      setPoints(40);
      setKeyTakeaways("");
      setProofUrl("");
    }
  }, [open, editing, currentMonth]);

  const derivedMonth = useMemo(
    () => (activityDate.length >= 7 ? activityDate.slice(0, 7) : currentMonth),
    [activityDate, currentMonth]
  );
  const isCrossMonth = derivedMonth !== currentMonth;

  const handleSubmit = useCallback(async () => {
    setErrorMsg("");
    if (!title.trim()) {
      setErrorMsg("Topik / Judul aktivitas wajib diisi.");
      return;
    }
    if (!activityDate) {
      setErrorMsg("Tanggal aktivitas wajib diisi.");
      return;
    }
    if (!keyTakeaways.trim()) {
      setErrorMsg("Key Takeaways wajib diisi.");
      return;
    }
    if (proofUrl.trim() && !isSafeHttpUrl(proofUrl)) {
      setErrorMsg("Link bukti wajib diawali http:// atau https://");
      return;
    }

    setSaving(true);
    const ok = await saveWawasan({
      id: editing?.id,
      month: derivedMonth,
      title,
      category,
      activity_date: activityDate,
      key_takeaways: keyTakeaways,
      proof_url: proofUrl,
      points,
    });
    setSaving(false);
    if (ok) closeWawasanModal();
  }, [
    title,
    activityDate,
    keyTakeaways,
    proofUrl,
    points,
    category,
    derivedMonth,
    editing?.id,
    saveWawasan,
    closeWawasanModal,
  ]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-[560px] rounded-2xl border border-line-default bg-panel shadow-modal">
        <div className="flex items-center justify-between border-b border-line-subtle px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="text-[16px] font-semibold text-ink-primary">
              {editing ? "Edit Log Wawasan" : "Log Wawasan Baru"}
            </h2>
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
              KPI: {formatMonthLabel(derivedMonth)}
            </span>
          </div>
          <button
            type="button"
            onClick={closeWawasanModal}
            className="text-ink-muted hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {/* 5 Category Pills */}
          <div>
            <label className="mb-2 block text-[12px] font-medium text-ink-secondary">
              Kategori Aktivitas (Poin Default Otomatis)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WAWASAN_CATEGORIES.map((item) => {
                const active = category === item.category;
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => {
                      setCategory(item.category);
                      if (!editing) setPoints(item.defaultPoints);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition ${
                      active
                        ? "bg-brand text-ink-on-brand shadow-brand"
                        : "border border-line-subtle bg-card text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    {item.category} · {item.defaultPoints}pt
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Topik / Judul Aktivitas *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis. Sharing Session: Multi-Mode Figma Variables"
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Tanggal Aktivitas *
              </label>
              <input
                type="date"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Poin Diperoleh (5–50)
              </label>
              <input
                type="number"
                min={5}
                max={50}
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] tabular-nums text-ink-primary focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {isCrossMonth && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-warning/60 bg-status-warning-bg px-3 py-2.5 text-[12px]">
              <div className="flex items-center gap-2 text-status-warning">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Tanggal jatuh di <strong>{formatMonthLabel(derivedMonth)}</strong>{" "}
                  (bukan {formatMonthLabel(currentMonth)}).
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setActivityDate(getSmartDefaultDateForMonth(currentMonth))
                }
                className="rounded border border-line-default bg-panel px-2 py-1 text-[11px] font-medium text-ink-primary"
              >
                Sesuaikan ke {formatMonthLabel(currentMonth)}
              </button>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Key Takeaways *
            </label>
            <textarea
              rows={3}
              value={keyTakeaways}
              onChange={(e) => setKeyTakeaways(e.target.value)}
              placeholder="Intisari pembelajaran dan bagaimana diterapkan ke pekerjaan desain..."
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Link Bukti / Dokumentasi (Opsional)
            </label>
            <input
              type="url"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="https://figma.com/deck/... atau https://notion.so/..."
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p className="text-[12px] font-medium text-status-danger">{errorMsg}</p>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line-subtle px-6 py-3.5">
          <button
            type="button"
            onClick={closeWawasanModal}
            className="rounded-lg border border-line-subtle bg-card px-4 py-2 text-[13px] font-medium text-ink-secondary"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="rounded-lg bg-brand px-5 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand hover:bg-brand-hover disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : editing ? "Perbarui Wawasan" : "Simpan Wawasan"}
          </button>
        </div>
      </div>
    </div>
  );
}
