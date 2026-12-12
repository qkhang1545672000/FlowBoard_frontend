// components/board/subtask-evaluation/evaluation-helpers.tsx
import React from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { SubTaskEvaluationItem, SubTaskStatusType } from "@/services/board.service";

export function getStatusBadge(status: SubTaskStatusType) {
  switch (status) {
    case "PASSED":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
          <CheckCircle2 className="w-3 h-3" />
          PASSED
        </span>
      );
    case "FAILED":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0">
          <XCircle className="w-3 h-3" />
          FAILED
        </span>
      );
    case "REVIEW_REQUESTED":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
          <Clock className="w-3 h-3" />
          Yêu cầu đánh giá
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-700/70 text-slate-300 border border-slate-600/50 shrink-0">
          PENDING
        </span>
      );
  }
}

export function formatFileSize(bytes?: number | null) {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getItemFeedback(item: {
  feedback?: string | null;
}): string | null | undefined {
  return item.feedback;
}

export function matchesSubTaskQuery(
  item: SubTaskEvaluationItem,
  normalizedSearch: string,
): boolean {
  if (!normalizedSearch) return true;
  const feedbackText = getItemFeedback(item) ?? "";
  return (
    item.title.toLowerCase().includes(normalizedSearch) ||
    item.task.title.toLowerCase().includes(normalizedSearch) ||
    (item.assignee?.name ?? "").toLowerCase().includes(normalizedSearch) ||
    feedbackText.toLowerCase().includes(normalizedSearch) ||
    item.files.some((f) => f.fileName.toLowerCase().includes(normalizedSearch))
  );
}
