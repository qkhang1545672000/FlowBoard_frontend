import axiosInstance from "@/lib/axios";

export enum SubTaskSource {
  TASK_LEADER = "TASK_LEADER",
  BOARD_REQUIRED = "BOARD_REQUIRED",
}

export interface SubTaskUserSummary {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export interface SubTaskItem {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  isRequired: boolean;
  source: SubTaskSource;
  position: number;
  assigneeId: string | null;
  assignee?: SubTaskUserSummary | null;
  assignedById: string | null;
  assignedBy?: SubTaskUserSummary | null;
  assignedAt: string | null;
  updatedById: string | null;
  updatedBy?: SubTaskUserSummary | null;
  startDate: string | null;
  dueDate: string | null;
  createdAt?: string;
  updatedAt?: string;
  timeLeft?: string;
  isOverdue?: boolean;
}

export interface CreateSubTaskPayload {
  taskId: string;
  title: string;
  completed?: boolean;
  isRequired?: boolean;
  source?: SubTaskSource;
  assigneeId?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface UpdateSubTaskPayload {
  title?: string;
  completed?: boolean;
  isRequired?: boolean;
  source?: SubTaskSource;
  position?: number;
  assigneeId?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface DeleteSubTaskResponse {
  message: string;
}

export const subTaskService = {
  // Lấy danh sách công việc con theo Task ID (kèm timeLeft, isOverdue & thông tin truy vết)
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

  // Cập nhật công việc con (tên, trạng thái, người làm, thời gian, vị trí, source/isRequired)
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

  // Bật / tắt trạng thái hoàn thành nhanh
  toggleCompleted: async (
    subTaskId: string,
    completed: boolean,
  ): Promise<SubTaskItem> => {
    return subTaskService.updateSubTask(subTaskId, { completed });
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
};
