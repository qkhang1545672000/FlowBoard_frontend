"use client";

import React, { useState, useMemo, useEffect } from "react";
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
} from "lucide-react";
import { BoardJobItem, BoardJobStatus } from "./BoardAssignedJobsModal";
import { useWorkspaceBoardJobs, useReviewBoardJob } from "@/hooks/useBoardJobs";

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
}

const DEFAULT_MOCK_BOARDS: WorkspaceBoardOption[] = [
  { id: "b-1", title: "Board 01 - Phân tích nghiệp vụ" },
  { id: "b-2", title: "Board 02 - Thiết kế UI/UX" },
  { id: "b-3", title: "Board 03 - API & Database" },
];

const DEFAULT_MOCK_WORKSPACE_JOBS: WorkspaceAssignedJobRow[] = [
  {
    id: "wj-1",
    boardId: "b-1",
    boardTitle: "Board 01 - Phân tích nghiệp vụ",
    content: "Chốt đặc tả luồng duyệt đơn & phân quyền vai trò",
    status: "PASSED",
    feedback: "Đã duyệt đủ các case ngoại lệ.",
    startDate: "2026-11-18T00:00:00.000Z",
    dueDate: "2026-11-24T23:59:59.000Z",
    files: [{ id: "f-1", fileName: "dac-ta-luong.pdf", fileUrl: "#" }],
  },
  {
    id: "wj-2",
    boardId: "b-1",
    boardTitle: "Board 01 - Phân tích nghiệp vụ",
    content: "Rà soát danh sách trường dữ liệu biểu mẫu tạo đơn",
    status: "REVIEW_REQUESTED",
    feedback: null,
    startDate: "2026-11-22T00:00:00.000Z",
    dueDate: "2026-11-29T23:59:59.000Z",
    files: [],
  },
  {
    id: "wj-3",
    boardId: "b-2",
    boardTitle: "Board 02 - Thiết kế UI/UX",
    content: "Hoàn thiện bộ component Dark Theme & responsive mobile",
    status: "REVIEW_REQUESTED",
    feedback: null,
    startDate: "2026-11-25T00:00:00.000Z",
    dueDate: "2026-12-03T23:59:59.000Z",
    files: [
      { id: "f-2", fileName: "figma-handoff-link.txt", fileUrl: "#" },
      { id: "f-3", fileName: "mobile-preview.png", fileUrl: "#" },
    ],
  },
  {
    id: "wj-4",
    boardId: "b-3",
    boardTitle: "Board 03 - API & Database",
    content: "Cung cấp báo cáo test hiệu năng endpoint danh sách lớn",
    status: "FAILED",
    feedback: "Chưa kèm index cho cột lọc trạng thái khi dữ liệu lớn.",
    startDate: null,
    dueDate: null,
    files: [],
  },
];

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
}: WorkspaceAssignedJobsModalProps) {
  const shouldFetchFromApi = isOpen && Boolean(workspaceId) && !jobs;
  const { data: fetchedJobs, isLoading: isFetchingJobs } = useWorkspaceBoardJobs(
    workspaceId,
    {
      enabled: shouldFetchFromApi,
    },
  );

  const reviewJobMutation = useReviewBoardJob();

  const [localJobs, setLocalJobs] = useState<WorkspaceAssignedJobRow[]>(
    DEFAULT_MOCK_WORKSPACE_JOBS,
  );
  const [selectedBoardId, setSelectedBoardId] = useState<string>("ALL");
  const [filterStatus, setFilterStatus] = useState<"ALL" | BoardJobStatus>("ALL");
  const [searchText, setSearchText] = useState("");
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [collapsedBoards, setCollapsedBoards] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (jobs) {
      setLocalJobs(jobs);
    } else if (workspaceId) {
      setLocalJobs(fetchedJobs ?? []);
    } else {
      setLocalJobs(DEFAULT_MOCK_WORKSPACE_JOBS);
    }
  }, [isOpen, jobs, workspaceId, fetchedJobs]);

  const boardList = useMemo<WorkspaceBoardOption[]>(() => {
    if (boards && boards.length > 0) return boards;
    if (workspaceId) {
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
    }
    return DEFAULT_MOCK_BOARDS;
  }, [boards, workspaceId, localJobs]);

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
  const isBusy = submitting || reviewJobMutation.isPending;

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
      } else {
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-5 py-2.5 border-b border-slate-800 bg-slate-900/60 text-xs shrink-0">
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
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-slate-800/80 bg-slate-900/70 text-xs shrink-0">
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
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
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
                  {/* Header nhóm Board: nhận diện ngay việc nào thuộc board nào */}
                  <button
                    type="button"
                    onClick={() => toggleBoardCollapse(group.boardId)}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-800/80 hover:bg-slate-800 transition-colors text-left">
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

                  {/* Các nhiệm vụ thuộc board này */}
                  {!isCollapsed && (
                    <div className="divide-y divide-slate-800/90">
                      {group.items.map((job) => {
                        const badge = getStatusBadge(job.status);
                        const hasAnyDate = Boolean(job.startDate || job.dueDate);

                        return (
                          <div
                            key={job.id}
                            className="p-3 space-y-2 hover:bg-slate-800/25">
                            {/* Dòng 1: Trạng thái + Nội dung nhiệm vụ */}
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-start gap-2 min-w-0">
                                <span
                                  className={`mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${badge.className}`}>
                                  {badge.icon}
                                  {badge.label}
                                </span>
                                <p className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
                                  {job.content}
                                </p>
                              </div>
                            </div>

                            {/* Dòng 2: Thời gian & File đính kèm gọn */}
                            {(hasAnyDate || (job.files && job.files.length > 0)) && (
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 pl-0.5">
                                {hasAnyDate && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
                                    <Calendar className="w-3 h-3 text-slate-500" />
                                    {formatDateShort(job.startDate)} →{" "}
                                    {formatDateShort(job.dueDate)}
                                  </span>
                                )}

                                {job.files?.map((f) => (
                                  <a
                                    key={f.id}
                                    href={f.fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 hover:underline">
                                    <FileText className="w-3 h-3 shrink-0" />
                                    <span className="max-w-[140px] truncate">
                                      {f.fileName}
                                    </span>
                                  </a>
                                ))}
                              </div>
                            )}

                            {/* Nhận xét hiện tại */}
                            {job.feedback && (
                              <div className="text-[11px] text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg px-2.5 py-1">
                                <span className="text-slate-400 font-medium">
                                  Nhận xét:{" "}
                                </span>
                                {job.feedback}
                              </div>
                            )}

                            {/* Thanh đánh giá gọn trên 1 hàng */}
                            {canManage && (
                              <div className="pt-1 flex flex-col sm:flex-row gap-1.5">
                                <input
                                  type="text"
                                  value={feedbackMap[job.id] ?? job.feedback ?? ""}
                                  onChange={(e) =>
                                    setFeedbackMap((prev) => ({
                                      ...prev,
                                      [job.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Ghi chú đánh giá nhanh..."
                                  className="flex-1 h-7 rounded-md bg-slate-900/85 border border-slate-700/80 px-2.5 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                                />
                                <div className="flex items-center gap-1.5 shrink-0">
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
