import { useMemo } from "react";

import { useAuthStore } from "@/store/useAuthStore"; // Zustand store lấy thông tin user hiện tại
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useWorkspaceDetail } from "@/hooks/useWorkSpace";
import { WorkspaceRole } from "@/types";

export const useWorkspacePermission = (workspaceId: string) => {
  const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);

  const { data: workspaceDetail, isLoading } = useWorkspaceDetail(
    activeWorkspaceId ?? "",
  );

  const user = useAuthStore((state) => state.user);

  // Tìm member hiện tại trong danh sách thành viên của workspace
  const currentMember = useMemo(() => {
    if (!workspaceDetail?.members || !user?.id) return undefined;
    return workspaceDetail.members.find((m) => m.user?.id === user.id);
  }, [workspaceDetail, user]);

  // Role hiện tại của user trong workspace (có thể là undefined nếu chưa có/chưa tải xong)
  const currentRole = currentMember?.role;

  const isOwner = currentRole === WorkspaceRole.OWNER;
  const isLeader = currentRole === WorkspaceRole.LEADER_WORKSPACE;

  // Giữ nguyên logic cũ để không ảnh hưởng chỗ khác đang dùng isOwn
  const isOwn = useMemo(() => {
    return isOwner || isLeader;
  }, [isOwner, isLeader]);

  return {
    isOwn, // Giữ nguyên cho các component cũ
    isOwner, // Mới: true nếu là OWNER
    isLeader, // Mới: true nếu là LEADER_WORKSPACE
    role: currentRole, // Mới: trả về giá trị WorkspaceRole | undefined
    workspaceDetail,
    isLoading,
  };
};
