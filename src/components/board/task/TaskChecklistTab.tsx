"use client";

import React, { useMemo, useState } from "react";
import { Check, Pencil, Plus, UserCheck, X } from "lucide-react";
import { TaskChecklistItem } from "./TaskChecklistItem";
import { SubTaskFilesModal } from "./SubTaskFilesModal";
import {
  useSubTasks,
  useCreateSubTask,
  useUpdateSubTask,
  useDeleteSubTask,
} from "@/hooks/useSubTask";
import { SubTaskItem, SubTaskSource, SubTaskStatus } from "@/services/sub-task.service";
import { useBoardStore } from "@/store/useBoardStore";
import { Task } from "@/types/column";
import { LoadingModal } from "@/components/ui/loading-modal";
import { useBoardPermission } from "../useBoardPermission";
import { useWorkspacePermission } from "@/components/workspace/useWorkspacePermission";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useTaskPermission } from "./useTaskPermission";

export type ChecklistSourceFilter = "ALL" | "TASK_LEADER" | "BOARD_REQUIRED";

interface TaskChecklistTabProps {
  task: Task;
  filterSource?: ChecklistSourceFilter;
}

const isBoardRequiredSubTask = (item: SubTaskItem) =>
  item.source === SubTaskSource.BOARD_REQUIRED;

const isCompletedSubTask = (status?: SubTaskStatus | string | null) =>
  status === SubTaskStatus.PASSED;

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

export function TaskChecklistTab({ task, filterSource = "ALL" }: TaskChecklistTabProps) {
  const boardId = useBoardStore((state) => state.activeBoardId) ?? "";
  const workspaceId = useWorkspaceStore((state) => state.activeWorkspaceId) ?? "";
  const { isOwn: isBoardLeader } = useBoardPermission(boardId);
  const { isOwn: isWorkspaceOwner } = useWorkspacePermission(workspaceId);
  const { isTaskLeader: isTaskLeader } = useTaskPermission(boardId, task.id);
  const isPermission = Boolean(isWorkspaceOwner || isBoardLeader);

  const [newChecklistText, setNewChecklistText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [activeFileSubTaskId, setActiveFileSubTaskId] = useState<string | null>(null);

  const { data: allSubTasks = [], isLoading } = useSubTasks(task.id);

  const createSubTaskMutation = useCreateSubTask(task.id, { boardId });
  const updateSubTaskMutation = useUpdateSubTask(task.id, { boardId });
  const deleteSubTaskMutation = useDeleteSubTask(task.id, { boardId });

  const checklistItems = useMemo(() => {
    if (filterSource === "BOARD_REQUIRED") {
      return allSubTasks.filter(isBoardRequiredSubTask);
    }
    if (filterSource === "TASK_LEADER") {
      return allSubTasks.filter((item) => !isBoardRequiredSubTask(item));
    }
    return allSubTasks;
  }, [allSubTasks, filterSource]);

  const activeFileSubTask =
    allSubTasks.find((item) => item.id === activeFileSubTaskId) ?? null;

  const canEditItemTitle = (item: SubTaskItem) => {
    if (isBoardRequiredSubTask(item)) {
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

    const targetSource =
      filterSource === "BOARD_REQUIRED"
        ? SubTaskSource.BOARD_REQUIRED
        : SubTaskSource.TASK_LEADER;

    createSubTaskMutation.mutate(
      {
        taskId: task.id,
        title: newChecklistText.trim(),
        status: SubTaskStatus.PENDING,
        source: targetSource,
      },
      {
        onSuccess: () => {
          setNewChecklistText("");
        },
      },
    );
  };

  const completedCount = checklistItems.filter((i) =>
    isCompletedSubTask(i.status),
  ).length;
  const totalCount = checklistItems.length;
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
            {filterSource === "BOARD_REQUIRED"
              ? `SubTask Board giao (${completedCount}/${totalCount} đạt)`
              : `Danh sách công việc (${completedCount}/${totalCount} hoàn thành)`}
          </span>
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
        {checklistItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-800">
            {filterSource === "BOARD_REQUIRED"
              ? "Chưa có sub-task nào do Board giao cho task này."
              : "Chưa có mục công việc nào."}
          </div>
        ) : (
          checklistItems.map((item, index) => {
            const isBoardRequired = isBoardRequiredSubTask(item);
            const allowEditTitle = canEditItemTitle(item);
            const isEditingThis = editingId === item.id;
            const assignerLabel = getAssignerLabel(item);
            const assignedTimeText = formatAssignedTime(item.assignedAt);
            const fileCount = item.files?.length ?? 0;

            return (
              <div
                key={item.id}
                className="rounded-xl border transition-colors bg-slate-900/40 border-slate-800/80">
                {/* Thanh thông tin truy vết */}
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
                          isBoardRequired
                            ? "Board Leader sửa tên mục từ Board"
                            : "Sửa tên công việc con"
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-medium transition-colors">
                        <Pencil className="w-2.5 h-2.5" />
                        <span>Sửa tên</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Form sửa tên nhanh */}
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

                {/* Nội dung chính của từng sub-task */}
                <TaskChecklistItem
                  filter={filterSource}
                  item={item}
                  index={index}
                  task={task}
                  fileCount={fileCount}
                  onOpenFiles={() => setActiveFileSubTaskId(item.id)}
                  onRequestReview={(nextStatus) =>
                    updateSubTaskMutation.mutate({
                      subTaskId: item.id,
                      dto: { status: nextStatus },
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
          })
        )}
      </div>

      {/* Ô thêm mục mới nhanh */}
      {((isBoardLeader && filterSource === "BOARD_REQUIRED") ||
        (isTaskLeader && filterSource === "TASK_LEADER")) && (
        <form onSubmit={handleAddChecklist} className="pt-2 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-400">
              {filterSource === "BOARD_REQUIRED"
                ? "Thêm SubTask từ Board..."
                : "Thêm mục mới..."}
            </span>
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
      )}

      {/* Modal quản lý danh sách file của SubTask */}
      <SubTaskFilesModal
        subTask={activeFileSubTask}
        taskId={task.id}
        boardId={boardId}
        onClose={() => setActiveFileSubTaskId(null)}
      />
    </div>
  );
}
