// components/board/subtask-evaluation/BoardSubTaskEvaluationModal.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ListChecks, RefreshCw, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useBoardSubTaskEvaluation } from "@/hooks/useBoard";
import { useReviewSubTask } from "@/hooks/useSubTask";
import { SubTaskStatusType } from "@/services/board.service";
import { SubTaskStatus } from "@/services/sub-task.service";
import { EvaluationFilterBar } from "./subtask-evaluation/EvaluationFilterBar";
import { EvidenceFilesTab } from "./subtask-evaluation/EvidenceFilesTab";
import { TaskEvaluationGroup } from "./subtask-evaluation/TaskEvaluationGroup";
import { matchesSubTaskQuery } from "./subtask-evaluation/evaluation-helpers";
import { BucketKey, EvaluableStatus, GroupedTaskSubTasks } from "@/types/task";

interface BoardSubTaskEvaluationModalProps {
  boardId: string;
  boardTitle?: string;
  isOpen: boolean;
  onClose: () => void;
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
    { enabled: isOpen && !!boardId },
  );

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

  useEffect(() => {
    if (!data?.buckets.all) return;
    setFeedbackDrafts((prev) => {
      const next = { ...prev };
      for (const item of data.buckets.all) {
        const existingFeedback = (item as { feedback?: string | null }).feedback;
        if (next[item.id] === undefined && existingFeedback) {
          next[item.id] = existingFeedback;
        }
      }
      return next;
    });
  }, [data]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleDraftChange = (subTaskId: string, value: string) => {
    setFeedbackDrafts((prev) => ({ ...prev, [subTaskId]: value }));
  };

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
          queryClient.invalidateQueries({ queryKey: ["task"] });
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

  const toggleTaskCollapse = (taskId: string) => {
    setCollapsedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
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
      return matchesSubTaskQuery(item, normalizedSearch);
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

        return { ...g, totalFiles, subTasks: matchingSubTasks };
      })
      .filter((g) => g.subTasks.length > 0);
  }, [data, selectedTaskId, normalizedSearch]);

  const handleRefreshAndCollapseAll = () => {
    const nextCollapsed: Record<string, boolean> = {};
    for (const group of groupedTasks) nextCollapsed[group.taskId] = true;
    for (const group of filteredFilesByTask) nextCollapsed[group.taskId] = true;
    for (const task of taskOptions) nextCollapsed[task.id] = true;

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

  const totalVisibleSubTasks = groupedTasks.reduce((sum, g) => sum + g.items.length, 0);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      onClick={onClose}>
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}>
        {/* Header modal */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-900/90">
          <div className="min-w-0 flex items-center gap-2.5">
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

        <EvaluationFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedTaskId={selectedTaskId}
          onTaskChange={setSelectedTaskId}
          taskOptions={taskOptions}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={counts}
        />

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
            <EvidenceFilesTab groups={filteredFilesByTask} />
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

              {groupedTasks.map((group) => (
                <TaskEvaluationGroup
                  key={group.taskId}
                  group={group}
                  isCollapsed={Boolean(collapsedTaskIds[group.taskId])}
                  onToggleCollapse={toggleTaskCollapse}
                  evaluatingId={evaluatingId}
                  isReviewPending={reviewMutation.isPending}
                  feedbackDrafts={feedbackDrafts}
                  onDraftChange={handleDraftChange}
                  onEvaluate={handleEvaluateSubTask}
                  onSaveFeedbackOnly={handleSaveFeedbackOnly}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
