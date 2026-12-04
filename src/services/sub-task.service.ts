import axiosInstance from "@/lib/axios";

export enum SubTaskSource {
  TASK_LEADER = "TASK_LEADER",
  BOARD_REQUIRED = "BOARD_REQUIRED",
}

// Đồng bộ các giá trị với SubTaskStatus bên backend của bạn
export enum SubTaskStatus {
  PENDING = "PENDING",
  PASSED = "PASSED",
  FAILED = "FAILED",
  REVIEW_REQUESTED = "REVIEW_REQUESTED",
}

export interface SubTaskUserSummary {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export interface SubTaskFileItem {
  id: string;
  subTaskId: string;
  fileName: string;
  fileUrl: string;
  publicId?: string | null;
  fileSize: number | null;
  mimeType: string | null;
  uploadedById: string | null;
  uploadedBy?: SubTaskUserSummary | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubTaskItem {
  id: string;
  taskId: string;
  title: string;
  status: SubTaskStatus;
  source: SubTaskSource;
  position: number;
  assigneeId: string | null;
  assignee?: SubTaskUserSummary | null;
  assignedById: string | null;
  assignedBy?: SubTaskUserSummary | null;
  assignedAt: string | null;
  updatedById: string | null;
  updatedBy?: SubTaskUserSummary | null;
  feedback?: string | null;
  reviewedById?: string | null;
  reviewedBy?: SubTaskUserSummary | null;
  reviewedAt?: string | null;
  startDate: string | null;
  dueDate: string | null;
  files?: SubTaskFileItem[];
  createdAt?: string;
  updatedAt?: string;
  timeLeft?: string;
  isOverdue?: boolean;
}

export interface CreateSubTaskPayload {
  taskId: string;
  title: string;
  status?: SubTaskStatus;
  source?: SubTaskSource;
  assigneeId?: string | null;
  feedback?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface UpdateSubTaskPayload {
  title?: string;
  status?: SubTaskStatus;
  source?: SubTaskSource;
  position?: number;
  assigneeId?: string | null;
  feedback?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface ReviewSubTaskPayload {
  status?: SubTaskStatus;
  feedback?: string | null;
}

export interface DeleteSubTaskResponse {
  message: string;
}

const buildUploadProgressConfig = (
  fileSize: number,
  onProgress?: (percent: number) => void,
) => ({
  headers: {
    "Content-Type": "multipart/form-data",
  },
  onUploadProgress: (progressEvent: { loaded: number; total?: number }) => {
    if (!onProgress) return;
    const total = progressEvent.total ?? fileSize;
    if (total > 0) {
      // Giữ tối đa 99% tới khi server phản hồi xong để tránh hụt hẫng lúc upload lên Cloudinary
      const rawPercent = Math.round((progressEvent.loaded * 100) / total);
      onProgress(Math.min(99, Math.max(1, rawPercent)));
    }
  },
});

export const subTaskService = {
  // Lấy danh sách công việc con theo Task ID (kèm timeLeft, isOverdue, truy vết, nhận xét & files)
  getSubTasksByTask: async (taskId: string): Promise<SubTaskItem[]> => {
    try {
      const response = await axiosInstance.get<SubTaskItem[]>("/api/v1/sub-tasks", {
        params: { taskId },
      });
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getSubTasksByTask (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Tạo mới một công việc con
  createSubTask: async (dto: CreateSubTaskPayload): Promise<SubTaskItem> => {
    try {
      const response = await axiosInstance.post<SubTaskItem>("/api/v1/sub-tasks", dto);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi createSubTask (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Cập nhật công việc con (tên, trạng thái, người làm, nhận xét, thời gian, vị trí, source)
  updateSubTask: async (
    subTaskId: string,
    dto: UpdateSubTaskPayload,
  ): Promise<SubTaskItem> => {
    try {
      const response = await axiosInstance.patch<SubTaskItem>(
        `/api/v1/sub-tasks/${subTaskId}`,
        dto,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi updateSubTask (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Đánh giá và gửi lời nhận xét cho SubTask
  reviewSubTask: async (
    subTaskId: string,
    dto: ReviewSubTaskPayload,
  ): Promise<SubTaskItem> => {
    try {
      const response = await axiosInstance.patch<SubTaskItem>(
        `/api/v1/sub-tasks/${subTaskId}/review`,
        dto,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi reviewSubTask (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Cập nhật trạng thái nhanh
  updateStatus: async (
    subTaskId: string,
    status: SubTaskStatus,
  ): Promise<SubTaskItem> => {
    return subTaskService.updateSubTask(subTaskId, { status });
  },

  // Cập nhật lời nhận xét nhanh
  updateFeedback: async (
    subTaskId: string,
    feedback: string | null,
  ): Promise<SubTaskItem> => {
    return subTaskService.updateSubTask(subTaskId, { feedback });
  },

  // Phân công hoặc gỡ người làm (assigneeId = null để gỡ phân công)
  assignSubTask: async (
    subTaskId: string,
    assigneeId: string | null,
  ): Promise<SubTaskItem> => {
    return subTaskService.updateSubTask(subTaskId, { assigneeId });
  },

  // Cập nhật thứ tự kéo thả (position)
  updatePosition: async (subTaskId: string, position: number): Promise<SubTaskItem> => {
    return subTaskService.updateSubTask(subTaskId, { position });
  },

  // Xóa một công việc con
  deleteSubTask: async (subTaskId: string): Promise<DeleteSubTaskResponse> => {
    try {
      const response = await axiosInstance.delete<DeleteSubTaskResponse>(
        `/api/v1/sub-tasks/${subTaskId}`,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi deleteSubTask (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Lấy danh sách file minh chứng của SubTask
  getSubTaskFiles: async (subTaskId: string): Promise<SubTaskFileItem[]> => {
    try {
      const response = await axiosInstance.get<SubTaskFileItem[]>(
        `/api/v1/sub-tasks/${subTaskId}/files`,
      );
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getSubTaskFiles (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Tải file minh chứng lên SubTask (kèm callback tiến độ %)
  uploadFile: async (
    subTaskId: string,
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<SubTaskFileItem> => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axiosInstance.post<SubTaskFileItem>(
        `/api/v1/sub-tasks/${subTaskId}/files`,
        formData,
        buildUploadProgressConfig(file.size, onProgress),
      );
      onProgress?.(100);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi uploadFile (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Thay thế file cũ bằng file mới trên Cloudinary (kèm callback tiến độ %)
  replaceFile: async (
    fileId: string,
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<SubTaskFileItem> => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axiosInstance.patch<SubTaskFileItem>(
        `/api/v1/sub-task-files/${fileId}`,
        formData,
        buildUploadProgressConfig(file.size, onProgress),
      );
      onProgress?.(100);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi replaceFile (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // Xóa một file của SubTask
  deleteFile: async (fileId: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/api/v1/sub-task-files/${fileId}`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi deleteFile (Server):", error?.response?.data || error.message);
      throw error;
    }
  },
};
