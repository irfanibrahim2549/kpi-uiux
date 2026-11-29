"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useKpi } from "@/context/KpiProvider";
import type { ProjectStatus, ProjectType } from "@/types/kpi";

export function ProjectModal() {
  const { projectModalState, closeProjectModal, saveProject } = useKpi();
  const { open, editing } = projectModalState;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [defaultType, setDefaultType] = useState<ProjectType>("UI Design");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg("");
    if (editing) {
      setName(editing.name);
      setDescription(editing.description);
      setDefaultType(editing.default_type);
      setStatus(editing.status);
    } else {
      setName("");
      setDescription("");
      setDefaultType("UI Design");
      setStatus("active");
    }
  }, [open, editing]);

  if (!open) return null;

  const handleSubmit = async () => {
    if (!name.trim()) {
      setErrorMsg("Nama Master Project wajib diisi.");
      return;
    }
    setSaving(true);
    const saved = await saveProject({
      id: editing?.id,
      name,
      description,
      default_type: defaultType,
      status,
    });
    setSaving(false);
    if (saved) closeProjectModal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-[480px] rounded-2xl border border-line-default bg-panel shadow-modal">
        <div className="flex items-center justify-between border-b border-line-subtle px-6 py-4">
          <h2 className="text-[16px] font-semibold text-ink-primary">
            {editing ? "Edit Master Project Tim" : "Tambah Master Project Tim"}
          </h2>
          <button
            type="button"
            onClick={closeProjectModal}
            className="text-ink-muted hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Nama Project / Modul *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mis. Checkout Core"
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Deskripsi Singkat
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ruang lingkup modul agar seluruh anggota tim memilih project secara seragam..."
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Tipe Dominan / Default
              </label>
              <select
                value={defaultType}
                onChange={(e) => setDefaultType(e.target.value as ProjectType)}
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
              >
                <option value="UI Design">UI Design</option>
                <option value="UX Research">UX Research</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Status Katalog
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
              >
                <option value="active">Aktif</option>
                <option value="archived">Arsip</option>
              </select>
            </div>
          </div>

          {errorMsg && (
            <p className="text-[12px] font-medium text-status-danger">{errorMsg}</p>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line-subtle px-6 py-3.5">
          <button
            type="button"
            onClick={closeProjectModal}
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
            {saving ? "Menyimpan..." : "Simpan Project"}
          </button>
        </div>
      </div>
    </div>
  );
}
