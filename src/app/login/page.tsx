"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Moon, Sun } from "lucide-react";
import { useKpi } from "@/context/KpiProvider";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme, pushToast } = useKpi();

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    const supabase = createClient();
    if (!supabase || !isSupabaseConfigured()) {
      pushToast({
        title: "Masuk dalam Local Preview Mode",
        description: "Tambahkan kredensial Supabase di .env.local untuk autentikasi cloud.",
        tone: "info",
      });
      router.push("/");
      return;
    }

    setLoading(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
        });
        if (error) {
          setErrorMsg(error.message);
        } else {
          setInfoMsg(
            "Tautan reset password telah dikirim ke email kamu. Silakan cek inbox/spam."
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(error.message);
        } else {
          router.push("/");
          router.refresh();
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-canvas text-ink-primary">
      {/* Ambient Cocreate radial glows */}
      <div className="pointer-events-none absolute -left-32 -top-40 h-[520px] w-[520px] rounded-full bg-brand/15 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-[480px] w-[480px] rounded-full bg-[#5B8DEF]/10 blur-[130px]" />

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 lg:px-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand shadow-brand">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="8" stroke="white" strokeWidth="2.2" />
              <path
                d="M8.8 12.4L11.2 14.8L15.6 9.6"
                stroke="white"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="text-[16px] font-bold text-ink-primary">KPiX</span>
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-brand-text">
            v2
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle bg-card px-3 py-1.5 text-[12px] font-medium text-ink-secondary hover:text-ink-primary"
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-3.5 w-3.5 text-status-warning" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-brand-text" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </header>

      {/* Center Auth Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[448px] rounded-2xl border border-line-default bg-panel p-8 shadow-card">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-brand-text">
            <Lock className="h-3 w-3" />
            <span>INVITE-ONLY WORKSPACE</span>
          </div>

          <h1 className="mt-3 text-[22px] font-semibold tracking-tight text-ink-primary">
            {mode === "login" ? "Masuk ke KPiX Dashboard" : "Reset Password Akun"}
          </h1>
          <p className="mt-1.5 text-[13px] text-ink-secondary">
            {mode === "login"
              ? "Lacak 6 aspek KPI bulanan UI/UX Designer secara akurat & transparan."
              : "Masukkan email kerja terdaftar untuk menerima tautan pemulihan password."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Email Kerja
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@company.id"
                className="w-full rounded-lg border border-line-default bg-input px-3.5 py-2.5 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>

            {mode === "login" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[12px] font-medium text-ink-secondary">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setErrorMsg("");
                      setInfoMsg("");
                    }}
                    className="text-[12px] font-medium text-brand-text hover:underline"
                  >
                    Lupa password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-lg border border-line-default bg-input px-3.5 py-2.5 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg bg-status-danger-bg px-3 py-2 text-[12px] font-medium text-status-danger">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="rounded-lg bg-status-success-bg px-3 py-2 text-[12px] font-medium text-status-success">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-brand py-2.5 text-[13px] font-semibold text-ink-on-brand shadow-brand transition hover:bg-brand-hover disabled:opacity-60"
            >
              {loading
                ? "Memproses..."
                : mode === "login"
                ? "Masuk ke Workspace"
                : "Kirim Tautan Reset Password"}
            </button>

            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className="w-full text-center text-[12px] font-medium text-ink-secondary hover:text-ink-primary"
              >
                ← Kembali ke halaman Login
              </button>
            )}
          </form>

          {/* Invite-Only Notice */}
          <div className="mt-6 rounded-xl border border-line-subtle bg-card p-3.5">
            <p className="text-[12px] font-semibold text-ink-primary">
              Belum punya akun?
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
              Pendaftaran publik dinonaktifkan. Hubungi Head of Design (Admin)
              atau Design Lead untuk menerima email undangan ke workspace KPiX.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
