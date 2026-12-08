"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  ListChecks,
  ShieldAlert,
  UserCheck,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  ExternalLink,
  Layers,
  AlertTriangle,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronRight,
  Loader2,
  MessageSquareQuote,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useBoardSubTaskEvaluation } from "@/hooks/useBoard";
import { useReviewSubTask } from "@/hooks/useSubTask"; // Đổi đường dẫn cho đúng file hook của bạn nếu khác
import { SubTaskEvaluationItem, SubTaskStatusType } from "@/services/board.service";
import { SubTaskStatus } from "@/services/sub-task.service";

interface BoardSubTaskEvaluationModalProps {
  boardId: string;
  boardTitle?: string;
  isOpen: boolean;
  onClose: () => void;
}

type BucketKey =
  | "all"
  | "required"
  | "taskLeaderCreated"
  | "reviewRequested"
  | "passed"
  | "failed"
  | "files";

type EvaluableStatus =
  | SubTaskStatus.PASSED
  | SubTaskStatus.FAILED
  | SubTaskStatus.PENDING;

interface GroupedTaskSubTasks {
  taskId: string;
  taskTitle: string;
  columnTitle: string;
  items: SubTaskEvaluationItem[];
  passedCount: number;
  fileCount: number;
}

function getStatusBadge(status: SubTaskStatusType) {
  switch (status) {
    case "PASSED":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
          <CheckCircle2 className="w-3 h-3" />
          PASSED
        </span>
      );
    case "FAILED":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0">
          <XCircle className="w-3 h-3" />
          FAILED
        </span>
      );
    case "REVIEW_REQUESTED":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
          <Clock className="w-3 h-3" />
          Yêu cầu đánh giá
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-700/70 text-slate-300 border border-slate-600/50 shrink-0">
          PENDING
        </span>
      );
  }
}

function formatFileSize(bytes?: number | null) {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BoardSubTaskEvaluationModal({
  boardId,
  boardTitle,
  isOpen,
  onClose,
}: BoardSubTaskEvaluationModalProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<BucketKey>("all");
  const [selectedTaskId, setSelectedTaskId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [collapsedTaskIds, setCollapsedTaskIds] = useState<Record<string, boolean>>({});
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});

  const { data, isLoading, isError, refetch, isFetching } = useBoardSubTaskEvaluation(
    boardId,
    {
      enabled: isOpen && !!boardId,
    },
  );

  // Tra cứu taskId tương ứng của từng subTaskId để truyền targetTaskId chuẩn xác
  const subTaskToTaskIdMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of data?.buckets.all ?? []) {
      map.set(item.id, item.task.id);
    }
    for (const group of data?.filesByTask ?? []) {
      for (const st of group.subTasks) {
        if (!map.has(st.subTaskId)) {
          map.set(st.subTaskId, group.taskId);
        }
      }
    }
    return map;
  }, [data]);

  const fallbackTaskId =
    selectedTaskId !== "ALL" ? selectedTaskId : (data?.buckets.all?.[0]?.task.id ?? "");

  const reviewMutation = useReviewSubTask(fallbackTaskId, { boardId });

  // Đồng bộ sẵn lời nhận xét hiện có vào state nhập liệu khi dữ liệu tải về
  useEffect(() => {
    if (!data?.buckets.all) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFeedbackDrafts((prev) => {
      const next = { ...prev };
      for (const item of data.buckets.all) {
        const existingFeedback = (
          item as SubTaskEvaluationItem & { feedback?: string | null }
        ).feedback;
        if (next[item.id] === undefined && existingFeedback) {
          next[item.id] = existingFeedback;
        }
      }
      return next;
    });
  }, [data]);

  const triggerReview = (
    subTaskId: string,
    status: EvaluableStatus | SubTaskStatusType,
    currentFeedback?: string | null,
  ) => {
    if (reviewMutation.isPending) return;

    const rawDraft = feedbackDrafts[subTaskId];
    const trimmed =
      rawDraft !== undefined ? rawDraft.trim() : (currentFeedback ?? "").trim();
    const targetTaskId = subTaskToTaskIdMap.get(subTaskId) || fallbackTaskId;

    setEvaluatingId(subTaskId);
    reviewMutation.mutate(
      {
        subTaskId,
        targetTaskId,
        dto: {
          status: status as SubTaskStatus,
          feedback: trimmed || null,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: ["board", boardId, "sub-tasks-evaluation"],
          });
          queryClient.invalidateQueries({
            queryKey: ["task"],
          });
        },
        onSettled: () => {
          setEvaluatingId(null);
        },
      },
    );
  };

  const handleEvaluateSubTask = (
    subTaskId: string,
    status: EvaluableStatus,
    currentFeedback?: string | null,
  ) => {
    triggerReview(subTaskId, status, currentFeedback);
  };

  const handleSaveFeedbackOnly = (
    subTaskId: string,
    currentStatus: SubTaskStatusType,
    existingFeedback?: string | null,
  ) => {
    triggerReview(subTaskId, currentStatus, existingFeedback);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const toggleTaskCollapse = (taskId: string) => {
    setCollapsedTaskIds((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }));
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const taskOptions = useMemo(() => {
    const map = new Map<string, { id: string; title: string; columnTitle: string }>();
    for (const item of data?.buckets.all ?? []) {
      if (!map.has(item.task.id)) {
        map.set(item.task.id, {
          id: item.task.id,
          title: item.task.title,
          columnTitle: item.task.columnTitle,
        });
      }
    }
    return Array.from(map.values());
  }, [data]);

  const groupedTasks: GroupedTaskSubTasks[] = useMemo(() => {
    if (!data || activeTab === "files") return [];

    const rawList = data.buckets[activeTab] ?? [];

    const filtered = rawList.filter((item) => {
      if (selectedTaskId !== "ALL" && item.task.id !== selectedTaskId) {
        return false;
      }
      if (!normalizedSearch) return true;

      const feedbackText =
        (item as SubTaskEvaluationItem & { feedback?: string | null }).feedback ?? "";
      const matchSubTask = item.title.toLowerCase().includes(normalizedSearch);
      const matchTask = item.task.title.toLowerCase().includes(normalizedSearch);
      const matchAssignee = (item.assignee?.name ?? "")
        .toLowerCase()
        .includes(normalizedSearch);
      const matchFeedback = feedbackText.toLowerCase().includes(normalizedSearch);
      const matchFile = item.files.some((f) =>
        f.fileName.toLowerCase().includes(normalizedSearch),
      );

      return matchSubTask || matchTask || matchAssignee || matchFeedback || matchFile;
    });

    const groupMap = new Map<string, GroupedTaskSubTasks>();

    for (const item of filtered) {
      if (!groupMap.has(item.task.id)) {
        groupMap.set(item.task.id, {
          taskId: item.task.id,
          taskTitle: item.task.title,
          columnTitle: item.task.columnTitle,
          items: [],
          passedCount: 0,
          fileCount: 0,
        });
      }

      const group = groupMap.get(item.task.id)!;
      group.items.push(item);
      if (item.status === "PASSED") group.passedCount += 1;
      group.fileCount += item.fileCount;
    }

    return Array.from(groupMap.values());
  }, [data, activeTab, selectedTaskId, normalizedSearch]);

  const filteredFilesByTask = useMemo(() => {
    const groups = data?.filesByTask ?? [];

    return groups
      .filter((g) => selectedTaskId === "ALL" || g.taskId === selectedTaskId)
      .map((g) => {
        if (!normalizedSearch) return g;
        const taskMatches = g.taskTitle.toLowerCase().includes(normalizedSearch);

        const matchingSubTasks = g.subTasks
          .map((st) => {
            const subTaskMatches = st.subTaskTitle
              .toLowerCase()
              .includes(normalizedSearch);
            const matchingFiles = st.files.filter((f) =>
              f.fileName.toLowerCase().includes(normalizedSearch),
            );

            if (taskMatches || subTaskMatches) return st;
            if (matchingFiles.length > 0) {
              return { ...st, files: matchingFiles };
            }
            return null;
          })
          .filter((st): st is NonNullable<typeof st> => st !== null);

        const totalFiles = matchingSubTasks.reduce((acc, st) => acc + st.files.length, 0);

        return {
          ...g,
          totalFiles,
          subTasks: matchingSubTasks,
        };
      })
      .filter((g) => g.subTasks.length > 0);
  }, [data, selectedTaskId, normalizedSearch]);

  const handleRefreshAndCollapseAll = () => {
    const nextCollapsed: Record<string, boolean> = {};

    for (const group of groupedTasks) {
      nextCollapsed[group.taskId] = true;
    }
    for (const group of filteredFilesByTask) {
      nextCollapsed[group.taskId] = true;
    }
    for (const task of taskOptions) {
      nextCollapsed[task.id] = true;
    }

    setCollapsedTaskIds(nextCollapsed);
    refetch();
  };

  if (!isOpen || typeof document === "undefined") return null;

  const counts = data?.counts ?? {
    all: 0,
    required: 0,
    taskLeaderCreated: 0,
    reviewRequested: 0,
    passed: 0,
    failed: 0,
    totalFiles: 0,
  };

  const tabs: Array<{
    key: BucketKey;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    {
      key: "all",
      label: "Tất cả",
      count: counts.all,
      icon: <ListChecks className="w-3.5 h-3.5" />,
    },
    {
      key: "required",
      label: "Bắt buộc",
      count: counts.required,
      icon: <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />,
    },
    {
      key: "taskLeaderCreated",
      label: "Do Task Leader tạo",
      count: counts.taskLeaderCreated,
      icon: <UserCheck className="w-3.5 h-3.5 text-indigo-400" />,
    },
    {
      key: "reviewRequested",
      label: "Yêu cầu đánh giá",
      count: counts.reviewRequested,
      icon: <Clock className="w-3.5 h-3.5 text-sky-400" />,
    },
    {
      key: "passed",
      label: "PASSED",
      count: counts.passed,
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
    },
    {
      key: "failed",
      label: "FAILED",
      count: counts.failed,
      icon: <XCircle className="w-3.5 h-3.5 text-rose-400" />,
    },
    {
      key: "files",
      label: "File minh chứng",
      count: counts.totalFiles,
      icon: <FileText className="w-3.5 h-3.5 text-violet-400" />,
    },
  ];

  const totalVisibleSubTasks = groupedTasks.reduce((sum, g) => sum + g.items.length, 0);

  const renderEvaluationBox = (
    subTaskId: string,
    status: SubTaskStatusType,
    existingFeedback?: string | null,
  ) => {
    const isItemLoading = evaluatingId === subTaskId && reviewMutation.isPending;
    const draftValue =
      feedbackDrafts[subTaskId] !== undefined
        ? feedbackDrafts[subTaskId]
        : (existingFeedback ?? "");

    const hasFeedbackChanged = draftValue.trim() !== (existingFeedback ?? "").trim();

    return (
      <div className="mt-2 pt-2 border-t border-slate-800/70 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <MessageSquareQuote className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={draftValue}
            disabled={isItemLoading}
            onChange={(e) =>
              setFeedbackDrafts((prev) => ({
                ...prev,
                [subTaskId]: e.target.value,
              }))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" && hasFeedbackChanged) {
                e.preventDefault();
                handleSaveFeedbackOnly(subTaskId, status, existingFeedback);
              }
            }}
            placeholder="Nhập lời nhận xét đánh giá sub-task..."
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isItemLoading || !hasFeedbackChanged}
            onClick={() => handleSaveFeedbackOnly(subTaskId, status, existingFeedback)}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/35 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            {isItemLoading && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>Gửi nhận xét</span>
          </button>
          {status === SubTaskStatus.REVIEW_REQUESTED ||
          status === SubTaskStatus.PENDING ? (
            <>
              <button
                type="button"
                disabled={isItemLoading}
                onClick={() =>
                  handleEvaluateSubTask(subTaskId, SubTaskStatus.PASSED, existingFeedback)
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors cursor-pointer disabled:opacity-50">
                {isItemLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3 h-3" />
                )}
                <span>Đạt</span>
              </button>

              <button
                type="button"
                disabled={isItemLoading}
                onClick={() =>
                  handleEvaluateSubTask(subTaskId, SubTaskStatus.FAILED, existingFeedback)
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 transition-colors cursor-pointer disabled:opacity-50">
                {isItemLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <XCircle className="w-3 h-3" />
                )}
                <span>Không đạt</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isItemLoading}
                onClick={() =>
                  handleEvaluateSubTask(
                    subTaskId,
                    status === SubTaskStatus.PASSED
                      ? SubTaskStatus.FAILED
                      : SubTaskStatus.PASSED,
                    existingFeedback,
                  )
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50">
                {isItemLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>
                  {status === SubTaskStatus.PASSED
                    ? "Đổi thành Không đạt"
                    : "Đổi thành Đạt"}
                </span>
              </button>

              <button
                type="button"
                disabled={isItemLoading}
                onClick={() =>
                  handleEvaluateSubTask(
                    subTaskId,
                    SubTaskStatus.PENDING,
                    existingFeedback,
                  )
                }
                title="Đưa trạng thái sub-task về PENDING"
                className="inline-flex items-center gap-1 h-8 px-2 rounded-lg text-[11px] font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50">
                {isItemLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>Về PENDING</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      onClick={onClose}>
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-900/90">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 shrink-0">
                <ListChecks className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-100 truncate">
                  Tổng hợp SubTask & Minh chứng đánh giá
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  Board: {boardTitle || data?.board.title || boardId}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshAndCollapseAll}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Đóng modal">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thanh tìm kiếm + Lọc Task + Tabs */}
        <div className="px-6 py-3 border-b border-slate-800/80 bg-slate-950/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên SubTask, Task, người làm, nhận xét hoặc file..."
                className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-slate-800/90 text-xs text-slate-100 placeholder:text-slate-500 border border-slate-700 focus:outline-none focus:border-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  aria-label="Xóa từ khóa tìm kiếm">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400 shrink-0">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              <span>Task:</span>
              <select
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500 max-w-[240px]">
                <option value="ALL">Tất cả Task ({taskOptions.length})</option>
                {taskOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} {t.columnTitle ? `(${t.columnTitle})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-all cursor-pointer ${
                    active
                      ? "bg-indigo-600/25 text-indigo-200 border-indigo-500/50 shadow-sm"
                      : "bg-slate-800/50 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800"
                  }`}>
                  {tab.icon}
                  <span>{tab.label}</span>
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-slate-900/80 text-slate-300">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nội dung chính */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {isLoading ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Đang tổng hợp dữ liệu sub-task và file minh chứng...
            </div>
          ) : isError ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm text-rose-400">
                Không thể tải dữ liệu tổng hợp đánh giá sub-task.
              </p>
              <button
                type="button"
                onClick={handleRefreshAndCollapseAll}
                className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer">
                Thử lại
              </button>
            </div>
          ) : activeTab === "files" ? (
            filteredFilesByTask.length === 0 ? (
              <div className="py-14 text-center text-sm text-slate-400">
                Không tìm thấy file minh chứng phù hợp.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredFilesByTask.map((taskGroup) => (
                  <div
                    key={taskGroup.taskId}
                    className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-800/50 border-b border-slate-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shrink-0">
                          Task
                        </span>
                        <span className="text-sm font-semibold text-slate-100 truncate">
                          {taskGroup.taskTitle}
                        </span>
                        {taskGroup.columnTitle && (
                          <span className="text-xs text-slate-400 shrink-0 hidden sm:inline">
                            - {taskGroup.columnTitle}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">
                        {taskGroup.totalFiles} file
                      </span>
                    </div>

                    <div className="p-3.5 space-y-2.5">
                      {taskGroup.subTasks.map((st) => {
                        const stFeedback = (
                          st as typeof st & { feedback?: string | null }
                        ).feedback;

                        return (
                          <div
                            key={st.subTaskId}
                            className="rounded-lg border border-slate-800/80 bg-slate-900/75 p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs font-semibold text-slate-100 truncate">
                                  {st.subTaskTitle}
                                </span>
                                {st.isRequired && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                                    Bắt buộc
                                  </span>
                                )}
                                {st.assigneeName && (
                                  <span className="text-[11px] text-slate-400 truncate">
                                    - {st.assigneeName}
                                  </span>
                                )}
                              </div>

                              {getStatusBadge(st.status)}
                            </div>

                            {stFeedback && (
                              <div className="text-[11px] text-slate-300 bg-slate-800/60 border border-slate-700/60 rounded-lg px-2.5 py-1.5">
                                <span className="text-slate-400 font-medium">
                                  Nhận xét:{" "}
                                </span>
                                {stFeedback}
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {st.files.map((file) => (
                                <a
                                  key={file.id}
                                  href={file.fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs text-slate-200 transition-colors">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FileText className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                                    <span className="truncate font-medium">
                                      {file.fileName}
                                    </span>
                                    {file.fileSize ? (
                                      <span className="text-[11px] text-slate-400 shrink-0">
                                        ({formatFileSize(file.fileSize)})
                                      </span>
                                    ) : null}
                                  </div>
                                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                </a>
                              ))}
                            </div>

                            {renderEvaluationBox(st.subTaskId, st.status, stFeedback)}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : groupedTasks.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Không tìm thấy sub-task nào khớp với bộ lọc hoặc từ khóa.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Hiển thị{" "}
                  <strong className="text-slate-200">{totalVisibleSubTasks}</strong>{" "}
                  sub-task thuộc{" "}
                  <strong className="text-slate-200">{groupedTasks.length}</strong> task
                </span>
              </div>

              {groupedTasks.map((group) => {
                const isCollapsed = Boolean(collapsedTaskIds[group.taskId]);

                return (
                  <div
                    key={group.taskId}
                    className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleTaskCollapse(group.taskId)}
                      className="w-full px-4 py-3 bg-slate-800/55 hover:bg-slate-800/80 border-b border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer">
                      <div className="flex items-center gap-2 min-w-0">
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shrink-0">
                          Task
                        </span>
                        <span className="text-sm font-semibold text-slate-100 truncate">
                          {group.taskTitle}
                        </span>
                        {group.columnTitle && (
                          <span className="text-xs text-slate-400 shrink-0 hidden sm:inline">
                            - {group.columnTitle}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs shrink-0">
                        <span className="px-2 py-0.5 rounded bg-slate-900/80 text-slate-300 border border-slate-700/70">
                          {group.passedCount}/{group.items.length} PASSED
                        </span>
                        {group.fileCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                            <FileText className="w-3 h-3" />
                            {group.fileCount} file
                          </span>
                        )}
                      </div>
                    </button>

                    {!isCollapsed && (
                      <div className="divide-y divide-slate-800/70">
                        {group.items.map((item) => {
                          const itemFeedback = (
                            item as SubTaskEvaluationItem & {
                              feedback?: string | null;
                            }
                          ).feedback;

                          return (
                            <div
                              key={item.id}
                              className="px-4 py-3 hover:bg-slate-900/60 transition-colors space-y-2">
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs sm:text-sm font-medium text-slate-100">
                                      {item.title}
                                    </span>
                                    {item.isRequired && (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                        Bắt buộc
                                      </span>
                                    )}
                                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                                      {item.source === "BOARD_REQUIRED"
                                        ? "Board yêu cầu"
                                        : "Task Leader tạo"}
                                    </span>
                                    {item.isOverdue && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                        <AlertTriangle className="w-2.5 h-2.5" />
                                        Quá hạn
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                                    <span>
                                      Phụ trách:{" "}
                                      <strong className="text-slate-200 font-medium">
                                        {item.assignee?.name || "Chưa gán"}
                                      </strong>
                                    </span>
                                    {item.dueDate && (
                                      <span>
                                        Hạn:{" "}
                                        <strong className="text-slate-300 font-medium">
                                          {new Date(item.dueDate).toLocaleString("vi-VN")}
                                        </strong>
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 shrink-0">
                                  {item.files.length > 0 ? (
                                    <div className="flex flex-wrap items-center gap-1">
                                      {item.files.map((f) => (
                                        <a
                                          key={f.id}
                                          href={f.fileUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          title={f.fileName}
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-500/30 text-[11px] transition-colors">
                                          <FileText className="w-3 h-3 shrink-0" />
                                          <span className="max-w-[120px] truncate">
                                            {f.fileName}
                                          </span>
                                        </a>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-slate-500">
                                      Không có file
                                    </span>
                                  )}

                                  {getStatusBadge(item.status)}
                                </div>
                              </div>

                              {itemFeedback && (
                                <div className="text-[11px] text-slate-300 bg-slate-800/50 border border-slate-700/60 rounded-lg px-2.5 py-1.5">
                                  <span className="text-slate-400 font-medium">
                                    Nhận xét hiện tại:{" "}
                                  </span>
                                  {itemFeedback}
                                </div>
                              )}

                              {renderEvaluationBox(item.id, item.status, itemFeedback)}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
