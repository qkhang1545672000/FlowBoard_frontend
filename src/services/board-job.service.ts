import axiosInstance from "@/lib/axios";
import {
  BoardJobFileItem,
  BoardJobItem,
  BoardJobStatus,
} from "@/components/workspace/BoardAssignedJobsModal";
import { WorkspaceAssignedJobRow } from "@/components/workspace/WorkspaceAssignedJobsModal";

export interface CreateBoardJobPayload {
  content: string;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface UpdateBoardJobPayload {
  content?: string;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface ReviewBoardJobPayload {
  status: BoardJobStatus;
  feedback?: string;
}

export const boardJobService = {
  getJobsByWorkspace: async (workspaceId: string): Promise<WorkspaceAssignedJobRow[]> => {
    try {
      const response = await axiosInstance.get<WorkspaceAssignedJobRow[]>(
        `/api/v1/workspaces/${workspaceId}/jobs`,
      );
      console.log("dlclcl", response.data);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getJobsByWorkspace (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },
  // Tạo hạng mục kiểm tra / công việc cho Board
  createJob: async (
    boardId: string,
    dto: CreateBoardJobPayload,
  ): Promise<BoardJobItem> => {
    try {
      const response = await axiosInstance.post<BoardJobItem>(
        `/api/v1/boards/${boardId}/jobs`,
        dto,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi createJob (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Lấy danh sách BoardJob kèm file theo Board ID
  getJobsByBoard: async (boardId: string): Promise<BoardJobItem[]> => {
    try {
      const response = await axiosInstance.get<BoardJobItem[]>(
        `/api/v1/boards/${boardId}/jobs`,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getJobsByBoard (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Cập nhật thông tin / thời gian BoardJob
  updateJob: async (jobId: string, dto: UpdateBoardJobPayload): Promise<BoardJobItem> => {
    try {
      const response = await axiosInstance.patch<BoardJobItem>(
        `/api/v1/board-jobs/${jobId}`,
        dto,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi updateJob (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Đánh giá Đạt / Chưa đạt cho BoardJob
  reviewJob: async (jobId: string, dto: ReviewBoardJobPayload): Promise<BoardJobItem> => {
    try {
      const response = await axiosInstance.patch<BoardJobItem>(
        `/api/v1/board-jobs/${jobId}/review`,
        dto,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi reviewJob (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Xóa BoardJob và các file liên quan
  deleteJob: async (jobId: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/api/v1/board-jobs/${jobId}`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi deleteJob (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Tải file minh chứng lên BoardJob
  uploadFile: async (jobId: string, file: File): Promise<BoardJobFileItem> => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axiosInstance.post<BoardJobFileItem>(
        `/api/v1/board-jobs/${jobId}/files`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        },
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi uploadFile (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Thay thế file cũ bằng file mới trên Cloudinary
  replaceFile: async (fileId: string, file: File): Promise<BoardJobFileItem> => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axiosInstance.patch<BoardJobFileItem>(
        `/api/v1/board-job-files/${fileId}`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        },
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi replaceFile (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Xóa một file của BoardJob
  deleteFile: async (fileId: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/api/v1/board-job-files/${fileId}`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi deleteFile (Server):", error?.response?.data || error.message);
      throw error;
    }
  },
};
