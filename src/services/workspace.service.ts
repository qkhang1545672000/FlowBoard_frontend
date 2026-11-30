import axiosInstance from "@/lib/axios";
import { useAuthStore } from "@/store/useAuthStore";
import { WorkspaceRole } from "@/types";
import { CreateWorkspaceDto } from "@/types/apiWorkspace.type";
import { Workspace, WorkspaceDetailResponse, WorkspaceResponse } from "@/types/workSpace";
export interface PaginatedWorkspaceResponse {
  data: WorkspaceResponse[];
  total: number;
  hasMore: boolean;
  page: number;
  limit: number;
}
export interface UpdateWorkspacePayload {
  name?: string;
  description?: string | null;
  startDate?: string | Date | null;
  dueDate?: string | Date | null;
  isCompleted?: boolean;
}
export type WorkspaceFilterType = "all" | "owned" | "joined";
export const workSpaceService = {
  //Lấy danh sách workspace mà người dùng hiện có
  getWorkSpace: async (
    page: number = 1,
    limit: number = 10,
    type: WorkspaceFilterType = "all",
  ): Promise<PaginatedWorkspaceResponse> => {
    try {
      // 🛡️ CHỐT CHẶN AN TOÀN: Nếu không có user (đã đăng xuất), chặn đứng việc gọi API
      const currentUser = useAuthStore.getState().user;
      if (!currentUser) {
        return {
          data: [],
          hasMore: false,
          page: 1,
          total: 0,
        } as unknown as PaginatedWorkspaceResponse; // Trả về cấu trúc rỗng khớp với PaginatedWorkspaceResponse của bạn
      }

      const response = await axiosInstance.get<PaginatedWorkspaceResponse>(
        "/api/v1/workspaces/",
        {
          params: { page, limit, type },
        },
      );
      console.log("kkkkkkkkkkkkkkk", response.data);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      if (
        error?.message === "NEXT_REDIRECT" ||
        error?.digest?.includes("NEXT_REDIRECT")
      ) {
        throw error;
      }

      // Các lỗi thông thường khác thì mới log ra console
      console.error("Lỗi getWorkSpace:", error?.response?.data || error.message);
      throw error;
    }
  },
  //Xem chi tiết của workspace
  getWorkspaceDetail: async (workspaceId: string): Promise<WorkspaceDetailResponse> => {
    try {
      // Lấy toàn bộ headers/cookies từ Request gửi đến Next.js Server

      const response = await axiosInstance.get<WorkspaceDetailResponse>(
        `/api/v1/workspaces/${workspaceId}`,
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getWorkspaceDetail (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },
  //Tạo workspace

  createWorkspace: async (w: CreateWorkspaceDto): Promise<void> => {
    try {
      // Gửi trực tiếp object `w` vào request body
      const response = await axiosInstance.post(`/api/v1/workspaces`, w);

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi createWorkspace (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },
  //Xóa workspace
  deleteWorkspace: async (workspaceId: string): Promise<WorkspaceDetailResponse> => {
    try {
      // Lấy toàn bộ headers/cookies từ Request gửi đến Next.js Server

      const response = await axiosInstance.delete(`/api/v1/workspaces/${workspaceId}`);

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getWorkspaceDetail (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },
  //Cập nhật workspace
  updateWorkspace: async (
    workspaceId: string,
    payload: UpdateWorkspacePayload,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ): Promise<any> => {
    try {
      const response = await axiosInstance.patch(
        `/api/v1/workspaces/${workspaceId}`,
        payload,
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi updateWorkspace (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },
  inviteMemberWorkspace: async (
    workspaceId: string,
    email: string,
    role: WorkspaceRole.MEMBER_WORKSPACE,
  ): Promise<void> => {
    try {
      const response = await axiosInstance.post(
        `/api/v1/workspaces/${workspaceId}/invitations`,
        {
          email, // Hoặc email: email
          role, // Hoặc role: role
        },
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi inviteMemberWorkspace (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  acceptMemberWorkspace: async (token: string): Promise<any> => {
    try {
      const response = await axiosInstance.post(
        `/api/v1/workspaces/invitations/accept?token=${token}`,
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi acceptMemberWorkspace (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  refuseMemberWorkspace: async (token: string): Promise<any> => {
    try {
      const response = await axiosInstance.post(
        `/api/v1/workspaces/invitations/refuse?token=${token}`,
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi refuseMemberWorkspace (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },
  updateRoleForWorspaceMember: async (
    workspaceId: string,
    userId: string,
    role: string | null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ): Promise<any> => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const response = await axiosInstance.patch<any>(
        `/api/v1/workspaces/${workspaceId}/members/${userId}`,
        {
          role,
        },
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi  updateRoleForWorspaceMember (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  deleteMemberWorkspace: async (
    workspaceId: string,
    userId: string,
  ): Promise<WorkspaceDetailResponse> => {
    try {
      // Lấy toàn bộ headers/cookies từ Request gửi đến Next.js Server

      const response = await axiosInstance.delete(
        `/api/v1/workspaces/${workspaceId}/members/${userId}`,
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi  deleteMemberWorkspace (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // 1. Lấy danh sách ID các workspace có tin nhắn chưa đọc
  getUnreadWorkspaces: async (): Promise<{ unreadWorkspaceIds: string[] }> => {
    try {
      const currentUser = useAuthStore.getState().user;
      if (!currentUser) {
        return { unreadWorkspaceIds: [] };
      }

      const response = await axiosInstance.get<{ unreadWorkspaceIds: string[] }>(
        "/api/v1/workspaces/unread-status",
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi getUnreadWorkspaces:", error?.response?.data || error.message);
      throw error;
    }
  },

  // 2. Cập nhật mốc thời gian đọc cuối cùng cho Workspace
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateLastRead: async (workspaceId: string): Promise<any> => {
    try {
      const response = await axiosInstance.patch(
        `/api/v1/workspaces/${workspaceId}/read`,
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi updateLastRead:", error?.response?.data || error.message);
      throw error;
    }
  },
};
