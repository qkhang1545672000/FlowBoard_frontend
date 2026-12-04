"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Calendar,
  Search,
  Layers,
  ChevronDown,
  ChevronRight,
  Trash2,
  Send,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { BoardJobItem, BoardJobStatus } from "./BoardAssignedJobsModal";
import {
  useWorkspaceBoardJobs,
  useReviewBoardJob,
  useDeleteBoardJobFile,
} from "@/hooks/useBoardJobs";

export interface WorkspaceBoardOption {
  id: string;
  title: string;
  slug?: string;
}

export interface WorkspaceAssignedJobRow extends BoardJobItem {
  boardTitle?: string;
  boardSlug?: string;
}

interface WorkspaceAssignedJobsModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string;
  workspaceName: string;
  boards?: WorkspaceBoardOption[];
  jobs?: WorkspaceAssignedJobRow[];
  isLoading?: boolean;
  canManage?: boolean;
  onReviewJob?: (payload: {
    jobId: string;
    status: BoardJobStatus;
    feedback?: string;
  }) => Promise<void> | void;
  onDeleteFile?: (fileId: string, jobId?: string) => Promise<void> | void;
}

function getStatusBadge(status: BoardJobStatus) {
  switch (status) {
    case "PASSED":
      return {
        label: "Đạt",
        className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
        icon: <CheckCircle2 className="w-3 h-3 text-emerald-400" />,
      };
    case "FAILED":
      return {
        label: "Chưa đạt",
        className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
        icon: <XCircle className="w-3 h-3 text-rose-400" />,
      };
    case "REVIEW_REQUESTED":
      return {
        label: "Yêu cầu đánh giá",
        className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        icon: <Clock className="w-3 h-3 text-amber-400" />,
      };
    default:
      return {
        label: "Đang thực hiện",
        className: "bg-slate-500/15 text-slate-300 border-slate-500/30",
        icon: <Clock className="w-3 h-3 text-slate-400" />,
      };
  }
}

function formatDateShort(dateStr?: string | null) {
  if (!dateStr) return "--";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "--";
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

interface JobFileChipProps {
  file: { id: string; fileName: string; fileUrl: string };
  jobId: string;
  boardId: string;
  canManage: boolean;
  isBusy: boolean;
  onRemoveFile: (jobId: string, fileId: string, boardId: string) => Promise<void>;
}

function JobFileChip({
  file,
  jobId,
  boardId,
  canManage,
  isBusy,
  onRemoveFile,
}: JobFileChipProps) {
  const deleteFileMutation = useDeleteBoardJobFile(boardId);
  const disabled = isBusy || deleteFileMutation.isPending;

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 overflow-hidden">
      <a
        href={file.fileUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 hover:underline">
        <FileText className="w-3 h-3 shrink-0" />
        <span className="max-w-[140px] truncate">{file.fileName}</span>
      </a>
      {canManage && (
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            void onRemoveFile(jobId, file.id, boardId);
          }}
          title="Xóa file"
          className="pr-1.5 py-0.5 text-indigo-300/70 hover:text-rose-300 disabled:opacity-40 transition-colors">
          <Trash2 className="w-3 h-3" />
        </button>
      )}
    </span>
  );
}

export function WorkspaceAssignedJobsModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  boards,
  jobs,
  isLoading,
  canManage = true,
  onReviewJob,
  onDeleteFile,
}: WorkspaceAssignedJobsModalProps) {
  const shouldFetchFromApi = isOpen && Boolean(workspaceId) && !jobs;
  const { data: fetchedJobs, isLoading: isFetchingJobs } = useWorkspaceBoardJobs(
    workspaceId,
    {
      enabled: shouldFetchFromApi,
    },
  );

  const reviewJobMutation = useReviewBoardJob();
  const defaultDeleteFileMutation = useDeleteBoardJobFile(workspaceId ?? "");

  const [localJobs, setLocalJobs] = useState<WorkspaceAssignedJobRow[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>("ALL");
  const [filterStatus, setFilterStatus] = useState<"ALL" | BoardJobStatus>("ALL");
  const [searchText, setSearchText] = useState("");
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(null);
  const [collapsedBoards, setCollapsedBoards] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  const feedbackInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (jobs) {
      setLocalJobs(jobs);
    } else if (workspaceId) {
      setLocalJobs(fetchedJobs ?? []);
    } else {
      setLocalJobs([]);
    }
  }, [isOpen, jobs, workspaceId, fetchedJobs]);

  const boardList = useMemo<WorkspaceBoardOption[]>(() => {
    if (boards && boards.length > 0) return boards;
    const uniqueBoards = new Map<string, WorkspaceBoardOption>();
    localJobs.forEach((j) => {
      if (!uniqueBoards.has(j.boardId)) {
        uniqueBoards.set(j.boardId, {
          id: j.boardId,
          title: j.boardTitle || "Board",
          slug: j.boardSlug,
        });
      }
    });
    return Array.from(uniqueBoards.values());
  }, [boards, localJobs]);

  const boardMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    boardList.forEach((b) => {
      map[b.id] = b.title;
    });
    return map;
  }, [boardList]);

  const filteredJobs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return localJobs.filter((job) => {
      const matchBoard = selectedBoardId === "ALL" || job.boardId === selectedBoardId;
      const matchStatus = filterStatus === "ALL" || job.status === filterStatus;
      const bTitle = (job.boardTitle || boardMap[job.boardId] || "").toLowerCase();
      const matchQuery =
        !q || job.content.toLowerCase().includes(q) || bTitle.includes(q);
      return matchBoard && matchStatus && matchQuery;
    });
  }, [localJobs, selectedBoardId, filterStatus, searchText, boardMap]);

  const groupedByBoard = useMemo(() => {
    const groups: {
      boardId: string;
      boardTitle: string;
      items: WorkspaceAssignedJobRow[];
    }[] = [];
    const indexByBoardId = new Map<string, number>();

    for (const job of filteredJobs) {
      const title = job.boardTitle || boardMap[job.boardId] || "Board";
      const existingIdx = indexByBoardId.get(job.boardId);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(job);
      } else {
        indexByBoardId.set(job.boardId, groups.length);
        groups.push({
          boardId: job.boardId,
          boardTitle: title,
          items: [job],
        });
      }
    }

    return groups;
  }, [filteredJobs, boardMap]);

  if (!isOpen) return null;

  const effectiveLoading = isLoading ?? (shouldFetchFromApi && isFetchingJobs);
  const isBusy =
    submitting || reviewJobMutation.isPending || defaultDeleteFileMutation.isPending;

  const passedCount = localJobs.filter((j) => j.status === "PASSED").length;
  const reviewRequestedCount = localJobs.filter(
    (j) => j.status === "REVIEW_REQUESTED",
  ).length;
  const failedCount = localJobs.filter((j) => j.status === "FAILED").length;

  const toggleBoardCollapse = (boardId: string) => {
    setCollapsedBoards((prev) => ({
      ...prev,
      [boardId]: !prev[boardId],
    }));
  };

  const handleStartEditFeedback = (job: WorkspaceAssignedJobRow) => {
    setEditingFeedbackId(job.id);
    setFeedbackMap((prev) => ({
      ...prev,
      [job.id]: prev[job.id] !== undefined ? prev[job.id] : (job.feedback ?? ""),
    }));
    setTimeout(() => {
      feedbackInputRefs.current[job.id]?.focus();
    }, 0);
  };

  const handleReview = async (jobId: string, status: BoardJobStatus) => {
    const note = feedbackMap[jobId]?.trim();
    const targetJob = localJobs.find((j) => j.id === jobId);

    setSubmitting(true);
    try {
      if (onReviewJob) {
        await onReviewJob({ jobId, status, feedback: note || undefined });
      } else if (workspaceId) {
        await reviewJobMutation.mutateAsync({
          jobId,
          dto: { status, feedback: note || undefined },
          targetBoardId: targetJob?.boardId,
        });
      }

      setLocalJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status,
                feedback: note !== undefined ? note : j.feedback,
              }
            : j,
        ),
      );
      if (editingFeedbackId === jobId) {
        setEditingFeedbackId(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendFeedback = async (job: WorkspaceAssignedJobRow) => {
    const rawFeedback =
      feedbackMap[job.id] !== undefined ? feedbackMap[job.id] : (job.feedback ?? "");
    const feedbackText = rawFeedback.trim();
    if (!feedbackText) return;

    setSubmitting(true);
    try {
      if (onReviewJob) {
        await onReviewJob({
          jobId: job.id,
          status: job.status,
          feedback: feedbackText,
        });
      } else if (workspaceId) {
        await reviewJobMutation.mutateAsync({
          jobId: job.id,
          dto: { status: job.status, feedback: feedbackText },
          targetBoardId: job.boardId,
        });
      }

      setLocalJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, feedback: feedbackText } : j)),
      );
      if (editingFeedbackId === job.id) {
        setEditingFeedbackId(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveFile = async (jobId: string, fileId: string, boardId: string) => {
    setSubmitting(true);
    try {
      if (onDeleteFile) {
        await onDeleteFile(fileId, jobId);
      } else if (workspaceId || boardId) {
        await defaultDeleteFileMutation.mutateAsync(fileId);
        if (!shouldFetchFromApi) {
          setLocalJobs((prev) =>
            prev.map((j) =>
              j.id === jobId
                ? {
                    ...j,
                    files: (j.files || []).filter((f) => f.id !== fileId),
                  }
                : j,
            ),
          );
        }
      } else {
        setLocalJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  files: (j.files || []).filter((f) => f.id !== fileId),
                }
              : j,
          ),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      onClick={onClose}>
      <div
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden text-slate-200"
        onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900/90 shrink-0">
          <div>
            <h2 className="text-base font-bold text-white">
              Tổng hợp công việc giao toàn Workspace
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Workspace:{" "}
              <span className="text-slate-200 font-medium">{workspaceName}</span> •{" "}
              {boardList.length} board
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thống kê nhanh */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-5 py-2.5 border-b border-slate-800 bg-slate-900/60 text-xs shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">Tổng việc</span>
            <span className="text-sm font-bold text-white">{localJobs.length}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
            <span className="text-[11px] text-emerald-300">Đạt</span>
            <span className="text-sm font-bold text-emerald-200">{passedCount}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between">
            <span className="text-[11px] text-amber-300">Yêu cầu đánh giá</span>
            <span className="text-sm font-bold text-amber-200">
              {reviewRequestedCount}
            </span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between">
            <span className="text-[11px] text-rose-300">Chưa đạt</span>
            <span className="text-sm font-bold text-rose-200">{failedCount}</span>
          </div>
        </div>

        {/* Thanh lọc theo Board, Trạng thái & Từ khóa */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-2.5 border-b border-slate-800/80 bg-slate-900/70 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
              className="h-8 rounded-lg bg-slate-800 border border-slate-700 px-2.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500">
              <option value="ALL">Tất cả board ({boardList.length})</option>
              {boardList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>

            {(
              [
                { key: "ALL", label: "Tất cả" },
                { key: "REVIEW_REQUESTED", label: "Yêu cầu đánh giá" },
                { key: "PASSED", label: "Đạt" },
                { key: "FAILED", label: "Chưa đạt" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterStatus(tab.key)}
                className={`h-8 px-2.5 rounded-lg font-medium transition-colors ${
                  filterStatus === tab.key
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800/80 text-slate-400 hover:text-slate-200"
                }`}>
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm nhiệm vụ hoặc board..."
              className="w-full h-8 rounded-lg bg-slate-800 border border-slate-700 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Danh sách gom nhóm theo Board */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {effectiveLoading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Đang tải danh sách công việc toàn Workspace...
            </div>
          ) : groupedByBoard.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-800">
              Không có công việc giao nào khớp bộ lọc.
            </div>
          ) : (
            groupedByBoard.map((group) => {
              const isCollapsed = Boolean(collapsedBoards[group.boardId]);
              const groupPassed = group.items.filter((i) => i.status === "PASSED").length;

              return (
                <section
                  key={group.boardId}
                  className="rounded-xl bg-slate-800/30 border border-slate-700/70 overflow-hidden">
                  {/* Header nhóm Board */}
                  <button
                    type="button"
                    onClick={() => toggleBoardCollapse(group.boardId)}
                    className="w-full flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-800/85 hover:bg-slate-800 transition-colors text-left">
                    <div className="flex items-center gap-2 min-w-0">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <Layers className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-semibold text-white truncate">
                        {group.boardTitle}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900/90 text-slate-300 border border-slate-700/70">
                        {group.items.length} việc
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {groupPassed}/{group.items.length} đạt
                      </span>
                    </div>
                  </button>

                  {/* Các nhiệm vụ thuộc board này — giãn khoảng cách giữa từng item */}
                  {!isCollapsed && (
                    <div className="p-3 space-y-3">
                      {group.items.map((job) => {
                        const badge = getStatusBadge(job.status);
                        const hasAnyDate = Boolean(job.startDate || job.dueDate);
                        const isReviewRequested = job.status === "REVIEW_REQUESTED";
                        const isEditingFeedback = editingFeedbackId === job.id;
                        const currentFeedbackInput =
                          feedbackMap[job.id] !== undefined
                            ? feedbackMap[job.id]
                            : (job.feedback ?? "");

                        return (
                          <div
                            key={job.id}
                            className="p-3.5 rounded-xl bg-slate-900/55 border border-slate-800/90 space-y-2.5 hover:border-slate-700/80 transition-colors">
                            {/* Dòng 1: Trạng thái + Nội dung nhiệm vụ + Refresh trạng thái */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2 min-w-0">
                                <span
                                  className={`mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${badge.className}`}>
                                  {badge.icon}
                                  {badge.label}
                                </span>
                                <p className="text-xs sm:text-sm font-medium text-slate-100 leading-relaxed">
                                  {job.content}
                                </p>
                              </div>

                              {canManage && job.status !== "PENDING" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleReview(job.id, "PENDING")}
                                  title="Refresh về trạng thái Chờ kiểm tra"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 border border-slate-700 text-[11px] font-medium shrink-0 transition-colors">
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Refresh</span>
                                </button>
                              )}
                            </div>

                            {/* Dòng 2: Thời gian & File đính kèm */}
                            {(hasAnyDate || (job.files && job.files.length > 0)) && (
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                {hasAnyDate && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700/60 text-slate-300">
                                    <Calendar className="w-3 h-3 text-slate-500" />
                                    {formatDateShort(job.startDate)} →{" "}
                                    {formatDateShort(job.dueDate)}
                                  </span>
                                )}

                                {job.files?.map((f) => (
                                  <JobFileChip
                                    key={f.id}
                                    file={f}
                                    jobId={job.id}
                                    boardId={job.boardId}
                                    canManage={canManage}
                                    isBusy={isBusy}
                                    onRemoveFile={handleRemoveFile}
                                  />
                                ))}
                              </div>
                            )}

                            {/* Nhận xét hiện tại + nút sửa nhận xét */}
                            {job.feedback && (
                              <div className="flex items-start justify-between gap-2 text-[11px] text-slate-300 bg-slate-800/50 border border-slate-700/50 rounded-lg px-3 py-2">
                                <div className="min-w-0 leading-relaxed">
                                  <span className="text-slate-400 font-medium">
                                    Nhận xét:{" "}
                                  </span>
                                  <span>{job.feedback}</span>
                                </div>
                                {canManage && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleStartEditFeedback(job)}
                                    title="Chỉnh sửa nhận xét"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-indigo-300 hover:bg-indigo-500/15 shrink-0 transition-colors">
                                    <Pencil className="w-3 h-3" />
                                    <span>Sửa</span>
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Ô chỉnh sửa nhận xét khi bấm Sửa (kể cả khi trạng thái không phải REVIEW_REQUESTED) */}
                            {canManage && isEditingFeedback && !isReviewRequested && (
                              <div className="pt-1 flex flex-col sm:flex-row gap-2">
                                <input
                                  ref={(el) => {
                                    feedbackInputRefs.current[job.id] = el;
                                  }}
                                  type="text"
                                  value={currentFeedbackInput}
                                  onChange={(e) =>
                                    setFeedbackMap((prev) => ({
                                      ...prev,
                                      [job.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Chỉnh sửa nhận xét..."
                                  className="flex-1 h-7 rounded-md bg-slate-950/70 border border-indigo-500/60 px-2.5 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none"
                                />
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={isBusy || !currentFeedbackInput.trim()}
                                    onClick={() => void handleSendFeedback(job)}
                                    className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md bg-indigo-600/25 hover:bg-indigo-600/40 disabled:opacity-50 text-indigo-200 border border-indigo-500/40 text-[11px] font-medium transition-colors">
                                    <Send className="w-3 h-3" />
                                    <span>Lưu nhận xét</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingFeedbackId(null)}
                                    className="h-7 px-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]">
                                    Hủy
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Chỉ hiển thị hành động đánh giá khi ở trạng thái REVIEW_REQUESTED */}
                            {canManage && isReviewRequested && (
                              <div className="pt-1 flex flex-col sm:flex-row gap-2">
                                <input
                                  ref={(el) => {
                                    feedbackInputRefs.current[job.id] = el;
                                  }}
                                  type="text"
                                  value={currentFeedbackInput}
                                  onChange={(e) =>
                                    setFeedbackMap((prev) => ({
                                      ...prev,
                                      [job.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Ghi chú đánh giá nhanh..."
                                  className="flex-1 h-7 rounded-md bg-slate-950/70 border border-slate-700/80 px-2.5 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                                />
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={isBusy || !currentFeedbackInput.trim()}
                                    onClick={() => void handleSendFeedback(job)}
                                    className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md bg-indigo-600/25 hover:bg-indigo-600/40 disabled:opacity-50 text-indigo-200 border border-indigo-500/40 text-[11px] font-medium transition-colors">
                                    <Send className="w-3 h-3" />
                                    <span>Gửi nhận xét</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleReview(job.id, "PASSED")}
                                    className="h-7 px-2.5 rounded-md bg-emerald-600/20 hover:bg-emerald-600/30 disabled:opacity-50 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium">
                                    Đạt
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleReview(job.id, "FAILED")}
                                    className="h-7 px-2.5 rounded-md bg-rose-600/20 hover:bg-rose-600/30 disabled:opacity-50 text-rose-300 border border-rose-500/30 text-[11px] font-medium">
                                    Chưa đạt
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
