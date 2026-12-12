// components/board/subtask-evaluation/TaskEvaluationGroup.tsx
"use client";

import React from "react";
import { ChevronDown, ChevronRight, FileText } from "lucide-react";
import { SubTaskStatusType } from "@/services/board.service";
import { SubTaskEvaluationRow } from "./SubTaskEvaluationRow";
import { EvaluableStatus, GroupedTaskSubTasks } from "@/types/task";

interface TaskEvaluationGroupProps {
  group: GroupedTaskSubTasks;
  isCollapsed: boolean;
  onToggleCollapse: (taskId: string) => void;
  evaluatingId: string | null;
  isReviewPending: boolean;
  feedbackDrafts: Record<string, string>;
  onDraftChange: (subTaskId: string, value: string) => void;
  onEvaluate: (
    subTaskId: string,
    status: EvaluableStatus,
    currentFeedback?: string | null,
  ) => void;
  onSaveFeedbackOnly: (
    subTaskId: string,
    currentStatus: SubTaskStatusType,
    existingFeedback?: string | null,
  ) => void;
}

export function TaskEvaluationGroup({
  group,
  isCollapsed,
  onToggleCollapse,
  evaluatingId,
  isReviewPending,
  feedbackDrafts,
  onDraftChange,
  onEvaluate,
  onSaveFeedbackOnly,
}: TaskEvaluationGroupProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
      <button
        type="button"
        onClick={() => onToggleCollapse(group.taskId)}
        className="w-full px-4 py-3 bg-slate-800/55 hover:bg-slate-800/80 border-b border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer">
        <div className="flex items-center gap-2 min-w-0">
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
          <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shrink-0">
            Task
          </span>
          <span className="text-sm font-semibold text-slate-100 truncate">
            {group.taskTitle}
          </span>
          {group.columnTitle && (
            <span className="text-xs text-slate-400 shrink-0 hidden sm:inline">
              - {group.columnTitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs shrink-0">
          <span className="px-2 py-0.5 rounded bg-slate-900/80 text-slate-300 border border-slate-700/70">
            {group.passedCount}/{group.items.length} PASSED
          </span>
          {group.fileCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
              <FileText className="w-3 h-3" />
              {group.fileCount} file
            </span>
          )}
        </div>
      </button>

      {!isCollapsed && (
        <div className="divide-y divide-slate-800/70">
          {group.items.map((item) => (
            <SubTaskEvaluationRow
              key={item.id}
              item={item}
              draftFeedback={
                feedbackDrafts[item.id] !== undefined
                  ? feedbackDrafts[item.id]
                  : ((item as { feedback?: string | null }).feedback ?? "")
              }
              isEvaluating={evaluatingId === item.id && isReviewPending}
              onDraftChange={onDraftChange}
              onEvaluate={onEvaluate}
              onSaveFeedbackOnly={onSaveFeedbackOnly}
            />
          ))}
        </div>
      )}
    </div>
  );
}
