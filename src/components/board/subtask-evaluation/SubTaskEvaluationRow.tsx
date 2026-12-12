// components/board/subtask-evaluation/SubTaskEvaluationRow.tsx
"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  MessageSquareQuote,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { SubTaskEvaluationItem, SubTaskStatusType } from "@/services/board.service";
import { SubTaskStatus } from "@/services/sub-task.service";
import { getItemFeedback, getStatusBadge } from "./evaluation-helpers";
import { EvaluableStatus } from "@/types/task";

interface SubTaskEvaluationRowProps {
  item: SubTaskEvaluationItem;
  draftFeedback: string;
  isEvaluating: boolean;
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

export function SubTaskEvaluationRow({
  item,
  draftFeedback,
  isEvaluating,
  onDraftChange,
  onEvaluate,
  onSaveFeedbackOnly,
}: SubTaskEvaluationRowProps) {
  const existingFeedback = getItemFeedback(item);
  const hasFeedbackChanged = draftFeedback.trim() !== (existingFeedback ?? "").trim();
  console.log("dddx222", existingFeedback);
  const isAwaitingReview =
    item.status === SubTaskStatus.REVIEW_REQUESTED ||
    item.status === SubTaskStatus.PENDING;

  return (
    <div className="px-4 py-3 hover:bg-slate-900/60 transition-colors space-y-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs sm:text-sm font-medium text-slate-100">
              {item.title}
            </span>
            {item.isRequired && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Bắt buộc
              </span>
            )}
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
              {item.source === "BOARD_REQUIRED" ? "Board yêu cầu" : "Task Leader tạo"}
            </span>
            {item.isOverdue && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-rose-500/15 text-rose-300 border border-rose-500/30">
                <AlertTriangle className="w-2.5 h-2.5" />
                Quá hạn
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span>
              Phụ trách:{" "}
              <strong className="text-slate-200 font-medium">
                {item.assignee?.name || "Chưa gán"}
              </strong>
            </span>
            {item.dueDate && (
              <span>
                Hạn:{" "}
                <strong className="text-slate-300 font-medium">
                  {new Date(item.dueDate).toLocaleString("vi-VN")}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 shrink-0">
          {item.files.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              {item.files.map((f) => (
                <a
                  key={f.id}
                  href={f.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={f.fileName}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-500/30 text-[11px] transition-colors">
                  <FileText className="w-3 h-3 shrink-0" />
                  <span className="max-w-[120px] truncate">{f.fileName}</span>
                </a>
              ))}
            </div>
          ) : (
            <span className="text-[11px] text-slate-500">Không có file</span>
          )}

          {getStatusBadge(item.status)}
        </div>
      </div>

      {existingFeedback && (
        <div className="text-[11px] text-slate-300 bg-slate-800/50 border border-slate-700/60 rounded-lg px-2.5 py-1.5">
          <span className="text-slate-400 font-medium">Nhận xét hiện tại: </span>
          {existingFeedback}
        </div>
      )}

      {/* Khối nhập nhận xét & hành động đánh giá */}
      <div className="mt-2 pt-2 border-t border-slate-800/70 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <MessageSquareQuote className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={draftFeedback}
            disabled={isEvaluating}
            onChange={(e) => onDraftChange(item.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && hasFeedbackChanged) {
                e.preventDefault();
                onSaveFeedbackOnly(item.id, item.status, existingFeedback);
              }
            }}
            placeholder="Nhập lời nhận xét đánh giá sub-task..."
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isEvaluating || !hasFeedbackChanged}
            onClick={() => onSaveFeedbackOnly(item.id, item.status, existingFeedback)}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/35 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            {isEvaluating && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>Gửi nhận xét</span>
          </button>

          {isAwaitingReview ? (
            <>
              <button
                type="button"
                disabled={isEvaluating}
                onClick={() =>
                  onEvaluate(item.id, SubTaskStatus.PASSED, existingFeedback)
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors cursor-pointer disabled:opacity-50">
                {isEvaluating ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3 h-3" />
                )}
                <span>Đạt</span>
              </button>

              <button
                type="button"
                disabled={isEvaluating}
                onClick={() =>
                  onEvaluate(item.id, SubTaskStatus.FAILED, existingFeedback)
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 transition-colors cursor-pointer disabled:opacity-50">
                {isEvaluating ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <XCircle className="w-3 h-3" />
                )}
                <span>Không đạt</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isEvaluating}
                onClick={() =>
                  onEvaluate(
                    item.id,
                    item.status === SubTaskStatus.PASSED
                      ? SubTaskStatus.FAILED
                      : SubTaskStatus.PASSED,
                    existingFeedback,
                  )
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50">
                {isEvaluating && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>
                  {item.status === SubTaskStatus.PASSED
                    ? "Đổi thành Không đạt"
                    : "Đổi thành Đạt"}
                </span>
              </button>

              <button
                type="button"
                disabled={isEvaluating}
                onClick={() =>
                  onEvaluate(item.id, SubTaskStatus.PENDING, existingFeedback)
                }
                title="Đưa trạng thái sub-task về PENDING"
                className="inline-flex items-center gap-1 h-8 px-2 rounded-lg text-[11px] font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50">
                {isEvaluating ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>Về PENDING</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
