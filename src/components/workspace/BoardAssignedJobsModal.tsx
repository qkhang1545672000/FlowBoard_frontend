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
  Upload,
  Calendar,
  Pencil,
  Trash2,
  Check,
  RotateCcw,
  Send,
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
import { useAuthStore } from "@/store/useAuthStore";
import { useWorkspacePermission } from "./useWorkspacePermission";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useBoardPermission } from "../board/useBoardPermission";

export type BoardJobStatus = "PENDING" | "REVIEW_REQUESTED" | "PASSED" | "FAILED";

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
    feedback: "Còn lệch padding ở màn hình 375px, vui lòng chỉnh lại và nộp lại.",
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
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
      };
    case "FAILED":
      return {
        label: "Chưa đạt",
        className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
        icon: <XCircle className="w-3.5 h-3.5 text-rose-400" />,
      };
    case "REVIEW_REQUESTED":
      return {
        label: "Yêu cầu đánh giá",
        className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        icon: <Clock className="w-3.5 h-3.5 text-amber-400" />,
      };
    default:
      return {
        label: "Chờ kiểm tra",
        className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        icon: <Clock className="w-3.5 h-3.5 text-amber-400" />,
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
  const { data: fetchedJobs, isLoading: isFetchingJobs } = useBoardJobs(boardId, {
    enabled: shouldFetchFromApi,
  });

  const createJobMutation = useCreateBoardJob(boardId);
  const updateJobMutation = useUpdateBoardJob(boardId);
  const deleteJobMutation = useDeleteBoardJob(boardId);
  const reviewJobMutation = useReviewBoardJob(boardId);
  const uploadFileMutation = useUploadBoardJobFile(boardId);
  const deleteFileMutation = useDeleteBoardJobFile(boardId);

  const workspaceId = useWorkspaceStore((state) => state.activeWorkspaceId) ?? "";
  const { isOwn: isOwnWorspace } = useWorkspacePermission(workspaceId);
  const { isOwn: isBoardLeader } = useBoardPermission(board.id);
  const sourceJobs: BoardJobItem[] =
    jobs ?? (boardId ? (fetchedJobs ?? []) : DEFAULT_MOCK_JOBS);
  const effectiveLoading = isLoading ?? (shouldFetchFromApi && isFetchingJobs);

  const [localJobs, setLocalJobs] = useState<BoardJobItem[]>(sourceJobs);
  const [filterStatus, setFilterStatus] = useState<"ALL" | BoardJobStatus>("ALL");
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);
  // State form thêm công việc (nằm phía dưới)
  const [content, setContent] = useState("");
  const [enableSchedule, setEnableSchedule] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  // State sửa công việc
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editEnableSchedule, setEditEnableSchedule] = useState(false);
  const [editStartDate, setEditStartDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");

  // State xác nhận xóa công việc
  const [confirmDeleteJobId, setConfirmDeleteJobId] = useState<string | null>(null);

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

  const handleToggleSchedule = (checked: boolean) => {
    setEnableSchedule(checked);
    if (!checked) {
      setStartDate("");
      setDueDate("");
    }
  };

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
      setEnableSchedule(false);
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
        editEnableSchedule && editDueDate ? new Date(editDueDate).toISOString() : null,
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
      } else {
        setLocalJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status,
                  feedback: feedbackText !== undefined ? feedbackText : j.feedback,
                  reviewedAt:
                    status === "PASSED" || status === "FAILED"
                      ? new Date().toISOString()
                      : null,
                }
              : j,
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
            j.id === jobId ? { ...j, files: [...(j.files || []), tempFile] } : j,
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
  const parentDueDate = toIsoOrNull(board?.dueDate ?? board?.dueDate ?? null);
  const parentStartDate = toIsoOrNull(board?.startDate ?? board?.startDate ?? null);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      onClick={onClose}>
      <div
        className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden text-slate-200"
        onClick={(e) => e.stopPropagation()}>
        {/* Header trên cùng */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-900/90 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">Công việc giao</h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                {passedCount}/{localJobs.length} đạt
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate max-w-md">
              Board: <span className="text-slate-200 font-medium">{boardTitle}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Đóng modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Bộ lọc trạng thái */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-slate-800/80 bg-slate-900/60 overflow-x-auto text-xs shrink-0">
          {(
            [
              { key: "ALL", label: `Tất cả (${localJobs.length})` },
              { key: "PENDING", label: "Chờ kiểm tra" },
              { key: "REVIEW_REQUESTED", label: "Yêu cầu đánh giá" },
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
                className={`px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800/70 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}>
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Phần hiển thị danh sách công việc nằm ở giữa */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {effectiveLoading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Đang tải danh sách công việc...
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="py-10 text-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
              Chưa có công việc nào cho board này.
            </div>
          ) : (
            filteredJobs.map((job) => {
              const badge = getStatusBadge(job.status);
              const inputId = `job-file-${boardId}-${job.id}`;
              const isEditing = editingJobId === job.id;
              const isConfirmDelete = confirmDeleteJobId === job.id;
              const hasAnyDate = Boolean(job.startDate || job.dueDate);

              return (
                <div
                  key={job.id}
                  className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/60 space-y-2.5">
                  {isEditing ? (
                    /* Chế độ sửa công việc */
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-lg bg-slate-900/90 border border-indigo-500/60 px-3 py-1.5 text-xs text-slate-100 focus:outline-none"
                      />

                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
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
                        <span>Thiết lập thời gian (bắt đầu / hạn kiểm tra)</span>
                      </label>

                      {editEnableSchedule && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
                            <span>Bắt đầu</span>
                            <input
                              type="date"
                              value={editStartDate}
                              onChange={(e) => setEditStartDate(e.target.value)}
                              className="rounded-lg bg-slate-900/90 border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
                            <span>Hạn kiểm tra</span>
                            <input
                              type="date"
                              value={editDueDate}
                              onChange={(e) => setEditDueDate(e.target.value)}
                              className="rounded-lg bg-slate-900/90 border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
                            />
                          </label>
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs">
                          Hủy
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || !editContent.trim()}
                          onClick={() => handleSaveEdit(job.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium">
                          <Check className="w-3.5 h-3.5" />
                          Lưu sửa
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Chế độ xem bình thường */
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-slate-100 leading-snug">
                          {job.content}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${badge.className}`}>
                            {badge.icon}
                            {badge.label}
                          </span>
                          <input
                            id={inputId}
                            type="file"
                            className="hidden"
                            onChange={(e) => handleFileChange(job.id, e)}
                          />
                          <label
                            htmlFor={inputId}
                            className="inline-flex items-center gap-1 px-2.5 text-[11px]  py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer transition-colors">
                            <Upload className="w-3 h-3 text-indigo-400" />
                            Đính kèm file
                          </label>

                          {canManage && isOwnWorspace && (
                            <button
                              type="button"
                              onClick={() => handleStartEdit(job)}
                              title="Sửa công việc"
                              className="p-1 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-700/60 transition-colors">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canManage && isOwnWorspace && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteJobId(isConfirmDelete ? null : job.id)
                              }
                              title="Xóa công việc"
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isConfirmDelete && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs">
                          <span className="text-rose-200">
                            Bạn chắc chắn muốn xóa công việc này?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteJobId(null)}
                              className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700">
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmDelete(job.id)}
                              className="px-2.5 py-1 rounded bg-rose-600 text-white hover:bg-rose-500 font-medium">
                              Xác nhận xóa
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Thời gian (chỉ hiện nếu có đặt ngày) & Đính kèm file */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    {hasAnyDate ? (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        {formatDateShort(job.startDate)} → {formatDateShort(job.dueDate)}
                      </span>
                    ) : (
                      <span className="text-slate-500">Không đặt mốc thời gian</span>
                    )}
                  </div>

                  {/* Danh sách file đính kèm */}
                  {job.files && job.files.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {job.files.map((file) => (
                        <div
                          key={file.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700/70 text-[11px] text-indigo-300">
                          <FileText className="w-3 h-3 shrink-0" />
                          <a
                            href={file.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="truncate max-w-[160px] hover:underline">
                            {file.fileName}
                          </a>
                          {canManage && isOwnWorspace && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRemoveFile(job.id, file.id)}
                              title="Xóa file"
                              className="text-slate-500 hover:text-rose-400 ml-0.5">
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Nhận xét hiện tại */}
                  {job.feedback && (
                    <div className="text-xs text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-2">
                      <span className="text-slate-400 font-medium">Nhận xét: </span>
                      {job.feedback}
                    </div>
                  )}

                  {/* Khung gửi Yêu cầu đánh giá cho Board Leader hoặc Đánh giá Đạt / Chưa đạt cho Workspace */}
                  {isBoardLeader && !isOwnWorspace && (
                    <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={feedbackMap[job.id] ?? job.feedback ?? ""}
                        onChange={(e) =>
                          setFeedbackMap((prev) => ({
                            ...prev,
                            [job.id]: e.target.value,
                          }))
                        }
                        placeholder="Ghi chú kèm yêu cầu đánh giá (tùy chọn)..."
                        className="flex-1 rounded-lg bg-slate-900/80 border border-slate-700/80 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        disabled={isBusy || job.status === "REVIEW_REQUESTED"}
                        onClick={() => handleReview(job.id, "REVIEW_REQUESTED")}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 text-amber-300 border border-amber-500/35 text-xs font-medium transition-colors shrink-0">
                        <Send className="w-3.5 h-3.5" />
                        {job.status === "REVIEW_REQUESTED"
                          ? "Đã yêu cầu đánh giá"
                          : "Yêu cầu đánh giá"}
                      </button>
                    </div>
                  )}

                  {isOwnWorspace && (
                    <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={feedbackMap[job.id] ?? job.feedback ?? ""}
                        onChange={(e) =>
                          setFeedbackMap((prev) => ({
                            ...prev,
                            [job.id]: e.target.value,
                          }))
                        }
                        placeholder="Ghi chú đánh giá đạt / chưa đạt..."
                        className="flex-1 rounded-lg bg-slate-900/80 border border-slate-700/80 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReview(job.id, "PASSED")}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium transition-colors">
                          Đạt
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReview(job.id, "FAILED")}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-medium transition-colors">
                          Chưa đạt
                        </button>
                        {job.status !== "PENDING" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReview(job.id, "PENDING")}
                            title="Đưa về Chờ kiểm tra"
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors">
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Thanh thêm công việc nằm ở phía dưới */}
        {isOwnWorspace && (
          <form
            onSubmit={handleCreate}
            className="px-5 py-3 border-t border-slate-800 bg-slate-900/95 space-y-2 shrink-0">
            {/* Hàng trên: Checkbox + 2 ô chọn thời gian gọn gàng nằm trên ô nhập */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
              <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none"></label>
            </div>

            {/* Hàng dưới: Ô nhập nội dung + Nút thêm công việc */}
            <div className="flex flex-col sm:flex-row gap-2">
              <TaskDateRangePopover
                startDate={toIsoOrNull(board.startDate)}
                dueDate={toIsoOrNull(board.dueDate)}
                parentStartDate={parentStartDate}
                parentDueDate={parentDueDate}
                isOpen={isDatePopoverOpen}
                onOpenChange={setIsDatePopoverOpen}
                onUpdateDates={(newStart, newDue) => {
                  console.log("newst", newStart);
                  setStartDate(newStart ?? "");
                  setDueDate(newDue ?? "");
                }}
              />

              <input
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nhập công việc mới cần thêm..."
                className="flex-1 h-9 rounded-lg bg-slate-800/80 border border-slate-700 px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={isBusy || !content.trim()}
                className="h-9 inline-flex items-center justify-center gap-1.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium transition-colors shrink-0">
                <Plus className="w-3.5 h-3.5" />
                Thêm công việc
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
