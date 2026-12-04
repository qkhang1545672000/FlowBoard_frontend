import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  boardJobService,
  CreateBoardJobPayload,
  ReviewBoardJobPayload,
  UpdateBoardJobPayload,
} from "@/services/board-job.service";
import { BoardJobItem } from "@/components/workspace/BoardAssignedJobsModal";
import { WorkspaceAssignedJobRow } from "@/components/workspace/WorkspaceAssignedJobsModal";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

const getErrorMessage = (error: unknown, fallback = "Đã có lỗi xảy ra") => {
  const message = (
    error as {
      response?: { data?: { message?: string } };
    }
  )?.response?.data?.message;

  if (typeof message === "string") return message;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (error as any)?.error ?? fallback;
};

// Lấy danh sách BoardJob kèm file theo Board ID
export const useBoardJobs = (boardId?: string, options?: { enabled?: boolean }) => {
  const isEnabled =
    options?.enabled !== undefined ? options.enabled && !!boardId : !!boardId;

  return useQuery<BoardJobItem[]>({
    queryKey: ["board-jobs", boardId],
    queryFn: () => boardJobService.getJobsByBoard(boardId!),
    enabled: isEnabled,
  });
};
export const useWorkspaceBoardJobs = (
  workspaceId?: string,
  options?: { enabled?: boolean },
) => {
  const isEnabled =
    options?.enabled !== undefined ? options.enabled && !!workspaceId : !!workspaceId;

  return useQuery<WorkspaceAssignedJobRow[]>({
    queryKey: ["workspace-jobs", workspaceId],
    queryFn: () => boardJobService.getJobsByWorkspace(workspaceId!),
    enabled: isEnabled,
  });
};

// Tạo hạng mục kiểm tra / công việc cho Board
export const useCreateBoardJob = (boardId: string) => {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);
  return useMutation({
    mutationFn: (dto: CreateBoardJobPayload) => boardJobService.createJob(boardId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["board-jobs", boardId],
      });
      queryClient.invalidateQueries({
        queryKey: ["workspace-jobs", workspaceId],
      });
      toast.success("Thêm công việc giao thành công!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Thêm công việc giao thất bại"));
    },
  });
};

// Cập nhật thông tin / thời gian BoardJob
export const useUpdateBoardJob = (boardId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ jobId, dto }: { jobId: string; dto: UpdateBoardJobPayload }) =>
      boardJobService.updateJob(jobId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["board-jobs", boardId],
      });
      toast.success("Cập nhật công việc thành công!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Cập nhật công việc thất bại"));
    },
  });
};

// Đánh giá Đạt / Chưa đạt cho BoardJob
export const useReviewBoardJob = (boardId?: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      jobId,
      dto,
    }: {
      jobId: string;
      dto: ReviewBoardJobPayload;
      targetBoardId?: string;
    }) => boardJobService.reviewJob(jobId, dto),
    onSuccess: (_, variables) => {
      const effectiveBoardId = variables.targetBoardId ?? boardId;
      if (effectiveBoardId) {
        queryClient.invalidateQueries({
          queryKey: ["board-jobs", effectiveBoardId],
        });
        queryClient.invalidateQueries({
          queryKey: ["workspace-jobs"],
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: ["board-jobs"],
        });
        queryClient.invalidateQueries({
          queryKey: ["workspace-jobs"],
        });
      }
      toast.success("Đã cập nhật đánh giá công việc!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Đánh giá công việc thất bại"));
    },
  });
};

// Xóa BoardJob và các file liên quan
export const useDeleteBoardJob = (boardId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (jobId: string) => boardJobService.deleteJob(jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["board-jobs", boardId],
      });
      toast.success("Đã xóa công việc!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Xóa công việc thất bại"));
    },
  });
};

// Tải file minh chứng lên BoardJob
export const useUploadBoardJobFile = (boardId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ jobId, file }: { jobId: string; file: File }) =>
      boardJobService.uploadFile(jobId, file),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["board-jobs", boardId],
      });
      toast.success("Tải file minh chứng thành công!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Tải file thất bại"));
    },
  });
};

// Thay thế file cũ bằng file mới trên Cloudinary
export const useReplaceBoardJobFile = (boardId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ fileId, file }: { fileId: string; file: File }) =>
      boardJobService.replaceFile(fileId, file),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["board-jobs", boardId],
      });
      toast.success("Thay thế file thành công!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Thay thế file thất bại"));
    },
  });
};

// Xóa một file của BoardJob
export const useDeleteBoardJobFile = (boardId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (fileId: string) => boardJobService.deleteFile(fileId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["board-jobs", boardId],
      });
      toast.success("Đã xóa file!");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, "Xóa file thất bại"));
    },
  });
};
