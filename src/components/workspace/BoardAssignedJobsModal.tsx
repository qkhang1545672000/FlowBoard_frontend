"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Paperclip,
  Calendar,
  Pencil,
  Trash2,
  Check,
  RotateCcw,
  Send,
  MessageSquareQuote,
} from "lucide-react";
import {
  useBoardJobs,
  useCreateBoardJob,
  useUpdateBoardJob,
  useDeleteBoardJob,
  useReviewBoardJob,
  useUploadBoardJobFile,
  useDeleteBoardJobFile,
} from "@/hooks/useBoardJobs";
import { Board } from "@/types/board";
import { TaskDateRangePopover } from "../board/task/TaskDateRangePopover";
import { useWorkspacePermission } from "./useWorkspacePermission";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useBoardPermission } from "../board/useBoardPermission";

export type BoardJobStatus =
  | "PENDING"
  | "REVIEW_REQUESTED"
  | "PASSED"
  | "FAILED";

export interface BoardJobFileItem {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize?: number | null;
  createdAt?: string;
}

export interface BoardJobItem {
  id: string;
  boardId: string;
  content: string;
  status: BoardJobStatus;
  feedback?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  reviewedAt?: string | null;
  files?: BoardJobFileItem[];
}

interface BoardAssignedJobsModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
  board: Board;
  boardTitle: string;
  canManage?: boolean;
  jobs?: BoardJobItem[];
  isLoading?: boolean;
  onCreateJob?: (payload: {
    content: string;
    startDate?: string | null;
    dueDate?: string | null;
  }) => Promise<void> | void;
  onUpdateJob?: (payload: {
    jobId: string;
    content: string;
    startDate?: string | null;
    dueDate?: string | null;
  }) => Promise<void> | void;
  onDeleteJob?: (jobId: string) => Promise<void> | void;
  onReviewJob?: (payload: {
    jobId: string;
    status: BoardJobStatus;
    feedback?: string;
  }) => Promise<void> | void;
  onUploadFile?: (jobId: string, file: File) => Promise<void> | void;
  onDeleteFile?: (fileId: string) => Promise<void> | void;
}

function toIsoOrNull(value?: string | Date | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const DEFAULT_MOCK_JOBS: BoardJobItem[] = [
  {
    id: "mock-job-1",
    boardId: "mock-board",
    content: "Hoàn thiện tài liệu thiết kế kiến trúc & luồng dữ liệu chính",
    status: "PASSED",
    feedback: "Tài liệu đầy đủ, rõ ràng, đúng yêu cầu milestone.",
    startDate: "2026-11-20T00:00:00.000Z",
    dueDate: "2026-11-28T23:59:59.000Z",
    reviewedAt: "2026-11-28T10:15:00.000Z",
    files: [
      {
        id: "mock-file-1",
        fileName: "kien-truc-he-thong-v1.pdf",
        fileUrl: "https://example.com/kien-truc-he-thong-v1.pdf",
        fileSize: 1480200,
      },
    ],
  },
  {
    id: "mock-job-2",
    boardId: "mock-board",
    content: "Gửi bản demo & kết quả kiểm thử API cho leader rà soát",
    status: "PENDING",
    feedback: null,
    startDate: "2026-11-29T00:00:00.000Z",
    dueDate: "2026-12-03T23:59:59.000Z",
    reviewedAt: null,
    files: [
      {
        id: "mock-file-2",
        fileName: "postman-test-report.json",
        fileUrl: "https://example.com/postman-test-report.json",
        fileSize: 84200,
      },
    ],
  },
  {
    id: "mock-job-3",
    boardId: "mock-board",
    content: "Cập nhật ảnh chụp màn hình giao diện responsive trên mobile",
    status: "FAILED",
    feedback:
      "Còn lệch padding ở màn hình 375px, vui lòng chỉnh lại và nộp lại.",
    startDate: null,
    dueDate: null,
    reviewedAt: "2026-11-30T16:40:00.000Z",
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
        label: "Chờ duyệt",
        className: "bg-sky-500/15 text-sky-300 border-sky-500/30",
        icon: <Clock className="w-3 h-3 text-sky-400" />,
      };
    default:
      return {
        label: "Chờ kiểm tra",
        className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        icon: <Clock className="w-3 h-3 text-amber-400" />,
      };
  }
}

function formatDateShort(dateStr?: string | null) {
  if (!dateStr) return "--";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "--";
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

function toInputDateValue(dateStr?: string | null) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function BoardAssignedJobsModal({
  isOpen,
  onClose,
  boardId,
  board,
  boardTitle,
  canManage = true,
  jobs,
  isLoading,
  onCreateJob,
  onUpdateJob,
  onDeleteJob,
  onReviewJob,
  onUploadFile,
  onDeleteFile,
}: BoardAssignedJobsModalProps) {
  const [mounted, setMounted] = useState(false);

  const shouldFetchFromApi = isOpen && Boolean(boardId) && !jobs;
  const { data: fetchedJobs, isLoading: isFetchingJobs } = useBoardJobs(
    boardId,
    {
      enabled: shouldFetchFromApi,
    },
  );

  const createJobMutation = useCreateBoardJob(boardId);
  const updateJobMutation = useUpdateBoardJob(boardId);
  const deleteJobMutation = useDeleteBoardJob(boardId);
  const reviewJobMutation = useReviewBoardJob(boardId);
  const uploadFileMutation = useUploadBoardJobFile(boardId);
  const deleteFileMutation = useDeleteBoardJobFile(boardId);

  const workspaceId =
    useWorkspaceStore((state) => state.activeWorkspaceId) ?? "";
  const { isOwn: isOwnWorspace } = useWorkspacePermission(workspaceId);
  const { isOwn: isBoardLeader } = useBoardPermission(board.id);

  const sourceJobs: BoardJobItem[] =
    jobs ?? (boardId ? (fetchedJobs ?? []) : DEFAULT_MOCK_JOBS);
  const effectiveLoading = isLoading ?? (shouldFetchFromApi && isFetchingJobs);

  const [localJobs, setLocalJobs] = useState<BoardJobItem[]>(sourceJobs);
  const [filterStatus, setFilterStatus] = useState<"ALL" | BoardJobStatus>(
    "ALL",
  );
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);

  // State form thêm công việc
  const [content, setContent] = useState("");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  // State sửa công việc
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editEnableSchedule, setEditEnableSchedule] = useState(false);
  const [editStartDate, setEditStartDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");

  // State xác nhận xóa công việc
  const [confirmDeleteJobId, setConfirmDeleteJobId] = useState<string | null>(
    null,
  );

  // State ghi chú đánh giá theo từng công việc
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const jobsSignature = JSON.stringify(sourceJobs);

  useEffect(() => {
    setLocalJobs(sourceJobs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobsSignature, boardId]);

  if (!mounted || !isOpen) return null;

  const isBusy =
    submitting ||
    createJobMutation.isPending ||
    updateJobMutation.isPending ||
    deleteJobMutation.isPending ||
    reviewJobMutation.isPending ||
    uploadFileMutation.isPending ||
    deleteFileMutation.isPending;

  const filteredJobs =
    filterStatus === "ALL"
      ? localJobs
      : localJobs.filter((item) => item.status === filterStatus);

  const passedCount = localJobs.filter((j) => j.status === "PASSED").length;

  // 1. Thêm công việc
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    const payload = {
      content: content.trim(),
      startDate: startDate ? new Date(startDate).toISOString() : null,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
    };

    setSubmitting(true);
    try {
      if (onCreateJob) {
        await onCreateJob(payload);
      } else if (boardId) {
        await createJobMutation.mutateAsync(payload);
      } else {
        const newJob: BoardJobItem = {
          id:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}`,
          boardId,
          content: payload.content,
          status: "PENDING",
          feedback: null,
          startDate: payload.startDate,
          dueDate: payload.dueDate,
          reviewedAt: null,
          files: [],
        };
        setLocalJobs((prev) => [...prev, newJob]);
      }
      setContent("");
      setStartDate("");
      setDueDate("");
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Sửa công việc
  const handleStartEdit = (job: BoardJobItem) => {
    const hasDates = Boolean(job.startDate || job.dueDate);
    setEditingJobId(job.id);
    setEditContent(job.content);
    setEditEnableSchedule(hasDates);
    setEditStartDate(toInputDateValue(job.startDate));
    setEditDueDate(toInputDateValue(job.dueDate));
  };

  const handleCancelEdit = () => {
    setEditingJobId(null);
    setEditContent("");
    setEditEnableSchedule(false);
    setEditStartDate("");
    setEditDueDate("");
  };

  const handleSaveEdit = async (jobId: string) => {
    if (!editContent.trim()) return;

    const payload = {
      jobId,
      content: editContent.trim(),
      startDate:
        editEnableSchedule && editStartDate
          ? new Date(editStartDate).toISOString()
          : null,
      dueDate:
        editEnableSchedule && editDueDate
          ? new Date(editDueDate).toISOString()
          : null,
    };

    setSubmitting(true);
    try {
      if (onUpdateJob) {
        await onUpdateJob(payload);
      } else if (boardId) {
        await updateJobMutation.mutateAsync({
          jobId,
          dto: {
            content: payload.content,
            startDate: payload.startDate,
            dueDate: payload.dueDate,
          },
        });
      } else {
        setLocalJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  content: payload.content,
                  startDate: payload.startDate,
                  dueDate: payload.dueDate,
                }
              : j,
          ),
        );
      }
      setEditingJobId(null);
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Xóa công việc
  const handleConfirmDelete = async (jobId: string) => {
    setSubmitting(true);
    try {
      if (onDeleteJob) {
        await onDeleteJob(jobId);
      } else if (boardId) {
        await deleteJobMutation.mutateAsync(jobId);
      } else {
        setLocalJobs((prev) => prev.filter((j) => j.id !== jobId));
      }
      setConfirmDeleteJobId(null);
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Đánh giá / Yêu cầu đánh giá công việc
  const handleReview = async (jobId: string, status: BoardJobStatus) => {
    const feedbackText = feedbackMap[jobId]?.trim();
    setSubmitting(true);
    try {
      if (onReviewJob) {
        await onReviewJob({
          jobId,
          status,
          feedback: feedbackText || undefined,
        });
      } else if (boardId) {
        await reviewJobMutation.mutateAsync({
          jobId,
          dto: {
            status,
            feedback: feedbackText || undefined,
          },
          targetBoardId: boardId,
        });
      }

      setLocalJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status,
                feedback:
                  feedbackText !== undefined ? feedbackText : j.feedback,
                reviewedAt:
                  status === "PASSED" || status === "FAILED"
                    ? new Date().toISOString()
                    : null,
              }
            : j,
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Gửi riêng nhận xét feedback
  const handleSendFeedback = async (job: BoardJobItem) => {
    const rawFeedback =
      feedbackMap[job.id] !== undefined
        ? feedbackMap[job.id]
        : (job.feedback ?? "");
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
      } else if (boardId) {
        await reviewJobMutation.mutateAsync({
          jobId: job.id,
          dto: {
            status: job.status,
            feedback: feedbackText,
          },
          targetBoardId: boardId,
        });
      } else {
        setLocalJobs((prev) =>
          prev.map((j) =>
            j.id === job.id ? { ...j, feedback: feedbackText } : j,
          ),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = async (
    jobId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setSubmitting(true);
    try {
      if (onUploadFile) {
        await onUploadFile(jobId, file);
      } else if (boardId) {
        await uploadFileMutation.mutateAsync({ jobId, file });
      } else {
        const tempFile: BoardJobFileItem = {
          id: `${Date.now()}`,
          fileName: file.name,
          fileUrl: URL.createObjectURL(file),
          fileSize: file.size,
        };
        setLocalJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? { ...j, files: [...(j.files || []), tempFile] }
              : j,
          ),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveFile = async (jobId: string, fileId: string) => {
    setSubmitting(true);
    try {
      if (onDeleteFile) {
        await onDeleteFile(fileId);
      } else if (boardId) {
        await deleteFileMutation.mutateAsync(fileId);
      } else {
        setLocalJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? { ...j, files: (j.files || []).filter((f) => f.id !== fileId) }
              : j,
          ),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const parentDueDate = toIsoOrNull(board?.dueDate ?? null);
  const parentStartDate = toIsoOrNull(board?.startDate ?? null);

  return createPortal(
    <div
      className="fixed inset-0 z-[45] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden text-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header gọn 1 dòng */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-800 bg-slate-900/95 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-white shrink-0">
              Công việc giao
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shrink-0">
              {passedCount}/{localJobs.length} đạt
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-xs text-slate-400 truncate">
              {boardTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Đóng modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {/* Bộ lọc trạng thái gọn */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-800/80 bg-slate-900/60 overflow-x-auto text-[11px] shrink-0">
          {(
            [
              { key: "ALL", label: `Tất cả (${localJobs.length})` },
              { key: "PENDING", label: "Chờ kiểm tra" },
              { key: "REVIEW_REQUESTED", label: "Chờ duyệt" },
              { key: "PASSED", label: "Đạt" },
              { key: "FAILED", label: "Chưa đạt" },
            ] as const
          ).map((tab) => {
            const active = filterStatus === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterStatus(tab.key)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800/70 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {/* Danh sách công việc */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {effectiveLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Đang tải danh sách công việc...
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="py-8 text-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
              Chưa có công việc nào phù hợp.
            </div>
          ) : (
            filteredJobs.map((job) => {
              const badge = getStatusBadge(job.status);
              const inputId = `job-file-${boardId}-${job.id}`;
              const isEditing = editingJobId === job.id;
              const isConfirmDelete = confirmDeleteJobId === job.id;
              const hasAnyDate = Boolean(job.startDate || job.dueDate);
              const fileCount = job.files?.length ?? 0;
              const isReviewRequested = job.status === "REVIEW_REQUESTED";
              const currentFeedbackInput =
                feedbackMap[job.id] !== undefined
                  ? feedbackMap[job.id]
                  : (job.feedback ?? "");

              return (
                <div
                  key={job.id}
                  className="px-3 py-2.5 rounded-xl bg-slate-800/45 border border-slate-700/60 space-y-2"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-lg bg-slate-900/90 border border-indigo-500/60 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editEnableSchedule}
                            onChange={(e) => {
                              setEditEnableSchedule(e.target.checked);
                              if (!e.target.checked) {
                                setEditStartDate("");
                                setEditDueDate("");
                              }
                            }}
                            className="rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span>Mốc thời gian</span>
                        </label>

                        {editEnableSchedule && (
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <input
                              type="date"
                              value={editStartDate}
                              onChange={(e) => setEditStartDate(e.target.value)}
                              className="rounded-md bg-slate-900/90 border border-slate-700 px-2 py-0.5 text-xs text-slate-200"
                            />
                            <span className="text-slate-500">→</span>
                            <input
                              type="date"
                              value={editDueDate}
                              onChange={(e) => setEditDueDate(e.target.value)}
                              className="rounded-md bg-slate-900/90 border border-slate-700 px-2 py-0.5 text-xs text-slate-200"
                            />
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || !editContent.trim()}
                            onClick={() => handleSaveEdit(job.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-medium"
                          >
                            <Check className="w-3 h-3" />
                            Lưu
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Hàng 1: Nội dung + Badge trạng thái + Actions gọn */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-row items-center justify-between">
                            <div className="flex flex-row  items-center">
                              <p className="text-xs font-medium text-slate-100 leading-snug">
                                {job.content}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 px-2 ml-4 py-0.5 rounded-full text-[10px] font-medium border ${badge.className}`}
                            >
                              {badge.icon}
                              {badge.label}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            {hasAnyDate && (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Calendar className="w-3 h-3 text-slate-500" />
                                {formatDateShort(job.startDate)} →{" "}
                                {formatDateShort(job.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            id={inputId}
                            type="file"
                            className="hidden"
                            onChange={(e) => handleFileChange(job.id, e)}
                          />
                          <label
                            htmlFor={inputId}
                            title="Đính kèm file"
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/90 hover:bg-slate-700 text-[11px] cursor-pointer transition-colors ${
                              fileCount > 0
                                ? "text-indigo-300 font-medium"
                                : "text-slate-400"
                            }`}
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>{fileCount > 0 ? fileCount : "File"}</span>
                          </label>

                          {canManage && isOwnWorspace && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(job)}
                                title="Sửa công việc"
                                className="p-1 rounded-md text-slate-400 hover:text-indigo-300 hover:bg-slate-700/60 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteJobId(
                                    isConfirmDelete ? null : job.id,
                                  )
                                }
                                title="Xóa công việc"
                                className="p-1 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isConfirmDelete && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px]">
                          <span className="text-rose-200">
                            Xóa công việc này?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteJobId(null)}
                              className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmDelete(job.id)}
                              className="px-2 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-500 font-medium"
                            >
                              Xóa
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  {/* File đính kèm dạng chip mảnh */}
                  {fileCount > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {job.files!.map((file) => (
                        <div
                          key={file.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-700/70 text-[11px] text-indigo-300"
                        >
                          <FileText className="w-3 h-3 shrink-0" />
                          <a
                            href={file.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="truncate max-w-[150px] hover:underline"
                          >
                            {file.fileName}
                          </a>
                          {canManage && isOwnWorspace && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRemoveFile(job.id, file.id)}
                              title="Xóa file"
                              className="text-slate-500 hover:text-rose-400"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Nhận xét đã lưu */}

                  {/* Board Leader: chỉ thấy nút Yêu cầu đánh giá, sau khi bấm đổi thành Đã yêu cầu đánh giá */}
                  <div>
                    {isBoardLeader &&
                      !isOwnWorspace &&
                      (job.status == "PENDING" || job.status == "FAILED") && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={isBusy || isReviewRequested}
                            onClick={() =>
                              handleReview(job.id, "REVIEW_REQUESTED")
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-60 text-amber-300 border border-amber-500/35 text-[11px] font-medium transition-colors"
                          >
                            <Send className="w-3 h-3" />
                            {isReviewRequested
                              ? "Đã yêu cầu đánh giá"
                              : "Yêu cầu đánh giá"}
                          </button>
                        </div>
                      )}
                    {job.feedback && (
                      <div className="flex items-start gap-1.5 text-[11px] text-slate-300 bg-slate-900/75 border border-slate-800 rounded-lg px-2.5 py-1.5">
                        <MessageSquareQuote className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                        <span className="leading-snug">{job.feedback}</span>
                      </div>
                    )}
                  </div>
                  {/* Workspace Owner: nhận xét + gửi; Đạt / Chưa đạt chỉ hiện khi trạng thái là REVIEW_REQUESTED */}
                  {isOwnWorspace && (
                    <div className="pt-1.5 border-t border-slate-800/80 flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                      <input
                        type="text"
                        value={currentFeedbackInput}
                        onChange={(e) =>
                          setFeedbackMap((prev) => ({
                            ...prev,
                            [job.id]: e.target.value,
                          }))
                        }
                        placeholder="Nhận xét..."
                        className="flex-1 min-w-[130px] h-7 rounded-md bg-slate-900/85 border border-slate-700/80 px-2 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        disabled={isBusy || !currentFeedbackInput.trim()}
                        onClick={() => handleSendFeedback(job)}
                        title="Gửi nhận xét"
                        className="h-7 inline-flex items-center gap-1 px-2 rounded-md bg-indigo-600/25 hover:bg-indigo-600/40 disabled:opacity-40 text-indigo-200 border border-indigo-500/40 text-[11px] font-medium transition-colors shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>Gửi</span>
                      </button>
                      {isReviewRequested && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReview(job.id, "PASSED")}
                            className="h-7 px-2 rounded-md bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition-colors shrink-0"
                          >
                            Đạt
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReview(job.id, "FAILED")}
                            className="h-7 px-2 rounded-md bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-[11px] font-medium transition-colors shrink-0"
                          >
                            Chưa đạt
                          </button>
                        </>
                      )}
                      {job.status !== "PENDING" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReview(job.id, "PENDING")}
                          title="Đưa về Chờ kiểm tra"
                          className="h-7 w-7 inline-flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
        {/* Thanh thêm công việc 1 hàng gọn */}
        {isOwnWorspace && (
          <form
            onSubmit={handleCreate}
            className="px-4 py-2.5 border-t border-slate-800 bg-slate-900/95 shrink-0"
          >
            <div className="flex items-center gap-2">
              <TaskDateRangePopover
                startDate={toIsoOrNull(board.startDate)}
                dueDate={toIsoOrNull(board.dueDate)}
                parentStartDate={parentStartDate}
                parentDueDate={parentDueDate}
                isOpen={isDatePopoverOpen}
                onOpenChange={setIsDatePopoverOpen}
                onUpdateDates={(newStart, newDue) => {
                  setStartDate(newStart ?? "");
                  setDueDate(newDue ?? "");
                }}
              />
              <input
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nhập công việc mới cần thêm..."
                className="flex-1 h-8 rounded-lg bg-slate-800/80 border border-slate-700 px-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={isBusy || !content.trim()}
                className="h-8 inline-flex items-center gap-1 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
