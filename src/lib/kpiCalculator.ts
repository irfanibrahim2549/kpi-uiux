import type {
  AspectScoreDetail,
  CalculatedTask,
  KpiSettings,
  MonthlyAspectEvaluation,
  MonthlyKpiSummary,
  MonthlyTask,
  MonthlyWawasanLog,
  PerformanceGrade,
  PriorityLevel,
  TaskLink,
  WawasanCategory,
} from "@/types/kpi";
import { isSafeHttpUrl } from "./dateUtils";

export const DEFAULT_KPI_SETTINGS: KpiSettings = {
  id: "default-team-settings",
  scope: "team",
  month: "default",
  task_weight: 35,
  design_system_weight: 20,
  usability_weight: 15,
  sop_weight: 15,
  wawasan_weight: 10,
  absensi_weight: 5,
  min_overall_score: 80,
  min_task_score: 75,
  min_design_system_score: 75,
  min_usability_score: 80,
  min_sop_score: 80,
  min_wawasan_score: 70,
  min_absensi_score: 90,
  ui_proto_weight: 5,
  ui_bizval_weight: 47.5,
  ui_negcase_weight: 37.5,
  ui_ut_weight: 10,
  ux_proto_weight: 5,
  ux_bizval_weight: 57.5,
  ux_negcase_weight: 27.5,
  ux_ut_weight: 10,
};

export interface PriorityConfigItem {
  level: PriorityLevel;
  label: string;
  multiplier: number;
  penaltyRate: number; // % per day delayed
  twoDayImpact: number;
}

export const PRIORITY_CONFIG: Record<PriorityLevel, PriorityConfigItem> = {
  P1: {
    level: "P1",
    label: "Critical / High Impact",
    multiplier: 5,
    penaltyRate: 10.0,
    twoDayImpact: 20.0,
  },
  P2: {
    level: "P2",
    label: "High",
    multiplier: 4,
    penaltyRate: 7.5,
    twoDayImpact: 15.0,
  },
  P3: {
    level: "P3",
    label: "Medium",
    multiplier: 3,
    penaltyRate: 5.0,
    twoDayImpact: 10.0,
  },
  P4: {
    level: "P4",
    label: "Low",
    multiplier: 2,
    penaltyRate: 3.0,
    twoDayImpact: 6.0,
  },
  P5: {
    level: "P5",
    label: "Trivial / Minor",
    multiplier: 1,
    penaltyRate: 1.5,
    twoDayImpact: 3.0,
  },
};

export const WAWASAN_CATEGORIES: {
  category: WawasanCategory;
  defaultPoints: number;
  description: string;
}[] = [
  {
    category: "Sharing Session",
    defaultPoints: 40,
    description: "Presentasi / knowledge sharing ke tim desain atau produk",
  },
  {
    category: "Course/Workshop",
    defaultPoints: 35,
    description: "Kursus terstruktur, sertifikasi, atau hands-on workshop",
  },
  {
    category: "Benchmark Analysis",
    defaultPoints: 30,
    description: "Teardown kompetitor atau audit best-practice industri",
  },
  {
    category: "Design Critique",
    defaultPoints: 25,
    description: "Sesi critique aktif dengan catatan perbaikan terstruktur",
  },
  {
    category: "Case Study/Article",
    defaultPoints: 20,
    description: "Ringkasan studi kasus, riset Baymard/NNg, atau artikel mendalam",
  },
];

export const TASK_LINK_CATEGORIES: {
  type: TaskLink["type"];
  label: string;
  shortLabel: string;
}[] = [
  { type: "design", label: "Design File (Figma)", shortLabel: "Design File" },
  { type: "prototype", label: "Prototype (Figma)", shortLabel: "Prototype" },
  { type: "research", label: "Research / UT", shortLabel: "Research / UT" },
  { type: "prd", label: "PRD / Spec", shortLabel: "PRD / Spec" },
  { type: "handoff", label: "Handoff / Jira", shortLabel: "Handoff" },
  { type: "other", label: "Lainnya", shortLabel: "Lainnya" },
];

/**
 * Standard KPI rounding: 1 decimal place (PRD Section 3)
 */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Parse YYYY-MM-DD strictly at local midnight (00:00:00)
 */
function parseLocalMidnight(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function toLocalMidnight(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

/**
 * Normalize legacy design_url/prototype_url + modern task_links array (>2 links)
 */
export function normalizeTaskLinks(task: Pick<MonthlyTask, "design_url" | "prototype_url" | "task_links">): TaskLink[] {
  const links: TaskLink[] = Array.isArray(task.task_links)
    ? task.task_links.filter((l) => l && typeof l.url === "string" && l.url.trim().length > 0)
    : [];

  if (links.length > 0) {
    return links;
  }

  const fallback: TaskLink[] = [];
  if (task.design_url?.trim()) {
    fallback.push({
      id: "legacy-design",
      type: "design",
      label: "Figma Design File",
      url: task.design_url.trim(),
    });
  }
  if (task.prototype_url?.trim()) {
    fallback.push({
      id: "legacy-proto",
      type: "prototype",
      label: "Figma Prototype",
      url: task.prototype_url.trim(),
    });
  }
  return fallback;
}

export function hasValidDesignLink(task: Pick<MonthlyTask, "design_url" | "prototype_url" | "task_links">): boolean {
  const links = normalizeTaskLinks(task);
  const fromLinks = links.some((l) => l.type === "design" && isSafeHttpUrl(l.url));
  return fromLinks || isSafeHttpUrl(task.design_url);
}

export function hasValidPrototypeLink(task: Pick<MonthlyTask, "design_url" | "prototype_url" | "task_links">): boolean {
  const links = normalizeTaskLinks(task);
  const fromLinks = links.some((l) => l.type === "prototype" && isSafeHttpUrl(l.url));
  return fromLinks || isSafeHttpUrl(task.prototype_url);
}

/**
 * Calculate single task metrics, delay penalty, adaptive quality score, weighted score & usability score
 */
export function calculateTaskMetrics(
  task: MonthlyTask,
  settings: KpiSettings = DEFAULT_KPI_SETTINGS,
  referenceToday: Date = new Date()
): CalculatedTask {
  const priorityCfg = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.P3;
  const endMidnight = parseLocalMidnight(task.end_date);
  const compareMidnight =
    task.is_done && task.completed_date
      ? parseLocalMidnight(task.completed_date)
      : toLocalMidnight(referenceToday);

  const diffMs = compareMidnight.getTime() - endMidnight.getTime();
  const delay_days = Math.max(0, Math.ceil(diffMs / 86_400_000));
  const is_delayed = delay_days > 0;
  const delay_penalty_total = Math.min(100, round1(delay_days * priorityCfg.penaltyRate));

  const has_prototype_link = hasValidPrototypeLink(task);

  const isUx = task.project_type === "UX Research";
  const protoPt = isUx ? settings.ux_proto_weight : settings.ui_proto_weight;
  const bizPt = isUx ? settings.ux_bizval_weight : settings.ui_bizval_weight;
  const negPt = isUx ? settings.ux_negcase_weight : settings.ui_negcase_weight;
  const utPt = isUx ? settings.ux_ut_weight : settings.ui_ut_weight;

  const quality_score = round1(
    (has_prototype_link ? protoPt : 0) +
      (task.business_validation ? bizPt : 0) +
      (task.negative_case ? negPt : 0) +
      (task.usability_testing ? utPt : 0)
  );

  const final_score = task.is_done
    ? Math.max(0, round1((quality_score * (100 - delay_penalty_total)) / 100))
    : 0;

  const weighted_score = round1(final_score * priorityCfg.multiplier);

  const usability_task_score =
    (task.business_validation ? 95 : 0) + (task.usability_testing ? 5 : 0);

  return {
    ...task,
    task_links: normalizeTaskLinks(task),
    priority_multiplier: priorityCfg.multiplier,
    penalty_rate: priorityCfg.penaltyRate,
    delay_days,
    is_delayed,
    delay_penalty_total,
    has_prototype_link,
    quality_score,
    final_score,
    weighted_score,
    usability_task_score,
  };
}

/**
 * Pillar 1 & Pillar 3 aggregation for all tasks in a month
 */
export function calculateMonthlyTaskPerformance(
  tasks: MonthlyTask[],
  settings: KpiSettings = DEFAULT_KPI_SETTINGS,
  referenceToday: Date = new Date()
): {
  calculatedTasks: CalculatedTask[];
  total_tasks: number;
  done_tasks: number;
  delayed_tasks: number;
  on_time_percentage: number;
  task_score: number;
  usability_score: number;
} {
  const calculatedTasks = tasks.map((t) =>
    calculateTaskMetrics(t, settings, referenceToday)
  );

  const total_tasks = calculatedTasks.length;
  const doneTasks = calculatedTasks.filter((t) => t.is_done);
  const done_tasks = doneTasks.length;
  const delayed_tasks = calculatedTasks.filter((t) => t.is_delayed).length;
  const on_time_percentage =
    total_tasks > 0
      ? round1(((total_tasks - delayed_tasks) / total_tasks) * 100)
      : 0;

  // Pillar 1: Denominator includes ALL tasks (including in-progress!)
  const totalMultiplier = calculatedTasks.reduce(
    (sum, t) => sum + t.priority_multiplier,
    0
  );
  const totalWeightedScore = calculatedTasks.reduce(
    (sum, t) => sum + t.weighted_score,
    0
  );
  const task_score =
    totalMultiplier > 0 ? round1(totalWeightedScore / totalMultiplier) : 0;

  // Pillar 3: Usability & Business Validation — ONLY done tasks in both numerator & denominator
  const doneMultiplier = doneTasks.reduce(
    (sum, t) => sum + t.priority_multiplier,
    0
  );
  const doneUsabilityWeighted = doneTasks.reduce(
    (sum, t) => sum + t.usability_task_score * t.priority_multiplier,
    0
  );
  const usability_score =
    doneMultiplier > 0 ? round1(doneUsabilityWeighted / doneMultiplier) : 0;

  return {
    calculatedTasks,
    total_tasks,
    done_tasks,
    delayed_tasks,
    on_time_percentage,
    task_score,
    usability_score,
  };
}

/**
 * Pillar 5: Wawasan & Learning Score (capped at 100)
 */
export function calculateWawasanScore(logs: MonthlyWawasanLog[]): {
  wawasan_total_points: number;
  wawasan_score: number;
} {
  const wawasan_total_points = round1(
    logs.reduce((sum, item) => sum + Number(item.points || 0), 0)
  );
  const wawasan_score = Math.min(100, wawasan_total_points);
  return { wawasan_total_points, wawasan_score };
}

export function getPerformanceGrade(
  overallScore: number,
  minOverallScore: number
): PerformanceGrade {
  if (overallScore >= 90) return "Exceeds Target (Sangat Baik)";
  if (overallScore >= minOverallScore) return "Achieved (Memenuhi Target)";
  if (overallScore >= 65) return "Under Target (Perlu Peningkatan)";
  return "Action Required (Perlu Perhatian Khusus)";
}

/**
 * Validate Settings totals (fixes old audit bug #1: sums ALL 6 aspect weights!)
 */
export function validateKpiSettings(settings: KpiSettings): {
  totalAspectWeight: number;
  totalUiRubric: number;
  totalUxRubric: number;
  isValid: boolean;
} {
  const totalAspectWeight = round1(
    Number(settings.task_weight) +
      Number(settings.design_system_weight) +
      Number(settings.usability_weight) +
      Number(settings.sop_weight) +
      Number(settings.wawasan_weight) +
      Number(settings.absensi_weight)
  );
  const totalUiRubric = round1(
    Number(settings.ui_proto_weight) +
      Number(settings.ui_bizval_weight) +
      Number(settings.ui_negcase_weight) +
      Number(settings.ui_ut_weight)
  );
  const totalUxRubric = round1(
    Number(settings.ux_proto_weight) +
      Number(settings.ux_bizval_weight) +
      Number(settings.ux_negcase_weight) +
      Number(settings.ux_ut_weight)
  );

  return {
    totalAspectWeight,
    totalUiRubric,
    totalUxRubric,
    isValid:
      Math.abs(totalAspectWeight - 100) < 0.01 &&
      Math.abs(totalUiRubric - 100) < 0.01 &&
      Math.abs(totalUxRubric - 100) < 0.01,
  };
}

/**
 * Full 6-Pillar Monthly KPI Summary
 */
export function calculateMonthlyKpiSummary(params: {
  month: string;
  tasks: MonthlyTask[];
  wawasanLogs: MonthlyWawasanLog[];
  aspectEval: MonthlyAspectEvaluation | null;
  settings?: KpiSettings;
  referenceToday?: Date;
}): MonthlyKpiSummary {
  const settings = params.settings ?? DEFAULT_KPI_SETTINGS;
  const referenceToday = params.referenceToday ?? new Date();

  const taskPerf = calculateMonthlyTaskPerformance(
    params.tasks,
    settings,
    referenceToday
  );
  const wawasanPerf = calculateWawasanScore(params.wawasanLogs);

  const design_system_score = round1(Number(params.aspectEval?.design_system_score ?? 0));
  const sop_score = round1(Number(params.aspectEval?.sop_score ?? 0));
  const absensi_score = round1(Number(params.aspectEval?.absensi_score ?? 0));
  const avg_non_task = Math.round((design_system_score + sop_score + absensi_score) / 3);

  const rawAspects: Omit<AspectScoreDetail, "contribution" | "passed">[] = [
    {
      key: "task",
      label: "Task Performance & Design Quality",
      shortLabel: "Task & Kualitas",
      weight: settings.task_weight,
      minScore: settings.min_task_score,
      score: taskPerf.task_score,
      isAuto: true,
      colorVar: "var(--aspect-task)",
    },
    {
      key: "design_system",
      label: "Kelengkapan Design System",
      shortLabel: "Design System",
      weight: settings.design_system_weight,
      minScore: settings.min_design_system_score,
      score: design_system_score,
      isAuto: false,
      colorVar: "var(--aspect-ds)",
    },
    {
      key: "usability",
      label: "Usability & Validasi Bisnis",
      shortLabel: "Usability & Biz",
      weight: settings.usability_weight,
      minScore: settings.min_usability_score,
      score: taskPerf.usability_score,
      isAuto: true,
      colorVar: "var(--aspect-usability)",
    },
    {
      key: "sop",
      label: "Ketaatan SOP & Handoff",
      shortLabel: "SOP & Handoff",
      weight: settings.sop_weight,
      minScore: settings.min_sop_score,
      score: sop_score,
      isAuto: false,
      colorVar: "var(--aspect-sop)",
    },
    {
      key: "wawasan",
      label: "Peningkatan Wawasan & Learning",
      shortLabel: "Wawasan",
      weight: settings.wawasan_weight,
      minScore: settings.min_wawasan_score,
      score: wawasanPerf.wawasan_score,
      isAuto: true,
      colorVar: "var(--aspect-wawasan)",
    },
    {
      key: "absensi",
      label: "Absensi & Kehadiran",
      shortLabel: "Absensi",
      weight: settings.absensi_weight,
      minScore: settings.min_absensi_score,
      score: absensi_score,
      isAuto: false,
      colorVar: "var(--aspect-absensi)",
    },
  ];

  const aspects: AspectScoreDetail[] = rawAspects.map((a) => ({
    ...a,
    contribution: round1((a.score * a.weight) / 100),
    passed: a.score >= a.minScore,
  }));

  const overall_score = round1(
    aspects.reduce((sum, a) => sum + (a.score * a.weight) / 100, 0)
  );

  const has_data =
    params.tasks.length > 0 ||
    params.wawasanLogs.length > 0 ||
    Boolean(
      params.aspectEval &&
        (params.aspectEval.design_system_score > 0 ||
          params.aspectEval.sop_score > 0 ||
          params.aspectEval.absensi_score > 0)
    );

  const is_passed = overall_score >= settings.min_overall_score;
  const performance_grade = getPerformanceGrade(
    overall_score,
    settings.min_overall_score
  );

  return {
    month: params.month,
    tasks: taskPerf.calculatedTasks,
    total_tasks: taskPerf.total_tasks,
    done_tasks: taskPerf.done_tasks,
    delayed_tasks: taskPerf.delayed_tasks,
    on_time_percentage: taskPerf.on_time_percentage,
    task_score: taskPerf.task_score,
    usability_score: taskPerf.usability_score,
    wawasan_total_points: wawasanPerf.wawasan_total_points,
    wawasan_score: wawasanPerf.wawasan_score,
    design_system_score,
    sop_score,
    absensi_score,
    avg_non_task,
    overall_score,
    min_overall_score: settings.min_overall_score,
    is_passed,
    has_data,
    performance_grade,
    aspects,
  };
}
