// components/board/subtask-evaluation/EvidenceFilesTab.tsx
"use client";

import React from "react";
import { ExternalLink, FileText } from "lucide-react";
import { BoardSubTaskEvaluationResponse } from "@/services/board.service";
import { formatFileSize, getStatusBadge } from "./evaluation-helpers";

type FileGroupItem = NonNullable<BoardSubTaskEvaluationResponse["filesByTask"]>[number];

interface EvidenceFilesTabProps {
  groups: FileGroupItem[];
}

export function EvidenceFilesTab({ groups }: EvidenceFilesTabProps) {
  if (groups.length === 0) {
    return (
      <div className="py-14 text-center text-sm text-slate-400">
        Không tìm thấy file minh chứng phù hợp.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((taskGroup) => (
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
              const stFeedback = (st as typeof st & { feedback?: string | null })
                .feedback;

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
                      <span className="text-slate-400 font-medium">Nhận xét: </span>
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
                          <span className="truncate font-medium">{file.fileName}</span>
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
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
