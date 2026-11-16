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

      // Tạm thời tự "chế" ra một task giả lập để chèn ngay vào cache của board
      queryClient.setQueryData(["board", boardId], (old: any) => {
        if (!old) return old;

        // Tạo một task tạm thời với ID giả (ví dụ dùng Date.now())
        const optimisticTask: Task = {
          id: `temp-${Date.now()}`, // Tạo ID tạm thời
          title: newTaskData.title, // Lấy tiêu đề từ dữ liệu người dùng nhập
          columnId: newTaskData.columnId, // ID cột chứa task
          position: 1000, // Vị trí (có thể gán mặc định nếu thiếu)
          priority: newTaskData.priority ?? TaskPriority.MEDIUM, // Độ ưu tiên mặc định
          description: newTaskData?.description ?? "", // Mô tả (nếu có)
          dueDate: newTaskData.dueDate
            ? new Date(newTaskData.dueDate).toISOString()
            : undefined, // Ngày hết hạn
          startDate: new Date().toISOString(), // Ngày bắt đầu
          isCompleted: false, // Trạng thái hoàn thành mặc định
          labels: [], // Danh sách nhãn tạm thời
          members: [],
          progress: 0,
          timeRemaining: "0",
          createdAt: "0",
        };

        // Tìm cột tương ứng và nhét task tạm vào mảng tasks của cột đó
        return {
          ...old,
          columns: old.columns.map((col: any) =>
            col.id === newTaskData.columnId
              ? { ...col, tasks: [...col.tasks, optimisticTask] }
              : col,
          ),
        };
      });

      // Trả về context chứa dữ liệu cũ để dùng nếu có lỗi xảy ra
      return { previousBoard };
    },

    // ❌ BƯỚC 2: NẾU LỖI THÌ "QUAY XE" (Rollback lại dữ liệu cũ)
    onError: (err, newTaskData, context) => {
      if (context?.previousBoard) {
        queryClient.setQueryData(["board", boardId], context.previousBoard);
      }
    },

    // ✅ BƯỚC 3: KHI THÀNH CÔNG HOẶC THẤT BÌNH THÌ LUÔN SYNC LẠI VỚI SERVER
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs", { boardId }] });
    },

    onSuccess: (newTask: Task) => {
      // Phát socket realtime như bình thường
      if (socket && boardId) {
        socket.emit("create-task", {
          boardId,
          columnId: newTask.columnId,
          newTask: newTask,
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
