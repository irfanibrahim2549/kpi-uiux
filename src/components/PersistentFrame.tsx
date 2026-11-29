"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderKanban,
  Home,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useKpi } from "@/context/KpiProvider";
import {
  calculateMonthlyCycle,
  formatMonthLabel,
  shiftMonth,
} from "@/lib/dateUtils";

/**
 * Persistent Chrome mounted ONCE in root layout so Sidebar & TopBar
 * NEVER unmount or re-render unnecessarily during route transitions.
 */
export function PersistentFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage =
    pathname.startsWith("/login") || pathname.startsWith("/auth");

  const {
    theme,
    toggleTheme,
    currentMonth,
    realCurrentMonth,
    isArchiveMonth,
    setCurrentMonth,
    resetToCurrentMonth,
    globalSearch,
    setGlobalSearch,
    currentUser,
    isAdminOrLead,
    teamUsers,
    projects,
    currentMonthTasks,
    currentMonthWawasan,
    signOut,
    isCloudConnected,
  } = useKpi();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const cycle = useMemo(() => calculateMonthlyCycle(currentMonth), [currentMonth]);
  const activeProjectsCount = useMemo(
    () => projects.filter((p) => p.status === "active").length,
    [projects]
  );
  const activeTeamCount = useMemo(
    () => teamUsers.filter((u) => u.is_active).length,
    [teamUsers]
  );

  const initials = useMemo(() => {
    const parts = (currentUser.full_name || currentUser.email || "U")
      .trim()
      .split(/\s+/);
    return (
      (parts[0]?.[0] ?? "U").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase()
    );
  }, [currentUser.full_name, currentUser.email]);

  if (isAuthPage) {
    return <>{children}</>;
  }

  const personalNav = [
    { href: "/", label: "Overview", icon: Home, badge: null },
    {
      href: "/tasks",
      label: "Task & Kualitas",
      icon: CheckSquare,
      badge: currentMonthTasks.length,
    },
    {
      href: "/projects",
      label: "Relasi Project",
      icon: FolderKanban,
      badge: activeProjectsCount,
    },
    {
      href: "/wawasan",
      label: "Wawasan",
      icon: BookOpen,
      badge: currentMonthWawasan.length,
    },
    {
      href: "/aspects",
      label: "Aspek Non-Task",
      icon: SlidersHorizontal,
      badge: null,
    },
    { href: "/history", label: "Riwayat KPI", icon: Clock, badge: null },
    { href: "/settings", label: "Bobot & Rumus", icon: Settings, badge: null },
  ];

  const teamNav = [
    {
      href: "/team",
      label: "Monitoring Tim",
      icon: Users,
      badge: activeTeamCount,
    },
    { href: "/team/users", label: "Manajemen User", icon: Shield, badge: null },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/settings") {
      return pathname === "/settings" || pathname === "/methodology";
    }
    if (href === "/team") return pathname === "/team";
    return pathname.startsWith(href);
  };

  // Use clean static hrefs so Next.js prefetches every route instantaneously;
  // currentMonth persists globally in KpiProvider across all routes.
  const routeHref = (base: string) =>
    isArchiveMonth ? `${base}?month=${currentMonth}` : base;

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-line-subtle bg-sidebar px-4 py-5">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2">
          <Link href={routeHref("/")} prefetch className="flex items-center gap-2.5">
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
            <span className="text-[16px] font-bold tracking-tight text-ink-primary">
              KPIX
            </span>
            <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-text">
              v2
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-ink-muted hover:text-ink-primary lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Personal Menu */}
        <nav className="space-y-1">
          {personalNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={routeHref(item.href)}
                prefetch
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-[13px] transition-colors ${
                  active
                    ? "bg-brand font-medium text-ink-on-brand shadow-brand"
                    : "text-ink-secondary hover:bg-card hover:text-ink-primary"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                      active
                        ? "bg-brand-hover text-ink-on-brand"
                        : "bg-subtle text-ink-muted"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Conditional Team Menu (Admin & Lead) */}
        {isAdminOrLead && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              TEAM · ADMIN &amp; LEAD
            </div>
            {teamNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={routeHref(item.href)}
                  prefetch
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-[13px] transition-colors ${
                    active
                      ? "bg-brand font-medium text-ink-on-brand shadow-brand"
                      : "text-ink-secondary hover:bg-card hover:text-ink-primary"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                        active
                          ? "bg-brand-hover text-ink-on-brand"
                          : "bg-subtle text-ink-muted"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom: Dynamic Monthly Cycle Widget + Logout */}
      <div className="space-y-3 pt-4">
        <div className="rounded-xl border border-line-subtle bg-card p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              SIKLUS {cycle.monthLabel.slice(0, 3).toUpperCase()}{" "}
              {currentMonth.slice(0, 4)}
            </span>
            <span className="text-[11px] font-semibold tabular-nums text-brand-text">
              {cycle.progressPercent}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full rounded-full bg-brand transition-all duration-300"
              style={{ width: `${cycle.progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-ink-secondary">
            {cycle.statusText}
          </p>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-ink-secondary transition hover:bg-card hover:text-status-danger"
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink-primary">
      {/* Persistent Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full w-[256px]">{SidebarContent}</div>
        </div>
      )}

      {/* Persistent Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Persistent Top Utility Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line-subtle bg-canvas/90 px-4 backdrop-blur-md lg:px-7">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-line-subtle bg-card p-2 text-ink-secondary hover:text-ink-primary lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="relative hidden w-full max-w-[420px] sm:block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Cari task, relasi project, PIC validasi..."
                className="h-9 w-full rounded-lg border border-line-subtle bg-input pl-10 pr-8 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Persistent Global Month Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-line-default bg-card px-1.5 py-1">
              <button
                type="button"
                onClick={() => setCurrentMonth(shiftMonth(currentMonth, -1))}
                className="rounded p-1 text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[116px] text-center text-[12px] font-semibold tabular-nums text-ink-primary">
                {formatMonthLabel(currentMonth)}
              </span>
              <button
                type="button"
                onClick={() => setCurrentMonth(shiftMonth(currentMonth, 1))}
                className="rounded p-1 text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line-subtle bg-card px-2.5 text-[12px] font-medium text-ink-secondary transition hover:border-line-default hover:text-ink-primary"
              title="Ubah tema Dark / Light"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-status-warning" />
                  <span className="hidden md:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-brand-text" />
                  <span className="hidden md:inline">Dark</span>
                </>
              )}
            </button>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-line-subtle bg-card py-1 pl-1.5 pr-3 transition hover:border-line-default"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[10px] font-semibold text-ink-on-brand">
                  {initials}
                </span>
                <span className="hidden text-[12px] font-medium text-ink-primary sm:inline">
                  {currentUser.full_name.split(" ")[0]} ·{" "}
                  <span className="capitalize text-ink-secondary">
                    {currentUser.account_role}
                  </span>
                </span>
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-line-default bg-panel p-2 shadow-modal">
                    <div className="border-b border-line-subtle px-3 py-2">
                      <p className="truncate text-[13px] font-semibold text-ink-primary">
                        {currentUser.full_name}
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">
                        {currentUser.job_title}
                      </p>
                      <span
                        className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          isCloudConnected
                            ? "bg-status-success-bg text-status-success"
                            : "bg-brand-soft text-brand-text"
                        }`}
                      >
                        ●{" "}
                        {isCloudConnected
                          ? "Supabase Cloud"
                          : "Local Preview Mode"}
                      </span>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        href={routeHref("/settings")}
                        prefetch
                        onClick={() => setProfileMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-[12px] text-ink-secondary hover:bg-card hover:text-ink-primary"
                      >
                        Pengaturan Profil &amp; Bobot
                      </Link>
                      <Link
                        href={routeHref("/methodology")}
                        prefetch
                        onClick={() => setProfileMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-[12px] text-ink-secondary hover:bg-card hover:text-ink-primary"
                      >
                        Dasar Rumus KPI
                      </Link>
                      <button
                        type="button"
                        onClick={signOut}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] text-status-danger hover:bg-status-danger-bg"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Keluar
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Persistent Archive Mode Banner */}
        {isArchiveMonth && (
          <div className="px-4 pt-3 lg:px-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-warning/50 bg-status-warning-bg px-4 py-2 text-[12px]">
              <div className="flex items-center gap-2 font-medium text-status-warning">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Sedang melihat periode arsip:{" "}
                  <strong>{formatMonthLabel(currentMonth)}</strong> (bukan bulan
                  berjalan). Tanggal form otomatis disesuaikan ke periode ini.
                </span>
              </div>
              <button
                type="button"
                onClick={resetToCurrentMonth}
                className="rounded-md border border-line-default bg-panel px-3 py-1 text-[12px] font-medium text-ink-primary transition hover:border-brand"
              >
                Kembali ke Bulan Ini ({formatMonthLabel(realCurrentMonth)})
              </button>
            </div>
          </div>
        )}

        {/* Active Page Slot */}
        <div className="flex flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
