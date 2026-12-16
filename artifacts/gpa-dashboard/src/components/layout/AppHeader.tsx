import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { NotificationCenter } from '@/components/notification-center';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { RefreshCw, School, Loader2, Plus, GraduationCap, Calendar, ChevronDown, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/use-online-status';

interface AppHeaderProps {
  studentName?: string;
  studentId?: string;
  isLive?: boolean;
  onSyncData?: () => void;
  isSyncing?: boolean;
  onOpenGpaLogin?: () => void;
  onOpenQldtLogin?: () => void;
  onOpenQuickAdd?: () => void;
}

export function AppHeader({
  isLive,
  onSyncData,
  isSyncing,
  onOpenGpaLogin,
  onOpenQldtLogin,
  onOpenQuickAdd,
}: AppHeaderProps) {
  const isOnline = useOnlineStatus();

  return (
    <header className="sticky top-0 z-40 bg-background border-b border-border h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Mobile Logo Brand */}
      <div className="flex md:hidden items-center gap-2 min-w-0">
        <Link href="/">
          <div className="flex items-center gap-2 cursor-pointer">
            <img src="/kma-logo.png" alt="KMA Logo" className="w-7 h-7 object-contain" />
            <span className="font-semibold text-foreground text-sm tracking-tight truncate">
              KMA Student
            </span>
          </div>
        </Link>
        {!isOnline && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 shrink-0">
            <WifiOff strokeWidth={1.5} className="w-3 h-3" />
            Offline
          </span>
        )}
      </div>

      {/* Desktop Date & Connection Status */}
      <div className="hidden md:flex items-center gap-4">
        <span className="text-xs font-mono text-muted-foreground">
          {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
        </span>
        {!isOnline ? (
          <span className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>Mất kết nối · Chế độ ngoại tuyến</span>
          </span>
        ) : (
          isLive !== undefined && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLive ? 'bg-emerald-600' : 'bg-muted-foreground/50'
                }`}
              />
              <span className={isLive ? 'text-foreground font-medium' : ''}>
                {isLive ? 'Đã kết nối cổng' : 'Chưa kết nối cổng'}
              </span>
            </span>
          )
        )}
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-2">
        {/* Portal Login Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 font-medium text-xs gap-1.5 rounded-lg px-2.5 text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
            >
              <School strokeWidth={1.5} className="w-4 h-4" />
              <span className="hidden lg:inline">Đăng nhập cổng</span>
              <ChevronDown strokeWidth={1.5} className="w-3.5 h-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5 bg-card border border-border shadow-md">
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground px-2 py-1">
              Chọn cổng trường
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onOpenGpaLogin}
              className="rounded-lg px-2.5 py-2 text-xs font-medium gap-2.5 cursor-pointer focus:bg-muted"
            >
              <GraduationCap strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="font-medium text-foreground">Cổng Khảo thí</p>
                <p className="text-xs text-muted-foreground font-normal">Bảng điểm & GPA</p>
              </div>
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={onOpenQldtLogin}
              className="rounded-lg px-2.5 py-2 text-xs font-medium gap-2.5 cursor-pointer focus:bg-muted"
            >
              <Calendar strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="font-medium text-foreground">Cổng QLĐT</p>
                <p className="text-xs text-muted-foreground font-normal">Thời khóa biểu & Khung ĐT</p>
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Sync Button */}
        {onSyncData && (
          <Button
            onClick={onSyncData}
            disabled={isSyncing}
            variant="outline"
            size="sm"
            className="h-8 font-medium text-xs gap-1.5 rounded-lg px-3 border-border hover:bg-muted/60 transition-colors duration-150 cursor-pointer"
            title="Đồng bộ dữ liệu"
          >
            {isSyncing ? (
              <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
            ) : (
              <RefreshCw strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
            )}
            <span className="hidden sm:inline">Đồng bộ</span>
          </Button>
        )}

        {/* Notification Center */}
        <NotificationCenter />

        {/* Single Primary CTA */}
        {onOpenQuickAdd && (
          <Button
            onClick={onOpenQuickAdd}
            size="sm"
            className="hidden sm:flex h-8 font-medium text-xs gap-1.5 rounded-lg px-3 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors duration-150 cursor-pointer"
          >
            <Plus strokeWidth={1.5} className="w-3.5 h-3.5" />
            <span>Thêm nhanh</span>
          </Button>
        )}
      </div>
    </header>
  );
}
