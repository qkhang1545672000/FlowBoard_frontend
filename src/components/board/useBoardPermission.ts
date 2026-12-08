import { useMemo } from "react";
import { useBoardDetail } from "@/hooks/useBoard";
import { useAuthStore } from "@/store/useAuthStore";
import { BoardMemberRole } from "@/types";

export const useBoardPermission = (boardId: string) => {
  const { data: boardDetail, isLoading } = useBoardDetail(boardId);
  const user = useAuthStore((state) => state.user);

  // Tìm bản ghi member của user hiện tại trong board
  const currentMember = useMemo(() => {
    if (!boardDetail?.members || !user?.id) return undefined;
    return boardDetail.members.find((m) => m.user?.id === user.id);
  }, [boardDetail, user]);

  const currentRole = currentMember?.role;

  // Phân biệt rõ Owner và Leader của Board
  const isOwner = currentRole === BoardMemberRole.OWNER;
  const isLeader = currentRole === BoardMemberRole.BOARD_LEADER;

  // Giữ nguyên biến isOwn (OWNER hoặc BOARD_LEADER) để không ảnh hưởng component cũ
  const isOwn = useMemo(() => {
    return isOwner || isLeader;
  }, [isOwner, isLeader]);

  return {
    isOwn, // Giữ nguyên cho component cũ
    isOwner, // true nếu là OWNER của board
    isLeader, // true nếu là BOARD_LEADER của board
    role: currentRole, // Trả về BoardMemberRole | undefined
    boardDetail,
    isLoading,
  };
};
