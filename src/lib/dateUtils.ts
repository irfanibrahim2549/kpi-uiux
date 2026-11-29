import type { TaskLinkType } from "@/types/kpi";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Ags",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function getCurrentMonthKey(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getTodayIso(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, "0");
  const d = String(referenceDate.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidMonthKey(month: string | null | undefined): month is string {
  if (!month) return false;
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

export function formatMonthLabel(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const [y, m] = monthKey.split("-").map(Number);
  return `${MONTH_NAMES_ID[m - 1]} ${y}`;
}

export function formatMonthShort(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const [, m] = monthKey.split("-").map(Number);
  return MONTH_SHORT_ID[m - 1];
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return getCurrentMonthKey(d);
}

export function getLastNMonths(endMonthKey: string, count: number): string[] {
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    months.push(shiftMonth(endMonthKey, -i));
  }
  return months;
}

export function getMonthDateRange(monthKey: string): {
  firstDay: string;
  lastDay: string;
  daysInMonth: number;
} {
  const [y, m] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, "0");
  return {
    firstDay: `${y}-${mm}-01`,
    lastDay: `${y}-${mm}-${String(daysInMonth).padStart(2, "0")}`,
    daysInMonth,
  };
}

/**
 * Smart Default Date Guardrail (PRD 4.3):
 * - If activeMonth === real current month -> returns today (YYYY-MM-DD)
 * - If activeMonth !== real current month (archive/future) -> returns a valid date inside activeMonth (15th or last day)
 */
export function getSmartDefaultDateForMonth(
  activeMonth: string,
  today: Date = new Date()
): string {
  const realCurrentMonth = getCurrentMonthKey(today);
  if (activeMonth === realCurrentMonth) {
    return getTodayIso(today);
  }
  const { firstDay, daysInMonth } = getMonthDateRange(activeMonth);
  const targetDay = Math.min(15, daysInMonth);
  return `${firstDay.slice(0, 8)}${String(targetDay).padStart(2, "0")}`;
}

export function getQuickDateShortcuts(
  activeMonth: string,
  today: Date = new Date()
): { label: string; value: string }[] {
  const realCurrent = getCurrentMonthKey(today);
  const { firstDay, lastDay, daysInMonth } = getMonthDateRange(activeMonth);

  if (activeMonth === realCurrent) {
    const endOfWeek = new Date(today);
    const dayOfWeek = today.getDay();
    const daysToFriday = dayOfWeek <= 5 ? 5 - dayOfWeek : 0;
    endOfWeek.setDate(today.getDate() + daysToFriday);
    const clampedEndOfWeek =
      getCurrentMonthKey(endOfWeek) === activeMonth
        ? getTodayIso(endOfWeek)
        : lastDay;

    return [
      { label: "Hari ini", value: getTodayIso(today) },
      { label: "Akhir minggu", value: clampedEndOfWeek },
      { label: "Akhir bulan", value: lastDay },
    ];
  }

  const midDay = `${firstDay.slice(0, 8)}${String(Math.min(15, daysInMonth)).padStart(2, "0")}`;
  return [
    { label: "Awal bulan", value: firstDay },
    { label: "Pertengahan", value: midDay },
    { label: "Akhir bulan", value: lastDay },
  ];
}

export function formatDateId(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const parts = isoDate.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  return `${String(d).padStart(2, "0")} ${MONTH_SHORT_ID[m - 1]} ${y}`;
}

export function getGreetingByHour(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18 || (hour === 18 && date.getMinutes() < 30)) {
    return "Selamat sore";
  }
  return "Selamat malam";
}

export function calculateMonthlyCycle(
  monthKey: string,
  today: Date = new Date()
): {
  monthLabel: string;
  progressPercent: number;
  remainingDays: number;
  statusText: string;
  isPast: boolean;
  isFuture: boolean;
} {
  const { daysInMonth } = getMonthDateRange(monthKey);
  const currentMonth = getCurrentMonthKey(today);
  const monthLabel = formatMonthLabel(monthKey);

  if (monthKey < currentMonth) {
    return {
      monthLabel,
      progressPercent: 100,
      remainingDays: 0,
      statusText: "Periode selesai (Arsip)",
      isPast: true,
      isFuture: false,
    };
  }
  if (monthKey > currentMonth) {
    return {
      monthLabel,
      progressPercent: 0,
      remainingDays: daysInMonth,
      statusText: `Belum dimulai (${daysInMonth} hari)`,
      isPast: false,
      isFuture: true,
    };
  }

  const dayOfMonth = today.getDate();
  const remainingDays = Math.max(0, daysInMonth - dayOfMonth);
  const progressPercent = Math.min(100, Math.round((dayOfMonth / daysInMonth) * 100));
  const statusText =
    remainingDays === 0
      ? "Hari terakhir finalisasi KPI"
      : `${remainingDays} hari menuju finalisasi KPI`;

  return {
    monthLabel,
    progressPercent,
    remainingDays,
    statusText,
    isPast: false,
    isFuture: false,
  };
}

/**
 * Security: strict http/https URL validator (blocks javascript: XSS)
 */
export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Inline URL Helper (PRD 4.3.5): Auto-detect link category from pasted URL
 */
export function detectLinkCategory(url: string): {
  type: TaskLinkType;
  suggestedLabel: string;
} {
  const lower = url.trim().toLowerCase();
  if (lower.includes("figma.com/proto")) {
    return { type: "prototype", suggestedLabel: "Figma Prototype" };
  }
  if (lower.includes("figma.com/board")) {
    return { type: "research", suggestedLabel: "FigJam Board" };
  }
  if (lower.includes("figma.com")) {
    return { type: "design", suggestedLabel: "Figma Design File" };
  }
  if (
    lower.includes("maze.co") ||
    lower.includes("loom.com") ||
    lower.includes("usertesting") ||
    lower.includes("dovetail")
  ) {
    return { type: "research", suggestedLabel: "Research / UT Report" };
  }
  if (
    lower.includes("notion.so") ||
    lower.includes("docs.google.com") ||
    lower.includes("confluence")
  ) {
    return { type: "prd", suggestedLabel: "PRD / Spec" };
  }
  if (
    lower.includes("atlassian.net") ||
    lower.includes("jira") ||
    lower.includes("linear.app") ||
    lower.includes("github.com")
  ) {
    return { type: "handoff", suggestedLabel: "Handoff / Ticket" };
  }
  return { type: "other", suggestedLabel: "Tautan Pendukung" };
}
