export type AccountRole = "admin" | "lead" | "member";
export type ProjectType = "UI Design" | "UX Research";
export type ProjectStatus = "active" | "archived";
export type PriorityLevel = "P1" | "P2" | "P3" | "P4" | "P5";
export type TaskLinkType =
  | "design"
  | "prototype"
  | "research"
  | "prd"
  | "handoff"
  | "other";

export type WawasanCategory =
  | "Sharing Session"
  | "Course/Workshop"
  | "Benchmark Analysis"
  | "Design Critique"
  | "Case Study/Article";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  job_title: string;
  account_role: AccountRole;
  is_active: boolean;
  invited_by?: string | null;
  avatar_url?: string | null;
  status?: "active" | "pending" | "inactive";
  created_at: string;
  updated_at?: string;
}

export interface KpiSettings {
  id: string;
  scope: "team";
  month: string;
  updated_by?: string | null;
  // 6 Aspect Weights (Total = 100)
  task_weight: number;
  design_system_weight: number;
  usability_weight: number;
  sop_weight: number;
  wawasan_weight: number;
  absensi_weight: number;
  // 7 Passing Grades (0-100)
  min_overall_score: number;
  min_task_score: number;
  min_design_system_score: number;
  min_usability_score: number;
  min_sop_score: number;
  min_wawasan_score: number;
  min_absensi_score: number;
  // Adaptive Quality Rubric: UI Design (Total = 100)
  ui_proto_weight: number;
  ui_bizval_weight: number;
  ui_negcase_weight: number;
  ui_ut_weight: number;
  // Adaptive Quality Rubric: UX Research (Total = 100)
  ux_proto_weight: number;
  ux_bizval_weight: number;
  ux_negcase_weight: number;
  ux_ut_weight: number;
}

export interface ProjectRelation {
  id: string;
  created_by?: string | null;
  name: string;
  description: string;
  default_type: ProjectType;
  status: ProjectStatus;
  created_at: string;
}

export interface TaskLink {
  id: string;
  type: TaskLinkType;
  label: string;
  url: string;
}

export interface MonthlyTask {
  id: string;
  user_id: string;
  project_relation_id?: string | null;
  month: string; // YYYY-MM
  title: string;
  project_relation: string;
  project_type: ProjectType;
  priority: PriorityLevel;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  completed_date: string | null; // YYYY-MM-DD
  design_url: string;
  prototype_url: string;
  task_links: TaskLink[];
  business_validation: boolean;
  usability_testing: boolean;
  negative_case: boolean;
  pic_validation: string;
  is_done: boolean;
  notes: string;
  created_at: string;
  updated_at?: string;
}

export interface CalculatedTask extends MonthlyTask {
  priority_multiplier: number;
  penalty_rate: number;
  delay_days: number;
  is_delayed: boolean;
  delay_penalty_total: number;
  has_prototype_link: boolean;
  quality_score: number;
  final_score: number;
  weighted_score: number;
  usability_task_score: number;
}

export interface MonthlyWawasanLog {
  id: string;
  user_id: string;
  month: string; // YYYY-MM
  title: string;
  category: WawasanCategory;
  activity_date: string; // YYYY-MM-DD
  key_takeaways: string;
  proof_url: string;
  points: number;
  created_at: string;
}

export interface MonthlyAspectEvaluation {
  id: string;
  user_id: string;
  month: string; // YYYY-MM
  design_system_score: number;
  design_system_notes: string;
  design_system_links: Record<string, string>;
  absensi_score: number;
  absensi_notes: string;
  sop_score: number;
  sop_notes: string;
  updated_at?: string;
}

export type AspectKey =
  | "task"
  | "design_system"
  | "usability"
  | "sop"
  | "wawasan"
  | "absensi";

export interface AspectScoreDetail {
  key: AspectKey;
  label: string;
  shortLabel: string;
  weight: number;
  minScore: number;
  score: number;
  contribution: number;
  passed: boolean;
  isAuto: boolean;
  colorVar: string;
}

export type PerformanceGrade =
  | "Exceeds Target (Sangat Baik)"
  | "Achieved (Memenuhi Target)"
  | "Under Target (Perlu Peningkatan)"
  | "Action Required (Perlu Perhatian Khusus)";

export interface MonthlyKpiSummary {
  month: string;
  tasks: CalculatedTask[];
  total_tasks: number;
  done_tasks: number;
  delayed_tasks: number;
  on_time_percentage: number;
  task_score: number;
  usability_score: number;
  wawasan_total_points: number;
  wawasan_score: number;
  design_system_score: number;
  sop_score: number;
  absensi_score: number;
  avg_non_task: number;
  overall_score: number;
  min_overall_score: number;
  is_passed: boolean;
  has_data: boolean;
  performance_grade: PerformanceGrade;
  aspects: AspectScoreDetail[];
}

export interface MonthlyTrendPoint {
  month: string;
  shortLabel: string;
  overall_score: number;
  has_data: boolean;
}
