"use client";

import React, { useState } from "react";
import {
  Lock,
  Globe,
  Users,
  Filter,
  MessageSquare,
  History,
  Plus,
  MoreHorizontal,
  ClipboardCheck,
  ListChecks,
} from "lucide-react";
import { BoardVisibility } from "@/types";
import { BoardAssignedJobsModal } from "../workspace/BoardAssignedJobsModal";
import { BoardSubTaskEvaluationModal } from "./BoardSubTaskEvaluationModal";
import { BoardDetail } from "@/types/board";
import { useBoardPermission } from "./useBoardPermission";
import { useBoardStore } from "@/store/useBoardStore";

interface BoardBarProps {
  board?: BoardDetail;
  boardTitle: string;
  visibility: BoardVisibility;
  members: { id: string; name: string; avatar: string }[];
  onOpenChat: () => void;
  onOpenActivityLog: () => void;
}

export function BoardBar({
  board,
  boardTitle,
  visibility,
  members,
  onOpenChat,
  onOpenActivityLog,
}: BoardBarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAssignedJobsModalOpen, setIsAssignedJobsModalOpen] = useState(false);
  const [isSubTaskEvalOpen, setIsSubTaskEvalOpen] = useState(false);

  const storeBoardId = useBoardStore((state) => state.activeBoardId) ?? "";
  const currentBoardId = board?.id || storeBoardId;
  const { isOwn: isPermissionB } = useBoardPermission(currentBoardId);

  const handleOpenAssignedJobs = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen(false);
    setIsAssignedJobsModalOpen(true);
  };

  const handleOpenSubTaskEvaluation = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen(false);
    setIsSubTaskEvalOpen(true);
  };

  return (
    <div className="h-14 border-b border-slate-800 bg-slate-900/40 backdrop-blur-md px-6 flex items-center justify-between sticky top-16 z-30">
      {/* Trái: Board Info & Scope */}
      <div className="flex items-center gap-4">
        {/* Title */}
        <h1 className="text-lg font-bold text-slate-100 hover:bg-slate-800/60 px-3 py-1 rounded-lg cursor-pointer transition-colors">
          {boardTitle}
        </h1>
        <div className="h-4 w-[1px] bg-slate-800" />

        {/* Visibility Badge */}
        <button className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-800/60 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700/50 transition-colors">
          {visibility === BoardVisibility.PRIVATE && (
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          )}
          {visibility === BoardVisibility.WORKSPACE && (
            <Users className="w-3.5 h-3.5 text-indigo-400" />
          )}
          {visibility === BoardVisibility.PUBLIC && (
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span className="capitalize">{visibility.toLowerCase()}</span>
        </button>
        <div className="h-4 w-[1px] bg-slate-800" />
        {/* Filter Tasks */}
        <button className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700/50 transition-colors">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span>Filter</span>
        </button>
      </div>

      {/* Phải: Members, Real-time Chat & Actions */}
      <div className="flex items-center gap-3">
        {/* Members Avatars List */}
        <div className="flex items-center -space-x-2 overflow-hidden">
          {members.slice(0, 4).map((m) => (
            <img
              key={m.id}
              src={m.avatar}
              alt={m.name}
              title={m.name}
              className="inline-block h-8 w-8 rounded-full ring-2 ring-slate-900 object-cover"
            />
          ))}
          {members.length > 4 && (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-xs font-medium text-slate-300 ring-2 ring-slate-900">
              +{members.length - 4}
            </div>
          )}
        </div>

        {/* Share / Add Member */}
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-violet-500 active:scale-[0.98] text-white text-xs font-medium px-3.5 py-1.5 shadow-md shadow-indigo-950/50 ring-1 ring-inset ring-white/15 transition-all duration-150 cursor-pointer shrink-0">
          <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
          <span>Share</span>
        </button>

        {/* Nút Tổng hợp SubTask */}
        {isPermissionB && (
          <button
            type="button"
            onClick={handleOpenSubTaskEvaluation}
            className="group flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-indigo-500/10 hover:bg-indigo-500/20 hover:text-indigo-200 border border-indigo-500/30 hover:border-indigo-400/50 transition-all duration-150 cursor-pointer shrink-0">
            <span className="flex items-center justify-center w-5 h-5 rounded-md bg-indigo-500/20 text-indigo-300">
              <ListChecks className="w-3.5 h-3.5" />
            </span>
            <span>Tổng hợp SubTask</span>
          </button>
        )}
        {isPermissionB && (
          <button
            type="button"
            onClick={handleOpenAssignedJobs}
            className="group flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-slate-800/45 hover:bg-amber-500/10 hover:text-amber-200 border border-slate-700/60 hover:border-amber-500/35 transition-all duration-150 text-left cursor-pointer shrink-0">
            <span className="flex items-center gap-2 min-w-0">
              <span className="flex items-center justify-center w-6 h-6 rounded-md bg-amber-500/15 border border-amber-500/25 text-amber-400 group-hover:bg-amber-500/25 group-hover:scale-105 transition-all shrink-0">
                <ClipboardCheck className="w-3.5 h-3.5" />
              </span>
              <span className="truncate">Công việc giao</span>
            </span>
          </button>
        )}

        <div className="h-4 w-[1px] bg-slate-800" />

        {/* Real-time Board Chat Trigger */}
        <button
          onClick={onOpenChat}
          className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors relative"
          title="Board Chat">
          <MessageSquare className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-indigo-500 rounded-full" />
        </button>

        {/* Activity Log Trigger */}
        <button
          onClick={onOpenActivityLog}
          className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          title="Activity Log">
          <History className="w-4 h-4" />
        </button>

        {/* Modal Công việc giao */}
        {board && (
          <BoardAssignedJobsModal
            board={board}
            isOpen={isAssignedJobsModalOpen}
            onClose={() => setIsAssignedJobsModalOpen(false)}
            boardId={board.id}
            boardTitle={board.title}
            canManage={Boolean(isPermissionB)}
          />
        )}

        {/* Modal Tổng hợp SubTask render qua createPortal(..., document.body) */}
        <BoardSubTaskEvaluationModal
          boardId={currentBoardId}
          boardTitle={board?.title || boardTitle}
          isOpen={isSubTaskEvalOpen}
          onClose={() => setIsSubTaskEvalOpen(false)}
        />

        <button
          onClick={() => setIsMenuOpen((prev) => !prev)}
          className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors">
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
