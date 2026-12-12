/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  X,
  Check,
  Users,
  Layout,
  Search,
  UserCheck,
  MoreVertical,
  Crown,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { WorkspaceMember } from "@/types/workSpace";
import UserAvatar from "../ui/UserAvatar";
import { useAuthStore } from "@/store/useAuthStore";
import { useBoardDetail, useCreateBoard, useUpdateBoard } from "@/hooks/useBoard";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { formatWorkspaceSlug } from "@/lib/took";
import { WorkspaceRole, BoardMemberRole } from "@/types";
import { BoardOverview } from "@/types/board";
import { LoadingModal } from "../ui/loading-modal";

interface SelectedMemberData {
  member: WorkspaceMember;
  isLeader: boolean;
}

interface CreateBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceMembers: WorkspaceMember[];
  currentUserId?: string;
  boardToEdit?: BoardOverview | null;
}

const isWorkspaceLeaderRole = (role?: WorkspaceRole) => {
  if (!role) return false;
  return role === WorkspaceRole.LEADER_WORKSPACE;
};

export const CreateBoardModal = ({
  isOpen,
  onClose,
  workspaceMembers,
  currentUserId,
  boardToEdit,
}: CreateBoardModalProps) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMembersMap, setSelectedMembersMap] = useState<
    Map<string, { isLeader: boolean }>
  >(new Map());

  const [searchMember, setSearchMember] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const workspaceId = useWorkspaceStore((state) => state.activeWorkspaceId) ?? "";
  const { mutate: createBoard, isPending: isCreating } = useCreateBoard();
  const { mutate: updateBoard, isPending: isUpdating } = useUpdateBoard(
    workspaceId,
    boardToEdit?.id,
  );

  const { data: boardDetail, isLoading: isLoadingBoarDetail } = useBoardDetail(
    boardToEdit?.id,
    {
      enabled: isOpen && !!boardToEdit?.id,
    },
  );
  const user = useAuthStore((state) => state.user);
  const isLoading = isCreating || isUpdating || isLoadingBoarDetail;
  const modalRef = useRef<HTMLDivElement>(null);

  const isEditing = Boolean(boardToEdit);

  const allAvailableMembers = useMemo(() => {
    const map = new Map<string, WorkspaceMember>();
    workspaceMembers.forEach((m) => {
      if (m.user?.id) map.set(m.user.id, m);
    });
    return Array.from(map.values());
  }, [workspaceMembers]);

  const currentWorkspaceMember = useMemo(
    () =>
      allAvailableMembers.find(
        (m) => (user?.id && m.user.id === user.id) || m.id === currentUserId,
      ),
    [allAvailableMembers, user?.id, currentUserId],
  );

  const workspaceOwner = useMemo(
    () =>
      allAvailableMembers.find((m) => m.role === WorkspaceRole.OWNER) ||
      currentWorkspaceMember,
    [allAvailableMembers, currentWorkspaceMember],
  );

  // Danh sách các thành viên giữ vai trò workspace_leader (mặc định được chọn & không thể bỏ chọn)
  const lockedUserIds = useMemo(() => {
    const ids = new Set<string>();
    if (workspaceOwner?.user?.id) {
      ids.add(workspaceOwner.user.id);
    }
    allAvailableMembers.forEach((m) => {
      if (m.user?.id && isWorkspaceLeaderRole(m.role)) {
        ids.add(m.user.id);
      }
    });
    return ids;
  }, [allAvailableMembers, workspaceOwner]);

  const isLockedMember = (userId?: string) => {
    if (!userId) return false;
    return lockedUserIds.has(userId);
  };

  // Khởi tạo dữ liệu khi mở modal (Tạo mới hoặc Chỉnh sửa)
  useEffect(() => {
    if (!isOpen) return;

    if (isEditing && boardToEdit) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTitle(boardDetail?.title || boardToEdit.title || "");
      setDescription(boardDetail?.description || boardToEdit.description || "");

      const initialMap = new Map<string, { isLeader: boolean }>();

      if (boardDetail?.members && boardDetail.members.length > 0) {
        boardDetail.members.forEach((m: any) => {
          const userId = m.user?.id || m.userId;
          const isLeader =
            m.role === BoardMemberRole.OWNER ||
            m.role === BoardMemberRole.BOARD_LEADER ||
            m.role === "LEADER" ||
            m.role === "OWNER";

          if (userId) {
            initialMap.set(userId, { isLeader });
          }
        });
      }

      // Đảm bảo workspace_owner và các workspace_leader luôn có mặt mặc định
      lockedUserIds.forEach((userId) => {
        if (!initialMap.has(userId)) {
          initialMap.set(userId, { isLeader: false });
        }
      });

      setSelectedMembersMap(initialMap);
    } else if (workspaceOwner) {
      setTitle("");
      setDescription("");

      const initialMap = new Map<string, { isLeader: boolean }>();
      lockedUserIds.forEach((userId) => {
        initialMap.set(userId, {
          isLeader: userId === workspaceOwner.user.id,
        });
      });

      setSelectedMembersMap(initialMap);
    }
  }, [isOpen, boardToEdit, boardDetail, workspaceOwner, isEditing, lockedUserIds]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
      onClose();
    }
  };

  useEffect(() => {
    const handleClickOutsideMenu = () => setOpenMenuId(null);
    if (openMenuId) {
      window.addEventListener("click", handleClickOutsideMenu);
    }
    return () => {
      window.removeEventListener("click", handleClickOutsideMenu);
    };
  }, [openMenuId]);

  if (!isOpen) return null;

  const toggleMember = (id: string) => {
    if (isLockedMember(id)) return;

    setSelectedMembersMap((prev) => {
      const newMap = new Map(prev);
      if (newMap.has(id)) {
        newMap.delete(id);
      } else {
        newMap.set(id, { isLeader: false });
      }
      return newMap;
    });
  };

  // Chọn 1 member làm board_leader -> leader cũ tự động trở về member thường
  const toggleLeaderRole = (id: string) => {
    setSelectedMembersMap((prev) => {
      const newMap = new Map(prev);
      const current = newMap.get(id);
      if (!current) return prev;

      if (current.isLeader) {
        newMap.set(id, { isLeader: false });
      } else {
        newMap.forEach((val, key) => {
          newMap.set(key, { ...val, isLeader: key === id });
        });
      }
      return newMap;
    });
  };

  const currentLeaderId = Array.from(selectedMembersMap.entries()).find(
    ([_, val]) => val.isLeader,
  )?.[0];

  const filteredWorkspaceMembers = allAvailableMembers.filter(
    (m) =>
      m.user?.name?.toLowerCase().includes(searchMember.toLowerCase()) ||
      m.user?.email?.toLowerCase().includes(searchMember.toLowerCase()),
  );

  const selectedMembersList: SelectedMemberData[] = Array.from(selectedMembersMap.keys())
    .map((id) => {
      const member = allAvailableMembers.find((m) => m.user.id === id);
      const isLeader = selectedMembersMap.get(id)?.isLeader || false;
      return member ? { member, isLeader } : null;
    })
    .filter((item): item is SelectedMemberData => item !== null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const memberIds = Array.from(selectedMembersMap.keys());
    const slug = formatWorkspaceSlug(title);
    const leaderId = currentLeaderId || workspaceOwner?.user?.id || null;

    if (isEditing && boardToEdit) {
      updateBoard(
        {
          id: boardToEdit.id,
          dto: { title, description, slug, memberIds, leaderId, workspaceId },
        },
        {
          onSuccess: () => {
            onClose();
          },
        },
      );
    } else {
      createBoard(
        {
          title,
          description,
          slug,
          memberIds,
          leaderId,
          workspaceId,
          ownerId: workspaceOwner?.user.id,
        },
        {
          onSuccess: () => {
            onClose();
          },
        },
      );
    }
  };

  if (isLoading) {
    return (
      <LoadingModal
        isOpen={isLoading}
        message="Xin chờ trong giây lát"
        blurBackground={true}
      />
    );
  }

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        ref={modalRef}
        className="bg-slate-950 border border-slate-800 rounded-2xl w-full max-w-5xl h-[85vh] max-h-[700px] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0 bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-xl border border-indigo-500/30">
              <Layout className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {isEditing ? "Chỉnh sửa Board" : "Tạo Board Mới"}
              </h2>
              <p className="text-xs text-slate-400">
                {isEditing
                  ? "Cập nhật thông tin và phân quyền cho board"
                  : "Nhập thông tin board và phân công vai trò đội trưởng"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800 overflow-hidden">
          {/* Cột trái: Form & Thành viên đã chọn */}
          <div className="col-span-2 flex flex-col h-full overflow-hidden">
            <div className="p-4 border-b border-slate-800 space-y-4 shrink-0 bg-slate-900/20">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Tên Board <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Nhập tên board..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 text-sm text-white rounded-xl px-4 py-2.5 outline-none transition-all placeholder:text-slate-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Mô tả
                </label>
                <textarea
                  placeholder="Nhập mô tả..."
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 text-sm text-white rounded-xl p-3 outline-none transition-all placeholder:text-slate-500 resize-none"
                />
              </div>
            </div>

            {/* Danh sách người tham gia */}
            <div className="flex-1 flex flex-col min-h-0 bg-slate-950 p-6">
              <div className="flex items-center justify-between mb-3 shrink-0">
                <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  Thành viên tham gia Board
                </h3>
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  {selectedMembersList.length} thành viên
                </span>
              </div>

              <div className="flex-1 overflow-y-auto pr-1 space-y-2 scrollbar-thin scrollbar-thumb-slate-800">
                {selectedMembersList.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedMembersList.map(({ member, isLeader }) => {
                      const isWorkspaceOwner =
                        member.user.id === workspaceOwner?.user?.id;
                      const isWsLeader = isWorkspaceLeaderRole(member.role);
                      const locked = isLockedMember(member.user.id);

                      return (
                        <div
                          key={member.id}
                          className={`relative flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                            isLeader
                              ? "bg-amber-500/10 border-amber-500/40 shadow-sm"
                              : locked
                                ? "bg-indigo-950/30 border-indigo-500/30 shadow-sm"
                                : "bg-slate-900/70 border-slate-800/80"
                          }`}>
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative shrink-0">
                              <UserAvatar name={member.user.name} type="chat" />
                              {isLeader && (
                                <Crown className="w-3.5 h-3.5 text-amber-400 absolute -top-1.5 -right-1.5 fill-amber-400" />
                              )}
                            </div>
                            <div className="truncate">
                              <div className="flex items-center gap-1.5 truncate">
                                <p className="text-xs font-semibold text-white truncate">
                                  {member.user.name}
                                </p>
                                {isWorkspaceOwner && (
                                  <span className="text-[10px] font-medium px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded shrink-0 flex items-center gap-0.5">
                                    <ShieldCheck className="w-2.5 h-2.5" /> Owner
                                  </span>
                                )}
                                {!isWorkspaceOwner && isWsLeader && (
                                  <span className="text-[10px] font-medium px-1.5 py-0.2 bg-sky-500/20 text-sky-300 border border-sky-500/30 rounded shrink-0">
                                    WS Leader
                                  </span>
                                )}
                                {isLeader && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.2 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded shrink-0">
                                    Đội trưởng
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 truncate">
                                {member.user.email}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuId(
                                    openMenuId === member.id ? null : member.id,
                                  );
                                }}
                                className={`p-1 rounded-lg transition-colors ${
                                  openMenuId === member.id
                                    ? "bg-slate-800 text-white"
                                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                                }`}>
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>

                              {openMenuId === member.id && (
                                <div
                                  className="absolute right-0 top-full mt-1 w-44 bg-slate-900 border border-slate-800 rounded-xl shadow-xl z-20 py-1"
                                  onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      toggleLeaderRole(member.user.id);
                                      setOpenMenuId(null);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors hover:bg-slate-800 text-slate-200">
                                    <span className="flex items-center gap-1.5">
                                      <Crown className="w-3.5 h-3.5 text-amber-400" />
                                      {isLeader ? "Bỏ Đội trưởng" : "Chọn Đội trưởng"}
                                    </span>
                                    {isLeader && (
                                      <Check className="w-3 h-3 text-amber-400" />
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>

                            {locked ? (
                              <span
                                className="p-1 text-slate-500"
                                title={
                                  isWorkspaceOwner
                                    ? "Chủ sở hữu Workspace (Mặc định & cố định)"
                                    : "Leader của Workspace (Mặc định & cố định)"
                                }>
                                <Lock className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleMember(member.user.id)}
                                className="p-1 hover:bg-slate-800 text-slate-400 hover:text-rose-400 rounded-lg transition-colors"
                                title="Xóa khỏi board">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-full border border-dashed border-slate-800/80 rounded-2xl flex flex-col items-center justify-center p-6 text-slate-500 text-center">
                    <Users className="w-8 h-8 mb-2 opacity-40 text-indigo-400" />
                    <p className="text-xs font-medium">Chưa chọn thành viên nào</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cột phải: Danh sách thành viên Workspace */}
          <div className="col-span-1 flex flex-col h-full bg-slate-900/30 overflow-hidden">
            <div className="p-4 border-b border-slate-800 space-y-3 shrink-0 bg-slate-900/40">
              <h3 className="text-sm font-semibold text-slate-200">
                Thành viên Workspace
              </h3>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm thành viên..."
                  value={searchMember}
                  onChange={(e) => setSearchMember(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 text-xs text-white rounded-xl pl-8 pr-3 py-2 outline-none transition-all placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-thin scrollbar-thumb-slate-800">
              {filteredWorkspaceMembers.length > 0 ? (
                filteredWorkspaceMembers.map((member) => {
                  const isSelected = selectedMembersMap.has(member.user.id);
                  const isWorkspaceOwner = member.user.id === workspaceOwner?.user?.id;
                  const isWsLeader = isWorkspaceLeaderRole(member.role);
                  const locked = isLockedMember(member.user.id);

                  return (
                    <div
                      key={member.id}
                      onClick={() => !locked && toggleMember(member.user.id)}
                      className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                        locked
                          ? "bg-indigo-950/20 border-indigo-500/30 opacity-85 cursor-not-allowed"
                          : isSelected
                            ? "bg-indigo-600/15 border-indigo-500/50 text-white cursor-pointer"
                            : "bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700 hover:bg-slate-900 cursor-pointer"
                      }`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar name={member.user.name} type="chat" />
                        <div className="truncate">
                          <p className="text-xs font-semibold truncate flex items-center gap-1">
                            {member.user.name}
                            {isWorkspaceOwner && (
                              <span className="text-[10px] text-indigo-400 font-normal">
                                (Owner)
                              </span>
                            )}
                            {!isWorkspaceOwner && isWsLeader && (
                              <span className="text-[10px] text-sky-400 font-normal">
                                (WS Leader)
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {member.role}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 ml-2 transition-all ${
                          isSelected
                            ? "bg-indigo-600 border-indigo-500 text-white"
                            : "border-slate-700 bg-slate-950 text-transparent"
                        }`}>
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-xs text-slate-500">
                  Không tìm thấy thành viên
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-all">
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!title.trim() || isCreating || isUpdating}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-indigo-600/20">
            {isEditing ? "Lưu thay đổi" : "Tạo Board"}
          </button>
        </div>
      </div>
    </div>
  );
};
