import { useState } from "react";
import { NotificationItem } from "../Notification";
import { Building2 } from "lucide-react";
interface Props {
  item: NotificationItem;
  onMarkAsRead?: () => void;
}
const WorkspaceNotificationForm = ({ item, onMarkAsRead }: Props) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [displayTitle, setDisplayTitle] = useState(item?.title);
  console.log("dddđ", displayTitle);
  const handleClick = () => {
    setIsExpanded((prev) => !prev);

    if (item.unread && onMarkAsRead) {
      onMarkAsRead();
    }
  };
  return (
    <div
      onClick={handleClick}
      className={`relative p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
        item.unread
          ? "bg-indigo-950/30 border-indigo-500/30 text-slate-200"
          : "bg-slate-800/30 border-slate-800/60 text-slate-400"
      }`}>
      <div className="shrink-0 p-1 bg-slate-800/60 rounded-lg mt-0.5">
        <Building2 className="w-3.5 h-3.5 text-indigo-400" />
      </div>

      <div className="flex-1 overflow-hidden space-y-2">
        <p
          className={`text-[11px] font-medium leading-tight transition-all ${
            isExpanded ? "whitespace-normal line-clamp-none" : "truncate"
          }`}>
          {displayTitle}
        </p>

        {isExpanded && (
          <span className="text-[9px] text-slate-500 block animate-in fade-in duration-200">
            {item.time}
          </span>
        )}

        {/* Chỉ hiển thị nút khi là loại invite, đang mở rộng và CHƯA bấm chấp nhận */}

        {/* Trạng thái hiển thị sau khi đã chấp nhận thành công */}
      </div>

      {item.unread && (
        <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full shrink-0 mt-1.5" />
      )}
    </div>
  );
};
export default WorkspaceNotificationForm;
