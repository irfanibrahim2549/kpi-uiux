"use client";

import React, { useMemo } from "react";
import { Mail, ShieldAlert, UserPlus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useKpi } from "@/context/KpiProvider";
import type { AccountRole } from "@/types/kpi";

export default function TeamUsersPage() {
  const {
    isAdminOrLead,
    isAdmin,
    currentUser,
    teamUsers,
    globalSearch,
    openInviteModal,
    updateTeamUser,
  } = useKpi();

  const filteredUsers = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return teamUsers.filter((u) => {
      if (!q) return true;
      return `${u.full_name} ${u.email} ${u.job_title} ${u.account_role}`
        .toLowerCase()
        .includes(q);
    });
  }, [teamUsers, globalSearch]);

  const activeCount = teamUsers.filter(
    (u) => u.is_active && u.status !== "pending"
  ).length;
  const pendingCount = teamUsers.filter((u) => u.status === "pending").length;
  const inactiveCount = teamUsers.filter((u) => !u.is_active).length;

  if (!isAdminOrLead) {
    return (
      <AppShell
        subtitle="AKSES TERBATAS"
        title="Manajemen User"
        showExportButton={false}
      >
        <div className="flex flex-col items-center rounded-2xl border border-line-subtle bg-panel p-12 text-center">
          <ShieldAlert className="h-10 w-10 text-status-warning" />
          <h2 className="mt-3 text-[16px] font-semibold text-ink-primary">
            Halaman Khusus Admin &amp; Lead
          </h2>
          <p className="mt-1 max-w-md text-[13px] text-ink-secondary">
            Hanya Admin atau Lead yang berwenang mengundang anggota tim baru dan
            mengelola role akses.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      subtitle="INVITE-ONLY ACCESS CONTROL · SUPABASE ADMIN API"
      title="Manajemen User & Role Akses"
      showExportButton={false}
      headerActions={
        <button
          type="button"
          onClick={openInviteModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand hover:bg-brand-hover"
        >
          <UserPlus className="h-4 w-4" />
          <span>Tambah / Undang User Baru</span>
        </button>
      }
    >
      <div className="space-y-5 rounded-2xl border border-line-subtle bg-panel p-5">
        {/* 4 Summary Metrics */}
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              TOTAL ANGGOTA
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-primary">
              {teamUsers.length}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              {teamUsers.filter((u) => u.account_role === "admin").length} Admin ·{" "}
              {teamUsers.filter((u) => u.account_role === "lead").length} Lead ·{" "}
              {teamUsers.filter((u) => u.account_role === "member").length} Member
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              AKUN AKTIF
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-status-success">
              {activeCount}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              Aktif login &amp; pelacakan KPI
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              PENDING UNDANGAN
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-status-warning">
              {pendingCount}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              Menunggu aktivasi set-password
            </p>
          </div>
          <div className="rounded-xl border border-line-subtle bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              NONAKTIF (ARSIP)
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-ink-muted">
              {inactiveCount}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              Riwayat KPI tetap tersimpan
            </p>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-separate border-spacing-y-2 text-left text-[13px]">
            <thead>
              <tr className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <th className="px-3.5 py-1">Anggota &amp; Email</th>
                <th className="px-3 py-1">Jabatan (Job Title)</th>
                <th className="px-3 py-1">Role Akses</th>
                <th className="px-3 py-1">Status</th>
                <th className="px-3 py-1 text-right">Aksi Kelola</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentUser.id;
                const initials = u.full_name
                  .split(" ")
                  .map((s) => s[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                const status = !u.is_active
                  ? "inactive"
                  : u.status === "pending"
                  ? "pending"
                  : "active";

                return (
                  <tr key={u.id} className="bg-card">
                    <td className="rounded-l-xl border-y border-l border-line-subtle px-3.5 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            u.account_role === "admin"
                              ? "bg-brand text-white"
                              : "bg-subtle text-ink-primary"
                          }`}
                        >
                          {initials}
                        </span>
                        <div>
                          <p className="font-semibold text-ink-primary">
                            {u.full_name}{" "}
                            {isSelf && (
                              <span className="text-[11px] font-normal text-brand-text">
                                (Kamu)
                              </span>
                            )}
                          </p>
                          <p className="text-[12px] text-ink-muted">{u.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="border-y border-line-subtle px-3 py-3 text-ink-secondary">
                      {u.job_title}
                    </td>

                    <td className="border-y border-line-subtle px-3 py-3">
                      {isAdmin && !isSelf ? (
                        <select
                          value={u.account_role}
                          onChange={(e) =>
                            updateTeamUser(u.id, {
                              account_role: e.target.value as AccountRole,
                            })
                          }
                          className="rounded-md border border-line-default bg-input px-2.5 py-1 text-[12px] font-medium capitalize text-ink-primary focus:border-brand focus:outline-none"
                        >
                          <option value="member">Member</option>
                          <option value="lead">Lead</option>
                          <option value="admin">Admin</option>
                        </select>
                      ) : (
                        <span
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize ${
                            u.account_role === "member"
                              ? "bg-subtle text-ink-secondary"
                              : "bg-brand-soft text-brand-text"
                          }`}
                        >
                          {u.account_role}
                        </span>
                      )}
                    </td>

                    <td className="border-y border-line-subtle px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          status === "active"
                            ? "bg-status-success-bg text-status-success"
                            : status === "pending"
                            ? "bg-status-warning-bg text-status-warning"
                            : "bg-status-danger-bg text-status-danger"
                        }`}
                      >
                        {status === "active"
                          ? "Aktif"
                          : status === "pending"
                          ? "Pending Undangan"
                          : "Nonaktif"}
                      </span>
                    </td>

                    <td className="rounded-r-xl border-y border-r border-line-subtle px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-3 text-[12px] font-medium">
                        {status === "pending" && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTeamUser(u.id, {
                                action: "resend_invite",
                                email: u.email,
                              })
                            }
                            className="inline-flex items-center gap-1 text-brand-text hover:underline"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Kirim Ulang
                          </button>
                        )}
                        {isAdmin && !isSelf && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTeamUser(u.id, { is_active: !u.is_active })
                            }
                            className={
                              u.is_active
                                ? "text-status-danger hover:underline"
                                : "text-status-success hover:underline"
                            }
                          >
                            {u.is_active ? "Nonaktifkan" : "Aktifkan Kembali"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
