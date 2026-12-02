"use client";

import React, { useEffect, useState } from "react";
import { Check, Pencil, Plus, ShieldAlert, UserCheck, X } from "lucide-react";
import { TaskChecklistItem } from "./TaskChecklistItem";
import {
  useSubTasks,
  useCreateSubTask,
  useUpdateSubTask,
  useDeleteSubTask,
} from "@/hooks/useSubTask";
import { SubTaskItem, SubTaskSource } from "@/services/sub-task.service";
import { useBoardStore } from "@/store/useBoardStore";
import { Task } from "@/types/column";
import { LoadingModal } from "@/components/ui/loading-modal";
import { useBoardPermission } from "../useBoardPermission";

interface TaskChecklistTabProps {
  task: Task;
}

const isRequiredSubTask = (item: SubTaskItem) =>
  Boolean(item.isRequired || item.source === SubTaskSource.BOARD_REQUIRED);

const getAssignerLabel = (item: SubTaskItem) => {
  const assigner = item.assignedBy ?? item.updatedBy;
  const name = assigner?.name || assigner?.email;
  const sourceText =
    item.source === SubTaskSource.BOARD_REQUIRED ? "Board" : "Task Leader";

  if (name) {
    return `Giao bởi: ${name} (${sourceText})`;
  }
  return `Nguồn giao: ${sourceText}`;
};

const formatAssignedTime = (assignedAt?: string | null) => {
  if (!assignedAt) return null;
  const date = new Date(assignedAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function TaskChecklistTab({ task }: TaskChecklistTabProps) {
  const boardId = useBoardStore((state) => state.activeBoardId) ?? "";
  const { isOwn: isBoardLeader } = useBoardPermission(boardId);

  const [newChecklistText, setNewChecklistText] = useState("");
  const [markAsRequired, setMarkAsRequired] = useState(Boolean(isBoardLeader));

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  useEffect(() => {
    setMarkAsRequired(Boolean(isBoardLeader));
  }, [isBoardLeader]);

  // Gọi hooks quản lý SubTask
  const { data: checklistItems = [], isLoading } = useSubTasks(task.id);

  const createSubTaskMutation = useCreateSubTask(task.id, { boardId });
  const updateSubTaskMutation = useUpdateSubTask(task.id, { boardId });
  const deleteSubTaskMutation = useDeleteSubTask(task.id, { boardId });

  const canEditItemTitle = (item: SubTaskItem) => {
    if (isRequiredSubTask(item)) {
      return Boolean(isBoardLeader);
    }
    return true;
  };

  const handleStartEditTitle = (item: SubTaskItem) => {
    if (!canEditItemTitle(item)) return;
    setEditingId(item.id);
    setEditingTitle(item.title);
  };

  const handleCancelEditTitle = () => {
    setEditingId(null);
    setEditingTitle("");
  };

  const handleSaveTitle = (item: SubTaskItem) => {
    if (!canEditItemTitle(item)) {
      handleCancelEditTitle();
      return;
    }

    const trimmed = editingTitle.trim();
    if (!trimmed || trimmed === item.title) {
      handleCancelEditTitle();
      return;
    }

    updateSubTaskMutation.mutate(
      {
        subTaskId: item.id,
        dto: { title: trimmed },
      },
      {
        onSuccess: () => {
          handleCancelEditTitle();
        },
      },
    );
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistText.trim()) return;

    const shouldBeRequired = Boolean(isBoardLeader && markAsRequired);

    createSubTaskMutation.mutate(
      {
        taskId: task.id,
        title: newChecklistText.trim(),
        source: shouldBeRequired
          ? SubTaskSource.BOARD_REQUIRED
          : SubTaskSource.TASK_LEADER,
        isRequired: shouldBeRequired,
      },
      {
        onSuccess: () => {
          setNewChecklistText("");
        },
      },
    );
  };

  const completedCount = checklistItems.filter((i) => i.completed).length;
  const totalCount = checklistItems.length;
  const requiredCount = checklistItems.filter(isRequiredSubTask).length;
  const progressPercent = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  if (isLoading) {
    return <LoadingModal isOpen={isLoading} />;
  }

  return (
    <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-4">
      {/* Thanh tiến độ tổng quan */}
      <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-200">
            Danh sách công việc ({completedCount}/{totalCount} hoàn thành)
          </span>
          {requiredCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-medium">
              <ShieldAlert className="w-3 h-3" />
              {requiredCount} bắt buộc
            </span>
          )}
        </div>
        <div className="w-full bg-slate-700/60 h-2 rounded-full overflow-hidden">
          <div
            className="bg-indigo-500 h-full transition-all duration-300 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Danh sách các mục công việc */}
      <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
        {checklistItems.map((item, index) => {
          const required = isRequiredSubTask(item);
          const allowEditTitle = canEditItemTitle(item);
          const isEditingThis = editingId === item.id;
          const assignerLabel = getAssignerLabel(item);
          const assignedTimeText = formatAssignedTime(item.assignedAt);

          return (
            <div
              key={item.id}
              className={`rounded-xl border transition-colors ${
                required
                  ? "bg-amber-950/15 border-amber-500/35"
                  : "bg-slate-900/40 border-slate-800/80"
              }`}>
              {/* Thanh thông tin truy vết: Bắt buộc + Người giao + Nút sửa tên (nếu được phép) */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2 pb-1 text-[11px] border-b border-slate-800/60">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span className="truncate">{assignerLabel}</span>
                  {assignedTimeText && (
                    <span className="text-slate-500">· {assignedTimeText}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {allowEditTitle && !isEditingThis && (
                    <button
                      type="button"
                      onClick={() => handleStartEditTitle(item)}
                      title={
                        required
                          ? "Board Leader sửa tên mục bắt buộc"
                          : "Sửa tên công việc con"
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-medium transition-colors">
                      <Pencil className="w-2.5 h-2.5" />
                      <span>Sửa tên</span>
                    </button>
                  )}

                  {required ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold text-[10px]">
                      <ShieldAlert className="w-3 h-3" />
                      Bắt buộc
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px]">
                      Tùy chọn
                    </span>
                  )}
                </div>
              </div>

              {/* Form sửa tên nhanh khi đang bật chế độ sửa */}
              {isEditingThis && (
                <div className="flex items-center gap-2 px-3 py-2 bg-slate-800/70 border-b border-slate-700/70">
                  <input
                    type="text"
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveTitle(item);
                      } else if (e.key === "Escape") {
                        handleCancelEditTitle();
                      }
                    }}
                    autoFocus
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    disabled={!editingTitle.trim() || updateSubTaskMutation.isPending}
                    onClick={() => handleSaveTitle(item)}
                    title="Lưu tên"
                    className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition-colors">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEditTitle}
                    title="Hủy"
                    className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <TaskChecklistItem
                item={item}
                index={index}
                task={task}
                onToggleComplete={() =>
                  updateSubTaskMutation.mutate({
                    subTaskId: item.id,
                    dto: { completed: !item.completed },
                  })
                }
                onUpdateAssignee={(memberId) =>
                  updateSubTaskMutation.mutate({
                    subTaskId: item.id,
                    dto: { assigneeId: memberId },
                  })
                }
                onSaveDates={(start, due) =>
                  updateSubTaskMutation.mutate({
                    subTaskId: item.id,
                    dto: { startDate: start, dueDate: due },
                  })
                }
                onDelete={() => deleteSubTaskMutation.mutate(item.id)}
              />
            </div>
          );
        })}
      </div>

      {/* Ô thêm mục mới nhanh */}
      <form onSubmit={handleAddChecklist} className="pt-2 shrink-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-400">Thêm mục mới...</span>
          {isBoardLeader && (
            <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={markAsRequired}
                onChange={(e) => setMarkAsRequired(e.target.checked)}
                className="rounded border-amber-500/50 bg-slate-800 text-amber-500 focus:ring-0"
              />
              <span>Bắt buộc</span>
            </label>
          )}
        </div>

        <div className="flex items-center gap-2 bg-slate-800/80 border border-slate-700/70 rounded-xl px-3 py-1.5 focus-within:border-indigo-500 transition-colors">
          <input
            type="text"
            value={newChecklistText}
            onChange={(e) => setNewChecklistText(e.target.value)}
            placeholder="Viết tên công việc..."
            className="flex-1 bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newChecklistText.trim() || createSubTaskMutation.isPending}
            className="p-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white transition-all shrink-0">
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
