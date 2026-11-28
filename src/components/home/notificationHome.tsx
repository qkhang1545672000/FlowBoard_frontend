"use client";

import { useOverdueTasks } from "@/hooks/useBoard";
import { Clock, Folder, LayoutGrid, ListTodo, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import GroupChatAvatar from "../ui/GroupChatAvatar";

interface OverdueTask {
  id: string;
  title: string;
  workspace: string;
  board: string;
  dueDays: string;
  assignee: string;
  avatar: string;
  urgentLevel: "high" | "medium";
}

const overdueTasks: OverdueTask[] = [
  {
    id: "t1",
    title: "Design UI Mockups",
    workspace: "Product & Design",
    board: "Original Board",
    dueDays: "Due in 1 day",
    assignee: "Alex",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop",
    urgentLevel: "high",
  },
  {
    id: "t2",
    title: "Finalize QA Testing",
    workspace: "Engineering",
    board: "Original Board",
    dueDays: "Due in 3 days",
    assignee: "Mia",
    avatar:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&auto=format&fit=crop",
    urgentLevel: "medium",
  },
  {
    id: "t3",
    title: "Develop UI Marketing Campaign Planning",
    workspace: "Growth & Marketing",
    board: "Original Board",
    dueDays: "Due in 1 day",
    assignee: "Ben",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop",
    urgentLevel: "high",
  },
  {
    id: "t4",
    title: "Develop Q1A Testing - Marketing and Planning",
    workspace: "Growth & Marketing",
    board: "Original Board",
    dueDays: "Due in 3 days",
    assignee: "Ben",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop",
    urgentLevel: "medium",
  },
];

interface NotificationIndexProps {
  onViewCard?: (taskId: string) => void;
  onUpdateStatus?: (taskId: string) => void;
}

const NotificationIndex = ({ onViewCard, onUpdateStatus }: NotificationIndexProps) => {
  const [activeTab, setActiveTab] = useState<"activity" | "overdue" | "system">(
    "overdue",
  );
  const { data: getOverdueTasks = [], isLoading } = useOverdueTasks();
  console.log("kkkkk", getOverdueTasks);
  return (
    <section className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 backdrop-blur-xl shadow-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          MY NOTIFICATIONS
        </h2>
        <button
          type="button"
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer">
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-800 pb-2 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab("activity")}
          className={`pb-2 border-b-2 transition-all cursor-pointer ${
            activeTab === "activity"
              ? "border-indigo-500 text-indigo-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}>
          New Activity (3)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("overdue")}
          className={`pb-2 border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "overdue"
              ? "border-indigo-500 text-slate-100"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}>
          <span>Tasks Approaching Overdue ({overdueTasks.length})</span>
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("system")}
          className={`pb-2 border-b-2 transition-all cursor-pointer ${
            activeTab === "system"
              ? "border-indigo-500 text-indigo-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}>
          System (1)
        </button>
      </div>

      {/* Nội dung theo Tab */}
      {activeTab === "overdue" ? (
        <div className="space-y-3 pt-2">
          {getOverdueTasks.map((task) => {
            const isHigh = task?.urgentLevel === "high";

            return (
              <div
                key={task.id}
                className="bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800/80 rounded-2xl p-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all shadow-md backdrop-blur-md">
                {/* Workspace -> Board -> Tên Task */}
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`p-2.5 rounded-xl border shrink-0 mt-0.5 ${
                      isHigh
                        ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                        : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    }`}>
                    <ListTodo className="w-4 h-4" />
                  </div>

                  <div className="space-y-1 min-w-0">
                    {/* Ngữ cảnh: Workspace / Board */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-medium">
                        <Folder className="w-3 h-3" />
                        {task.workspace.name}
                      </span>
                      <span className="text-slate-600">/</span>
                      <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                        <LayoutGrid className="w-3 h-3 text-slate-500" />
                        {task.board.title}
                      </span>
                    </div>

                    {/* Tên Task */}
                    <h4 className="text-sm font-semibold text-slate-100 truncate">
                      {task.title}
                    </h4>
                  </div>
                </div>

                {/* Hạn chót, Người đảm nhận & Nút thao tác */}
                <div className="flex items-center gap-4 sm:gap-6 text-xs w-full md:w-auto justify-between md:justify-end shrink-0">
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium border ${
                      isHigh
                        ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                        : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    }`}>
                    <Clock className="w-3.5 h-3.5" />
                    <span>{task.remainingText}</span>
                  </div>

                  <div className="flex items-center gap-2 min-w-[76px]">
                    <GroupChatAvatar participants={task.members} type="min" />{" "}
                    {/* <span className="text-slate-300 text-xs font-medium truncate">
                      {task.title}
                    </span> */}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewCard?.(task.id)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium px-3 py-1.5 rounded-xl border border-slate-700 transition-all cursor-pointer">
                      View Card
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStatus?.(task.id)}
                      className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 text-[11px] font-semibold px-3 py-1.5 rounded-xl border border-indigo-500/30 transition-all cursor-pointer">
                      Update Status
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-10 text-center text-xs text-slate-400">
          {activeTab === "activity"
            ? "Hiển thị danh sách hoạt động mới (3)."
            : "Hiển thị thông báo hệ thống (1)."}
        </div>
      )}
    </section>
  );
};

export default NotificationIndex;
