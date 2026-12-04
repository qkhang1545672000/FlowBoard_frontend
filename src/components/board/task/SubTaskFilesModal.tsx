"use client";

import React, { useRef, useState } from "react";
import {
  ExternalLink,
  FileText,
  Loader2,
  Paperclip,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { SubTaskFileItem, SubTaskItem } from "@/services/sub-task.service";
import {
  useDeleteSubTaskFile,
  useReplaceSubTaskFile,
  useSubTaskFiles,
  useUploadSubTaskFile,
} from "@/hooks/useSubTask";

interface SubTaskFilesModalProps {
  subTask: SubTaskItem | null;
  taskId: string;
  boardId?: string;
  onClose: () => void;
}

const formatFileSize = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isImageFile = (file: SubTaskFileItem) =>
  Boolean(file.mimeType?.startsWith("image/"));

export function SubTaskFilesModal({
  subTask,
  taskId,
  boardId,
  onClose,
}: SubTaskFilesModalProps) {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [replacingFileId, setReplacingFileId] = useState<string | null>(null);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);

  const { data: fetchedFiles, isLoading: isFetchingFiles } = useSubTaskFiles(
    subTask?.id,
    { enabled: Boolean(subTask?.id) },
  );

  const uploadMutation = useUploadSubTaskFile(taskId, { boardId });
  const replaceMutation = useReplaceSubTaskFile(taskId, { boardId });
  const deleteMutation = useDeleteSubTaskFile(taskId, { boardId });

  if (!subTask) return null;

  const files = fetchedFiles ?? subTask.files ?? [];
  const isUploading = uploadMutation.isPending;
  const isReplacing = replaceMutation.isPending;
  const isDeleting = deleteMutation.isPending;
  const isBusy = isUploading || isReplacing || isDeleting;

  const handleUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && subTask) {
      setUploadPercent(1);
      uploadMutation.mutate(
        {
          subTaskId: subTask.id,
          file,
          onProgress: (percent) => setUploadPercent(percent),
        },
        {
          onSettled: () => setUploadPercent(null),
        },
      );
    }
    e.target.value = "";
  };

  const handleReplaceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && replacingFileId && subTask) {
      setUploadPercent(1);
      replaceMutation.mutate(
        {
          fileId: replacingFileId,
          subTaskId: subTask.id,
          file,
          onProgress: (percent) => setUploadPercent(percent),
        },
        {
          onSettled: () => {
            setReplacingFileId(null);
            setUploadPercent(null);
          },
        },
      );
    } else {
      setReplacingFileId(null);
      setUploadPercent(null);
    }
    e.target.value = "";
  };

  const handleDeleteFile = (fileId: string) => {
    if (!subTask) return;
    setDeletingFileId(fileId);
    deleteMutation.mutate(
      { fileId, subTaskId: subTask.id },
      {
        onSettled: () => setDeletingFileId(null),
      },
    );
  };

  const busyMessage = isUploading
    ? "Đang tải file minh chứng lên..."
    : isReplacing
      ? "Đang thay thế file minh chứng..."
      : isDeleting
        ? "Đang xóa file minh chứng..."
        : null;

  const showProgressBar = (isUploading || isReplacing) && uploadPercent !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={() => {
        if (!isBusy) onClose();
      }}>
      <div
        className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}>
        <input
          ref={uploadInputRef}
          type="file"
          onChange={handleUploadChange}
          className="hidden"
        />
        <input
          ref={replaceInputRef}
          type="file"
          onChange={handleReplaceChange}
          className="hidden"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-slate-800 bg-slate-900/90">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
              <Paperclip className="w-3.5 h-3.5 shrink-0" />
              <span>File minh chứng ({files.length})</span>
            </div>
            <p className="text-sm font-medium text-slate-100 truncate mt-0.5">
              {subTask.title}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-medium text-white transition-colors">
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {isUploading
                  ? uploadPercent !== null
                    ? `${uploadPercent}%`
                    : "Đang tải..."
                  : "Tải file lên"}
              </span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors"
              title="Đóng">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Trạng thái loading & phần trăm tiến độ */}
        {busyMessage && (
          <div className="px-4 py-2.5 bg-indigo-500/15 border-b border-indigo-500/30 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-indigo-200">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400 shrink-0" />
                <span className="truncate">{busyMessage}</span>
              </div>
              {showProgressBar && (
                <span className="font-semibold text-indigo-300 shrink-0">
                  {uploadPercent}%
                </span>
              )}
            </div>

            {showProgressBar && (
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-indigo-500 h-full transition-all duration-150 rounded-full"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Danh sách file */}
        <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2">
          {isFetchingFiles && files.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang tải danh sách file...</span>
            </div>
          ) : files.length === 0 ? (
            <div className="text-center py-8 px-4 rounded-xl border border-dashed border-slate-800 text-xs text-slate-400 space-y-2">
              <p>Chưa có file minh chứng nào cho công việc con này.</p>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>Chọn file đầu tiên</span>
              </button>
            </div>
          ) : (
            files.map((file) => {
              const sizeLabel = formatFileSize(file.fileSize);
              const isReplacingThis = isReplacing && replacingFileId === file.id;
              const isDeletingThis = isDeleting && deletingFileId === file.id;

              return (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/60">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isImageFile(file) ? (
                      <img
                        src={file.fileUrl}
                        alt={file.fileName}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-slate-400" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <a
                        href={file.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-100 hover:text-indigo-300 max-w-full"
                        title={file.fileName}>
                        <span className="truncate">{file.fileName}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                      </a>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                        {sizeLabel && <span>{sizeLabel}</span>}
                        {(file.uploadedBy?.name || file.uploadedBy?.email) && (
                          <span>
                            {sizeLabel ? "· " : ""}
                            {file.uploadedBy?.name || file.uploadedBy?.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setReplacingFileId(file.id);
                        replaceInputRef.current?.click();
                      }}
                      title="Thay thế file"
                      className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition-colors">
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          isReplacingThis ? "animate-spin text-indigo-400" : ""
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteFile(file.id)}
                      title="Xóa file"
                      className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 disabled:opacity-40 transition-colors">
                      {isDeletingThis ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
