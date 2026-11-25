// src/hooks/useNotifications.ts
"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { notificationService } from "@/services/notification.service";
import { workSpaceService } from "@/services/workspace.service";
import { useAuthStore } from "@/store/useAuthStore";
import { NotificationItem } from "@/components/Notification/Notification";
import { toast } from "sonner";
import { useEffect, useRef } from "react";
const showNotificationToast = (
  n: NotificationItem,
  description: string,
  onDismiss: () => void,
) => {
  const baseOptions = {
    id: n.id,
    description,
    duration: Infinity,
    closeButton: true,
    onDismiss,
  };

  switch (n.type) {
    case "invite":
      // Màu vàng / amber nổi bật cho lời mời
      toast.warning(n.title, {
        ...baseOptions,
        className: "!bg-amber-950/90 !border-amber-500/50 !text-amber-100",
      });
      break;

    case "chat":
      // Màu xanh sky cho tin nhắn
      toast.info(n.title, {
        ...baseOptions,
        className: "!bg-sky-950/90 !border-sky-500/50 !text-sky-100",
      });
      break;

    case "workspace":
      // Màu indigo cho hoạt động workspace
      toast.info(n.title, {
        ...baseOptions,
        className: "!bg-indigo-950/90 !border-indigo-500/50 !text-indigo-100",
      });
      break;

    case "task":
      // Màu cam / amber cho task
      toast.warning(n.title, {
        ...baseOptions,
        className: "!bg-orange-950/90 !border-orange-500/50 !text-orange-100",
      });
      break;

    case "system":
      // Màu tím cho thông báo hệ thống
      toast(n.title, {
        ...baseOptions,
        className: "!bg-purple-950/90 !border-purple-500/50 !text-purple-100",
      });
      break;

    case "activity":
    default:
      toast.success(n.title, {
        ...baseOptions,
        className: "!bg-emerald-950/90 !border-emerald-500/50 !text-emerald-100",
      });
      break;
  }
};
// 1. Hook Query lấy danh sách thông báo
export const useNotifications = () => {
  const user = useAuthStore((state) => state.user);
  const knownNotificationIds = useRef<Set<string>>(new Set());
  const isInitialMount = useRef(true);

  const { mutate: markAsRead } = useMarkAsRead();

  const query = useQuery<NotificationItem[]>({
    queryKey: ["notifications"],
    queryFn: notificationService.getNotifications,
    enabled: !!user?.id,
    refetchInterval: 10000,
  });

  const { data: notifications = [] } = query;

  useEffect(() => {
    if (notifications.length === 0) return;

    const unreadList = notifications.filter((n) => n.unread);
    console.log("sdfsdfunRead", unreadList);
    if (isInitialMount.current) {
      unreadList.slice(0, 3).forEach((n, index) => {
        setTimeout(() => {
          showNotificationToast(n, "Bạn có thông báo chưa đọc", () => {
            markAsRead(n.id);
          });
        }, index * 400);
      });

      notifications.forEach((n) => knownNotificationIds.current.add(n.id));
      isInitialMount.current = false;
      return;
    }

    notifications.forEach((n) => {
      if (!knownNotificationIds.current.has(n.id)) {
        knownNotificationIds.current.add(n.id);

        if (n.unread) {
          showNotificationToast(n, "Bạn có hoạt động mới trong Workspace", () => {
            markAsRead(n.id);
          });
        }
      }
    });
  }, [notifications, markAsRead]);

  return query;
};

// 2. Hook Mutation đánh dấu đã đọc 1 thông báo
export const useMarkAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: unknown) => {
      const message = (
        error as {
          response?: { data?: { message?: string } };
        }
      )?.response?.data?.message;

      toast.error(
        typeof message === "string"
          ? message
          : // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ((error as any)?.error ?? "Không thể đánh dấu đã đọc"),
      );
    },
  });
};

// 3. Hook Mutation đánh dấu tất cả thông báo là đã đọc
export const useMarkAllAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: unknown) => {
      const message = (
        error as {
          response?: { data?: { message?: string } };
        }
      )?.response?.data?.message;

      toast.error(
        typeof message === "string"
          ? message
          : // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ((error as any)?.error ?? "Không thể đánh dấu tất cả là đã đọc"),
      );
    },
  });
};

// 4. Hook Mutation chấp nhận lời mời Workspace qua token
export const useAcceptInvitation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (token: string) => workSpaceService.acceptMemberWorkspace(token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["workspace"] }); // Cập nhật lại danh sách workspace
      toast.success("Gia nhập Workspace thành công!");
    },
    onError: (error: unknown) => {
      const message = (
        error as {
          response?: { data?: { message?: string } };
        }
      )?.response?.data?.message;

      toast.error(
        typeof message === "string"
          ? message
          : // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ((error as any)?.error ?? "Có lỗi xảy ra khi chấp nhận lời mời"),
      );
    },
  });
};
