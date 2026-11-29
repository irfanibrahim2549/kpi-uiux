"use client";

import React, { useEffect, useState } from "react";
import { Mail, UserPlus, X } from "lucide-react";
import { useKpi } from "@/context/KpiProvider";
import type { AccountRole } from "@/types/kpi";

export function InviteUserModal() {
  const { inviteModalOpen, closeInviteModal, inviteOrCreateUser, isAdmin } =
    useKpi();

  const [mode, setMode] = useState<"invite" | "create">("invite");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("UI/UX Designer");
  const [role, setRole] = useState<AccountRole>("member");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!inviteModalOpen) return;
    setMode("invite");
    setFullName("");
    setEmail("");
    setJobTitle("UI/UX Designer");
    setRole("member");
    setPassword("");
    setErrorMsg("");
  }, [inviteModalOpen]);

  if (!inviteModalOpen) return null;

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!fullName.trim() || !email.trim()) {
      setErrorMsg("Nama lengkap dan email kerja wajib diisi.");
      return;
    }
    if (mode === "create" && password.length < 8) {
      setErrorMsg("Password awal minimal 8 karakter.");
      return;
    }

    setSubmitting(true);
    const res = await inviteOrCreateUser({
      mode,
      full_name: fullName,
      email,
      job_title: jobTitle,
      account_role: role,
      password: mode === "create" ? password : undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || "Gagal menambahkan user.");
      return;
    }
    closeInviteModal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-[520px] rounded-2xl border border-line-default bg-panel shadow-modal">
        <div className="flex items-center justify-between border-b border-line-subtle px-6 py-4">
          <h2 className="text-[16px] font-semibold text-ink-primary">
            Tambah / Undang Anggota Tim
          </h2>
          <button
            type="button"
            onClick={closeInviteModal}
            className="text-ink-muted hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("invite")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[12px] font-medium transition ${
                mode === "invite"
                  ? "bg-brand text-ink-on-brand shadow-brand"
                  : "border border-line-subtle bg-card text-ink-secondary"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Undang via Email</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("create")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[12px] font-medium transition ${
                mode === "create"
                  ? "bg-brand text-ink-on-brand shadow-brand"
                  : "border border-line-subtle bg-card text-ink-secondary"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Buat Akun Langsung</span>
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Nama Lengkap *
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Mis. Arif Pratama"
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Email Kerja *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@company.id"
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Jabatan (Job Title) *
            </label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="UI/UX Designer / Product Designer / UX Researcher"
              className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          {mode === "create" && (
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Password Awal (Min. 8 Karakter) *
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>
          )}

          {/* Role Access Selector */}
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Role Akses (RBAC)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "member" as const, label: "Member", desc: "KPI Pribadi", disabled: false },
                { key: "lead" as const, label: "Lead", desc: "Monitor Tim", disabled: false },
                { key: "admin" as const, label: "Admin", desc: "Full Akses", disabled: !isAdmin },
              ].map((r) => (
                <button
                  key={r.key}
                  type="button"
                  disabled={r.disabled}
                  onClick={() => setRole(r.key)}
                  className={`flex flex-col items-center rounded-lg border px-2 py-2.5 transition disabled:opacity-40 ${
                    role === r.key
                      ? "border-brand-border bg-brand-soft text-brand-text"
                      : "border-line-subtle bg-card text-ink-primary"
                  }`}
                >
                  <span className="text-[12px] font-semibold">{r.label}</span>
                  <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                    {r.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-line-subtle bg-card px-3.5 py-2.5 text-[12px] text-ink-secondary">
            {mode === "invite"
              ? "Sistem akan mengirim tautan aktivasi PKCE ke email di atas agar anggota dapat mengatur password sendiri di /auth/set-password."
              : "Akun langsung terkonfirmasi dan siap dipakai login tanpa menunggu email undangan."}
          </div>

          {errorMsg && (
            <p className="text-[12px] font-medium text-status-danger">{errorMsg}</p>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line-subtle px-6 py-3.5">
          <button
            type="button"
            onClick={closeInviteModal}
            className="rounded-lg border border-line-subtle bg-card px-4 py-2 text-[13px] font-medium text-ink-secondary"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="rounded-lg bg-brand px-5 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand hover:bg-brand-hover disabled:opacity-60"
          >
            {submitting
              ? "Memproses..."
              : mode === "invite"
              ? "Kirim Undangan Email"
              : "Buat Akun Sekarang"}
          </button>
        </div>
      </div>
    </div>
  );
}
