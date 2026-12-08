"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Plus,
  FolderKanban, // Icon cho Workspace
  Kanban, // Icon cho Board
  ChevronLeft,
  ChevronRight,
  ChevronDown, // Icon mũi tên chỉ xuống
  ArrowLeft,
  ShieldCheck,
  Crown,
  User,
} from "lucide-react";
import { WorkspaceResponse } from "@/types/workSpace";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useBoardStore } from "@/store/useBoardStore";
import { useUnreadWorkspaces, useWorkspaceDetail } from "@/hooks/useWorkSpace";
import { usePathname, useRouter } from "next/navigation";
import { WorkspaceRole } from "@/types";
import { useAuthStore } from "@/store/useAuthStore";
import { useChatSocketStore } from "@/store/useChatSocketStore";
import { TaskTooltipTitle } from "../ui/TaskTooltipTitle";
import UserAvatar from "../ui/UserAvatar";
import { useWorkspacePermission } from "./useWorkspacePermission";
import { useBoardPermission } from "../board/useBoardPermission";

interface SidebarProps {
  workspaces: WorkspaceResponse[];
  currentWorkspaceSlug?: string;
  isCollapsed: boolean;
  setIsCollapsed: (value: boolean) => void;
}

export function Sidebar({
  workspaces = [],
  currentWorkspaceSlug,
  isCollapsed,
  setIsCollapsed,
}: SidebarProps) {
  const setActiveWorkspace = useWorkspaceStore((state) => state.setActiveWorkspace);

  const currentUserId = useAuthStore((state) => state.user);
  const currentBoardSlug = useBoardStore((state) => state.activeBoardSlug);
  const storeBoardId = useBoardStore((state) => state.activeBoardId);
  const { data: dataUnreadWorkspace } = useUnreadWorkspaces();
  const setBoardId = useBoardStore((state) => state.setActiveBoard);

  const unRead = useChatSocketStore((state) => state.unreadWorkspaceIds);

  // Khai báo kiểm tra thanh địa chỉ (URL)
  const pathname = usePathname();
  const isInBoard = pathname ? pathname.includes("/b/") : false;
  const isInWorkspace = pathname ? pathname.includes("/w/") : false;

  // 🟢 TỰ ĐỘNG SUY DIỄN ID DỰA TRÊN URL (Chống lưu vết ID cũ gây lỗi 404)
  const parts = pathname ? pathname.split("/") : [];
  const wIndex = parts.indexOf("w");
  const bIndex = parts.indexOf("b");
  const workspaceSlugFromUrl = wIndex !== -1 ? parts[wIndex + 1] : null;
  const boardSlugFromUrl = bIndex !== -1 ? parts[bIndex + 1] : null;

  // 🛡️ AN TOÀN TRÊN PRODUCTION: Chỉ lọc khi currentUserId đã load xong
  const userId = currentUserId?.id;

  const ownedWorkspaces = userId
    ? workspaces.filter((workspace) =>
        workspace.members.some(
          (member) =>
            member.id === userId && member.roleWorkspace === WorkspaceRole.OWNER,
        ),
      )
    : [];

  const joinedWorkspaces = userId
    ? workspaces.filter((workspace) =>
        workspace.members.some(
          (member) =>
            member.id === userId && member.roleWorkspace !== WorkspaceRole.OWNER,
        ),
      )
    : [];

  // Tìm workspace đang khớp với URL hoặc prop hiện tại
  const activeWorkspace = workspaces.find(
    (ws) => ws.slug === workspaceSlugFromUrl || ws.slug === currentWorkspaceSlug,
  );
  const activeWorkspaceId = activeWorkspace ? activeWorkspace.id : "";

  const { isOwner: isWsOwner, isLeader: isWsLeader } =
    useWorkspacePermission(activeWorkspaceId);
  const { data: workSpaceDetail } = useWorkspaceDetail(activeWorkspaceId);

  // Tìm board hiện tại để lấy boardId cho useBoardPermission
  const targetBoardSlug = boardSlugFromUrl || currentBoardSlug;
  const matchedBoard = workSpaceDetail?.boards?.find((b) => b.slug === targetBoardSlug);
  const activeBoardId = matchedBoard?.id ?? storeBoardId ?? "";

  const { isOwner: isBoardOwner, isLeader: isBoardLeader } =
    useBoardPermission(activeBoardId);

  const router = useRouter();

  // 🎯 State quản lý đóng/mở cho nhóm "Workspaces" và "Workspaces join"
  const [isWorkspacesOpen, setIsWorkspacesOpen] = useState(true);
  const [isJoinedOpen, setIsJoinedOpen] = useState(true);

  // Xử lý nút quay lại thông minh
  const handleBackAction = () => {
    if (isInBoard) {
      const targetWsSlug = currentWorkspaceSlug || activeWorkspace?.slug;
      router.push(targetWsSlug ? `/w/${targetWsSlug}` : "/");
    } else {
      router.push("/");
    }
  };

  return (
    <aside
      className={`relative bg-slate-900 border-r border-slate-800 flex flex-col justify-between h-screen text-slate-300 transition-all duration-300 ease-in-out z-40 ${
        isCollapsed ? "w-16" : "w-64"
      }`}>
      {/* Nút Đẩy Vào / Đẩy Ra (Toggle Collapse Button) */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-6 bg-indigo-600 hover:bg-indigo-500 text-white p-1 rounded-full shadow-lg border border-slate-900 transition-transform z-50"
        title={isCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}>
        {isCollapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <ChevronLeft className="w-4 h-4" />
        )}
      </button>

      <div className="p-3 space-y-6 overflow-y-auto">
        {/* Logo / Brand */}
        <Link href={"/"} className="flex items-center gap-3 px-1">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold shrink-0">
            W
          </div>
          {!isCollapsed && (
            <span className="font-bold text-base text-white tracking-wide truncate whitespace-nowrap">
              Workspace Central
            </span>
          )}
        </Link>

        {/* User Info Quick View */}
        <div className="bg-slate-800/60 rounded-xl p-2.5 flex items-center gap-3 border border-slate-700/50">
          <UserAvatar
            type="chat"
            avatarUrl={currentUserId?.image}
            name={currentUserId?.name}
          />
          {!isCollapsed && (
            <div className="flex flex-col text-xs truncate whitespace-nowrap">
              <span className="font-semibold text-slate-200 truncate">
                {currentUserId?.name}
              </span>
              <div className="flex items-center gap-1.5 text-xs flex-wrap">
                {isInBoard ? (
                  isBoardOwner && isBoardLeader ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                        <Crown className="w-3.5 h-3.5" />
                        Board owner
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="inline-flex items-center gap-1 text-indigo-400 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Board leader
                      </span>
                    </>
                  ) : isBoardOwner ? (
                    <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                      <Crown className="w-3.5 h-3.5" />
                      Board owner
                    </span>
                  ) : isBoardLeader ? (
                    <span className="inline-flex items-center gap-1 text-indigo-400 font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Board leader
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <User className="w-3.5 h-3.5" />
                      Member board
                    </span>
                  )
                ) : isWsOwner && isWsLeader ? (
                  <>
                    <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                      <Crown className="w-3.5 h-3.5" />
                      Workspace own
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="inline-flex items-center gap-1 text-indigo-400 font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Workspace leader
                    </span>
                  </>
                ) : isWsOwner ? (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                    <Crown className="w-3.5 h-3.5" />
                    Workspace own
                  </span>
                ) : isWsLeader ? (
                  <span className="inline-flex items-center gap-1 text-indigo-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Workspace leader
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <User className="w-3.5 h-3.5" />
                    Member workspace
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Workspaces & Boards List */}
        <div>
          <div className="space-y-1">
            {isInWorkspace && (
              // Nhánh 1: Nếu thanh địa chỉ có "/w/" -> Hiển thị danh sách Workspace
              <>
                {/* 1. Nhóm Owned Workspaces (Chỉ hiện khi có dữ liệu) */}
                {ownedWorkspaces.length > 0 && (
                  <>
                    {!isCollapsed && (
                      <div
                        onClick={() => setIsWorkspacesOpen(!isWorkspacesOpen)}
                        className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500 px-2 mb-2 tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-300 transition-colors select-none">
                        {/* Nhóm Chữ + Badge đính liền nhau */}
                        <div className="flex items-center gap-2">
                          <span>Workspaces</span>
                          <span className="flex items-center justify-center min-w-6 h-4 px-1 text-[10px] font-bold bg-green-400 text-black rounded-full border border-slate-700/50">
                            {ownedWorkspaces.length}
                          </span>
                        </div>

                        {/* Icon Mũi tên đẩy sát bên phải */}
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isWorkspacesOpen ? "" : "-rotate-90"
                          }`}
                        />
                      </div>
                    )}

                    {/* Danh sách Workspace chính (Hiển thị khi mở) */}
                    {isWorkspacesOpen &&
                      ownedWorkspaces.map((ws) => {
                        const isActive =
                          currentWorkspaceSlug === ws.slug ||
                          workspaceSlugFromUrl === ws.slug;
                        const hasUnreadChat =
                          unRead.has(ws.id) ||
                          dataUnreadWorkspace?.unreadWorkspaceIds.includes(ws.id);
                        return (
                          <Link
                            key={ws.id}
                            onClick={() => {
                              setActiveWorkspace({ id: ws.id, slug: ws.slug });
                            }}
                            href={`/w/${ws.slug}`}
                            title={ws.name}
                            className={`flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm transition-all ${
                              isActive
                                ? "bg-indigo-600/20 text-indigo-400 font-medium border border-indigo-500/30"
                                : "hover:bg-slate-800/80 text-slate-400 hover:text-slate-200"
                            }`}>
                            <FolderKanban className="w-4 h-4 shrink-0 text-indigo-400" />

                            {!isCollapsed && (
                              /* 💡 Dùng flex items-center justify-between và w-full để đẩy tên sang trái, dấu ! sang phải */
                              <div className="flex items-center justify-between w-full">
                                <TaskTooltipTitle
                                  title={
                                    <span className="truncate whitespace-nowrap">
                                      {ws.name}
                                    </span>
                                  }
                                  className="max-w-[100px]"
                                />

                                {hasUnreadChat && (
                                  <span className="relative flex h-3.5 w-3.5 shrink-0 ml-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500 text-[9px] font-bold text-white items-center justify-center">
                                      !
                                    </span>
                                  </span>
                                )}
                              </div>
                            )}
                          </Link>
                        );
                      })}
                  </>
                )}

                {/* 2. Nhóm Joined Workspaces (Chỉ hiện khi có dữ liệu) */}
                {joinedWorkspaces.length > 0 && (
                  <>
                    {!isCollapsed && (
                      <div
                        onClick={() => setIsJoinedOpen(!isJoinedOpen)}
                        className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500 px-2 mt-4 mb-2 tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-300 transition-colors select-none">
                        <div className="flex items-center gap-2">
                          <span>Workspaces join</span>
                          <span className="flex items-center justify-center min-w-6 h-4 px-1 text-[10px] font-bold bg-orange-400 text-black rounded-full border border-slate-700/50 ">
                            {joinedWorkspaces.length}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isJoinedOpen ? "" : "-rotate-90"
                          }`}
                        />
                      </div>
                    )}

                    {/* Danh sách Workspace join (Hiển thị khi mở) */}
                    {isJoinedOpen &&
                      joinedWorkspaces.map((ws) => {
                        const isActive =
                          currentWorkspaceSlug === ws.slug ||
                          workspaceSlugFromUrl === ws.slug;
                        const hasUnreadChat =
                          unRead.has(ws.id) ||
                          dataUnreadWorkspace?.unreadWorkspaceIds.includes(ws.id);

                        return (
                          <Link
                            key={ws.id}
                            onClick={() => {
                              setActiveWorkspace({ id: ws.id, slug: ws.slug });
                            }}
                            href={`/w/${ws.slug}`}
                            title={ws.name}
                            className={`flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm transition-all ${
                              isActive
                                ? "bg-indigo-600/20 text-indigo-400 font-medium border border-indigo-500/30"
                                : "hover:bg-slate-800/80 text-slate-400 hover:text-slate-200"
                            }`}>
                            <FolderKanban className="w-4 h-4 shrink-0 text-indigo-400" />
                            {!isCollapsed && (
                              <div className="flex items-center justify-between w-full">
                                <TaskTooltipTitle
                                  title={
                                    <span className="truncate whitespace-nowrap">
                                      {ws.name}
                                    </span>
                                  }
                                  className="max-w-[100px]"
                                />

                                {hasUnreadChat && (
                                  <span className="relative flex h-3.5 w-3.5 shrink-0 ml-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500 text-[9px] font-bold text-white items-center justify-center">
                                      !
                                    </span>
                                  </span>
                                )}
                              </div>
                            )}
                          </Link>
                        );
                      })}
                  </>
                )}
              </>
            )}

            {isInBoard && (
              // Nhánh 2: Nếu thanh địa chỉ có "/b/" -> Hiển thị danh sách Board trong Workspace đó
              <>
                {!isCollapsed && (
                  <div className="text-[11px] font-semibold uppercase text-slate-500 px-2 mb-2 tracking-wider whitespace-nowrap">
                    Boards
                  </div>
                )}
                {workSpaceDetail?.boards?.map((ws) => {
                  const isActive = currentBoardSlug === ws.slug;
                  return (
                    <Link
                      key={ws.id}
                      onClick={() => setBoardId({ id: ws.id, slug: ws.slug })}
                      href={`/b/${ws.slug}`}
                      title={ws.title}
                      className={`flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm transition-all ${
                        isActive
                          ? "bg-indigo-600/20 text-indigo-400 font-medium border border-indigo-500/30"
                          : "hover:bg-slate-800/80 text-slate-400 hover:text-slate-200"
                      }`}>
                      {/* Dùng icon Kanban biểu trưng cho Board công việc */}
                      <Kanban className="w-4 h-4 shrink-0 text-emerald-400" />
                      {!isCollapsed && (
                        <span className="truncate whitespace-nowrap">{ws.title}</span>
                      )}
                    </Link>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Footer Button: Quay lại */}
      <div className="p-3 border-t border-slate-800">
        <button
          onClick={handleBackAction}
          className={`group w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium py-2.5 rounded-xl transition-all duration-200 shadow-lg shadow-indigo-600/30 border border-indigo-500/40 ${
            isCollapsed ? "px-2" : "px-4"
          }`}
          title="Quay lại">
          <ArrowLeft className="w-4 h-4 shrink-0 text-white group-hover:-translate-x-0.5 transition-transform" />
          {!isCollapsed && (
            <span className="whitespace-nowrap font-semibold">Quay lại</span>
          )}
        </button>
      </div>
    </aside>
  );
}
