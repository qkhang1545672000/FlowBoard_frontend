"use client";

import React, { useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { TaskMember } from "@/types/column";
import UserAvatar from "@/components/ui/UserAvatar";

interface TaskAssigneeDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  members: TaskMember[];
  currentAssignee?: string; // Nhận userId của người đang được giao
  onSelect: (userId: string) => void;
  coords: { top: number; left: number }; // Nhận tọa độ vị trí nút bấm
}

export function TaskAssigneeDropdown({
  isOpen,
  onClose,
  members,
  currentAssignee,
  onSelect,
  coords,
}: TaskAssigneeDropdownProps) {
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  const uniqueMembers = useMemo(() => {
    const seenUserIds = new Set<string>();
    return (members || []).filter((member) => {
      const uid = String(member.user?.id || member.userId || "").trim();
      if (!uid) return true;
      if (seenUserIds.has(uid)) return false;
      seenUserIds.add(uid);
      return true;
    });
  }, [members]);

  if (!isOpen) return null;

  const normalizedCurrentAssigneeId = String(currentAssignee || "").trim();

  return createPortal(
    <div
      ref={dropdownRef}
      style={{
        top: `${coords.top}px`,
        left: `${coords.left}px`,
      }}
      className="fixed z-[99999] w-52 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 text-xs text-slate-200">
      <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800 mb-1">
        Phân công thành viên
      </div>
      <div className="max-h-40 overflow-y-auto space-y-1">
        {uniqueMembers.map((member) => {
          const memberUserId = String(member.user?.id || member.userId || "").trim();
          const isSelected = Boolean(
            normalizedCurrentAssigneeId &&
            memberUserId &&
            normalizedCurrentAssigneeId === memberUserId,
          );

          return (
            <button
              key={member.id || memberUserId}
              type="button"
              onClick={() => {
                onSelect(memberUserId);
                onClose();
              }}
              className={`w-full flex items-center justify-between p-2 rounded-lg transition-colors text-left ${
                isSelected
                  ? "bg-indigo-600/20 text-indigo-400 font-medium"
                  : "hover:bg-slate-800 text-slate-300"
              }`}>
              <div className="flex items-center gap-2 min-w-0">
                <UserAvatar
                  type="s_min"
                  avatarUrl={member.user?.image}
                  name={member.user?.name}
                />
                <div className="min-w-0">
                  <div className="truncate">{member.user?.name}</div>
                  {member.user?.email && (
                    <div className="truncate text-[10px] text-slate-500">
                      {member.user.email}
                    </div>
                  )}
                </div>
              </div>
              {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}
