import { Link, useLocation } from 'wouter';
import { GraduationCap, Calendar, School, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NavigationHeaderProps {
  studentName?: string;
  studentId?: string;
  isLive?: boolean;
  onOpenPortalSettings?: () => void;
  portalTitle?: string;
  courseCount?: number;
  onSyncData?: () => void;
  isSyncing?: boolean;
}

export function NavigationHeader({
  studentName,
  studentId,
  isLive,
  onOpenPortalSettings,
  portalTitle = 'Đăng nhập',
  courseCount,
  onSyncData,
  isSyncing = false,
}: NavigationHeaderProps) {
  const [location] = useLocation();

  const isGpaActive = location === '/' || location === '';
  const isScheduleActive = location.startsWith('/schedule');

  return (
    <header className="sticky top-0 z-50 bg-background/95 border-b border-border">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand & Student Info */}
        <div className="flex items-center gap-2.5 shrink-0 min-w-0">
          <Link href="/">
            <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-semibold hover:bg-primary/90 transition-colors cursor-pointer">
              <GraduationCap className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </Link>
          <div className="min-w-0">
            <h1 className="font-semibold text-foreground leading-tight tracking-tight text-xs sm:text-sm truncate">
              KMA Student
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
              {studentName ? (
                <span className="font-medium text-foreground/90 max-w-[90px] xs:max-w-[130px] sm:max-w-[200px] truncate">
                  {studentName}
                </span>
              ) : (
                <span className="truncate text-muted-foreground">Chưa đăng nhập</span>
              )}
              {isLive !== undefined && (
                <span
                  className={`flex items-center gap-1 font-medium text-[10.5px] ${
                    isLive ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
                  <span className="hidden xs:inline">{isLive ? 'Online' : 'Offline'}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border shrink-0">
          <Link href="/">
            <button
              type="button"
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                isGpaActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
              <span>GPA</span>
            </button>
          </Link>

          <Link href="/schedule">
            <button
              type="button"
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                isScheduleActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
              <span>Lịch</span>
              {courseCount !== undefined && courseCount > 0 && (
                <span
                  className={`px-1.5 py-0 text-[10px] font-mono tabular-nums font-medium rounded ml-0.5 ${
                    isScheduleActive ? 'bg-white/20 text-white' : 'bg-background text-foreground border border-border'
                  }`}
                >
                  {courseCount}
                </span>
              )}
            </button>
          </Link>
        </nav>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onSyncData && (
            <Button
              onClick={onSyncData}
              disabled={isSyncing}
              size="sm"
              className="h-8 gap-1.5 px-2.5 sm:px-3 bg-primary text-primary-foreground hover:bg-primary/90 font-medium text-xs rounded-lg transition-colors cursor-pointer"
              title="Đồng bộ dữ liệu"
            >
              {isSyncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
              <span className="hidden sm:inline">Đồng bộ</span>
            </Button>
          )}

          {onOpenPortalSettings && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenPortalSettings}
              className="h-8 gap-1.5 px-2.5 hover:bg-muted/60 border-border text-xs font-medium rounded-lg transition-colors cursor-pointer"
              title={portalTitle}
            >
              <School className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} />
              <span className="hidden md:inline">{portalTitle}</span>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
