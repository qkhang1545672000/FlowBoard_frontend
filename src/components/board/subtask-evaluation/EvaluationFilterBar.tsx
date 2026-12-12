// components/board/subtask-evaluation/EvaluationFilterBar.tsx
"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  ListChecks,
  Search,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { BucketKey } from "@/types/task";

interface TaskOption {
  id: string;
  title: string;
  columnTitle: string;
}

interface EvaluationCounts {
  all: number;
  required: number;
  taskLeaderCreated: number;
  reviewRequested: number;
  passed: number;
  failed: number;
  totalFiles: number;
}

interface EvaluationFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedTaskId: string;
  onTaskChange: (taskId: string) => void;
  taskOptions: TaskOption[];
  activeTab: BucketKey;
  onTabChange: (tab: BucketKey) => void;
  counts: EvaluationCounts;
}

export function EvaluationFilterBar({
  searchQuery,
  onSearchChange,
  selectedTaskId,
  onTaskChange,
  taskOptions,
  activeTab,
  onTabChange,
  counts,
}: EvaluationFilterBarProps) {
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

  return (
    <div className="px-6 py-3 border-b border-slate-800/80 bg-slate-950/40 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tên SubTask, Task, người làm, nhận xét hoặc file..."
            className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-slate-800/90 text-xs text-slate-100 placeholder:text-slate-500 border border-slate-700 focus:outline-none focus:border-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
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
            onChange={(e) => onTaskChange(e.target.value)}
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
              onClick={() => onTabChange(tab.key)}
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
  );
}
