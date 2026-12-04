import { MoveTaskDto, taskService } from "@/services/task.service";
import { Column, createTask, Task } from "@/types/column";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSocket } from "./useSocket";
import { TaskPriority } from "@/types";
import { date } from "zod";

export const useCreateTask = (boardId: string) => {
  const queryClient = useQueryClient();
  const socket = useSocket();

  return useMutation({
    mutationFn: (data: createTask) => taskService.createTask(data),

    // 🚀 BƯỚC 1: CẬP NHẬT LẠC QUAN (Chạy TRƯỚC KHI request gửi đi)
    onMutate: async (newTaskData) => {
      // Hủy mọi tiến trình refetch đang chạy để không làm ghi đè dữ liệu lạc quan của chúng ta
      await queryClient.cancelQueries({ queryKey: ["board", boardId] });

      // Lấy snapshot dữ liệu cũ trước khi thay đổi (để phòng hờ có lỗi thì rollback lại)
      const previousBoard = queryClient.getQueryData(["board", boardId]);

      const tempTaskId = `temp-${Date.now()}`;

      // Chèn task tạm thời vào cache của board (mặc định members: [] - chưa có thành viên)
      queryClient.setQueryData(["board", boardId], (old: any) => {
        if (!old || !Array.isArray(old.columns)) return old;

        return {
          ...old,
          columns: old.columns.map((col: any) => {
            if (col.id !== newTaskData.columnId) return col;

            const existingTasks = Array.isArray(col.tasks) ? col.tasks : [];
            const lastPosition = existingTasks.reduce((max: number, t: any) => {
              const pos = Number(t?.position ?? 0);
              return Number.isFinite(pos) && pos > max ? pos : max;
            }, 0);

            const optimisticTask: Task = {
              id: tempTaskId,
              title: newTaskData.title,
              columnId: newTaskData.columnId,
              position: lastPosition + 1000,
              priority: newTaskData.priority ?? TaskPriority.MEDIUM,
              description: newTaskData?.description ?? "",
              dueDate: newTaskData.dueDate
                ? new Date(newTaskData.dueDate).toISOString()
                : undefined,
              startDate: new Date().toISOString(),
              isCompleted: false,
              labels: [],
              members: [],
              progress: 0,
              timeRemaining: "0",
              createdAt: new Date().toISOString(),
            };

            return {
              ...col,
              tasks: [...existingTasks, optimisticTask],
            };
          }),
        };
      });

      // Trả về context chứa dữ liệu cũ và tempTaskId để dùng khi rollback hoặc thay thế
      return { previousBoard, tempTaskId };
    },

    // ❌ BƯỚC 2: NẾU LỖI THÌ "QUAY XE" (Rollback lại dữ liệu cũ)
    onError: (err, newTaskData, context) => {
      if (context?.previousBoard) {
        queryClient.setQueryData(["board", boardId], context.previousBoard);
      }
    },

    // ✅ BƯỚC 3: KHI THÀNH CÔNG HOẶC THẤT BẠI THÌ LUÔN SYNC LẠI VỚI SERVER
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs", { boardId }] });
    },

    onSuccess: (newTask: Task, _variables, context: any) => {
      // Thay thế task tạm bằng task thật từ server (với members: [] và ID thật)
      queryClient.setQueryData(["board", boardId], (old: any) => {
        if (!old || !Array.isArray(old.columns)) return old;

        return {
          ...old,
          columns: old.columns.map((col: any) => {
            if (col.id !== newTask.columnId) return col;

            const existingTasks = Array.isArray(col.tasks) ? col.tasks : [];
            const hasTemp = existingTasks.some((t: any) => t.id === context?.tempTaskId);
            const hasReal = existingTasks.some((t: any) => t.id === newTask.id);

            const normalizedNewTask = {
              ...newTask,
              members: Array.isArray(newTask.members) ? newTask.members : [],
            };

            if (hasTemp) {
              return {
                ...col,
                tasks: existingTasks.map((t: any) =>
                  t.id === context?.tempTaskId ? normalizedNewTask : t,
                ),
              };
            }

            if (hasReal) {
              return {
                ...col,
                tasks: existingTasks.map((t: any) =>
                  t.id === newTask.id ? normalizedNewTask : t,
                ),
              };
            }

            return {
              ...col,
              tasks: [...existingTasks, normalizedNewTask],
            };
          }),
        };
      });

      // Phát socket realtime như bình thường
      if (socket && boardId) {
        socket.emit("create-task", {
          boardId,
          columnId: newTask.columnId,
          newTask,
        });
      }
    },
  });
};

export const useMoveTask = (boardId: string) => {
  const queryClient = useQueryClient();
  const socket = useSocket();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: MoveTaskDto }) =>
      taskService.moveTask(id, dto),
    onSuccess: (_, newColumn) => {
      // Refresh dữ liệu board sau khi di chuyển thành công
      queryClient.invalidateQueries({
        queryKey: ["board", boardId],
      });
      if (socket && boardId) {
        socket.emit("typeLock-column", {
          boardId,
          columnId: newColumn.id,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          typeLock: (newColumn as any).lock_type,
        });
      }
    },
  });
};

export const useDeleteTask = (boardId: string) => {
  const queryClient = useQueryClient();
  // const socket = useSocket();
  return useMutation({
    mutationFn: (taskId: string) => taskService.deleteTask(taskId),
    onSuccess: (newTask: Task) => {
      // Tự động refetch lại API Workspace Detail để cập nhật danh sách Board mới
      queryClient.invalidateQueries({
        queryKey: ["board", boardId],
      });
      // if (socket && boardId) {
      //   socket.emit("create-task", {
      //     boardId,
      //     columnId: newTask.columnId,
      //     newTask: newTask,
      //   });
      // }
    },
  });
};

export const useUpdateAssignTask = (boardId: string) => {
  const queryClient = useQueryClient();
  // const socket = useSocket();
  return useMutation({
    mutationFn: ({
      taskId,
      userIds,
      leaderId,
    }: {
      taskId: string;
      userIds: string[];
      leaderId: string | null;
    }) => taskService.updateAssign(taskId, userIds, leaderId),
    onSuccess: (newTask: Task) => {
      // Tự động refetch lại API Workspace Detail để cập nhật danh sách Board mới
      queryClient.invalidateQueries({
        queryKey: ["board", boardId],
      });
      // if (socket && boardId) {
      //   socket.emit("create-task", {
      //     boardId,
      //     columnId: newTask.columnId,
      //     newTask: newTask,
      //   });
      // }
    },
  });
};

export const useUpdateTask = (boardId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      taskId,
      ...payload
    }: {
      taskId: string;
      priority?: TaskPriority;
      startDate?: string | null;
      dueDate?: string | null;
      isCompleted?: boolean;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      [key: string]: any;
    }) => taskService.updateTask(taskId, payload),

    onSuccess: (_, task) => {
      // Tự động refetch lại Board data
      queryClient.invalidateQueries({
        queryKey: ["board", boardId],
      });
      queryClient.invalidateQueries({
        queryKey: ["subtasks", task.taskId],
      });
    },
  });
};
