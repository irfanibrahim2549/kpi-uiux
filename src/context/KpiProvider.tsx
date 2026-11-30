"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type {
  AccountRole,
  KpiSettings,
  MonthlyAspectEvaluation,
  MonthlyKpiSummary,
  MonthlyTask,
  MonthlyTrendPoint,
  MonthlyWawasanLog,
  ProjectRelation,
  TaskLink,
  UserProfile,
} from "@/types/kpi";
import {
  calculateMonthlyKpiSummary,
  DEFAULT_KPI_SETTINGS,
  normalizeTaskLinks,
} from "@/lib/kpiCalculator";
import {
  formatMonthLabel,
  formatMonthShort,
  getCurrentMonthKey,
  getLastNMonths,
  isValidMonthKey,
} from "@/lib/dateUtils";
import { createInitialDemoDataset } from "@/lib/demoData";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: "success" | "info" | "warning" | "danger";
  actionLabel?: string;
  onAction?: () => void;
}

export interface SaveTaskInput {
  id?: string;
  month: string;
  title: string;
  project_relation_id?: string | null;
  project_relation: string;
  project_type: MonthlyTask["project_type"];
  priority: MonthlyTask["priority"];
  start_date: string;
  end_date: string;
  completed_date: string | null;
  task_links: TaskLink[];
  business_validation: boolean;
  usability_testing: boolean;
  negative_case: boolean;
  pic_validation: string;
  is_done: boolean;
  notes: string;
}

export interface SaveWawasanInput {
  id?: string;
  month: string;
  title: string;
  category: MonthlyWawasanLog["category"];
  activity_date: string;
  key_takeaways: string;
  proof_url: string;
  points: number;
}

export interface SaveProjectInput {
  id?: string;
  name: string;
  description: string;
  default_type: ProjectRelation["default_type"];
  status: ProjectRelation["status"];
}

export interface InviteUserInput {
  mode: "invite" | "create";
  full_name: string;
  email: string;
  job_title: string;
  account_role: AccountRole;
  password?: string;
}

interface KpiContextValue {
  theme: "dark" | "light";
  toggleTheme: () => void;
  currentMonth: string;
  realCurrentMonth: string;
  isArchiveMonth: boolean;
  setCurrentMonth: (month: string) => void;
  resetToCurrentMonth: () => void;
  globalSearch: string;
  setGlobalSearch: (val: string) => void;
  isCloudConnected: boolean;
  isLoading: boolean;
  currentUser: UserProfile;
  isAdminOrLead: boolean;
  isAdmin: boolean;
  teamUsers: UserProfile[];
  settings: KpiSettings;
  projects: ProjectRelation[];
  allTasks: MonthlyTask[];
  allWawasanLogs: MonthlyWawasanLog[];
  allAspectEvaluations: MonthlyAspectEvaluation[];
  currentMonthTasks: MonthlyTask[];
  currentMonthWawasan: MonthlyWawasanLog[];
  currentMonthAspectEval: MonthlyAspectEvaluation | null;
  currentMonthSummary: MonthlyKpiSummary;
  sixMonthTrend: MonthlyTrendPoint[];
  availableHistoryMonths: string[];
  picHistory: string[];
  getSummaryForUserMonth: (userId: string, month: string) => MonthlyKpiSummary;
  // CRUD
  saveTask: (input: SaveTaskInput) => Promise<boolean>;
  deleteTask: (taskId: string) => Promise<void>;
  toggleTaskDone: (taskId: string) => Promise<void>;
  saveWawasan: (input: SaveWawasanInput) => Promise<boolean>;
  deleteWawasan: (logId: string) => Promise<void>;
  saveAspectEvaluation: (
    payload: Omit<MonthlyAspectEvaluation, "id" | "user_id" | "month">,
    targetUserId?: string
  ) => Promise<boolean>;
  saveProject: (input: SaveProjectInput) => Promise<ProjectRelation | null>;
  deleteProject: (projectId: string) => Promise<void>;
  saveSettings: (next: KpiSettings) => Promise<boolean>;
  saveProfile: (payload: { full_name: string; job_title: string }) => Promise<boolean>;
  inviteOrCreateUser: (input: InviteUserInput) => Promise<{ ok: boolean; error?: string }>;
  updateTeamUser: (
    userId: string,
    updates: {
      account_role?: AccountRole;
      job_title?: string;
      is_active?: boolean;
      action?: "update" | "resend_invite";
      email?: string;
    }
  ) => Promise<boolean>;
  signOut: () => Promise<void>;
  // Global Modals
  openTaskModal: (editing?: MonthlyTask | null) => void;
  closeTaskModal: () => void;
  taskModalState: { open: boolean; editing: MonthlyTask | null };
  openWawasanModal: (editing?: MonthlyWawasanLog | null) => void;
  closeWawasanModal: () => void;
  wawasanModalState: { open: boolean; editing: MonthlyWawasanLog | null };
  openProjectModal: (editing?: ProjectRelation | null) => void;
  closeProjectModal: () => void;
  projectModalState: { open: boolean; editing: ProjectRelation | null };
  openInviteModal: () => void;
  closeInviteModal: () => void;
  inviteModalOpen: boolean;
  // Toasts
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
}

const KpiContext = createContext<KpiContextValue | null>(null);

const THEME_STORAGE_KEY = "kpix_v2_theme";
const DEMO_STORAGE_KEY = "kpix_v2_demo_state_v1";

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const EMPTY_USER: UserProfile = {
  id: "",
  email: "",
  full_name: "Memuat...",
  job_title: "UI/UX Designer",
  account_role: "member",
  is_active: true,
  status: "active",
  created_at: "",
};

export function KpiProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const realCurrentMonth = useMemo(() => getCurrentMonthKey(), []);
  const urlMonth = searchParams.get("month");
  const supabaseEnabled = isSupabaseConfigured();

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [currentMonth, setCurrentMonthState] = useState<string>(() =>
    isValidMonthKey(urlMonth) ? urlMonth : realCurrentMonth
  );
  const [globalSearch, setGlobalSearch] = useState("");
  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const initialDemo = useMemo(
    () => (supabaseEnabled ? null : createInitialDemoDataset()),
    [supabaseEnabled]
  );

  const [currentUser, setCurrentUser] = useState<UserProfile>(
    initialDemo ? initialDemo.currentUser : EMPTY_USER
  );
  const [teamUsers, setTeamUsers] = useState<UserProfile[]>(
    initialDemo ? initialDemo.users : []
  );
  const [settings, setSettings] = useState<KpiSettings>(
    initialDemo ? initialDemo.settings : DEFAULT_KPI_SETTINGS
  );
  const [projects, setProjects] = useState<ProjectRelation[]>(
    initialDemo ? initialDemo.projects : []
  );
  const [allTasks, setAllTasks] = useState<MonthlyTask[]>(
    initialDemo ? initialDemo.tasks : []
  );
  const [allWawasanLogs, setAllWawasanLogs] = useState<MonthlyWawasanLog[]>(
    initialDemo ? initialDemo.wawasanLogs : []
  );
  const [allAspectEvaluations, setAllAspectEvaluations] = useState<
    MonthlyAspectEvaluation[]
  >(initialDemo ? initialDemo.aspectEvaluations : []);

  const [taskModalState, setTaskModalState] = useState<{
    open: boolean;
    editing: MonthlyTask | null;
  }>({ open: false, editing: null });
  const [wawasanModalState, setWawasanModalState] = useState<{
    open: boolean;
    editing: MonthlyWawasanLog | null;
  }>({ open: false, editing: null });
  const [projectModalState, setProjectModalState] = useState<{
    open: boolean;
    editing: ProjectRelation | null;
  }>({ open: false, editing: null });
  const [inviteModalOpen, setInviteModalOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = uid("toast");
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      const timer = setTimeout(() => {
        dismissToast(id);
      }, 5500);
      toastTimers.current.set(id, timer);
    },
    [dismissToast]
  );

  // Sync theme with DOM & localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.dataset.theme = saved;
      } else {
        document.documentElement.dataset.theme = "dark";
      }
    } catch {
      document.documentElement.dataset.theme = "dark";
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Sync ?month=YYYY-MM URL parameter across all pages
  useEffect(() => {
    if (isValidMonthKey(urlMonth) && urlMonth !== currentMonth) {
      setCurrentMonthState(urlMonth);
    }
  }, [urlMonth, currentMonth]);

  const setCurrentMonth = useCallback(
    (month: string) => {
      if (!isValidMonthKey(month)) return;
      setCurrentMonthState(month);
      if (pathname && !pathname.startsWith("/login") && !pathname.startsWith("/auth")) {
        const params = new URLSearchParams(searchParams.toString());
        params.set("month", month);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }
    },
    [pathname, router, searchParams]
  );

  const resetToCurrentMonth = useCallback(() => {
    setCurrentMonth(realCurrentMonth);
  }, [realCurrentMonth, setCurrentMonth]);

  // Initial load + live Supabase Auth state subscription (re-hydrates immediately on login/logout!)
  useEffect(() => {
    let active = true;
    const supabase = createClient();

    if (!supabase || !supabaseEnabled) {
      // Local preview/demo mode ONLY when Supabase env vars are not configured
      try {
        const cached = window.localStorage.getItem(DEMO_STORAGE_KEY);
        if (cached && initialDemo) {
          const parsed = JSON.parse(cached);
          if (active && parsed && Array.isArray(parsed.tasks)) {
            setCurrentUser(parsed.currentUser ?? initialDemo.currentUser);
            setTeamUsers(parsed.users ?? initialDemo.users);
            setSettings(parsed.settings ?? initialDemo.settings);
            setProjects(parsed.projects ?? initialDemo.projects);
            setAllTasks(parsed.tasks);
            setAllWawasanLogs(parsed.wawasanLogs ?? initialDemo.wawasanLogs);
            setAllAspectEvaluations(
              parsed.aspectEvaluations ?? initialDemo.aspectEvaluations
            );
          }
        }
      } catch {
        // use default demo dataset
      }
      if (active) {
        setIsCloudConnected(false);
        setIsLoading(false);
      }
      return;
    }

    const resetCloudState = () => {
      setCurrentUser(EMPTY_USER);
      setTeamUsers([]);
      setSettings(DEFAULT_KPI_SETTINGS);
      setProjects([]);
      setAllTasks([]);
      setAllWawasanLogs([]);
      setAllAspectEvaluations([]);
      setIsCloudConnected(false);
    };

    const loadCloudDataForUser = async (user: {
      id: string;
      email?: string;
      created_at?: string;
      user_metadata?: Record<string, unknown>;
    }) => {
      if (!active) return;
      setIsLoading(true);
      try {
        const [
          profileRes,
          settingsRes,
          projectsRes,
          tasksRes,
          wawasanRes,
          aspectsRes,
        ] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
          supabase
            .from("kpi_settings")
            .select("*")
            .eq("scope", "team")
            .eq("month", "default")
            .maybeSingle(),
          supabase
            .from("project_relations")
            .select("*")
            .order("name", { ascending: true }),
          supabase
            .from("monthly_tasks")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("monthly_wawasan_logs")
            .select("*")
            .order("activity_date", { ascending: false }),
          supabase.from("monthly_aspect_evaluations").select("*"),
        ]);

        if (!active) return;

        const prof: UserProfile = (profileRes.data as UserProfile | null) ?? {
          id: user.id,
          email: user.email ?? "",
          full_name:
            (user.user_metadata?.full_name as string) ||
            (user.email?.split("@")[0] ?? "Designer"),
          job_title: (user.user_metadata?.job_title as string) || "UI/UX Designer",
          account_role:
            (user.user_metadata?.account_role as AccountRole) || "member",
          is_active: true,
          status: "active",
          created_at: user.created_at ?? new Date().toISOString(),
        };

        setCurrentUser(prof);
        setSettings(
          settingsRes.data
            ? (settingsRes.data as KpiSettings)
            : DEFAULT_KPI_SETTINGS
        );
        setProjects((projectsRes.data ?? []) as ProjectRelation[]);
        setAllTasks(
          ((tasksRes.data ?? []) as MonthlyTask[]).map((t) => ({
            ...t,
            task_links: normalizeTaskLinks(t),
          }))
        );
        setAllWawasanLogs((wawasanRes.data ?? []) as MonthlyWawasanLog[]);
        setAllAspectEvaluations(
          (aspectsRes.data ?? []) as MonthlyAspectEvaluation[]
        );

        if (prof.account_role === "admin" || prof.account_role === "lead") {
          // Try enriched /api/admin/users first for pending invite status; fallback to profiles table
          let loadedTeam = false;
          try {
            const apiRes = await fetch("/api/admin/users");
            if (active && apiRes.ok) {
              const json = (await apiRes.json()) as { users?: UserProfile[] };
              if (json.users) {
                setTeamUsers(json.users);
                loadedTeam = true;
              }
            }
          } catch {
            // fallback below
          }
          if (!loadedTeam) {
            const teamRes = await supabase
              .from("profiles")
              .select("*")
              .order("created_at", { ascending: false });
            if (active && teamRes.data) {
              setTeamUsers(
                (teamRes.data as UserProfile[]).map((u) => ({
                  ...u,
                  status: u.is_active ? "active" : "inactive",
                }))
              );
            }
          }
        } else {
          setTeamUsers([prof]);
        }

        setIsCloudConnected(true);
      } catch {
        if (active) setIsCloudConnected(false);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    // Track loaded user to prevent redundant reloads when browser tab regains focus
    // (Supabase fires SIGNED_IN on visibilitychange when switching tabs / minimizing)
    let loadedUserId: string | null = null;
    let inFlightUserId: string | null = null;

    const ensureLoadedForUser = (
      user: {
        id: string;
        email?: string;
        created_at?: string;
        user_metadata?: Record<string, unknown>;
      },
      force = false
    ) => {
      if (!force && (loadedUserId === user.id || inFlightUserId === user.id)) {
        return;
      }
      inFlightUserId = user.id;
      void loadCloudDataForUser(user).finally(() => {
        if (inFlightUserId === user.id) inFlightUserId = null;
        loadedUserId = user.id;
      });
    };

    // 1. Initial session check
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!active) return;
      if (user) {
        ensureLoadedForUser(user);
      } else {
        loadedUserId = null;
        resetCloudState();
        setIsLoading(false);
      }
    });

    // 2. React to real login / logout / account update without wiping state on tab focus
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT" || !session?.user) {
        loadedUserId = null;
        inFlightUserId = null;
        resetCloudState();
        setIsLoading(false);
      } else if (event === "USER_UPDATED") {
        ensureLoadedForUser(session.user, true);
      } else if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
        ensureLoadedForUser(session.user, false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabaseEnabled, initialDemo]);

  // Debounced local persistence ONLY when Supabase is NOT configured
  useEffect(() => {
    if (supabaseEnabled || isLoading || isCloudConnected) return;
    const handle = setTimeout(() => {
      try {
        window.localStorage.setItem(
          DEMO_STORAGE_KEY,
          JSON.stringify({
            currentUser,
            users: teamUsers,
            settings,
            projects,
            tasks: allTasks,
            wawasanLogs: allWawasanLogs,
            aspectEvaluations: allAspectEvaluations,
          })
        );
      } catch {
        // ignore quota errors
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [
    supabaseEnabled,
    isLoading,
    isCloudConnected,
    currentUser,
    teamUsers,
    settings,
    projects,
    allTasks,
    allWawasanLogs,
    allAspectEvaluations,
  ]);

  const isAdmin = currentUser.account_role === "admin";
  const isAdminOrLead =
    currentUser.account_role === "admin" || currentUser.account_role === "lead";

  const getSummaryForUserMonth = useCallback(
    (userId: string, month: string): MonthlyKpiSummary => {
      const userTasks = allTasks.filter(
        (t) => t.user_id === userId && t.month === month
      );
      const userWawasan = allWawasanLogs.filter(
        (w) => w.user_id === userId && w.month === month
      );
      const userEval =
        allAspectEvaluations.find(
          (e) => e.user_id === userId && e.month === month
        ) ?? null;

      return calculateMonthlyKpiSummary({
        month,
        tasks: userTasks,
        wawasanLogs: userWawasan,
        aspectEval: userEval,
        settings,
      });
    },
    [allTasks, allWawasanLogs, allAspectEvaluations, settings]
  );

  const currentMonthTasks = useMemo(
    () =>
      allTasks.filter(
        (t) => t.user_id === currentUser.id && t.month === currentMonth
      ),
    [allTasks, currentUser.id, currentMonth]
  );

  const currentMonthWawasan = useMemo(
    () =>
      allWawasanLogs.filter(
        (w) => w.user_id === currentUser.id && w.month === currentMonth
      ),
    [allWawasanLogs, currentUser.id, currentMonth]
  );

  const currentMonthAspectEval = useMemo(
    () =>
      allAspectEvaluations.find(
        (e) => e.user_id === currentUser.id && e.month === currentMonth
      ) ?? null,
    [allAspectEvaluations, currentUser.id, currentMonth]
  );

  const currentMonthSummary = useMemo(
    () => getSummaryForUserMonth(currentUser.id, currentMonth),
    [getSummaryForUserMonth, currentUser.id, currentMonth]
  );

  const sixMonthTrend = useMemo<MonthlyTrendPoint[]>(() => {
    const months = getLastNMonths(currentMonth, 6);
    return months.map((m) => {
      const s = getSummaryForUserMonth(currentUser.id, m);
      return {
        month: m,
        shortLabel: formatMonthShort(m),
        overall_score: s.overall_score,
        has_data: s.has_data,
      };
    });
  }, [currentMonth, currentUser.id, getSummaryForUserMonth]);

  const availableHistoryMonths = useMemo(() => {
    const set = new Set<string>([realCurrentMonth, currentMonth]);
    allTasks
      .filter((t) => t.user_id === currentUser.id)
      .forEach((t) => set.add(t.month));
    allWawasanLogs
      .filter((w) => w.user_id === currentUser.id)
      .forEach((w) => set.add(w.month));
    allAspectEvaluations
      .filter((e) => e.user_id === currentUser.id)
      .forEach((e) => set.add(e.month));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [
    realCurrentMonth,
    currentMonth,
    allTasks,
    allWawasanLogs,
    allAspectEvaluations,
    currentUser.id,
  ]);

  // Cloud-synced PIC autocomplete from distinct pic_validation in user's tasks
  const picHistory = useMemo(() => {
    const set = new Set<string>();
    allTasks
      .filter((t) => t.user_id === currentUser.id && t.pic_validation.trim())
      .forEach((t) => set.add(t.pic_validation.trim()));
    return Array.from(set);
  }, [allTasks, currentUser.id]);

  // === CRUD HANDLERS ===

  const saveTask = useCallback(
    async (input: SaveTaskInput): Promise<boolean> => {
      const cleanLinks = input.task_links.filter((l) => l.url.trim().length > 0);
      const firstDesign = cleanLinks.find((l) => l.type === "design")?.url ?? "";
      const firstProto = cleanLinks.find((l) => l.type === "prototype")?.url ?? "";

      const record: MonthlyTask = {
        id: input.id || uid("task"),
        user_id: currentUser.id,
        project_relation_id: input.project_relation_id ?? null,
        month: input.month,
        title: input.title.trim(),
        project_relation: input.project_relation.trim(),
        project_type: input.project_type,
        priority: input.priority,
        start_date: input.start_date,
        end_date: input.end_date,
        completed_date: input.is_done ? input.completed_date || input.end_date : null,
        design_url: firstDesign,
        prototype_url: firstProto,
        task_links: cleanLinks,
        business_validation: input.business_validation,
        usability_testing: input.usability_testing,
        negative_case: input.negative_case,
        pic_validation: input.pic_validation.trim(),
        is_done: input.is_done,
        notes: input.notes.trim(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        const dbPayload = {
          user_id: record.user_id,
          project_relation_id: record.project_relation_id,
          month: record.month,
          title: record.title,
          project_relation: record.project_relation,
          project_type: record.project_type,
          priority: record.priority,
          start_date: record.start_date,
          end_date: record.end_date,
          completed_date: record.completed_date,
          design_url: record.design_url,
          prototype_url: record.prototype_url,
          task_links: record.task_links,
          business_validation: record.business_validation,
          usability_testing: record.usability_testing,
          negative_case: record.negative_case,
          pic_validation: record.pic_validation,
          is_done: record.is_done,
          notes: record.notes,
          updated_at: record.updated_at,
        };

        if (input.id) {
          const { data, error } = await supabase
            .from("monthly_tasks")
            .update(dbPayload)
            .eq("id", input.id)
            .select()
            .single();
          if (error) {
            pushToast({ title: "Gagal memperbarui task", description: error.message, tone: "danger" });
            return false;
          }
          setAllTasks((prev) =>
            prev.map((t) => (t.id === input.id ? (data as MonthlyTask) : t))
          );
        } else {
          const { data, error } = await supabase
            .from("monthly_tasks")
            .insert(dbPayload)
            .select()
            .single();
          if (error) {
            pushToast({ title: "Gagal menyimpan task", description: error.message, tone: "danger" });
            return false;
          }
          setAllTasks((prev) => [data as MonthlyTask, ...prev]);
        }
      } else {
        setAllTasks((prev) =>
          input.id
            ? prev.map((t) => (t.id === input.id ? { ...t, ...record } : t))
            : [record, ...prev]
        );
      }

      // UX Guardrail 4.3.4: No Silent Jump! Toast with action if saved to a different month
      if (record.month !== currentMonth) {
        pushToast({
          title: `Task tersimpan di periode ${formatMonthLabel(record.month)}`,
          description: `Halaman tetap di ${formatMonthLabel(currentMonth)} agar tidak melompat tiba-tiba.`,
          tone: "warning",
          actionLabel: `Buka ${formatMonthLabel(record.month)} →`,
          onAction: () => setCurrentMonth(record.month),
        });
      } else {
        pushToast({
          title: input.id ? "Task diperbarui" : "Task baru tersimpan",
          description: `${record.title} (${record.priority})`,
          tone: "success",
        });
      }
      return true;
    },
    [currentUser.id, isCloudConnected, currentMonth, pushToast, setCurrentMonth]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      const target = allTasks.find((t) => t.id === taskId);
      if (!target) return;

      setAllTasks((prev) => prev.filter((t) => t.id !== taskId));

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        await supabase.from("monthly_tasks").delete().eq("id", taskId);
      }

      // UX Guardrail 4.3.5: 5-second Undo Toast
      pushToast({
        title: "Task dihapus",
        description: target.title,
        tone: "info",
        actionLabel: "Urungkan (Undo)",
        onAction: async () => {
          setAllTasks((prev) => [target, ...prev]);
          if (isCloudConnected && supabase) {
            const { id: _ignoreId, ...rest } = target;
            void _ignoreId;
            await supabase.from("monthly_tasks").insert({ ...rest, id: target.id });
          }
        },
      });
    },
    [allTasks, isCloudConnected, pushToast]
  );

  const toggleTaskDone = useCallback(
    async (taskId: string) => {
      const target = allTasks.find((t) => t.id === taskId);
      if (!target) return;

      const nextDone = !target.is_done;
      const nextCompleted = nextDone ? target.completed_date || target.end_date : null;

      setAllTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, is_done: nextDone, completed_date: nextCompleted }
            : t
        )
      );

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        await supabase
          .from("monthly_tasks")
          .update({
            is_done: nextDone,
            completed_date: nextCompleted,
            updated_at: new Date().toISOString(),
          })
          .eq("id", taskId);
      }

      pushToast({
        title: nextDone ? "Task ditandai Selesai" : "Task dikembalikan ke In Progress",
        description: target.title,
        tone: nextDone ? "success" : "info",
        actionLabel: "Undo",
        onAction: async () => {
          setAllTasks((prev) =>
            prev.map((t) => (t.id === taskId ? target : t))
          );
          if (isCloudConnected && supabase) {
            await supabase
              .from("monthly_tasks")
              .update({
                is_done: target.is_done,
                completed_date: target.completed_date,
              })
              .eq("id", taskId);
          }
        },
      });
    },
    [allTasks, isCloudConnected, pushToast]
  );

  const saveWawasan = useCallback(
    async (input: SaveWawasanInput): Promise<boolean> => {
      const record: MonthlyWawasanLog = {
        id: input.id || uid("wawasan"),
        user_id: currentUser.id,
        month: input.month,
        title: input.title.trim(),
        category: input.category,
        activity_date: input.activity_date,
        key_takeaways: input.key_takeaways.trim(),
        proof_url: input.proof_url.trim(),
        points: Math.max(5, Math.min(50, Number(input.points) || 20)),
        created_at: new Date().toISOString(),
      };

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        const dbPayload = {
          user_id: record.user_id,
          month: record.month,
          title: record.title,
          category: record.category,
          activity_date: record.activity_date,
          key_takeaways: record.key_takeaways,
          proof_url: record.proof_url,
          points: record.points,
        };
        if (input.id) {
          const { data, error } = await supabase
            .from("monthly_wawasan_logs")
            .update(dbPayload)
            .eq("id", input.id)
            .select()
            .single();
          if (error) {
            pushToast({ title: "Gagal memperbarui wawasan", description: error.message, tone: "danger" });
            return false;
          }
          setAllWawasanLogs((prev) =>
            prev.map((w) => (w.id === input.id ? (data as MonthlyWawasanLog) : w))
          );
        } else {
          const { data, error } = await supabase
            .from("monthly_wawasan_logs")
            .insert(dbPayload)
            .select()
            .single();
          if (error) {
            pushToast({ title: "Gagal menyimpan wawasan", description: error.message, tone: "danger" });
            return false;
          }
          setAllWawasanLogs((prev) => [data as MonthlyWawasanLog, ...prev]);
        }
      } else {
        setAllWawasanLogs((prev) =>
          input.id
            ? prev.map((w) => (w.id === input.id ? { ...w, ...record } : w))
            : [record, ...prev]
        );
      }

      if (record.month !== currentMonth) {
        pushToast({
          title: `Log wawasan tersimpan di ${formatMonthLabel(record.month)}`,
          description: `+${record.points} pt · ${record.title}`,
          tone: "warning",
          actionLabel: `Buka ${formatMonthLabel(record.month)} →`,
          onAction: () => setCurrentMonth(record.month),
        });
      } else {
        pushToast({
          title: input.id ? "Log wawasan diperbarui" : "Log wawasan dicatat",
          description: `+${record.points} pt · ${record.category}`,
          tone: "success",
        });
      }
      return true;
    },
    [currentUser.id, isCloudConnected, currentMonth, pushToast, setCurrentMonth]
  );

  const deleteWawasan = useCallback(
    async (logId: string) => {
      const target = allWawasanLogs.find((w) => w.id === logId);
      if (!target) return;
      setAllWawasanLogs((prev) => prev.filter((w) => w.id !== logId));

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        await supabase.from("monthly_wawasan_logs").delete().eq("id", logId);
      }

      pushToast({
        title: "Log wawasan dihapus",
        description: target.title,
        tone: "info",
        actionLabel: "Undo",
        onAction: async () => {
          setAllWawasanLogs((prev) => [target, ...prev]);
          if (isCloudConnected && supabase) {
            await supabase.from("monthly_wawasan_logs").insert(target);
          }
        },
      });
    },
    [allWawasanLogs, isCloudConnected, pushToast]
  );

  const saveAspectEvaluation = useCallback(
    async (
      payload: Omit<MonthlyAspectEvaluation, "id" | "user_id" | "month">,
      targetUserId?: string
    ): Promise<boolean> => {
      const uidTarget = targetUserId ?? currentUser.id;
      const existing = allAspectEvaluations.find(
        (e) => e.user_id === uidTarget && e.month === currentMonth
      );
      const record: MonthlyAspectEvaluation = {
        id: existing?.id || uid("eval"),
        user_id: uidTarget,
        month: currentMonth,
        ...payload,
        updated_at: new Date().toISOString(),
      };

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        const { data, error } = await supabase
          .from("monthly_aspect_evaluations")
          .upsert(
            {
              user_id: record.user_id,
              month: record.month,
              design_system_score: record.design_system_score,
              design_system_notes: record.design_system_notes,
              design_system_links: record.design_system_links,
              absensi_score: record.absensi_score,
              absensi_notes: record.absensi_notes,
              sop_score: record.sop_score,
              sop_notes: record.sop_notes,
              updated_at: record.updated_at,
            },
            { onConflict: "user_id,month" }
          )
          .select()
          .single();
        if (error) {
          pushToast({ title: "Gagal menyimpan evaluasi non-task", description: error.message, tone: "danger" });
          return false;
        }
        setAllAspectEvaluations((prev) => {
          const exists = prev.some(
            (e) => e.user_id === uidTarget && e.month === currentMonth
          );
          return exists
            ? prev.map((e) =>
                e.user_id === uidTarget && e.month === currentMonth
                  ? (data as MonthlyAspectEvaluation)
                  : e
              )
            : [...prev, data as MonthlyAspectEvaluation];
        });
      } else {
        setAllAspectEvaluations((prev) => {
          const exists = prev.some(
            (e) => e.user_id === uidTarget && e.month === currentMonth
          );
          return exists
            ? prev.map((e) =>
                e.user_id === uidTarget && e.month === currentMonth ? record : e
              )
            : [...prev, record];
        });
      }

      pushToast({
        title: "Evaluasi Aspek Non-Task tersimpan",
        description: `Periode ${formatMonthLabel(currentMonth)} berhasil diperbarui.`,
        tone: "success",
      });
      return true;
    },
    [currentUser.id, currentMonth, allAspectEvaluations, isCloudConnected, pushToast]
  );

  const saveProject = useCallback(
    async (input: SaveProjectInput): Promise<ProjectRelation | null> => {
      if (!isAdminOrLead) {
        pushToast({
          title: "Akses ditolak",
          description: "Hanya Admin atau Lead yang dapat mengelola Master Project tim.",
          tone: "danger",
        });
        return null;
      }

      const record: ProjectRelation = {
        id: input.id || uid("proj"),
        created_by: currentUser.id,
        name: input.name.trim(),
        description: input.description.trim(),
        default_type: input.default_type,
        status: input.status,
        created_at: new Date().toISOString(),
      };

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        if (input.id) {
          const { data, error } = await supabase
            .from("project_relations")
            .update({
              name: record.name,
              description: record.description,
              default_type: record.default_type,
              status: record.status,
              updated_at: new Date().toISOString(),
            })
            .eq("id", input.id)
            .select()
            .single();
          if (error) {
            pushToast({ title: "Gagal memperbarui project", description: error.message, tone: "danger" });
            return null;
          }
          const saved = data as ProjectRelation;
          setProjects((prev) => prev.map((p) => (p.id === input.id ? saved : p)));
          pushToast({ title: "Master Project diperbarui", description: saved.name, tone: "success" });
          return saved;
        } else {
          const { data, error } = await supabase
            .from("project_relations")
            .insert({
              created_by: currentUser.id,
              name: record.name,
              description: record.description,
              default_type: record.default_type,
              status: record.status,
            })
            .select()
            .single();
          if (error) {
            pushToast({ title: "Gagal menambah project", description: error.message, tone: "danger" });
            return null;
          }
          const saved = data as ProjectRelation;
          setProjects((prev) => [...prev, saved].sort((a, b) => a.name.localeCompare(b.name)));
          pushToast({ title: "Master Project ditambahkan", description: saved.name, tone: "success" });
          return saved;
        }
      }

      setProjects((prev) =>
        input.id
          ? prev.map((p) => (p.id === input.id ? { ...p, ...record } : p))
          : [...prev, record].sort((a, b) => a.name.localeCompare(b.name))
      );
      pushToast({
        title: input.id ? "Master Project diperbarui" : "Master Project ditambahkan",
        description: record.name,
        tone: "success",
      });
      return record;
    },
    [isAdminOrLead, currentUser.id, isCloudConnected, pushToast]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      if (!isAdminOrLead) return;
      const target = projects.find((p) => p.id === projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        await supabase.from("project_relations").delete().eq("id", projectId);
      }

      pushToast({
        title: "Project dihapus",
        description: target?.name,
        tone: "info",
      });
    },
    [isAdminOrLead, projects, isCloudConnected, pushToast]
  );

  const saveSettings = useCallback(
    async (next: KpiSettings): Promise<boolean> => {
      if (!isAdminOrLead) {
        pushToast({
          title: "Mode Read-Only",
          description: "Hanya Admin atau Lead yang dapat mengubah Standar Bobot & Rubrik Tim.",
          tone: "warning",
        });
        return false;
      }

      const supabase = createClient();
      if (isCloudConnected && supabase) {
        const { id: _id, ...rest } = next;
        void _id;
        const { data, error } = await supabase
          .from("kpi_settings")
          .upsert(
            {
              ...rest,
              scope: "team",
              month: "default",
              updated_by: currentUser.id,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "scope,month" }
          )
          .select()
          .single();
        if (error) {
          pushToast({ title: "Gagal menyimpan pengaturan KPI", description: error.message, tone: "danger" });
          return false;
        }
        setSettings(data as KpiSettings);
      } else {
        setSettings({ ...next, updated_by: currentUser.id });
      }

      pushToast({
        title: "Standar KPI Tim disimpan",
        description: "Bobot 6 aspek, rubrik UI/UX, dan target kelulusan berlaku untuk seluruh tim.",
        tone: "success",
      });
      return true;
    },
    [isAdminOrLead, currentUser.id, isCloudConnected, pushToast]
  );

  const saveProfile = useCallback(
    async (payload: { full_name: string; job_title: string }): Promise<boolean> => {
      const supabase = createClient();
      if (isCloudConnected && supabase) {
        const { error } = await supabase
          .from("profiles")
          .update({
            full_name: payload.full_name.trim(),
            job_title: payload.job_title.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", currentUser.id);
        if (error) {
          pushToast({ title: "Gagal memperbarui profil", description: error.message, tone: "danger" });
          return false;
        }
      }

      setCurrentUser((prev) => ({
        ...prev,
        full_name: payload.full_name.trim(),
        job_title: payload.job_title.trim(),
      }));
      setTeamUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                full_name: payload.full_name.trim(),
                job_title: payload.job_title.trim(),
              }
            : u
        )
      );
      pushToast({ title: "Profil berhasil diperbarui", tone: "success" });
      return true;
    },
    [currentUser.id, isCloudConnected, pushToast]
  );

  const inviteOrCreateUser = useCallback(
    async (input: InviteUserInput): Promise<{ ok: boolean; error?: string }> => {
      if (!isAdminOrLead) {
        return { ok: false, error: "Hanya Admin atau Lead yang diizinkan." };
      }

      if (isCloudConnected) {
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          return { ok: false, error: data.error || "Gagal memproses user." };
        }
        // Refresh user list
        const listRes = await fetch("/api/admin/users");
        if (listRes.ok) {
          const listJson = (await listRes.json()) as { users?: UserProfile[] };
          if (listJson.users) setTeamUsers(listJson.users);
        }
      } else {
        const newUser: UserProfile = {
          id: uid("user"),
          email: input.email.trim().toLowerCase(),
          full_name: input.full_name.trim(),
          job_title: input.job_title.trim() || "UI/UX Designer",
          account_role: input.account_role,
          is_active: true,
          status: input.mode === "invite" ? "pending" : "active",
          invited_by: currentUser.id,
          created_at: new Date().toISOString(),
        };
        setTeamUsers((prev) => [newUser, ...prev]);
      }

      pushToast({
        title:
          input.mode === "invite"
            ? "Undangan email terkirim"
            : "Akun baru siap digunakan",
        description: `${input.full_name} (${input.email})`,
        tone: "success",
      });
      return { ok: true };
    },
    [isAdminOrLead, isCloudConnected, currentUser.id, pushToast]
  );

  const updateTeamUser = useCallback(
    async (
      userId: string,
      updates: {
        account_role?: AccountRole;
        job_title?: string;
        is_active?: boolean;
        action?: "update" | "resend_invite";
        email?: string;
      }
    ): Promise<boolean> => {
      if (!isAdminOrLead) return false;

      if (isCloudConnected) {
        const res = await fetch("/api/admin/users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, ...updates }),
        });
        if (!res.ok) {
          const data = (await res.json()) as { error?: string };
          pushToast({
            title: "Gagal memperbarui anggota",
            description: data.error,
            tone: "danger",
          });
          return false;
        }
      }

      if (updates.action === "resend_invite") {
        pushToast({
          title: "Undangan dikirim ulang",
          description: updates.email,
          tone: "success",
        });
        return true;
      }

      setTeamUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          const nextActive =
            typeof updates.is_active === "boolean" ? updates.is_active : u.is_active;
          return {
            ...u,
            account_role: updates.account_role ?? u.account_role,
            job_title: updates.job_title ?? u.job_title,
            is_active: nextActive,
            status: !nextActive ? "inactive" : u.status === "pending" ? "pending" : "active",
          };
        })
      );
      pushToast({ title: "Data anggota diperbarui", tone: "success" });
      return true;
    },
    [isAdminOrLead, isCloudConnected, pushToast]
  );

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase && isCloudConnected) {
      await supabase.auth.signOut();
    }
    router.push("/login");
  }, [isCloudConnected, router]);

  const openTaskModal = useCallback(
    (editing: MonthlyTask | null = null) => setTaskModalState({ open: true, editing }),
    []
  );
  const closeTaskModal = useCallback(
    () => setTaskModalState({ open: false, editing: null }),
    []
  );
  const openWawasanModal = useCallback(
    (editing: MonthlyWawasanLog | null = null) =>
      setWawasanModalState({ open: true, editing }),
    []
  );
  const closeWawasanModal = useCallback(
    () => setWawasanModalState({ open: false, editing: null }),
    []
  );
  const openProjectModal = useCallback(
    (editing: ProjectRelation | null = null) =>
      setProjectModalState({ open: true, editing }),
    []
  );
  const closeProjectModal = useCallback(
    () => setProjectModalState({ open: false, editing: null }),
    []
  );
  const openInviteModal = useCallback(() => setInviteModalOpen(true), []);
  const closeInviteModal = useCallback(() => setInviteModalOpen(false), []);

  const value = useMemo<KpiContextValue>(
    () => ({
      theme,
      toggleTheme,
      currentMonth,
      realCurrentMonth,
      isArchiveMonth: currentMonth !== realCurrentMonth,
      setCurrentMonth,
      resetToCurrentMonth,
      globalSearch,
      setGlobalSearch,
      isCloudConnected,
      isLoading,
      currentUser,
      isAdminOrLead,
      isAdmin,
      teamUsers,
      settings,
      projects,
      allTasks,
      allWawasanLogs,
      allAspectEvaluations,
      currentMonthTasks,
      currentMonthWawasan,
      currentMonthAspectEval,
      currentMonthSummary,
      sixMonthTrend,
      availableHistoryMonths,
      picHistory,
      getSummaryForUserMonth,
      saveTask,
      deleteTask,
      toggleTaskDone,
      saveWawasan,
      deleteWawasan,
      saveAspectEvaluation,
      saveProject,
      deleteProject,
      saveSettings,
      saveProfile,
      inviteOrCreateUser,
      updateTeamUser,
      signOut,
      openTaskModal,
      closeTaskModal,
      taskModalState,
      openWawasanModal,
      closeWawasanModal,
      wawasanModalState,
      openProjectModal,
      closeProjectModal,
      projectModalState,
      openInviteModal,
      closeInviteModal,
      inviteModalOpen,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      theme,
      toggleTheme,
      currentMonth,
      realCurrentMonth,
      setCurrentMonth,
      resetToCurrentMonth,
      globalSearch,
      isCloudConnected,
      isLoading,
      currentUser,
      isAdminOrLead,
      isAdmin,
      teamUsers,
      settings,
      projects,
      allTasks,
      allWawasanLogs,
      allAspectEvaluations,
      currentMonthTasks,
      currentMonthWawasan,
      currentMonthAspectEval,
      currentMonthSummary,
      sixMonthTrend,
      availableHistoryMonths,
      picHistory,
      getSummaryForUserMonth,
      saveTask,
      deleteTask,
      toggleTaskDone,
      saveWawasan,
      deleteWawasan,
      saveAspectEvaluation,
      saveProject,
      deleteProject,
      saveSettings,
      saveProfile,
      inviteOrCreateUser,
      updateTeamUser,
      signOut,
      openTaskModal,
      closeTaskModal,
      taskModalState,
      openWawasanModal,
      closeWawasanModal,
      wawasanModalState,
      openProjectModal,
      closeProjectModal,
      projectModalState,
      openInviteModal,
      closeInviteModal,
      inviteModalOpen,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return <KpiContext.Provider value={value}>{children}</KpiContext.Provider>;
}

export function useKpi() {
  const ctx = useContext(KpiContext);
  if (!ctx) throw new Error("useKpi must be used inside KpiProvider");
  return ctx;
}
