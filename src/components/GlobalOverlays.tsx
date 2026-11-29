"use client";

import React from "react";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import { useKpi } from "@/context/KpiProvider";

const TaskModal = dynamic(
  () => import("./modals/TaskModal").then((m) => m.TaskModal),
  { ssr: false }
);
const WawasanModal = dynamic(
  () => import("./modals/WawasanModal").then((m) => m.WawasanModal),
  { ssr: false }
);
const ProjectModal = dynamic(
  () => import("./modals/ProjectModal").then((m) => m.ProjectModal),
  { ssr: false }
);
const InviteUserModal = dynamic(
  () => import("./modals/InviteUserModal").then((m) => m.InviteUserModal),
  { ssr: false }
);

export function GlobalOverlays() {
  const {
    taskModalState,
    wawasanModalState,
    projectModalState,
    inviteModalOpen,
    toasts,
    dismissToast,
  } = useKpi();

  return (
    <>
      {taskModalState.open && <TaskModal />}
      {wawasanModalState.open && <WawasanModal />}
      {projectModalState.open && <ProjectModal />}
      {inviteModalOpen && <InviteUserModal />}

      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-line-default bg-panel p-3.5 shadow-modal"
            >
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[13px] font-semibold ${
                    t.tone === "success"
                      ? "text-status-success"
                      : t.tone === "danger"
                      ? "text-status-danger"
                      : t.tone === "warning"
                      ? "text-status-warning"
                      : "text-ink-primary"
                  }`}
                >
                  {t.title}
                </p>
                {t.description && (
                  <p className="mt-0.5 text-[12px] text-ink-secondary">
                    {t.description}
                  </p>
                )}
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      t.onAction?.();
                      dismissToast(t.id);
                    }}
                    className="mt-2 rounded-md bg-brand px-2.5 py-1 text-[11px] font-medium text-ink-on-brand hover:bg-brand-hover"
                  >
                    {t.actionLabel}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-ink-muted hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
