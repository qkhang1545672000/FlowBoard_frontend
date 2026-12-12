import axiosInstance from "@/lib/axios";
import { CreateBoardDto, Board, BoardDetail, UpdateBoardDto } from "@/types/board";
import { taskOverdue } from "@/types/column";

export type SubTaskStatusType = "PENDING" | "PASSED" | "FAILED" | "REVIEW_REQUESTED";

export type SubTaskSourceType = "TASK_LEADER" | "BOARD_REQUIRED";

export interface SubTaskEvaluationFile {
  id: string;
  subTaskId: string;
  fileName: string;
  fileUrl: string;
  publicId?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  createdAt?: string;
  uploadedBy?: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
}

export interface SubTaskEvaluationItem {
  id: string;
  title: string;
  status: SubTaskStatusType;
  isRequired: boolean;
  source: SubTaskSourceType;
  position: number;
  startDate: string | Date | null;
  dueDate: string | Date | null;
  isOverdue: boolean;
  task: {
    id: string;
    title: string;
    columnId?: string;
    columnTitle: string;
  };
  assignee: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
  assignedBy: {
    id: string;
    name?: string | null;
    email?: string | null;
  } | null;
  fileCount: number;
  files: SubTaskEvaluationFile[];
}

export interface SubTaskFilesByTaskGroup {
  taskId: string;
  taskTitle: string;
  columnTitle: string;
  totalFiles: number;
  subTasks: Array<{
    subTaskId: string;
    subTaskTitle: string;
    status: SubTaskStatusType;
    isRequired: boolean;
    source: SubTaskSourceType;
    assigneeName: string | null;
    files: SubTaskEvaluationFile[];
  }>;
}

export interface BoardSubTaskEvaluationResponse {
  board: {
    id: string;
    title: string;
    workspaceId: string;
  };
  counts: {
    all: number;
    required: number;
    taskLeaderCreated: number;
    reviewRequested: number;
    passed: number;
    failed: number;
    totalFiles: number;
  };
  buckets: {
    all: SubTaskEvaluationItem[];
    required: SubTaskEvaluationItem[];
    taskLeaderCreated: SubTaskEvaluationItem[];
    reviewRequested: SubTaskEvaluationItem[];
    passed: SubTaskEvaluationItem[];
    failed: SubTaskEvaluationItem[];
  };
  filesByTask: SubTaskFilesByTaskGroup[];
}

export const boardService = {
  createBoard: async (dto: CreateBoardDto): Promise<Board> => {
    try {
      const response = await axiosInstance.post<Board>(`/api/v1/boards`, dto);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi createBoard (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  deteleBoard: async (boardId: string): Promise<Board> => {
    try {
      const response = await axiosInstance.delete<Board>(`/api/v1/boards/${boardId}`);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi createBoard (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  // lấy chi tiết của board theo boardId
  getBoardDetailByBoardId: async (boardId: string): Promise<BoardDetail> => {
    try {
      const response = await axiosInstance.get<BoardDetail>(`/api/v1/boards/${boardId}`);

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getBoardDetailByBoardId (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  updateBoard: async ({
    id,
    dto,
  }: {
    id: string;
    dto: UpdateBoardDto;
  }): Promise<Board> => {
    try {
      console.log("chay");
      const response = await axiosInstance.patch<Board>(`/api/v1/boards/${id}`, dto);

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Lỗi updateBoard (Server):", error?.response?.data || error.message);
      throw error;
    }
  },

  getOverdueTasks: async (): Promise<taskOverdue[]> => {
    try {
      const overdue = 3;
      const response = await axiosInstance.get<taskOverdue[]>(
        `/api/v1/boards/approaching-overdue?days=${overdue}`,
      );

      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getOverdueTasks (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },

  // Tổng hợp sub-task & file minh chứng theo boardId để đánh giá
  getBoardSubTaskEvaluation: async (
    boardId: string,
  ): Promise<BoardSubTaskEvaluationResponse> => {
    try {
      const response = await axiosInstance.get<BoardSubTaskEvaluationResponse>(
        `/api/v1/boards/${boardId}/sub-tasks/evaluation`,
      );
      console.log("kiemr tra trong service", response.data);
      return response.data;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error(
        "Lỗi getBoardSubTaskEvaluation (Server):",
        error?.response?.data || error.message,
      );
      throw error;
    }
  },
};
