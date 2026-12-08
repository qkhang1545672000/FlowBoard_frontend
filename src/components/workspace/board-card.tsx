/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";
import {
  MoreHorizontal,
  Users,
  CheckSquare,
  Edit3,
  History,
  Trash2,
  Clock,
  ClipboardCheck,
} from "lucide-react";

import { BoardOverview } from "@/types/board";
import { useBoardStore } from "@/store/useBoardStore";
import { BoardHistoryModal } from "./BoardHistoryModal";
import { BoardAssignedJobsModal } from "./BoardAssignedJobsModal";
import { DeleteConfirmModal } from "../ui/DeleteConfirmModal";
import { useDeleteBoard, useUpdateBoard } from "@/hooks/useBoard";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { CreateBoardModal } from "./create-board-modal";
import { useWorkspacePermission } from "./useWorkspacePermission";
import { TaskTooltipTitle } from "../ui/TaskTooltipTitle";
import { TaskDateRangePopover } from "../board/task/TaskDateRangePopover";
import { WorkspaceDetailResponse } from "@/types/workSpace";

interface BoardCardProps {
  board: BoardOverview & {
    progress?: number;
    timeRemaining?: string;
    startDate?: string | Date | null;
    dueDate?: string | Date | null;
  };
  workspaceMembers?: any[];
  workspace?: WorkspaceDetailResponse;
}

function toIsoOrNull(value?: string | Date | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function useBoardRealtimeProgress(
  startDate?: string | Date | null,
  dueDate?: string | Date | null,
  fallbackProgress = 0,
  fallbackTimeRemaining = "",
) {
  const hasSchedule = Boolean(startDate && dueDate);

  const computeSnapshot = () => {
    if (!startDate || !dueDate) {
      return {
        progress: Math.min(Math.max(Math.round(fallbackProgress), 0), 100),
        timeRemaining: fallbackTimeRemaining || "Chưa đặt lịch",
        isOverdue: false,
      };
    }

    const start = new Date(startDate).getTime();
    const end = new Date(dueDate).getTime();
    const now = Date.now();

    if (Number.isNaN(start) || Number.isNaN(end)) {
      return {
        progress: Math.min(Math.max(Math.round(fallbackProgress), 0), 100),
        timeRemaining: fallbackTimeRemaining || "Chưa đặt lịch",
        isOverdue: false,
      };
    }

    if (start >= end || now >= end) {
      return {
        progress: 100,
        timeRemaining: "Đã quá hạn",
        isOverdue: true,
      };
    }

    if (now <= start) {
      const diffToStart = start - now;
      const days = Math.floor(diffToStart / (1000 * 60 * 60 * 24));
      const hours = Math.floor(
        (diffToStart % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
      );
      const mins = Math.floor((diffToStart % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diffToStart % (1000 * 60)) / 1000);

      let label = `Bắt đầu sau ${mins}p ${secs}s`;
      if (days > 0) label = `Bắt đầu sau ${days} ngày`;
      else if (hours > 0) label = `Bắt đầu sau ${hours}h ${mins}p`;

      return {
        progress: 0,
        timeRemaining: label,
        isOverdue: false,
      };
    }

    const rawPct = ((now - start) / (end - start)) * 100;
    const clampedPct = Math.min(Math.max(rawPct, 0), 100);
    const diff = end - now;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secs = Math.floor((diff % (1000 * 60)) / 1000);

    let label = `Còn ${mins}p ${secs}s`;
    if (days > 0) label = `Còn ${days} ngày`;
    else if (hours > 0) label = `Còn ${hours}h ${mins}p`;

    return {
      progress: Math.round(clampedPct),
      timeRemaining: label,
      isOverdue: false,
    };
  };

  const [snapshot, setSnapshot] = useState(computeSnapshot);

  useEffect(() => {
    setSnapshot(computeSnapshot());
    if (!startDate || !dueDate) return;

    const interval = setInterval(() => {
      setSnapshot(computeSnapshot());
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, dueDate, fallbackProgress, fallbackTimeRemaining]);

  return {
    hasSchedule,
    progress: snapshot.progress,
    timeRemaining: snapshot.timeRemaining,
    isOverdue: snapshot.isOverdue,
  };
}

function getBoardProgressStyle(
  progress: number,
  hasDueDate: boolean,
  isOverdue: boolean,
) {
  if (!hasDueDate) {
    return {
      bar: "bg-slate-500",
      text: "text-slate-400",
    };
  }
  if (isOverdue || progress >= 100) {
    return {
      bar: "bg-red-500",
      text: "text-red-400",
    };
  }
  if (progress >= 80) {
    return {
      bar: "bg-amber-500",
      text: "text-amber-400",
    };
  }
  if (progress >= 40) {
    return {
      bar: "bg-indigo-500",
      text: "text-indigo-400",
    };
  }
  return {
    bar: "bg-emerald-500",
    text: "text-emerald-400",
  };
}

export function BoardCard({
  board,
  workspaceMembers = [],
  workspace,
}: BoardCardProps) {
  const setActiveBoard = useBoardStore((state) => state.setActiveBoard);
  const activeWorkspaceId =
    useWorkspaceStore((state) => state.activeWorkspaceId) ?? "";
  const storeWorkspace = useWorkspaceStore(
    (state: any) => state.activeWorkspace ?? null,
  );

  const { mutate: deleteBoard } = useDeleteBoard(activeWorkspaceId);
  const { mutate: updateBoardMutation } = useUpdateBoard(activeWorkspaceId);
  const { isOwn: isPermissionW } = useWorkspacePermission(activeWorkspaceId);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isAssignedJobsModalOpen, setIsAssignedJobsModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleOpenAssignedJobs = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen(false);
    setIsAssignedJobsModalOpen(true);
  };

  const handleEditBoard = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen(false);
    setIsEditModalOpen(true);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen(false);
    setIsDeleteConfirmOpen(true);
  };

  const handleOpenHistory = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen(false);
    setIsHistoryModalOpen(true);
  };

  const parentStartDate = toIsoOrNull(
    workspace?.startDate ?? storeWorkspace?.startDate ?? null,
  );
  const parentDueDate = toIsoOrNull(
    workspace?.dueDate ?? storeWorkspace?.dueDate ?? null,
  );

  const {
    hasSchedule,
    progress: progressValue,
    timeRemaining,
    isOverdue,
  } = useBoardRealtimeProgress(
    board.startDate,
    board.dueDate,
    board.progress ?? 0,
    board.timeRemaining || "",
  );

  const progressStyle = getBoardProgressStyle(
    progressValue,
    hasSchedule,
    isOverdue,
  );

  return (
    <>
      <div className="group relative bg-slate-800/40 hover:bg-slate-800/80 border border-slate-700/50 rounded-2xl p-4 transition-all duration-200 hover:shadow-xl hover:border-slate-600 flex flex-col justify-between min-h-48 backdrop-blur-sm">
        {/* Link chính bao phủ nội dung card */}
        <Link
          href={`/b/${board.slug}`}
          onClick={() => setActiveBoard({ id: board.id, slug: board.slug })}
          className="flex-1 flex flex-col justify-between cursor-pointer"
        >
          {/* Header: Title */}
          <div>
            <div className="flex justify-between items-start mb-2 pr-14">
              <TaskTooltipTitle
                title={
                  <h3 className="text-base font-bold text-slate-100 group-hover:text-indigo-400 transition-colors line-clamp-1">
                    {board.title}
                  </h3>
                }
                className="max-w-full"
              />
            </div>

            {/* Thanh tiến độ thời gian của Board */}
            <div className="mt-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={`flex items-center gap-1 truncate ${progressStyle.text}`}
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  {timeRemaining}
                </span>
                <span className="text-slate-400 font-medium shrink-0 ml-2">
                  {hasSchedule ? `${progressValue}%` : "--"}
                </span>
              </div>
              <div className="w-full bg-slate-700/60 h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${progressStyle.bar}`}
                  style={{ width: `${hasSchedule ? progressValue : 0}%` }}
                />
              </div>
            </div>
          </div>

          {/* Footer: Metadata */}
          <div className="border-t border-slate-700/30 pt-2.5 mt-3 flex items-center justify-between text-[11px] text-slate-400">
            <div className="flex items-center gap-2.5">
              <span className="flex items-center gap-1">
                <CheckSquare className="w-3 h-3 text-indigo-400" />
                {board.tasksCount || 0}
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3 text-emerald-400" />
                {board.membersCount || 1}
              </span>
            </div>

            <span className="truncate max-w-[110px]">
              {board.updatedAt
                ? formatDistanceToNow(new Date(board.updatedAt), {
                    addSuffix: true,
                    locale: vi,
                  })
                : "gần đây"}
            </span>
          </div>
        </Link>

        {/* Cụm nút hành động ở góc trên bên phải (ngoài <Link> để tránh xung đột click) */}
        <div className="absolute top-4 right-4 flex items-center gap-1 z-30">
          {isPermissionW && (
            <TaskDateRangePopover
              startDate={toIsoOrNull(board.startDate)}
              dueDate={toIsoOrNull(board.dueDate)}
              parentStartDate={parentStartDate}
              parentDueDate={parentDueDate}
              isOpen={isDatePopoverOpen}
              onOpenChange={setIsDatePopoverOpen}
              onUpdateDates={(newStart, newDue) => {
                updateBoardMutation({
                  id: board.id,
                  dto: {
                    workspaceId: workspace?.id,
                    startDate: newStart,
                    dueDate: newDue,
                  },
                });
              }}
            />
          )}

          {/* Nút 3 chấm & Sub Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsMenuOpen((prev) => !prev);
              }}
              className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-700/50 transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {/* Submenu Dropdown */}
            {isMenuOpen && (
              <div className="absolute right-0 top-7 w-40 bg-slate-800 border border-slate-700 rounded-xl shadow-xl py-1 z-50 text-xs text-slate-300 backdrop-blur-md animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={handleOpenAssignedJobs}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-700/60 hover:text-white transition-colors text-left"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Công việc giao</span>
                </button>

                {isPermissionW && (
                  <button
                    type="button"
                    onClick={handleEditBoard}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-700/60 hover:text-white transition-colors text-left"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    Chỉnh sửa
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenHistory}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-700/60 hover:text-white transition-colors text-left"
                >
                  <History className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  Lịch sử
                </button>

                {isPermissionW && (
                  <button
                    type="button"
                    onClick={handleDeleteClick}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors text-left rounded-md"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    Xóa
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Công việc giao */}
      <BoardAssignedJobsModal
        board={board}
        isOpen={isAssignedJobsModalOpen}
        onClose={() => setIsAssignedJobsModalOpen(false)}
        boardId={board.id}
        boardTitle={board.title}
        canManage={Boolean(isPermissionW)}
      />

      {/* Modal Lịch sử hoạt động */}
      <BoardHistoryModal
        boardId={board.id}
        boardTitle={board.title}
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
      />

      {/* Modal Xác nhận xóa Bảng */}
      <DeleteConfirmModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        onConfirm={() => {
          deleteBoard(board.id);
        }}
        title="Xác nhận xóa bảng"
        message={`Bạn thực sự muốn xóa bảng "${board.title}"?`}
      />

      {/* Modal Chỉnh sửa Board (Tái sử dụng CreateBoardModal) */}
      <CreateBoardModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        workspaceMembers={workspaceMembers}
        boardToEdit={board}
      />
    </>
  );
}
