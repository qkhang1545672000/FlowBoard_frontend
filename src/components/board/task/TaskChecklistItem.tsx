/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  User as UserIcon,
  Trash2,
  Paperclip,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  MessageSquareQuote,
  Check,
  X,
  Pencil,
  Save,
  RotateCw,
} from "lucide-react";
import { TaskAssigneeDropdown } from "./TaskAssigneeDropdown";
import { TaskSubtaskDatePicker } from "./TaskSubtaskDatePicker";
import { Task } from "@/types/column";
import { useTaskPermission } from "./useTaskPermission";
import { useBoardStore } from "@/store/useBoardStore";
import { useBoardPermission } from "../useBoardPermission";
import { useWorkspacePermission } from "@/components/workspace/useWorkspacePermission";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useAuthStore } from "@/store/useAuthStore";
import { TaskTooltipTitle } from "@/components/ui/TaskTooltipTitle";
import { SubTaskItem, SubTaskStatus } from "@/services/sub-task.service";
import {
  subTaskKeys,
  useReviewSubTask,
  useUpdateSubTaskStatus,
} from "@/hooks/useSubTask";

interface TaskChecklistItemProps {
  item: SubTaskItem;
  index: number;
  task: Task;
  fileCount?: number;
  onOpenFiles?: () => void;
  onRequestReview: (nextStatus: SubTaskStatus) => void;
  onReviewSubTask?: (
    subTaskId: string,
    status: SubTaskStatus.PASSED | SubTaskStatus.FAILED,
    feedback?: string,
  ) => void;
  onUpdateAssignee: (memberId: string) => void;
  onSaveDates: (startDate: string | null, dueDate: string | null) => void;
  onDelete: () => void;
}

function formatCountdown(startMs: number, endMs: number, nowMs: number): string {
  if (startMs >= endMs || nowMs >= endMs) {
    return "Đã quá hạn";
  }

  const diffMs = nowMs <= startMs ? startMs - nowMs : endMs - nowMs;
  const prefix = nowMs <= startMs ? "Bắt đầu sau " : "Còn ";

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((diffMs % (1000 * 60)) / 1000);

  if (days > 0) return `${prefix}${days} ngày`;
  if (hours > 0) return `${prefix}${hours}h ${mins}p`;
  return `${prefix}${mins}p ${secs}s`;
}

export function TaskChecklistItem({
  item,
  index,
  task,
  fileCount,
  onOpenFiles,
  onRequestReview,
  onReviewSubTask,
  onUpdateAssignee,
  onSaveDates,
  onDelete,
}: TaskChecklistItemProps) {
  const queryClient = useQueryClient();

  const [activeAssigneeDropdown, setActiveAssigneeDropdown] = useState<{
    coords: { top: number; left: number };
  } | null>(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<string>("");
  const [feedbackDraft, setFeedbackDraft] = useState<string>(item.feedback || "");
  const [isEditingFeedback, setIsEditingFeedback] = useState<boolean>(false);

  useEffect(() => {
    setFeedbackDraft(item.feedback || "");
    setIsEditingFeedback(false);
  }, [item.id, item.feedback]);

  useEffect(() => {
    if (!item.startDate || !item.dueDate) {
      setTimeRemaining(item.timeLeft || "");
      return;
    }

    const startMs = new Date(item.startDate).getTime();
    const endMs = new Date(item.dueDate).getTime();

    const updateCountdown = () => {
      setTimeRemaining(formatCountdown(startMs, endMs, Date.now()));
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [item.startDate, item.dueDate, item.timeLeft]);

  const currentUser = useAuthStore((state) => state.user);
  const boardId = useBoardStore((state) => state.activeBoardId) ?? "";
  const workspaceId = useWorkspaceStore((state) => state.activeWorkspaceId) ?? "";

  const { isTaskLeader } = useTaskPermission(boardId, task.id);
  const { isOwn: isBoardLeader } = useBoardPermission(boardId);
  const { isOwn: isWorkspaceOwner } = useWorkspacePermission(workspaceId);

  const currentUserId = String(currentUser?.id ?? (currentUser as any)?._id ?? "").trim();

  const assigneeUserId = useMemo(() => {
    return String(
      (item as any).assigneeId ??
        (item.assignee as any)?.userId ??
        item.assignee?.id ??
        "",
    ).trim();
  }, [item]);

  const isAssignee = Boolean(
    currentUserId && assigneeUserId && currentUserId === assigneeUserId,
  );

  const isPermission = Boolean(isTaskLeader || isBoardLeader || isWorkspaceOwner);
  const canRequestReview = Boolean(
    isAssignee || isTaskLeader || isBoardLeader || isWorkspaceOwner,
  );
  const canReviewSubTask = Boolean(isTaskLeader || isBoardLeader || isWorkspaceOwner);
  const canEditDates = Boolean(isBoardLeader);

  const reviewMutation = useReviewSubTask(task.id, { boardId });
  const updateStatusMutation = useUpdateSubTaskStatus(task.id, { boardId });

  const currentStatus = item.status ?? SubTaskStatus.PENDING;
  const isPassed = currentStatus === SubTaskStatus.PASSED;
  const isFailed = currentStatus === SubTaskStatus.FAILED;
  const isWaitingReview = currentStatus === SubTaskStatus.REVIEW_REQUESTED;
  const resolvedFileCount = fileCount ?? item.files?.length ?? 0;
  const feedbackText = item.feedback?.trim() || "";

  const normalizedTaskMembers = useMemo(() => {
    const seen = new Set<string>();
    return (task.members || []).filter((member: any) => {
      const uid = String(member?.userId ?? member?.user?.id ?? "").trim();
      if (!uid || seen.has(uid)) return false;
      seen.add(uid);
      return true;
    });
  }, [task.members]);

  const refreshSubTaskState = async () => {
    await queryClient.invalidateQueries({
      queryKey: subTaskKeys.byTask(task.id),
    });
    if (boardId) {
      await queryClient.invalidateQueries({
        queryKey: ["board", boardId],
      });
    }
  };

  const handleResetPending = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (updateStatusMutation.isPending || currentStatus === SubTaskStatus.PENDING) {
      return;
    }

    updateStatusMutation.mutate(
      {
        subTaskId: item.id,
        status: SubTaskStatus.PENDING,
        targetTaskId: task.id,
      },
      {
        onSettled: () => {
          void refreshSubTaskState();
        },
      },
    );
  };

  const handleReviewClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPassed || !canRequestReview) return;
    onRequestReview(
      isWaitingReview ? SubTaskStatus.PENDING : SubTaskStatus.REVIEW_REQUESTED,
    );
  };

  const submitFeedbackEvaluation = (
    nextStatus: SubTaskStatus.PASSED | SubTaskStatus.FAILED,
  ) => {
    const trimmedFeedback = feedbackDraft.trim();

    if (onReviewSubTask) {
      Promise.resolve(
        onReviewSubTask(item.id, nextStatus, trimmedFeedback || undefined),
      ).finally(() => {
        setIsEditingFeedback(false);
        void refreshSubTaskState();
      });
      return;
    }

    reviewMutation.mutate(
      {
        subTaskId: item.id,
        dto: {
          status: nextStatus,
          feedback: trimmedFeedback || undefined,
        },
      },
      {
        onSuccess: () => {
          setIsEditingFeedback(false);
          void refreshSubTaskState();
        },
      },
    );
  };

  const handleEvaluateClick = (
    e: React.MouseEvent,
    nextStatus: SubTaskStatus.PASSED | SubTaskStatus.FAILED,
  ) => {
    e.stopPropagation();
    if (!canReviewSubTask || !isWaitingReview) return;
    submitFeedbackEvaluation(nextStatus);
  };

  const submitSavedFeedbackOnly = () => {
    if (!canReviewSubTask) return;

    const trimmedFeedback = feedbackDraft.trim();
    const statusForSave: SubTaskStatus.PASSED | SubTaskStatus.FAILED =
      currentStatus === SubTaskStatus.FAILED
        ? SubTaskStatus.FAILED
        : SubTaskStatus.PASSED;

    if (onReviewSubTask) {
      Promise.resolve(
        onReviewSubTask(item.id, statusForSave, trimmedFeedback || undefined),
      ).finally(() => {
        setIsEditingFeedback(false);
        void refreshSubTaskState();
      });
      return;
    }

    reviewMutation.mutate(
      {
        subTaskId: item.id,
        dto: {
          status:
            currentStatus === SubTaskStatus.PENDING ||
            currentStatus === SubTaskStatus.REVIEW_REQUESTED
              ? currentStatus
              : statusForSave,
          feedback: trimmedFeedback || undefined,
        },
      },
      {
        onSuccess: () => {
          setIsEditingFeedback(false);
          void refreshSubTaskState();
        },
      },
    );
  };

  const handleSaveFeedbackOnly = (e: React.MouseEvent) => {
    e.stopPropagation();
    submitSavedFeedbackOnly();
  };

  return (
    <div
      className={`flex flex-col gap-2 p-3 rounded-xl border transition-all ${
        isPassed
          ? "bg-slate-800/30 border-slate-800 text-slate-400"
          : isFailed
            ? "bg-rose-950/15 border-rose-500/25 text-slate-200"
            : "bg-slate-800/60 border-slate-700/50 hover:bg-slate-800 text-slate-200"
      }`}>
      {/* Hàng trên: Tiêu đề + Trạng thái + Nhóm Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Tiêu đề & Badge trạng thái hiện tại */}
        <div className="flex items-center gap-2 overflow-hidden flex-1 min-w-[180px]">
          <span
            className={`text-xs font-medium truncate ${
              isPassed ? "line-through text-slate-400" : ""
            }`}>
            <TaskTooltipTitle
              title={`${index + 1}. ${item.title}`}
              className="max-w-[220px]"
            />
          </span>

          {isPassed ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-medium shrink-0">
              <CheckCircle2 className="w-2.5 h-2.5" />
              PASSED
            </span>
          ) : isFailed ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[10px] font-medium shrink-0">
              <XCircle className="w-2.5 h-2.5" />
              FAILED
            </span>
          ) : isWaitingReview ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] font-medium shrink-0">
              <Clock className="w-2.5 h-2.5" />
              Yêu cầu đánh giá
            </span>
          ) : (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-700/60 text-slate-300 text-[10px] font-medium shrink-0">
              PENDING
            </span>
          )}
        </div>

        {/* Nhóm Actions */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-slate-400 text-[10px]">
          {/* Đưa trạng thái về mặc định ban đầu PENDING */}
          {canReviewSubTask && currentStatus !== SubTaskStatus.PENDING && (
            <button
              type="button"
              disabled={updateStatusMutation.isPending}
              onClick={handleResetPending}
              title="Đưa trạng thái về mặc định ban đầu (PENDING)"
              className="flex items-center gap-1 bg-slate-900/80 hover:bg-slate-800 disabled:opacity-50 text-amber-300 px-2 py-1 rounded-lg border border-amber-500/30 transition-colors">
              <RotateCw
                className={`w-3 h-3 ${
                  updateStatusMutation.isPending ? "animate-spin text-indigo-400" : ""
                }`}
              />
              <span>
                {updateStatusMutation.isPending ? "Đang reset..." : "Về PENDING"}
              </span>
            </button>
          )}

          {/* Người nhận việc hiện tại hoặc task_leader / cấp cao hơn mới bấm Yêu cầu đánh giá */}
          {!isPassed && canRequestReview && isAssignee && (
            <button
              type="button"
              onClick={handleReviewClick}
              title={
                isWaitingReview
                  ? "Đã gửi đánh giá (nhấn để hủy yêu cầu đánh giá)"
                  : isFailed
                    ? "Sub-task chưa đạt — nhấn để gửi lại yêu cầu đánh giá"
                    : "Gửi yêu cầu đánh giá công việc con"
              }
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors ${
                isWaitingReview
                  ? "bg-sky-500/20 text-sky-300 border-sky-500/40 hover:bg-sky-500/30 font-medium"
                  : isFailed
                    ? "bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25 font-medium"
                    : "bg-indigo-600/20 text-indigo-300 border-indigo-500/40 hover:bg-indigo-600/35 font-medium"
              }`}>
              <Send className="w-3 h-3" />
              <span>{isWaitingReview ? "Đã gửi đánh giá" : "Yêu cầu đánh giá"}</span>
            </button>
          )}

          {/* Nút mở Modal File đính kèm */}
          {onOpenFiles && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveAssigneeDropdown(null);
                setIsDatePickerOpen(false);
                onOpenFiles();
              }}
              title="Xem & quản lý file đính kèm"
              className={`flex items-center gap-1 bg-slate-900/80 hover:bg-slate-800 px-2 py-1 rounded-lg border border-slate-700/60 transition-colors ${
                resolvedFileCount > 0 ? "text-indigo-400 font-medium" : "text-slate-400"
              }`}>
              <Paperclip className="w-3 h-3" />
              <span>{`file đính kèm (${resolvedFileCount})`}</span>
            </button>
          )}

          {/* Người được giao (có thể null khi giao cho phạm vi Task, chờ phân công) */}
          {isPermission ? (
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setActiveAssigneeDropdown(
                    activeAssigneeDropdown
                      ? null
                      : { coords: { top: rect.bottom + 6, left: rect.left } },
                  );
                  setIsDatePickerOpen(false);
                }}
                className={`flex items-center gap-1 bg-slate-900/80 hover:bg-slate-800 px-2 py-1 rounded-lg border border-slate-700/60 transition-colors ${
                  item.assignee ? "text-indigo-400 font-medium" : "text-slate-400"
                }`}>
                <UserIcon className="w-3 h-3" />
                <span>{item.assignee?.name || "Giao việc"}</span>
              </button>

              {activeAssigneeDropdown && (
                <TaskAssigneeDropdown
                  isOpen={true}
                  onClose={() => setActiveAssigneeDropdown(null)}
                  members={normalizedTaskMembers}
                  currentAssignee={assigneeUserId || undefined}
                  onSelect={(selectedUserId) => {
                    onUpdateAssignee(selectedUserId);
                    setActiveAssigneeDropdown(null);
                  }}
                  coords={activeAssigneeDropdown.coords}
                />
              )}
            </div>
          ) : (
            <div
              className={`flex items-center gap-1 bg-slate-900/80 px-2 py-1 rounded-lg border border-slate-700/60 ${
                item.assignee ? "text-indigo-400 font-medium" : "text-slate-400"
              }`}>
              <span>{item.assignee?.name || "Chưa giao"}</span>
            </div>
          )}

          {/* Thời gian / Hạn chót: chỉ board_leader mới được chỉnh sửa */}
          {canEditDates ? (
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsDatePickerOpen(true);
                  setActiveAssigneeDropdown(null);
                }}
                title="Chỉnh sửa thời gian / hạn chót (Board Leader)"
                className={`flex items-center gap-1 bg-slate-900/80 hover:bg-slate-800 px-2 py-1 rounded-lg border border-slate-700/60 transition-colors ${
                  item.dueDate ? "text-amber-400 font-medium" : "text-slate-400"
                }`}>
                <Calendar className="w-3 h-3" />
                <span>{timeRemaining || "Hạn chót"}</span>
              </button>

              <TaskSubtaskDatePicker
                isOpen={isDatePickerOpen}
                onClose={() => setIsDatePickerOpen(false)}
                startDate={item.startDate}
                dueDate={item.dueDate}
                taskStartDate={task.startDate}
                taskDueDate={task.dueDate}
                onSave={(start, due) => {
                  onSaveDates(start, due);
                  setIsDatePickerOpen(false);
                }}
              />
            </div>
          ) : (
            timeRemaining && (
              <div
                title="Chỉ Board Leader mới có quyền thay đổi thời gian"
                className={`flex items-center gap-1 bg-slate-900/80 px-2 py-1 rounded-lg border border-slate-700/60 ${
                  item.dueDate ? "text-amber-400 font-medium" : "text-slate-400"
                }`}>
                <Calendar className="w-3 h-3" />
                <span>{timeRemaining}</span>
              </div>
            )
          )}

          {/* Nút xóa */}
          {isPermission && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (confirm("Bạn có chắc chắn muốn xóa công việc con này?")) {
                  onDelete();
                }
              }}
              className="p-1 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
              title="Xóa công việc con">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Khối nhập nhận xét & nút Pass / Fail: hiển thị khi là người duyệt và đang chờ đánh giá */}
      {canReviewSubTask && isWaitingReview && (
        <div
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 px-2.5 py-2 rounded-lg bg-slate-900/75 border border-slate-700/70"
          onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            value={feedbackDraft}
            onChange={(e) => setFeedbackDraft(e.target.value)}
            placeholder="Nhập nhận xét đánh giá (tùy chọn)..."
            className="flex-1 bg-slate-950/70 border border-slate-700/70 rounded-lg px-2.5 py-1 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={reviewMutation.isPending}
              onClick={(e) => handleEvaluateClick(e, SubTaskStatus.PASSED)}
              title="Đánh giá đạt (PASSED)"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 disabled:opacity-40 text-emerald-300 border border-emerald-500/40 text-[10px] font-medium transition-colors">
              <Check className="w-3 h-3" />
              <span>Pass</span>
            </button>
            <button
              type="button"
              disabled={reviewMutation.isPending}
              onClick={(e) => handleEvaluateClick(e, SubTaskStatus.FAILED)}
              title="Đánh giá chưa đạt (FAILED)"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 disabled:opacity-40 text-rose-300 border border-rose-500/40 text-[10px] font-medium transition-colors">
              <X className="w-3 h-3" />
              <span>Fail</span>
            </button>
          </div>
        </div>
      )}

      {/* Khối chỉnh sửa nhận xét khi người duyệt bấm sửa nhận xét đã lưu */}
      {canReviewSubTask && !isWaitingReview && isEditingFeedback && (
        <div
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 px-2.5 py-2 rounded-lg bg-slate-900/80 border border-indigo-500/30"
          onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            value={feedbackDraft}
            onChange={(e) => setFeedbackDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submitSavedFeedbackOnly();
              } else if (e.key === "Escape") {
                setFeedbackDraft(item.feedback || "");
                setIsEditingFeedback(false);
              }
            }}
            autoFocus
            placeholder="Chỉnh sửa nhận xét đánh giá..."
            className="flex-1 bg-slate-950/70 border border-slate-700/70 rounded-lg px-2.5 py-1 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={reviewMutation.isPending}
              onClick={handleSaveFeedbackOnly}
              title="Lưu nhận xét"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 disabled:opacity-40 text-indigo-300 border border-indigo-500/40 text-[10px] font-medium transition-colors">
              <Save className="w-3 h-3" />
              <span>Lưu nhận xét</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFeedbackDraft(item.feedback || "");
                setIsEditingFeedback(false);
              }}
              title="Hủy"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[10px] font-medium transition-colors">
              <X className="w-3 h-3" />
              <span>Hủy</span>
            </button>
          </div>
        </div>
      )}

      {/* Hàng dưới: Lời nhận xét đánh giá đã lưu (nếu có) + nút Sửa nhận xét cho người duyệt */}
      {(feedbackText || (canReviewSubTask && !isWaitingReview)) && (
        <div
          className={`flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] leading-relaxed ${
            isFailed
              ? "bg-rose-500/10 border-rose-500/25 text-rose-200"
              : isPassed
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                : "bg-slate-900/75 border-slate-700/60 text-slate-300"
          }`}>
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <MessageSquareQuote className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-400" />
            <div className="min-w-0 flex-1 break-words">
              <span className="font-semibold text-slate-200 mr-1">
                Nhận xét{item.reviewedBy?.name ? ` (${item.reviewedBy.name})` : ""}:
              </span>
              <span>{feedbackText || "Chưa có nhận xét"}</span>
            </div>
          </div>

          {canReviewSubTask && !isWaitingReview && !isEditingFeedback && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFeedbackDraft(item.feedback || "");
                setIsEditingFeedback(true);
              }}
              title="Chỉnh sửa nhận xét"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-slate-300 border border-slate-700/80 text-[10px] font-medium shrink-0 transition-colors">
              <Pencil className="w-2.5 h-2.5" />
              <span>Sửa nhận xét</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
