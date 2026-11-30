"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useKpi } from "@/context/KpiProvider";
import type {
  MonthlyTask,
  PriorityLevel,
  ProjectType,
  TaskLink,
  TaskLinkType,
} from "@/types/kpi";
import {
  calculateTaskMetrics,
  normalizeTaskLinks,
  PRIORITY_CONFIG,
  TASK_LINK_CATEGORIES,
} from "@/lib/kpiCalculator";
import {
  detectLinkCategory,
  formatMonthLabel,
  getQuickDateShortcuts,
  getSmartDefaultDateForMonth,
  isSafeHttpUrl,
} from "@/lib/dateUtils";

function makeLinkId() {
  return `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function TaskModal() {
  const {
    taskModalState,
    closeTaskModal,
    currentMonth,
    projects,
    settings,
    picHistory,
    isAdminOrLead,
    saveTask,
    saveProject,
    currentUser,
  } = useKpi();

  const { open, editing } = taskModalState;
  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === "active"),
    [projects]
  );

  const [title, setTitle] = useState("");
  const [projectRelationId, setProjectRelationId] = useState<string>("");
  const [projectRelation, setProjectRelation] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>("UI Design");
  const [priority, setPriority] = useState<PriorityLevel>("P2");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [completedDate, setCompletedDate] = useState("");
  const [isDone, setIsDone] = useState(false);
  const [periodOverride, setPeriodOverride] = useState<string | null>(null);
  const [taskLinks, setTaskLinks] = useState<TaskLink[]>([]);
  const [businessValidation, setBusinessValidation] = useState(false);
  const [negativeCase, setNegativeCase] = useState(false);
  const [usabilityTesting, setUsabilityTesting] = useState(false);
  const [picValidation, setPicValidation] = useState("");
  const [notes, setNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Inline quick-add project (Admin/Lead only)
  const [quickProjectOpen, setQuickProjectOpen] = useState(false);
  const [quickProjectName, setQuickProjectName] = useState("");
  const [quickProjectType, setQuickProjectType] = useState<ProjectType>("UI Design");

  // Guard: only initialize form ONCE per modal open session so background updates
  // (e.g. tab switch or adding a quick project) NEVER wipe user-typed inputs!
  const initSessionRef = useRef<string | null>(null);
  const activeProjectsRef = useRef(activeProjects);
  activeProjectsRef.current = activeProjects;

  useEffect(() => {
    if (!open) {
      initSessionRef.current = null;
      return;
    }

    const sessionKey = `${editing?.id ?? "new"}:${currentMonth}`;
    if (initSessionRef.current === sessionKey) {
      return;
    }
    initSessionRef.current = sessionKey;

    setErrorMsg("");
    setDirty(false);
    setQuickProjectOpen(false);
    setQuickProjectName("");

    if (editing) {
      setTitle(editing.title);
      setProjectRelationId(editing.project_relation_id ?? "");
      setProjectRelation(editing.project_relation);
      setProjectType(editing.project_type);
      setPriority(editing.priority);
      setStartDate(editing.start_date);
      setEndDate(editing.end_date);
      setCompletedDate(editing.completed_date ?? editing.end_date);
      setIsDone(editing.is_done);
      setPeriodOverride(editing.month !== editing.end_date.slice(0, 7) ? editing.month : null);
      const normalized = normalizeTaskLinks(editing);
      const hasProtoRow = normalized.some((l) => l.type === "prototype");
      const seeded: TaskLink[] = [...normalized];
      if (!seeded.some((l) => l.type === "design")) {
        seeded.unshift({ id: makeLinkId(), type: "design", label: "Design File (Figma)", url: "" });
      }
      if (!hasProtoRow) {
        seeded.splice(1, 0, { id: makeLinkId(), type: "prototype", label: "Prototype (Figma)", url: "" });
      }
      setTaskLinks(seeded);
      setBusinessValidation(editing.business_validation);
      setNegativeCase(editing.negative_case);
      setUsabilityTesting(editing.usability_testing);
      setPicValidation(editing.pic_validation);
      setNotes(editing.notes);
    } else {
      const smartDate = getSmartDefaultDateForMonth(currentMonth);
      const firstProj = activeProjectsRef.current[0];
      setTitle("");
      setProjectRelationId(firstProj?.id ?? "");
      setProjectRelation(firstProj?.name ?? "");
      setProjectType(firstProj?.default_type ?? "UI Design");
      setPriority("P2");
      setStartDate(smartDate);
      setEndDate(smartDate);
      setCompletedDate(smartDate);
      setIsDone(false);
      setPeriodOverride(null);
      setTaskLinks([
        { id: makeLinkId(), type: "design", label: "Figma Design File", url: "" },
        { id: makeLinkId(), type: "prototype", label: "Figma Prototype", url: "" },
      ]);
      setBusinessValidation(false);
      setNegativeCase(false);
      setUsabilityTesting(false);
      setPicValidation("");
      setNotes("");
    }
  }, [open, editing, currentMonth]);

  const derivedMonth = useMemo(() => {
    const src = endDate || startDate;
    return src && src.length >= 7 ? src.slice(0, 7) : currentMonth;
  }, [endDate, startDate, currentMonth]);

  const effectiveMonth = periodOverride ?? derivedMonth;
  const isCrossMonth = derivedMonth !== currentMonth;
  const quickShortcuts = useMemo(
    () => getQuickDateShortcuts(currentMonth),
    [currentMonth]
  );

  // Live preview calculation
  const livePreview = useMemo(() => {
    const cleanLinks = taskLinks.filter((l) => l.url.trim().length > 0);
    const mock: MonthlyTask = {
      id: editing?.id ?? "preview",
      user_id: currentUser.id,
      month: effectiveMonth,
      title: title || "Preview",
      project_relation: projectRelation || "Project",
      project_type: projectType,
      priority,
      start_date: startDate || getSmartDefaultDateForMonth(currentMonth),
      end_date: endDate || getSmartDefaultDateForMonth(currentMonth),
      completed_date: isDone ? completedDate || endDate : null,
      design_url: cleanLinks.find((l) => l.type === "design")?.url ?? "",
      prototype_url: cleanLinks.find((l) => l.type === "prototype")?.url ?? "",
      task_links: cleanLinks,
      business_validation: businessValidation,
      usability_testing: usabilityTesting,
      negative_case: negativeCase,
      pic_validation: picValidation,
      is_done: isDone,
      notes,
      created_at: new Date().toISOString(),
    };
    return calculateTaskMetrics(mock, settings);
  }, [
    editing?.id,
    currentUser.id,
    effectiveMonth,
    title,
    projectRelation,
    projectType,
    priority,
    startDate,
    endDate,
    completedDate,
    isDone,
    taskLinks,
    businessValidation,
    usabilityTesting,
    negativeCase,
    picValidation,
    notes,
    settings,
    currentMonth,
  ]);

  const requestClose = useCallback(() => {
    if (dirty && !window.confirm("Perubahan form belum disimpan. Tutup modal?")) {
      return;
    }
    closeTaskModal();
  }, [dirty, closeTaskModal]);

  const handleSubmit = useCallback(async () => {
    setErrorMsg("");
    if (!title.trim()) {
      setErrorMsg("Judul task wajib diisi.");
      return;
    }
    if (!projectRelation.trim()) {
      setErrorMsg("Pilih Relasi Project terlebih dahulu.");
      return;
    }
    if (!startDate || !endDate) {
      setErrorMsg("Start Date dan End Date wajib diisi.");
      return;
    }
    if (!picValidation.trim()) {
      setErrorMsg("Nama PIC Validasi wajib diisi.");
      return;
    }

    const filledLinks = taskLinks.filter((l) => l.url.trim().length > 0);
    for (const l of filledLinks) {
      if (!isSafeHttpUrl(l.url)) {
        setErrorMsg(`URL tidak valid (${l.label || l.type}): wajib diawali http:// atau https://`);
        return;
      }
    }
    const hasDesign = filledLinks.some((l) => l.type === "design");
    if (!hasDesign) {
      setErrorMsg("Minimal 1 Link File Desain (Figma) dengan URL http/https valid wajib diisi.");
      return;
    }

    setSaving(true);
    const ok = await saveTask({
      id: editing?.id,
      month: effectiveMonth,
      title,
      project_relation_id: projectRelationId || null,
      project_relation: projectRelation,
      project_type: projectType,
      priority,
      start_date: startDate,
      end_date: endDate,
      completed_date: isDone ? completedDate || endDate : null,
      task_links: filledLinks,
      business_validation: businessValidation,
      usability_testing: usabilityTesting,
      negative_case: negativeCase,
      pic_validation: picValidation,
      is_done: isDone,
      notes,
    });
    setSaving(false);
    if (ok) closeTaskModal();
  }, [
    title,
    projectRelation,
    projectRelationId,
    projectType,
    priority,
    startDate,
    endDate,
    completedDate,
    isDone,
    taskLinks,
    businessValidation,
    usabilityTesting,
    negativeCase,
    picValidation,
    notes,
    effectiveMonth,
    editing?.id,
    saveTask,
    closeTaskModal,
  ]);

  // Keyboard shortcuts: Esc & Ctrl/Cmd+Enter (PRD 4.3.5)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void handleSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, requestClose, handleSubmit]);

  if (!open) return null;

  const isUx = projectType === "UX Research";
  const bizWeight = isUx ? settings.ux_bizval_weight : settings.ui_bizval_weight;
  const negWeight = isUx ? settings.ux_negcase_weight : settings.ui_negcase_weight;
  const utWeight = isUx ? settings.ux_ut_weight : settings.ui_ut_weight;
  const protoWeight = isUx ? settings.ux_proto_weight : settings.ui_proto_weight;

  const updateLink = (id: string, patch: Partial<TaskLink>) => {
    setDirty(true);
    setTaskLinks((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        return next;
      })
    );
  };

  const handleUrlPasteOrChange = (
    id: string,
    rawUrl: string,
    allowAutoDetect: boolean
  ) => {
    setDirty(true);
    setTaskLinks((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (allowAutoDetect && rawUrl.trim().startsWith("http")) {
          const detected = detectLinkCategory(rawUrl);
          return {
            ...l,
            url: rawUrl,
            type: detected.type,
            label: l.label || detected.suggestedLabel,
          };
        }
        return { ...l, url: rawUrl };
      })
    );
  };

  const addExtraLink = () => {
    setDirty(true);
    setTaskLinks((prev) => [
      ...prev,
      { id: makeLinkId(), type: "research", label: "", url: "" },
    ]);
  };

  const removeLink = (id: string) => {
    setDirty(true);
    setTaskLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const handleQuickCreateProject = async () => {
    if (!quickProjectName.trim()) return;
    const created = await saveProject({
      name: quickProjectName.trim(),
      description: "",
      default_type: quickProjectType,
      status: "active",
    });
    if (created) {
      setProjectRelationId(created.id);
      setProjectRelation(created.name);
      setProjectType(created.default_type);
      setQuickProjectOpen(false);
      setQuickProjectName("");
      setDirty(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-[980px] flex-col overflow-hidden rounded-2xl border border-line-default bg-panel shadow-modal">
        {/* Header + Active Period Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[16px] font-semibold text-ink-primary">
              {editing ? "Edit Task KPI" : "Tambah Task Baru"}
            </h2>
            <span className="rounded-full border border-brand-border bg-brand-soft px-3 py-1 text-[11px] font-semibold text-brand-text">
              Akan dicatat ke KPI: {formatMonthLabel(effectiveMonth)}
            </span>
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] text-ink-muted hover:bg-card hover:text-ink-primary"
          >
            <span>Esc</span>
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2-Column Scrollable Body */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-2">
          {/* LEFT COLUMN: Project & Timeline */}
          <div className="space-y-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              1 · PROJECT & TIMELINE
            </p>

            {/* Relasi Project */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[12px] font-medium text-ink-secondary">
                  Relasi Project (Master Tim) *
                </label>
                {isAdminOrLead && (
                  <button
                    type="button"
                    onClick={() => setQuickProjectOpen((v) => !v)}
                    className="text-[12px] font-medium text-brand-text hover:underline"
                  >
                    {quickProjectOpen ? "Tutup" : "+ Project Baru"}
                  </button>
                )}
              </div>

              {quickProjectOpen ? (
                <div className="space-y-2 rounded-lg border border-brand-border bg-card p-3">
                  <input
                    type="text"
                    value={quickProjectName}
                    onChange={(e) => setQuickProjectName(e.target.value)}
                    placeholder="Nama Master Project baru..."
                    className="w-full rounded-md border border-line-default bg-input px-3 py-1.5 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <select
                      value={quickProjectType}
                      onChange={(e) => setQuickProjectType(e.target.value as ProjectType)}
                      className="rounded-md border border-line-default bg-input px-2.5 py-1.5 text-[12px] text-ink-primary"
                    >
                      <option value="UI Design">UI Design</option>
                      <option value="UX Research">UX Research</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleQuickCreateProject}
                      className="rounded-md bg-brand px-3 py-1.5 text-[12px] font-medium text-ink-on-brand hover:bg-brand-hover"
                    >
                      Simpan Project
                    </button>
                  </div>
                </div>
              ) : (
                <select
                  value={projectRelation}
                  onChange={(e) => {
                    const name = e.target.value;
                    const found = activeProjects.find((p) => p.name === name);
                    setProjectRelation(name);
                    setProjectRelationId(found?.id ?? "");
                    if (found) setProjectType(found.default_type);
                    setDirty(true);
                  }}
                  className="w-full rounded-lg border border-line-default bg-input px-3 py-2.5 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
                >
                  <option value="">-- Pilih Master Project --</option>
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name} ({p.default_type})
                    </option>
                  ))}
                  {projectRelation &&
                    !activeProjects.some((p) => p.name === projectRelation) && (
                      <option value={projectRelation}>{projectRelation}</option>
                    )}
                </select>
              )}
            </div>

            {/* Project Type Segmented */}
            <div className="grid grid-cols-2 gap-2">
              {(["UI Design", "UX Research"] as ProjectType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setProjectType(t);
                    setDirty(true);
                  }}
                  className={`rounded-lg px-3 py-2 text-[12px] font-medium transition ${
                    projectType === t
                      ? "bg-brand text-ink-on-brand shadow-brand"
                      : "border border-line-subtle bg-card text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Title */}
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Judul Task *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                placeholder="Mis. Redesign Checkout Mobile v2"
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2.5 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>

            {/* Priority P1-P5 */}
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Prioritas (Fair Priority Delay Engine)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(Object.keys(PRIORITY_CONFIG) as PriorityLevel[]).map((lvl) => {
                  const cfg = PRIORITY_CONFIG[lvl];
                  const active = priority === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setPriority(lvl);
                        setDirty(true);
                      }}
                      className={`flex flex-col items-center rounded-lg px-1.5 py-2 transition ${
                        active
                          ? "bg-brand text-ink-on-brand shadow-brand"
                          : "border border-line-subtle bg-card text-ink-primary hover:bg-card-hover"
                      }`}
                    >
                      <span className="text-[12px] font-semibold">{lvl}</span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          active ? "text-white/90" : "text-ink-muted"
                        }`}
                      >
                        {cfg.multiplier}x · -{cfg.penaltyRate}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start & End Date + Quick Date Shortcuts */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                  Start Date *
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDirty(true);
                  }}
                  className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[12px] font-medium text-ink-secondary">
                    End Date *
                  </label>
                  <div className="flex gap-1.5">
                    {quickShortcuts.slice(-1).map((sc) => (
                      <button
                        key={sc.label}
                        type="button"
                        onClick={() => {
                          setEndDate(sc.value);
                          setDirty(true);
                        }}
                        className="text-[11px] font-medium text-brand-text hover:underline"
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPeriodOverride(null);
                    setDirty(true);
                  }}
                  className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            {/* Quick Date Shortcut Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-ink-muted">Isi cepat End Date:</span>
              {quickShortcuts.map((sc) => (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => {
                    setEndDate(sc.value);
                    setPeriodOverride(null);
                    setDirty(true);
                  }}
                  className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary hover:bg-brand-soft hover:text-brand-text"
                >
                  {sc.label}
                </button>
              ))}
            </div>

            {/* AMBER CROSS-MONTH WARNING BANNER (PRD 4.3.3) */}
            {isCrossMonth && (
              <div className="space-y-2.5 rounded-xl border border-status-warning/60 bg-status-warning-bg p-3.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
                  <div className="text-[12px]">
                    <p className="font-semibold text-status-warning">
                      Peringatan Lintas-Bulan
                    </p>
                    <p className="mt-0.5 text-ink-primary">
                      End Date jatuh di{" "}
                      <strong>{formatMonthLabel(derivedMonth)}</strong>, sedangkan
                      kamu sedang membuka{" "}
                      <strong>{formatMonthLabel(currentMonth)}</strong>.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const smart = getSmartDefaultDateForMonth(currentMonth);
                      setEndDate(smart);
                      setPeriodOverride(null);
                      setDirty(true);
                    }}
                    className="rounded-md border border-line-default bg-panel px-2.5 py-1 text-[11px] font-medium text-ink-primary hover:border-brand"
                  >
                    Sesuaikan tanggal ke {formatMonthLabel(currentMonth)}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPeriodOverride(
                        periodOverride === currentMonth ? null : currentMonth
                      );
                      setDirty(true);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                      periodOverride === currentMonth
                        ? "bg-brand text-ink-on-brand"
                        : "border border-brand-border bg-brand-soft text-brand-text"
                    }`}
                  >
                    {periodOverride === currentMonth
                      ? `Dikunci ke ${formatMonthLabel(currentMonth)} ✓`
                      : `Kunci KPI ke ${formatMonthLabel(currentMonth)}`}
                  </button>
                </div>
              </div>
            )}

            {/* Done Toggle + Completed Date */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-subtle bg-card px-3.5 py-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-ink-primary">
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsDone(checked);
                    if (checked && !completedDate) setCompletedDate(endDate);
                    setDirty(true);
                  }}
                  className="h-4 w-4 rounded accent-[#7E6BF2]"
                />
                <span>Tandai Selesai (Done)</span>
              </label>
              {isDone && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-ink-muted">Selesai:</span>
                  <input
                    type="date"
                    value={completedDate || endDate}
                    onChange={(e) => {
                      setCompletedDate(e.target.value);
                      setDirty(true);
                    }}
                    className="rounded-md border border-line-default bg-input px-2 py-1 text-[12px] text-ink-primary"
                  />
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Catatan (Opsional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setDirty(true);
                }}
                placeholder="Catatan singkat handoff, blocker, atau revisi..."
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {/* RIGHT COLUMN: Multi-Link (>2), Quality Rubric, PIC, Live Preview */}
          <div className="space-y-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              2 · DELIVERABLES (MULTI-LINK &gt; 2), KUALITAS & VALIDASI
            </p>

            {/* Dynamic Multi-Link Repeater */}
            <div className="space-y-2.5 rounded-xl border border-line-subtle bg-card p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-ink-primary">
                  Tautan Deliverable ({taskLinks.filter((l) => l.url.trim()).length}{" "}
                  terisi)
                </span>
                <span className="text-[10px] text-ink-muted">
                  Auto-detect kategori saat paste URL
                </span>
              </div>

              <div className="space-y-2">
                {taskLinks.map((lnk, idx) => {
                  const isFirstDesign = idx === 0 && lnk.type === "design";
                  return (
                    <div
                      key={lnk.id}
                      className="space-y-1.5 rounded-lg border border-line-subtle bg-input p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <select
                          value={lnk.type}
                          disabled={isFirstDesign}
                          onChange={(e) =>
                            updateLink(lnk.id, {
                              type: e.target.value as TaskLinkType,
                            })
                          }
                          className="rounded-md bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand-text focus:outline-none disabled:opacity-90"
                        >
                          {TASK_LINK_CATEGORIES.map((c) => (
                            <option key={c.type} value={c.type}>
                              {c.shortLabel}
                              {c.type === "design" && isFirstDesign ? " *" : ""}
                              {c.type === "prototype" ? ` (+${protoWeight}pt)` : ""}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={lnk.label}
                          onChange={(e) =>
                            updateLink(lnk.id, { label: e.target.value })
                          }
                          placeholder="Label (mis. Figma Mobile)"
                          className="min-w-0 flex-1 bg-transparent text-[12px] text-ink-primary placeholder:text-ink-muted focus:outline-none"
                        />

                        {isSafeHttpUrl(lnk.url) && (
                          <a
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand-text hover:opacity-80"
                            title="Buka tautan"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}

                        {!isFirstDesign && (
                          <button
                            type="button"
                            onClick={() => removeLink(lnk.id)}
                            className="text-ink-muted hover:text-status-danger"
                            title="Hapus tautan"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <input
                        type="url"
                        value={lnk.url}
                        onChange={(e) =>
                          handleUrlPasteOrChange(
                            lnk.id,
                            e.target.value,
                            idx >= 2
                          )
                        }
                        placeholder={
                          lnk.type === "design"
                            ? "https://www.figma.com/design/... (Wajib)"
                            : lnk.type === "prototype"
                            ? "https://www.figma.com/proto/... (+5 pt)"
                            : "https://notion.so/... atau maze.co/..."
                        }
                        className="w-full rounded border border-line-subtle bg-panel px-2.5 py-1.5 text-[12px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addExtraLink}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-brand-border py-2 text-[12px] font-medium text-brand-text transition hover:bg-brand-soft"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Tautan Lain (PRD, Maze, Jira, Loom, FigJam...)</span>
              </button>
            </div>

            {/* 3 Quality Toggles */}
            <div className="space-y-2">
              {[
                {
                  label: "Business Validation",
                  pts: bizWeight,
                  checked: businessValidation,
                  onToggle: () => {
                    setBusinessValidation((v) => !v);
                    setDirty(true);
                  },
                },
                {
                  label: "Negative Case Covered",
                  pts: negWeight,
                  checked: negativeCase,
                  onToggle: () => {
                    setNegativeCase((v) => !v);
                    setDirty(true);
                  },
                },
                {
                  label: "Usability Testing (UT)",
                  pts: utWeight,
                  checked: usabilityTesting,
                  onToggle: () => {
                    setUsabilityTesting((v) => !v);
                    setDirty(true);
                  },
                },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={q.onToggle}
                  className="flex w-full items-center justify-between rounded-lg border border-line-subtle bg-card px-3.5 py-2.5 text-left transition hover:border-line-default"
                >
                  <span className="text-[12px] font-medium text-ink-primary">
                    {q.label}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[12px] font-semibold tabular-nums text-status-success">
                      +{q.pts} pt
                    </span>
                    <span
                      className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                        q.checked
                          ? "justify-end bg-brand"
                          : "justify-start bg-subtle"
                      }`}
                    >
                      <span className="h-4 w-4 rounded-full bg-white shadow" />
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* PIC Validasi + Cloud Autocomplete Chips */}
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                PIC Validasi (PM / Lead / Stakeholder) *
              </label>
              <input
                type="text"
                list="kpix-pic-history"
                value={picValidation}
                onChange={(e) => {
                  setPicValidation(e.target.value);
                  setDirty(true);
                }}
                placeholder="Nama PM / Lead yang memvalidasi..."
                className="w-full rounded-lg border border-line-default bg-input px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
              <datalist id="kpix-pic-history">
                {picHistory.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
              {picHistory.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {picHistory.slice(0, 5).map((pic) => (
                    <button
                      key={pic}
                      type="button"
                      onClick={() => {
                        setPicValidation(pic);
                        setDirty(true);
                      }}
                      className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] text-ink-secondary hover:bg-brand-soft hover:text-brand-text"
                    >
                      {pic}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Preview Skor Task Card */}
            <div className="flex items-center justify-between rounded-xl border border-brand-border bg-brand-soft px-4 py-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-text">
                  LIVE PREVIEW SKOR TASK
                </p>
                <p className="mt-0.5 text-[12px] text-ink-secondary tabular-nums">
                  Kualitas {livePreview.quality_score.toFixed(1)} pt ·{" "}
                  {livePreview.is_delayed
                    ? `Delay ${livePreview.delay_days}h (-${livePreview.delay_penalty_total}%)`
                    : "Delay 0%"}{" "}
                  · {priority} ({livePreview.priority_multiplier}x)
                </p>
              </div>
              <div className="text-right">
                <p className="text-[20px] font-bold tabular-nums text-ink-primary">
                  {livePreview.final_score.toFixed(1)}{" "}
                  <span className="text-[12px] font-normal text-ink-muted">/ 100</span>
                </p>
                <p
                  className={`text-[11px] font-semibold tabular-nums ${
                    isDone ? "text-status-success" : "text-status-warning"
                  }`}
                >
                  {isDone
                    ? `${livePreview.weighted_score.toFixed(1)} weighted`
                    : "In Progress (0 pt)"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle px-6 py-3.5">
          <div className="text-[12px]">
            {errorMsg ? (
              <span className="font-medium text-status-danger">{errorMsg}</span>
            ) : (
              <span className="text-ink-muted">
                Shortcut: Esc tutup · ⌘/Ctrl + Enter simpan
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={requestClose}
              className="rounded-lg border border-line-subtle bg-card px-4 py-2 text-[13px] font-medium text-ink-secondary hover:text-ink-primary"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="rounded-lg bg-brand px-5 py-2 text-[13px] font-medium text-ink-on-brand shadow-brand transition hover:bg-brand-hover disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : editing ? "Perbarui Task" : "Simpan Task"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
