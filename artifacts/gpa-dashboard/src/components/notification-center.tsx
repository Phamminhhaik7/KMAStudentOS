import { Bell, Trash2, Clock, BookOpen, AlertCircle, Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { useNotifications } from '@/hooks/use-notifications';

export function NotificationCenter() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotification } =
    useNotifications();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors duration-150"
          title="Thông báo"
        >
          <Bell strokeWidth={1.5} className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-primary" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[340px] sm:w-[380px] p-0 rounded-xl border border-border shadow-md overflow-hidden bg-card"
      >
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h4 className="font-medium text-sm text-foreground">Thông báo</h4>
            {unreadCount > 0 && (
              <span className="text-xs font-mono text-primary font-medium">
                {unreadCount} mới
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllAsRead}
              className="text-xs h-7 px-2 text-muted-foreground hover:text-foreground font-normal"
            >
              Đánh dấu đã đọc
            </Button>
          )}
        </div>

        <div className="max-h-[340px] overflow-y-auto divide-y divide-border">
          {notifications.length > 0 ? (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => markAsRead(n.id)}
                className={`group p-3.5 flex items-start gap-3 transition-colors duration-150 cursor-pointer hover:bg-muted/40 ${
                  !n.isRead ? 'bg-muted/30' : ''
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5 text-muted-foreground">
                  {n.type === 'class' && <Clock strokeWidth={1.5} className="w-4 h-4" />}
                  {n.type === 'deadline' && <AlertCircle strokeWidth={1.5} className="w-4 h-4" />}
                  {n.type === 'grade' && <BookOpen strokeWidth={1.5} className="w-4 h-4" />}
                  {n.type === 'system' && <Info strokeWidth={1.5} className="w-4 h-4" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs truncate ${!n.isRead ? 'text-foreground font-medium' : 'text-foreground/85'}`}>
                      {n.title}
                    </p>
                    <span className="text-xs font-mono text-muted-foreground shrink-0">{n.time}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2">
                    {n.message}
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearNotification(n.id);
                  }}
                  className="h-6 w-6 text-muted-foreground/50 hover:text-destructive shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                >
                  <Trash2 strokeWidth={1.5} className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))
          ) : (
            <div className="py-12 text-center text-muted-foreground text-xs">
              <p>Không có thông báo mới</p>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
