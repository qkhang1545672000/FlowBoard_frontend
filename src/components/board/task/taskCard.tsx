/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useRef, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Task } from "@/types/column";
import { Clock, Lock, MoreVertical, Edit3, Trash2, UserPlus } from "lucide-react";
import { TaskPriority } from "@/types";
import { useBoardPermission } from "../useBoardPermission";
import { useBoardStore } from "@/store/useBoardStore";
import { LockedUser } from "@/hooks/useBoardSocket";
import { TaskDetailModal } from "./TaskDetailModal";
import { AssignTaskModal } from "./AssignTaskModal";
import { useDeleteTask, useUpdateTask } from "@/hooks/useTask";
import { useSafeUser } from "@/hooks/useSafeUser";
import GroupChatAvatar from "../../ui/GroupChatAvatar";
import { useTaskPermission } from "./useTaskPermission";
import { TaskPriorityDropdown } from "./TaskPriorityDropdown";
import { TaskDateRangePopover } from "./TaskDateRangePopover";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useWorkspacePermission } from "../../workspace/useWorkspacePermission";
import { formatDateRangeDisplay } from "@/lib/took";
import { DeleteConfirmModal } from "../../ui/DeleteConfirmModal";
import { LoadingModal } from "@/components/ui/loading-modal";
import { TaskTooltipTitle } from "@/components/ui/TaskTooltipTitle";
import { useBoardDetail } from "@/hooks/useBoard";

interface Props {
  task: Task;
  isOverlay?: boolean;
  lockedBy?: LockedUser;
  onDeleteTask?: (taskId: string) => void;
  onUpdatePriority?: (taskId: string, priority: TaskPriority) => void;
  onUpdateDueDate?: (taskId: string, date: string) => void;
}

const priorityColorMap = {
  [TaskPriority.URGENT]: "bg-red-500 shadow-sm shadow-red-500/50",
  [TaskPriority.HIGH]: "bg-orange-500 shadow-sm shadow-orange-500/50",
  [TaskPriority.MEDIUM]: "bg-amber-500 shadow-sm shadow-amber-500/50",
  [TaskPriority.LOW]: "bg-slate-600",
};

// 🟢 Custom hook tính toán tiến độ và thời gian thực từng giây
function useRealtimeProgress(task: Task) {
  const [progress, setProgress] = useState<number>(() => {
    if (task.isCompleted) return 100;
    if (!task.startDate || !task.dueDate) return Math.round(task.progress ?? 0);
    const start = new Date(task.startDate).getTime();
    const end = new Date(task.dueDate).getTime();
    const now = Date.now();
    if (start >= end) return 100;
    if (now <= start) return 0;
    if (now >= end) return 100;
    return Math.min(Math.max(((now - start) / (end - start)) * 100, 0), 100);
  });

  const [timeRemaining, setTimeRemaining] = useState<string>(task.timeRemaining || "");

  useEffect(() => {
    if (task.isCompleted || !task.startDate || !task.dueDate) {
      setProgress(task.isCompleted ? 100 : Math.round(task.progress ?? 0));
      setTimeRemaining(task.timeRemaining || "");
      return;
    }

    const start = new Date(task.startDate).getTime();
    const end = new Date(task.dueDate).getTime();

    const calculate = () => {
      const now = Date.now();

      if (start >= end || now >= end) {
        setProgress(100);
        setTimeRemaining("Đã quá hạn");
        return;
      }

      if (now <= start) {
        setProgress(0);
        const diffToStart = start - now;
        const days = Math.floor(diffToStart / (1000 * 60 * 60 * 24));
        const hours = Math.floor(
          (diffToStart % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
        );
        const mins = Math.floor((diffToStart % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diffToStart % (1000 * 60)) / 1000);

        if (days > 0) {
          setTimeRemaining(`Bắt đầu sau ${days} ngày`);
        } else if (hours > 0) {
          setTimeRemaining(`Bắt đầu sau ${hours}h ${mins}p`);
        } else {
          setTimeRemaining(`Bắt đầu sau ${mins}p ${secs}s`);
        }
        return;
      }

      const total = end - start;
      const current = now - start;
      setProgress(Math.min(Math.max((current / total) * 100, 0), 100));

      const diff = end - now;
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeRemaining(`Còn ${days} ngày`);
      } else if (hours > 0) {
        setTimeRemaining(`Còn ${hours}h ${mins}p`);
      } else {
        setTimeRemaining(`Còn ${mins}p ${secs}s`);
      }
    };

    calculate();
    const interval = setInterval(calculate, 1000);
    return () => clearInterval(interval);
  }, [task.startDate, task.dueDate, task.isCompleted, task.progress, task.timeRemaining]);

  const isOverdue =
    (task.startDate &&
      task.dueDate &&
      new Date(task.startDate).getTime() >= new Date(task.dueDate).getTime()) ||
    (task.dueDate && Date.now() >= new Date(task.dueDate).getTime());

  return {
    progress: task.isCompleted ? 100 : Math.round(progress),
    timeRemaining,
    isOverdue,
  };
}

export function TaskCard({ task, isOverlay, lockedBy, onUpdatePriority }: Props) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);
  const [isPriorityOpen, setIsPriorityOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { data: boardDetail } = useBoardDetail();

  // 🟢 State cho tính năng Sửa tên trực tiếp
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(task.title);
  const inputRef = useRef<HTMLInputElement>(null);

  const enterTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const leaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const boardId = useBoardStore((state) => state.activeBoardId) ?? "";
  const workspapceId = useWorkspaceStore((state) => state.activeWorkspaceId) ?? "";
  const { isOwn } = useBoardPermission(boardId);
  const { isOwn: isOwnWorkspace } = useWorkspacePermission(workspapceId);

  const user = useSafeUser();
  const { isTaskLeader } = useTaskPermission(boardId, task.id);

  const { mutate: deleteTask, isPending: isPedingDeleteTask } = useDeleteTask(boardId);
  const { mutate: updateTask } = useUpdateTask(boardId);

  const isLockedByOther = Boolean(lockedBy && lockedBy.id !== user?.id);
  const isAssignee = isTaskLeader || user?.role === "ADMIN" || isOwn || isOwnWorkspace;
  const canDrag = isAssignee && !isLockedByOther;

  const memberTask = (task.members || []).map((t) => t.user);
  const currentUserId = typeof user === "string" ? user : user?.id;

  const isInTask = Boolean(
    currentUserId &&
    (task.members ?? []).some((m) => (m.userId ?? m.user?.id) === currentUserId),
  );

  const { progress: progressValue, timeRemaining, isOverdue } = useRealtimeProgress(task);

  // Focus vào input khi bật chế độ edit
  useEffect(() => {
    if (isEditingTitle && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingTitle]);

  useEffect(() => {
    setTitleValue(task.title);
  }, [task.title]);

  const handleSaveTitle = () => {
    if (!titleValue.trim() || titleValue === task.title) {
      setTitleValue(task.title);
      setIsEditingTitle(false);
      return;
    }

    updateTask({
      taskId: task.id,
      title: titleValue.trim(),
    });
    setIsEditingTitle(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isPriorityOpen) {
      if (cardRef.current) {
        if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
        leaveTimeoutRef.current = setTimeout(() => {
          setIsHovered(false);
        }, 150);
      }
    }
  }, [isPriorityOpen]);

  useEffect(() => {
    return () => {
      if (enterTimeoutRef.current) clearTimeout(enterTimeoutRef.current);
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    };
  }, []);

  const { setNodeRef, attributes, listeners, transform, transition, isDragging } =
    useSortable({
      id: task.id,
      data: {
        type: "TASK",
        task,
      },
      disabled: !canDrag || isEditingTitle,
    });

  const combinedRef = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    cardRef.current = node;
  };

  const style = {
    transition,
    transform: CSS.Translate.toString(transform),
  };

  const isExpanded =
    isHovered ||
    isMenuOpen ||
    isModalOpen ||
    isAssignModalOpen ||
    isDatePopoverOpen ||
    isPriorityOpen ||
    isEditingTitle;

  const handleMouseEnter = () => {
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
      leaveTimeoutRef.current = null;
    }

    if (!enterTimeoutRef.current && !isHovered) {
      enterTimeoutRef.current = setTimeout(() => {
        setIsHovered(true);
        enterTimeoutRef.current = null;
      }, 200);
    }
  };

  const handleMouseLeave = () => {
    if (enterTimeoutRef.current) {
      clearTimeout(enterTimeoutRef.current);
      enterTimeoutRef.current = null;
    }

    leaveTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
      leaveTimeoutRef.current = null;
    }, 200);
  };

  if (isPedingDeleteTask) {
    return (
      <LoadingModal
        isOpen={isPedingDeleteTask}
        message="Xin chờ trong giây lát"
        blurBackground={true}
      />
    );
  }

  const renderMemberTrigger = () => {
    if (task.members && task.members.length > 0) {
      return <GroupChatAvatar participants={memberTask} type="chat" maxVisible={3} />;
    }

    return (
      <button
        type="button"
        aria-label="Thêm thành viên vào task"
        className="w-6 h-6 rounded-full border border-dashed border-slate-500 hover:border-cyan-400 bg-slate-900/80 hover:bg-cyan-500/15 text-slate-400 hover:text-cyan-300 flex items-center justify-center transition-colors">
        <UserPlus className="w-3.5 h-3.5" />
      </button>
    );
  };

  return (
    <>
      <div
        ref={combinedRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={() => {
          if (!isEditingTitle) setIsModalOpen(true);
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`relative bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 p-3 rounded-xl shadow-md transition-all space-y-2 ${
          canDrag ? "cursor-grab active:cursor-grabbing" : "cursor-not-allowed"
        } ${isDragging ? "opacity-30 border-dashed border-indigo-500" : ""} ${
          isOverlay ? "ring-2 ring-indigo-500 shadow-2xl scale-105 bg-slate-800" : ""
        } ${
          isLockedByOther
            ? "opacity-60 border-amber-500/50 bg-slate-800/50 select-none"
            : ""
        }`}>
        {/* Lock indicator */}
        {isLockedByOther && (
          <div className="absolute -top-2.5 -right-2 bg-amber-500 text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg flex items-center gap-1 z-20 animate-pulse">
            <Lock className="w-3 h-3" />
            <span>{lockedBy?.displayName || "Đang bị giữ"}</span>
          </div>
        )}

        {/* ─── 1. MẶC ĐỊNH (RÚT GỌN) ─── */}
        {!isExpanded && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div
                  className={`w-6 h-2 rounded-sm shrink-0 ${priorityColorMap[task.priority] || "bg-slate-600"}`}
                  title={`Priority: ${task.priority}`}
                />
                <h4 className="text-xs font-medium text-slate-100 truncate line-clamp-5 max-w-[100px]">
                  {task.title}
                </h4>
                <div className="flex justify-between items-center text-[10px] text-slate-400">
                  ({task.isCompleted ? "Hoàn thành" : timeRemaining})
                </div>
                {isInTask &&
                  (isTaskLeader ? (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                      Leader
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shrink-0">
                      Bạn
                    </span>
                  ))}
              </div>
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setIsAssignModalOpen(true);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                title="Thêm / phân công thành viên"
                className="cursor-pointer transition-transform hover:scale-105 shrink-0">
                {renderMemberTrigger()}
              </div>
            </div>

            <div className="w-full bg-slate-700/50 h-1.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  task.isCompleted
                    ? "bg-emerald-500 shadow-sm shadow-emerald-500/50"
                    : isOverdue
                      ? "bg-red-600 shadow-sm shadow-red-500/50"
                      : progressValue >= 70
                        ? "bg-red-600 shadow-sm shadow-red-500/50"
                        : progressValue >= 50
                          ? "bg-amber-500"
                          : progressValue >= 30
                            ? "bg-amber-500"
                            : "bg-sky-500"
                }`}
                style={{ width: `${Math.max(progressValue, 4)}%` }}
              />
            </div>
          </>
        )}

        {/* ─── 2. KHI MỞ RỘNG ─── */}
        {isExpanded && (
          <div className="space-y-2">
            <div ref={menuRef} className="absolute top-2 right-2 z-20">
              {isInTask &&
                (isTaskLeader ? (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                    Leader
                  </span>
                ) : (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shrink-0">
                    Bạn
                  </span>
                ))}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen((prev) => !prev);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                className="p-1 hover:bg-slate-700/80 text-slate-400 hover:text-slate-200 rounded-lg transition-colors">
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
              {isMenuOpen && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute right-0 mt-1 w-32 bg-slate-900 border border-slate-700 rounded-xl shadow-xl py-1 z-30 text-xs max-h-48 overflow-y-auto">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsMenuOpen(false);
                      setIsEditingTitle(true);
                    }}
                    className="w-full text-left px-3 py-1.5 text-slate-200 hover:bg-slate-800 flex items-center gap-2">
                    <Edit3 className="w-3 h-3 text-indigo-400" />
                    <span>Sửa tên</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsMenuOpen(false);
                      setIsDeleteConfirmOpen(true);
                    }}
                    className="w-full text-left px-3 py-1.5 text-red-400 hover:bg-red-500/10 flex items-center gap-2">
                    <Trash2 className="w-3 h-3" />
                    <span>Xóa task</span>
                  </button>
                </div>
              )}
            </div>
            {task.labels && task.labels.length > 0 && (
              <div className="flex gap-1.5 flex-wrap pr-6">
                {task.labels.map((label) => (
                  <span
                    key={label.id}
                    className="h-1.5 w-6 rounded-full block"
                    style={{ backgroundColor: label.color || "#8b5cf6" }}
                    title={label.name}
                  />
                ))}
              </div>
            )}
            {/* 🟢 Inline Edit cho tiêu đề Task khi bấm Sửa tên */}
            {isEditingTitle ? (
              <div
                className="flex items-center gap-1 pr-6"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}>
                <input
                  ref={inputRef}
                  type="text"
                  value={titleValue}
                  onChange={(e) => setTitleValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveTitle();
                    if (e.key === "Escape") {
                      setTitleValue(task.title);
                      setIsEditingTitle(false);
                    }
                  }}
                  onBlur={handleSaveTitle}
                  className="w-full bg-slate-900 border border-indigo-500 rounded px-1.5 py-1 text-xs text-slate-100 outline-none"
                />
              </div>
            ) : (
              <h4 className="text-xs font-medium text-slate-100  pr-6">
                <TaskTooltipTitle title={task.title} className="max-w-[200px]" />
              </h4>
            )}
            <div className="space-y-1 pt-1">
              <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span>Tiến độ ({task.isCompleted ? "Hoàn thành" : timeRemaining})</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-300">{progressValue}%</span>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="flex items-center">
                    <TaskDateRangePopover
                      parentStartDate={boardDetail?.startDate}
                      parentDueDate={boardDetail?.dueDate}
                      startDate={task.startDate}
                      dueDate={task.dueDate}
                      isOpen={isDatePopoverOpen}
                      onOpenChange={setIsDatePopoverOpen}
                      onUpdateDates={(newStart, newDue) => {
                        updateTask({
                          taskId: task.id,
                          startDate: newStart,
                          dueDate: newDue,
                        });
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="w-full bg-slate-700/50 h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    task.isCompleted
                      ? "bg-emerald-500 shadow-sm shadow-emerald-500/50"
                      : isOverdue
                        ? "bg-red-600 shadow-sm shadow-red-500/50"
                        : progressValue >= 70
                          ? "bg-red-600 shadow-sm shadow-red-500/50"
                          : progressValue >= 50
                            ? "bg-amber-500"
                            : progressValue >= 30
                              ? "bg-amber-500"
                              : "bg-sky-500"
                  }`}
                  style={{ width: `${Math.max(progressValue, 4)}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-700/40">
              <div className="flex items-center gap-2 relative">
                <TaskPriorityDropdown
                  priority={task.priority}
                  taskId={task.id}
                  isOpen={isPriorityOpen}
                  onOpenChange={setIsPriorityOpen}
                  onUpdatePriority={(newPriority) => {
                    if (onUpdatePriority) {
                      onUpdatePriority(task.id, newPriority);
                    }
                  }}
                />

                {task.dueDate && task.startDate && (
                  <span className="flex items-center gap-1 text-slate-400 text-[10px]">
                    <Clock className="w-3 h-3 text-amber-400" />
                    {formatDateRangeDisplay(task.startDate, task.dueDate)}
                  </span>
                )}
              </div>

              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setIsAssignModalOpen(true);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                title="Thêm / phân công thành viên"
                className="cursor-pointer transition-transform hover:scale-105">
                {renderMemberTrigger()}
              </div>
            </div>
          </div>
        )}
      </div>

      <TaskDetailModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        task={task}
      />

      <AssignTaskModal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        task={task}
        onAssign={(userId) => {
          console.log("Assigned user ID:", userId);
        }}
      />

      <DeleteConfirmModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        onConfirm={() => {
          deleteTask(task.id);
        }}
        title="Xác nhận xóa"
        message="Bạn thực sự muốn xóa task này?"
      />
    </>
  );
}
