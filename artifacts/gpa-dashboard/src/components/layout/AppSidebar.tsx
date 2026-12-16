import { Link, useLocation } from 'wouter';
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  GraduationCap,
  CheckSquare,
  FileText,
  BarChart3,
  Award,
  Settings,
} from 'lucide-react';

interface AppSidebarProps {
  studentName?: string;
  studentId?: string;
  isLive?: boolean;
  courseCount?: number;
  taskCount?: number;
  examCount?: number;
}

export function AppSidebar({
  studentName,
  studentId,
  isLive,
  courseCount,
  taskCount,
  examCount,
}: AppSidebarProps) {
  const [location] = useLocation();

  const navItems = [
    {
      label: 'Tổng quan',
      href: '/',
      icon: LayoutDashboard,
      active: location === '/' || location === '',
    },
    {
      label: 'Lịch học',
      href: '/schedule',
      icon: Calendar,
      active: location.startsWith('/schedule'),
      badge: courseCount ? `${courseCount}` : undefined,
    },
    {
      label: 'Môn học',
      href: '/courses',
      icon: BookOpen,
      active: location.startsWith('/courses'),
    },
    {
      label: 'GPA & Điểm',
      href: '/gpa',
      icon: GraduationCap,
      active: location.startsWith('/gpa'),
    },
    {
      label: 'Công việc',
      href: '/tasks',
      icon: CheckSquare,
      active: location.startsWith('/tasks'),
      badge: taskCount ? `${taskCount}` : undefined,
    },
    {
      label: 'Thi cử',
      href: '/exams',
      icon: FileText,
      active: location.startsWith('/exams'),
      badge: examCount ? `${examCount}` : undefined,
    },
    {
      label: 'Thống kê',
      href: '/analytics',
      icon: BarChart3,
      active: location.startsWith('/analytics'),
    },
    {
      label: 'Tiến độ',
      href: '/degree',
      icon: Award,
      active: location.startsWith('/degree'),
    },
  ];

  return (
    <aside className="w-60 border-r border-border bg-card flex flex-col justify-between h-screen sticky top-0 shrink-0 z-30">
      <div>
        {/* Brand Header */}
        <div className="h-14 px-4 flex items-center gap-3 border-b border-border">
          <img
            src="/kma-logo.png"
            alt="KMA Logo"
            className="w-8 h-8 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h2 className="font-semibold text-foreground text-base leading-none tracking-tight truncate">
              KMA Student
            </h2>
            <p className="text-xs text-muted-foreground mt-1 truncate">
              Học viện Kỹ thuật Mật mã
            </p>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="p-4">
          <p className="px-3 text-xs font-medium text-muted-foreground mb-2">
            Điều hướng
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href}>
                  <button
                    type="button"
                    className={`relative w-full h-9 flex items-center justify-between px-3 rounded-lg text-sm transition-colors duration-150 cursor-pointer ${
                      item.active
                        ? 'bg-muted text-foreground font-medium'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/60 font-normal'
                    }`}
                  >
                    {item.active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary"
                      />
                    )}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        strokeWidth={1.5}
                        className={`w-4 h-4 shrink-0 ${
                          item.active ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="text-xs font-mono text-muted-foreground">
                        {item.badge}
                      </span>
                    )}
                  </button>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Footer Profile & Settings */}
      <div className="p-4 border-t border-border space-y-2">
        <Link href="/settings">
          <button
            type="button"
            className={`relative w-full h-9 flex items-center justify-between px-3 rounded-lg text-sm transition-colors duration-150 cursor-pointer ${
              location.startsWith('/settings')
                ? 'bg-muted text-foreground font-medium'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60 font-normal'
            }`}
          >
            {location.startsWith('/settings') && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary"
              />
            )}
            <div className="flex items-center gap-2.5">
              <Settings strokeWidth={1.5} className="w-4 h-4 shrink-0" />
              <span>Cài đặt</span>
            </div>
            {isLive !== undefined && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLive ? 'bg-emerald-600' : 'bg-muted-foreground/50'
                }`}
              />
            )}
          </button>
        </Link>

        <div className="px-3 py-2 rounded-lg bg-muted/50 border border-border flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center font-medium text-xs shrink-0">
            {studentName ? studentName.charAt(0).toUpperCase() : 'K'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-xs text-foreground truncate leading-tight">
              {studentName || 'Sinh viên KMA'}
            </p>
            <p className="text-xs font-mono text-muted-foreground truncate mt-0.5">
              {studentId || 'Chưa kết nối'}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
