import { Link, useLocation } from 'wouter';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  Plus,
  Menu,
  GraduationCap,
  BookOpen,
  FileText,
  BarChart3,
  Award,
  Settings,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useState } from 'react';

interface MobileBottomNavProps {
  onOpenQuickAdd: () => void;
  courseCount?: number;
  taskCount?: number;
}

export function MobileBottomNav({ onOpenQuickAdd, courseCount, taskCount }: MobileBottomNavProps) {
  const [location] = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);

  const isHomeActive = location === '/' || location === '';
  const isScheduleActive = location.startsWith('/schedule');
  const isTasksActive = location.startsWith('/tasks');

  const moreItems = [
    { label: 'Môn học', href: '/courses', icon: BookOpen },
    { label: 'GPA & Điểm', href: '/gpa', icon: GraduationCap },
    { label: 'Thi cử', href: '/exams', icon: FileText },
    { label: 'Thống kê', href: '/analytics', icon: BarChart3 },
    { label: 'Tiến độ tốt nghiệp', href: '/degree', icon: Award },
    { label: 'Cài đặt & Đồng bộ', href: '/settings', icon: Settings },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border px-2 py-1.5">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {/* Home */}
        <Link href="/">
          <button
            type="button"
            className={`flex flex-col items-center justify-center w-14 py-1 rounded-lg transition-colors duration-150 ${
              isHomeActive
                ? 'text-foreground font-medium'
                : 'text-muted-foreground hover:text-foreground font-normal'
            }`}
          >
            <div className={`p-1 rounded-md ${isHomeActive ? 'bg-muted' : ''}`}>
              <LayoutDashboard strokeWidth={1.5} className="w-5 h-5" />
            </div>
            <span className="text-[11px] mt-0.5">Tổng quan</span>
          </button>
        </Link>

        {/* Schedule */}
        <Link href="/schedule">
          <button
            type="button"
            className={`flex flex-col items-center justify-center w-14 py-1 rounded-lg relative transition-colors duration-150 ${
              isScheduleActive
                ? 'text-foreground font-medium'
                : 'text-muted-foreground hover:text-foreground font-normal'
            }`}
          >
            <div className={`p-1 rounded-md relative ${isScheduleActive ? 'bg-muted' : ''}`}>
              <Calendar strokeWidth={1.5} className="w-5 h-5" />
              {courseCount !== undefined && courseCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary text-primary-foreground rounded-full text-[10px] font-mono flex items-center justify-center">
                  {courseCount}
                </span>
              )}
            </div>
            <span className="text-[11px] mt-0.5">Lịch học</span>
          </button>
        </Link>

        {/* Quick Add Button (+) */}
        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors duration-150 cursor-pointer shrink-0"
          title="Thêm nhanh"
        >
          <Plus strokeWidth={1.5} className="w-5 h-5" />
        </button>

        {/* Tasks */}
        <Link href="/tasks">
          <button
            type="button"
            className={`flex flex-col items-center justify-center w-14 py-1 rounded-lg relative transition-colors duration-150 ${
              isTasksActive
                ? 'text-foreground font-medium'
                : 'text-muted-foreground hover:text-foreground font-normal'
            }`}
          >
            <div className={`p-1 rounded-md relative ${isTasksActive ? 'bg-muted' : ''}`}>
              <CheckSquare strokeWidth={1.5} className="w-5 h-5" />
              {taskCount !== undefined && taskCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-foreground text-background rounded-full text-[10px] font-mono flex items-center justify-center">
                  {taskCount}
                </span>
              )}
            </div>
            <span className="text-[11px] mt-0.5">Công việc</span>
          </button>
        </Link>

        {/* More Sheet */}
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              className="flex flex-col items-center justify-center w-14 py-1 rounded-lg text-muted-foreground hover:text-foreground font-normal"
            >
              <div className="p-1">
                <Menu strokeWidth={1.5} className="w-5 h-5" />
              </div>
              <span className="text-[11px] mt-0.5">Khác</span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl border-border bg-card p-5 max-h-[85vh] overflow-y-auto">
            <SheetHeader className="text-left pb-3 border-b border-border mb-3">
              <div className="flex items-center gap-2.5">
                <img src="/kma-logo.png" alt="KMA Logo" className="w-7 h-7 object-contain" />
                <SheetTitle className="text-base font-semibold text-foreground">
                  KMA Student OS
                </SheetTitle>
              </div>
            </SheetHeader>

            <div className="grid grid-cols-2 gap-2.5 py-2">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.startsWith(item.href);
                return (
                  <Link key={item.href} href={item.href}>
                    <button
                      type="button"
                      onClick={() => setSheetOpen(false)}
                      className={`w-full flex items-center gap-2.5 p-3 rounded-lg border transition-colors duration-150 text-left ${
                        isActive
                          ? 'bg-muted text-foreground font-medium border-primary/40'
                          : 'bg-muted/40 text-foreground border-border hover:bg-muted font-normal'
                      }`}
                    >
                      <Icon strokeWidth={1.5} className="w-4 h-4 shrink-0 text-muted-foreground" />
                      <span className="text-xs">{item.label}</span>
                    </button>
                  </Link>
                );
              })}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
