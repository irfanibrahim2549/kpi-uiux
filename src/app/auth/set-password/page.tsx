"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useKpi } from "@/context/KpiProvider";

export default function SetPasswordPage() {
  const router = useRouter();
  const { pushToast } = useKpi();

  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("UI/UX Designer");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const hasMinLen = password.length >= 8;
  const hasMixed = /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password);
  const matches = password.length > 0 && password === confirm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!hasMinLen || !matches) {
      setErrorMsg("Pastikan password minimal 8 karakter dan konfirmasi cocok.");
      return;
    }

    const supabase = createClient();
    if (!supabase || !isSupabaseConfigured()) {
      pushToast({
        title: "Akun berhasil diaktifkan (Preview Mode)",
        tone: "success",
      });
      router.push("/");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password,
        data: {
          full_name: fullName.trim() || undefined,
          job_title: jobTitle.trim() || undefined,
        },
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user && (fullName.trim() || jobTitle.trim())) {
        await supabase
          .from("profiles")
          .update({
            full_name: fullName.trim() || undefined,
            job_title: jobTitle.trim() || undefined,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);
      }

      pushToast({
        title: "Password berhasil disimpan",
        description: "Selamat datang di KPiX v2!",
        tone: "success",
      });
      router.push("/");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-4 py-10 text-ink-primary">
      <div className="pointer-events-none absolute -left-32 -top-40 h-[520px] w-[520px] rounded-full bg-brand/15 blur-[130px]" />

      <div className="relative z-10 w-full max-w-[468px] rounded-2xl border border-line-default bg-panel p-8 shadow-card">
        <span className="inline-flex rounded-full bg-status-success-bg px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-status-success">
          UNDANGAN / PEMULIHAN TERVERIFIKASI
        </span>

        <h1 className="mt-3 text-[21px] font-semibold text-ink-primary">
          Aktifkan Akun & Atur Password
        </h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Konfirmasi profil dan buat password permanen untuk mengakses dashboard KPI.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama lengkap"
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Jabatan
              </label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="UI/UX Designer"
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Password Baru *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full rounded-lg border border-line-default bg-input px-3.5 py-2.5 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
              Konfirmasi Password *
            </label>
            <input
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Ulangi password baru"
              className="w-full rounded-lg border border-line-default bg-input px-3.5 py-2.5 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 rounded-xl bg-card p-3">
            {[
              { ok: hasMinLen, label: "Minimal 8 karakter" },
              { ok: hasMixed, label: "Kombinasi huruf besar, kecil & angka (disarankan)" },
              { ok: matches, label: "Konfirmasi password cocok" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-2 text-[12px] text-ink-secondary"
              >
                {item.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-status-success" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-ink-muted" />
                )}
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          {errorMsg && (
            <p className="text-[12px] font-medium text-status-danger">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-brand py-2.5 text-[13px] font-semibold text-ink-on-brand shadow-brand transition hover:bg-brand-hover disabled:opacity-60"
          >
            {loading ? "Menyimpan..." : "Aktifkan Akun & Buka Dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
