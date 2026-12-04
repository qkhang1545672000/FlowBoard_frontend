import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CreateSubTaskPayload,
  ReviewSubTaskPayload,
  SubTaskFileItem,
  SubTaskItem,
  SubTaskStatus,
  subTaskService,
  UpdateSubTaskPayload,
} from "@/services/sub-task.service";

const getErrorMessage = (error: unknown, fallback = "Đã có lỗi xảy ra") => {
  const message = (
    error as {
      response?: { data?: { message?: string | string[] } };
    }
  )?.response?.data?.message;

  if (Array.isArray(message)) return message.join(", ");
  if (typeof message === "string") return message;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (error as any)?.error ?? fallback;
};

export const subTaskKeys = {
  all: ["sub-tasks"] as const,
  byTask: (taskId?: string) => ["sub-tasks", taskId] as const,
  files: (subTaskId?: string) => ["sub-task-files", subTaskId] as const,
};

// Lấy danh sách công việc con theo Task ID
export const useSubTasks = (taskId?: string, options?: { enabled?: boolean }) => {
  const isEnabled =
    options?.enabled !== undefined ? options.enabled && !!taskId : !!taskId;

  return useQuery<SubTaskItem[]>({
    queryKey: subTaskKeys.byTask(taskId),
    queryFn: () => subTaskService.getSubTasksByTask(taskId!),
    enabled: isEnabled,
  });
};

// Tạo công việc con mới
export const useCreateSubTask = (taskId: string, options?: { boardId?: string }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: Omit<CreateSubTaskPayload, "taskId"> & { taskId?: string }) =>
      subTaskService.createSubTask({
        ...dto,
        taskId: dto.taskId ?? taskId,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(taskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      toast.success("Thêm công việc con thành công!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Thêm công việc con thất bại"));
    },
  });
};

// Cập nhật công việc con (tên, trạng thái, người làm, nhận xét, thời gian, vị trí, source)
export const useUpdateSubTask = (
  taskId: string,
  options?: { boardId?: string; silentToast?: boolean },
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      subTaskId,
      dto,
    }: {
      subTaskId: string;
      dto: UpdateSubTaskPayload;
      targetTaskId?: string;
    }) => subTaskService.updateSubTask(subTaskId, dto),
    onSuccess: (_, variables) => {
      const effectiveTaskId = variables.targetTaskId ?? taskId;
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(effectiveTaskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      if (!options?.silentToast) {
        toast.success("Cập nhật công việc con thành công!");
      }
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Cập nhật công việc con thất bại"));
    },
  });
};

// Đánh giá và ghi lời nhận xét cho SubTask
export const useReviewSubTask = (
  taskId: string,
  options?: { boardId?: string; silentToast?: boolean },
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      subTaskId,
      dto,
    }: {
      subTaskId: string;
      dto: ReviewSubTaskPayload;
      targetTaskId?: string;
    }) => subTaskService.reviewSubTask(subTaskId, dto),
    onSuccess: (_, variables) => {
      const effectiveTaskId = variables.targetTaskId ?? taskId;
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(effectiveTaskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      if (!options?.silentToast) {
        toast.success("Đã lưu đánh giá và nhận xét!");
      }
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Đánh giá công việc con thất bại"));
    },
  });
};

// Cập nhật nhanh trạng thái SubTask
export const useUpdateSubTaskStatus = (
  taskId: string,
  options?: { boardId?: string },
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      subTaskId,
      status,
    }: {
      subTaskId: string;
      status: SubTaskStatus;
      targetTaskId?: string;
    }) => subTaskService.updateStatus(subTaskId, status),
    onSuccess: (_, variables) => {
      const effectiveTaskId = variables.targetTaskId ?? taskId;
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(effectiveTaskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Cập nhật trạng thái thất bại"));
    },
  });
};

// Giữ alias này nếu có chỗ đang import tên cũ, nhưng dùng status: SubTaskStatus
export const useToggleSubTaskCompleted = useUpdateSubTaskStatus;

// Phân công hoặc gỡ người làm (assigneeId = null để gỡ)
export const useAssignSubTask = (taskId: string, options?: { boardId?: string }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      subTaskId,
      assigneeId,
    }: {
      subTaskId: string;
      assigneeId: string | null;
      targetTaskId?: string;
    }) => subTaskService.assignSubTask(subTaskId, assigneeId),
    onSuccess: (_, variables) => {
      const effectiveTaskId = variables.targetTaskId ?? taskId;
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(effectiveTaskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      toast.success(
        variables.assigneeId
          ? "Phân công công việc con thành công!"
          : "Đã gỡ phân công công việc con!",
      );
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Phân công công việc con thất bại"));
    },
  });
};

// Xóa công việc con
export const useDeleteSubTask = (taskId: string, options?: { boardId?: string }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (subTaskId: string) => subTaskService.deleteSubTask(subTaskId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(taskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      toast.success("Đã xóa công việc con!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Xóa công việc con thất bại"));
    },
  });
};

// Lấy danh sách file minh chứng của SubTask
export const useSubTaskFiles = (subTaskId?: string, options?: { enabled?: boolean }) => {
  const isEnabled =
    options?.enabled !== undefined ? options.enabled && !!subTaskId : !!subTaskId;

  return useQuery<SubTaskFileItem[]>({
    queryKey: subTaskKeys.files(subTaskId),
    queryFn: () => subTaskService.getSubTaskFiles(subTaskId!),
    enabled: isEnabled,
  });
};

// Tải file minh chứng lên SubTask
export const useUploadSubTaskFile = (taskId: string, options?: { boardId?: string }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      subTaskId,
      file,
      onProgress,
    }: {
      subTaskId: string;
      file: File;
      targetTaskId?: string;
      onProgress?: (percent: number) => void;
    }) => subTaskService.uploadFile(subTaskId, file, onProgress),
    onSuccess: (_, variables) => {
      const effectiveTaskId = variables.targetTaskId ?? taskId;
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.files(variables.subTaskId),
      });
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(effectiveTaskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      toast.success("Tải file minh chứng thành công!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Tải file minh chứng thất bại"));
    },
  });
};

export const useReplaceSubTaskFile = (taskId: string, options?: { boardId?: string }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      fileId,
      file,
      onProgress,
    }: {
      fileId: string;
      subTaskId: string;
      file: File;
      targetTaskId?: string;
      onProgress?: (percent: number) => void;
    }) => subTaskService.replaceFile(fileId, file, onProgress),
    onSuccess: (_, variables) => {
      const effectiveTaskId = variables.targetTaskId ?? taskId;
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.files(variables.subTaskId),
      });
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(effectiveTaskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      toast.success("Thay thế file minh chứng thành công!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Thay thế file minh chứng thất bại"));
    },
  });
};

// Xóa một file minh chứng của SubTask
export const useDeleteSubTaskFile = (taskId: string, options?: { boardId?: string }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      fileId,
    }: {
      fileId: string;
      subTaskId: string;
      targetTaskId?: string;
    }) => subTaskService.deleteFile(fileId),
    onSuccess: (_, variables) => {
      const effectiveTaskId = variables.targetTaskId ?? taskId;
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.files(variables.subTaskId),
      });
      queryClient.invalidateQueries({
        queryKey: subTaskKeys.byTask(effectiveTaskId),
      });
      if (options?.boardId) {
        queryClient.invalidateQueries({
          queryKey: ["board", options.boardId],
        });
      }
      toast.success("Đã xóa file minh chứng!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Xóa file minh chứng thất bại"));
    },
  });
};
