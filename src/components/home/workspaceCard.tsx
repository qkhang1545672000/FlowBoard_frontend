/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Folder, MoreHorizontal, Pencil, Trash2, X, Loader2, Clock } from "lucide-react";
import GroupChatAvatar from "../ui/GroupChatAvatar";
import { WorkspaceResponse } from "@/types/workSpace";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { createPortal } from "react-dom";
import {
  useDeleteWorkspace,
  useInviteMemberW,
  useUpdateWorkspace,
} from "@/hooks/useWorkSpace";
import InviteMemberModal from "./InviteMemberModal";
import WorkspaceNotificationPopover from "./WorkspaceNotificationPopover";
import { TaskTooltipTitle } from "../ui/TaskTooltipTitle";
import { TaskDateRangePopover } from "../board/task/TaskDateRangePopover";
import { formatDateRangeDisplay } from "@/lib/took";

interface Props {
  ws: WorkspaceResponse & {
    isCompleted?: boolean;
    progress?: number;
    timeRemaining?: string;
  };
  onDelete?: (id: string) => Promise<void> | void;
  onRename?: (id: string) => void;
  onInviteMember?: (workspaceId: string, email: string) => Promise<void> | void;
  onUpdateDates?: (
    workspaceId: string,
    startDate: string | null,
    dueDate: string | null,
  ) => void;
}

// Hook tính toán tiến độ và thời gian đếm ngược thực từng giây (tương tự TaskCard)
function useRealtimeWorkspaceProgress(ws: Props["ws"]) {
  const [progress, setProgress] = useState<number>(() => {
    if (ws.isCompleted) return 100;
    if (!ws.startDate || !ws.dueDate) return Math.round(ws.progress ?? 0);
    const start = new Date(ws.startDate).getTime();
    const end = new Date(ws.dueDate).getTime();
    const now = Date.now();
    if (isNaN(start) || isNaN(end) || start >= end) return 100;
    if (now <= start) return 0;
    if (now >= end) return 100;
    return Math.min(Math.max(((now - start) / (end - start)) * 100, 0), 100);
  });

  const [timeRemaining, setTimeRemaining] = useState<string>(ws.timeRemaining || "");

  useEffect(() => {
    if (ws.isCompleted || !ws.startDate || !ws.dueDate) {
      setProgress(ws.isCompleted ? 100 : Math.round(ws.progress ?? 0));
      setTimeRemaining(ws.timeRemaining || "");
      return;
    }

    const start = new Date(ws.startDate).getTime();
    const end = new Date(ws.dueDate).getTime();

    const calculate = () => {
      const now = Date.now();

      if (isNaN(start) || isNaN(end) || start >= end || now >= end) {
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
  }, [ws.startDate, ws.dueDate, ws.isCompleted, ws.progress, ws.timeRemaining]);

  const isOverdue = Boolean(
    !ws.isCompleted &&
    ((ws.startDate &&
      ws.dueDate &&
      new Date(ws.startDate).getTime() >= new Date(ws.dueDate).getTime()) ||
      (ws.dueDate && Date.now() >= new Date(ws.dueDate).getTime())),
  );

  const hasSchedule = Boolean(ws.startDate && ws.dueDate);

  return {
    progress: ws.isCompleted ? 100 : Math.round(progress),
    timeRemaining,
    isOverdue,
    hasSchedule,
  };
}

const WorkspaceCard = ({
  ws,
  onDelete,
  onRename,
  onInviteMember,
  onUpdateDates,
}: Props) => {
  const setActiveWorkspace = useWorkspaceStore((state) => state.setActiveWorkspace);
  const { mutateAsync: InviteMemberMutation } = useInviteMemberW();
  const { mutateAsync: deleteWorkspaceMutation, isPending: isDeleteAPI } =
    useDeleteWorkspace();
  const { mutateAsync: updateWorkspaceMutation } = useUpdateWorkspace();
  const clearWorkspace = useWorkspaceStore((state) => state.clearActiveWorkspace);

  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);

  const popoverCoordsRef = useRef({ top: 0, right: 0, isAbove: false });
  const [isDeleting, setIsDeleting] = useState(false);
  const [mounted, setMounted] = useState(false);

  const {
    progress: progressValue,
    timeRemaining,
    isOverdue,
    hasSchedule,
  } = useRealtimeWorkspaceProgress(ws);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleDeleteConfirm = async () => {
    try {
      setIsDeleting(true);
      clearWorkspace();
      await deleteWorkspaceMutation(ws.id);

      localStorage.removeItem("active-workspace-storage");
      setShowDeleteModal(false);
      if (onDelete) await onDelete(ws.id);
    } catch (error) {
      console.error("Lỗi khi xóa workspace:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleInviteConfirm = async (email: string) => {
    if (onInviteMember) {
      await onInviteMember(ws.id, email);
    } else {
      await InviteMemberMutation({ workspaceId: ws.id, email });
    }
  };

  const handleDatesChange = (newStart: string | null, newDue: string | null) => {
    if (onUpdateDates) {
      onUpdateDates(ws.id, newStart, newDue);
      return;
    }
    updateWorkspaceMutation({
      workspaceId: ws.id,
      payload: {
        startDate: newStart,
        dueDate: newDue,
      },
    });
  };

  const progressBarColor = ws.isCompleted
    ? "bg-emerald-500 shadow-sm shadow-emerald-500/50"
    : !hasSchedule
      ? "bg-slate-600"
      : isOverdue || progressValue >= 70
        ? "bg-red-600 shadow-sm shadow-red-500/50"
        : progressValue >= 30
          ? "bg-amber-500"
          : "bg-sky-500";

  return (
    <>
      <div className="relative group bg-slate-900/80 hover:bg-slate-800/90 border border-indigo-500/50 hover:border-indigo-500/60 p-4 rounded-2xl transition-all shadow-lg flex flex-col justify-between space-y-3 backdrop-blur-md">
        {/* Link bao phủ toàn bộ card */}
        <Link
          href={`/w/${ws.slug}`}
          onClick={() => setActiveWorkspace({ id: ws.id, slug: ws.slug })}
          aria-label={`Mở workspace ${ws.name}`}
          className="absolute inset-0 z-10 rounded-2xl"
        />

        {/* 1. Header: Thông tin Workspace + Popover lịch + Menu 3 chấm */}
        <div className="flex items-start justify-between gap-2 relative z-20 pointer-events-none">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="p-2 bg-slate-800/80 rounded-xl border border-slate-700/50 shrink-0">
              <Folder className="w-5 h-5 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <TaskTooltipTitle
                title={
                  <h3 className="text-sm font-semibold text-slate-100 group-hover:text-indigo-400 transition-colors truncate">
                    {ws.name}
                  </h3>
                }
                className="max-w-[120px]"
              />
              <p className="text-[11px] text-slate-400">{ws.boardsCount} boards</p>
            </div>
          </div>

          {/* Nằm trên lớp Link để bấm chọn lịch / menu không bị điều hướng */}
          <div className="flex items-center gap-1 shrink-0 pointer-events-auto">
            <div
              onClick={(e) => {
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              className="flex items-center">
              <TaskDateRangePopover
                startDate={
                  ws.startDate
                    ? typeof ws.startDate === "string"
                      ? ws.startDate
                      : ws.startDate.toISOString()
                    : null
                }
                dueDate={
                  ws.dueDate
                    ? typeof ws.dueDate === "string"
                      ? ws.dueDate
                      : ws.dueDate.toISOString()
                    : null
                }
                isOpen={isDatePopoverOpen}
                onOpenChange={setIsDatePopoverOpen}
                onUpdateDates={handleDatesChange}
              />
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu((prev) => !prev);
              }}
              className="text-slate-500 hover:text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-slate-800">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. Thanh tiến độ chạy thời gian thực */}
        <div className="space-y-1 relative z-10 pointer-events-none">
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span className="truncate">
              Tiến độ (
              {ws.isCompleted
                ? "Hoàn thành"
                : hasSchedule
                  ? timeRemaining || "Đang chạy"
                  : "Chưa đặt lịch"}
              )
            </span>
            <span className="font-semibold text-slate-300 shrink-0 ml-2">
              {hasSchedule || ws.isCompleted ? `${progressValue}%` : "0%"}
            </span>
          </div>

          <div className="w-full bg-slate-700/50 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
              style={{
                width: `${
                  hasSchedule || ws.isCompleted ? Math.max(progressValue, 4) : 0
                }%`,
              }}
            />
          </div>

          {ws.startDate && ws.dueDate && (
            <div className="flex items-center gap-1 text-[10px] text-slate-400 pt-0.5">
              <Clock className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="truncate">
                {formatDateRangeDisplay(ws.startDate, ws.dueDate)}
              </span>
            </div>
          )}
        </div>

        {/* 3. Footer: Thành viên & Thời gian */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/60 pt-2.5 relative z-20 pointer-events-none">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowInviteModal(true);
            }}
            className="flex items-center -space-x-1.5 cursor-pointer hover:opacity-80 transition-opacity pointer-events-auto"
            title="Mời thành viên mới">
            <GroupChatAvatar participants={ws.members} type="sidebar" maxVisible={3} />
          </button>
          <span className="group-hover:text-slate-300 transition-colors">
            2 hours ago
          </span>
        </div>

        {showMenu && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(false);
              }}
            />
            <div className="absolute right-3 top-12 z-30 w-36 bg-slate-800 border border-slate-700 rounded-xl shadow-xl py-1 text-xs animate-in fade-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMenu(false);
                  if (onRename) onRename(ws.id);
                }}
                className="w-full px-3 py-2 text-left text-slate-200 hover:bg-slate-700/60 flex items-center gap-2 transition-colors">
                <Pencil className="w-3.5 h-3.5 text-indigo-400" />
                Đổi tên
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMenu(false);
                  setShowDeleteModal(true);
                }}
                className="w-full px-3 py-2 text-left text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors">
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                Xóa
              </button>
            </div>
          </>
        )}
      </div>

      {mounted && (
        <WorkspaceNotificationPopover
          isOpen={showNotificationModal}
          onClose={() => setShowNotificationModal(false)}
          coords={popoverCoordsRef.current}
          workspaceName={ws.name}
        />
      )}

      {mounted && (
        <InviteMemberModal
          isOpen={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          workspaceName={ws.name}
          onInvite={handleInviteConfirm}
        />
      )}

      {showDeleteModal &&
        mounted &&
        createPortal(
          <div
            onClick={() => setShowDeleteModal(false)}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-base font-semibold text-slate-100">Xác nhận xóa</h3>
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="text-slate-400 hover:text-slate-200">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-sm text-slate-300">
                Bạn có muốn xóa workspace{" "}
                <strong className="text-slate-100 font-semibold">{ws.name}</strong> không?
              </p>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={isDeleting || isDeleteAPI}
                  className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors">
                  No (Hủy)
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting || isDeleteAPI}
                  className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-xl flex items-center gap-2 transition-colors">
                  {(isDeleting || isDeleteAPI) && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  Yes (Thực hiện)
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

export default WorkspaceCard;
