import { NotificationItem } from "./Notification";
import InviteNotificationForm from "./typeNotification/InviteNotificationForm";
import WorkspaceNotificationForm from "./typeNotification/workspaceNotificationForm";

interface Prop {
  item: NotificationItem;
  onMarkAsRead?: () => void;
}

const NavigationNotification = ({ item, onMarkAsRead }: Prop) => {
  console.log("itrem", item);
  switch (item.type) {
    case "activity":
    case "chat":
    case "task":
    case "workspace":
      return <WorkspaceNotificationForm item={item} onMarkAsRead={onMarkAsRead} />;
    case "system":
    case "invite":
      return <InviteNotificationForm item={item} onMarkAsRead={onMarkAsRead} />;
  }
  return <div>NavigationNotification</div>;
};
export default NavigationNotification;
