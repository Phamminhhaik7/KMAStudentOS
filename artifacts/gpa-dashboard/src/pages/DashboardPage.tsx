import { useMemo } from 'react';
import { Link } from 'wouter';
import { useGpaData } from '@/hooks/use-gpa-data';
import { useTimetable } from '@/hooks/use-timetable';
import { useTasks } from '@/hooks/use-tasks';
import { useExams } from '@/hooks/use-exams';
import { useCurriculum } from '@/hooks/use-curriculum';
import { calculateGpa } from '@/lib/utils';
import { generateAllCalendarEvents, formatDateKey } from '@/lib/calendar-utils';
import { Button } from '@/components/ui/button';
import {
  GraduationCap,
  Calendar,
  CheckSquare,
  Clock,
  TrendingUp,
  CheckCircle2,
  FileText,
  MapPin,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export function DashboardPage() {
  const { grades, gpaScale, userInfo } = useGpaData();
  const { timetable } = useTimetable();
  const { tasks, toggleTaskStatus } = useTasks();
  const { exams } = useExams();
  const { progressStats } = useCurriculum();

  const isClassCode = (val?: string | null) =>
    !val || /^[ACD]T\d{1,3}[A-Za-z]?$/i.test(val.trim());

  const studentName =
    (!isClassCode(userInfo?.name) ? userInfo?.name : undefined) ||
    timetable?.studentName ||
    (!isClassCode(userInfo?.name) ? userInfo?.name : undefined) ||
    '';

  const todayKey = useMemo(() => formatDateKey(new Date()), []);

  const overallStats = useMemo(() => calculateGpa(grades, gpaScale), [grades, gpaScale]);
  const totalGraduationCredits = progressStats.totalRequired;
  const progressPercent = progressStats.percent;

  const allEvents = useMemo(() => {
    if (!timetable?.courses) return [];
    return generateAllCalendarEvents(timetable.courses);
  }, [timetable?.courses]);

  const todayClasses = useMemo(() => {
    return allEvents.filter((ev) => ev.dateString === todayKey);
  }, [allEvents, todayKey]);

  const pendingTasks = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'done')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 4);
  }, [tasks]);

  const upcomingExams = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return exams
      .filter((e) => e.examDate >= today)
      .sort((a, b) => a.examDate.localeCompare(b.examDate))
      .slice(0, 3);
  }, [exams]);

  const nextExam = upcomingExams[0];
  const daysUntilNextExam = useMemo(() => {
    if (!nextExam) return null;
    const diff = new Date(nextExam.examDate).getTime() - new Date().setHours(0, 0, 0, 0);
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [nextExam]);

  const gpaTrendData = useMemo(() => {
    const semMap = new Map<string, typeof grades>();
    grades.forEach((g) => {
      const key = `${g.year}|${g.term}`;
      if (!semMap.has(key)) semMap.set(key, []);
      semMap.get(key)!.push(g);
    });

    const entries = Array.from(mapEntriesSorted(semMap));

    let cumCredits = 0;
    let cumPoints4 = 0;

    return entries.map(([id, semGrades]) => {
      const [, term] = id.split('|');
      const semStats = calculateGpa(semGrades, gpaScale);

      cumCredits += semStats.credits;
      cumPoints4 += semStats.gpa4 * semStats.credits;
      const cumGpa4 = cumCredits > 0 ? cumPoints4 / cumCredits : semStats.gpa4;

      return {
        semester: `Kỳ ${term}`,
        gpaSem: parseFloat(semStats.gpa4.toFixed(2)),
        gpaCum: parseFloat(cumGpa4.toFixed(2)),
      };
    });
  }, [grades, gpaScale]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-foreground tracking-tight">
            {studentName ? `Hồ sơ học tập · ${studentName}` : 'Tổng quan học tập'}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
            <span>
              Hôm nay có <span className="text-foreground font-medium font-mono">{todayClasses.length}</span> tiết học
            </span>
            <span className="text-border">·</span>
            <span>
              <span className="text-foreground font-medium font-mono">{pendingTasks.length}</span> bài tập sắp hạn
            </span>
            {daysUntilNextExam !== null && (
              <>
                <span className="text-border">·</span>
                <span className="text-primary font-medium">
                  Kỳ thi kế tiếp còn {daysUntilNextExam} ngày
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Link href="/schedule">
            <Button size="sm" variant="outline" className="h-9 text-xs font-medium rounded-lg border-border hover:bg-muted/60 transition-colors duration-150 cursor-pointer">
              <Calendar strokeWidth={1.5} className="w-4 h-4 mr-1.5 text-muted-foreground" />
              Thời khóa biểu
            </Button>
          </Link>
          <Link href="/gpa">
            <Button size="sm" className="h-9 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors duration-150 cursor-pointer">
              <GraduationCap strokeWidth={1.5} className="w-4 h-4 mr-1.5" />
              Bảng điểm & GPA
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Compact Academic Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/gpa">
          <div className="relative bg-card p-5 rounded-xl border border-border hover:border-foreground/20 transition-colors duration-150 flex flex-col justify-between h-full cursor-pointer">
            <span aria-hidden="true" className="absolute left-0 top-4 bottom-4 w-0.5 rounded-r bg-primary" />
            <p className="text-xs font-medium text-muted-foreground">GPA hệ 4</p>
            <div className="my-2 flex items-baseline gap-1.5">
              <h3 className="text-3xl font-mono font-semibold tracking-tight text-primary">
                {overallStats.gpa4.toFixed(2)}
              </h3>
              <span className="text-xs text-muted-foreground font-mono">/ 4.00</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {overallStats.classification === 'N/A' ? 'Chưa xếp loại' : overallStats.classification}
            </p>
          </div>
        </Link>

        <Link href="/gpa">
          <div className="bg-card p-5 rounded-xl border border-border hover:border-foreground/20 transition-colors duration-150 flex flex-col justify-between h-full cursor-pointer">
            <p className="text-xs font-medium text-muted-foreground">GPA hệ 10</p>
            <div className="my-2 flex items-baseline gap-1.5">
              <h3 className="text-3xl font-mono font-semibold tracking-tight text-foreground">
                {overallStats.gpa10.toFixed(2)}
              </h3>
              <span className="text-xs text-muted-foreground font-mono">/ 10.00</span>
            </div>
            <p className="text-xs text-muted-foreground">Điểm tổng kết</p>
          </div>
        </Link>

        <Link href="/degree">
          <div className="bg-card p-5 rounded-xl border border-border hover:border-foreground/20 transition-colors duration-150 flex flex-col justify-between h-full cursor-pointer">
            <p className="text-xs font-medium text-muted-foreground">Tín chỉ</p>
            <div className="my-2 flex items-baseline gap-1.5">
              <h3 className="text-3xl font-mono font-semibold tracking-tight text-foreground">
                {overallStats.credits}
              </h3>
              <span className="text-xs text-muted-foreground font-mono">/ {totalGraduationCredits} TC</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Còn {Math.max(0, totalGraduationCredits - overallStats.credits)} TC để tốt nghiệp
            </p>
          </div>
        </Link>

        <Link href="/degree">
          <div className="bg-card p-5 rounded-xl border border-border hover:border-foreground/20 transition-colors duration-150 flex flex-col justify-between h-full cursor-pointer">
            <p className="text-xs font-medium text-muted-foreground">Tiến độ tốt nghiệp</p>
            <div className="my-2">
              <h3 className="text-3xl font-mono font-semibold tracking-tight text-foreground">
                {progressPercent}%
              </h3>
              <div className="w-full bg-muted rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className="bg-primary h-full rounded-full transition-colors duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Theo khung đào tạo</p>
          </div>
        </Link>
      </div>

      {/* Main Content: Wide Chart + Schedule vs Tasks & Exams */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Primary GPA Trend Chart */}
          <div className="bg-card rounded-xl border border-border p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-semibold text-sm text-foreground">
                  Xu hướng GPA qua các học kỳ
                </h3>
              </div>
              <Link href="/gpa">
                <span className="text-xs text-muted-foreground hover:text-foreground font-medium cursor-pointer transition-colors duration-150">
                  Chi tiết bảng điểm
                </span>
              </Link>
            </div>

            {gpaTrendData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={gpaTrendData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gpaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#E11D48" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#E11D48" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="semester" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 4]} stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderRadius: '8px',
                        border: '1px solid hsl(var(--border))',
                        color: 'hsl(var(--foreground))',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="gpaCum"
                      stroke="#E11D48"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gpaGradient)"
                      name="GPA tích lũy"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-muted-foreground">
                <p>Chưa có dữ liệu bảng điểm để hiển thị biểu đồ</p>
              </div>
            )}
          </div>

          {/* Today's Classes */}
          <div className="bg-card rounded-xl border border-border p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Clock strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-semibold text-sm text-foreground">
                  Lịch học hôm nay
                </h3>
              </div>
              <Link href="/schedule">
                <span className="text-xs text-muted-foreground hover:text-foreground font-medium cursor-pointer transition-colors duration-150">
                  Toàn bộ lịch
                </span>
              </Link>
            </div>

            {todayClasses.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {todayClasses.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-lg border border-border bg-muted/30 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-foreground">
                        <MapPin strokeWidth={1.5} className="w-3.5 h-3.5 text-primary" />
                        {ev.room}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {ev.startTime} - {ev.endTime}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm text-foreground line-clamp-1">
                        {ev.course.subjectName}
                      </h4>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">{ev.periodLabel}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border">
                      <span className="truncate">{ev.lecturer}</span>
                      <span className="font-mono shrink-0">{ev.course.credits} TC</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center bg-muted/20 rounded-lg border border-dashed border-border p-4">
                <CheckCircle2 strokeWidth={1.5} className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                <p className="font-medium text-xs text-foreground">Không có tiết học hôm nay</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Lịch học ngày hiện tại trống
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Tasks & Upcoming Exams */}
        <div className="space-y-6">
          <div className="bg-card rounded-xl border border-border p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <CheckSquare strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-semibold text-sm text-foreground">
                  Công việc & hạn nộp
                </h3>
              </div>
              <Link href="/tasks">
                <span className="text-xs text-muted-foreground hover:text-foreground font-medium cursor-pointer transition-colors duration-150">
                  Tất cả
                </span>
              </Link>
            </div>

            <div className="space-y-2">
              {pendingTasks.length > 0 ? (
                pendingTasks.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => toggleTaskStatus(task.id)}
                    className="p-3 rounded-lg border border-border bg-muted/20 hover:bg-muted/50 transition-colors duration-150 cursor-pointer flex items-start gap-2.5"
                  >
                    <input
                      type="checkbox"
                      checked={task.status === 'done'}
                      onChange={() => toggleTaskStatus(task.id)}
                      className="mt-0.5 rounded cursor-pointer accent-primary"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground leading-snug truncate">
                        {task.title}
                      </p>
                      <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                        <span className="font-mono">{task.dueDate}</span>
                        <span
                          className={`font-medium ${
                            task.priority === 'high'
                              ? 'text-destructive'
                              : task.priority === 'medium'
                              ? 'text-amber-600'
                              : 'text-muted-foreground'
                          }`}
                        >
                          {task.priority === 'high' ? 'Gấp' : task.priority === 'medium' ? 'Vừa' : 'Thường'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  <p>Không có công việc tồn đọng</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <FileText strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-semibold text-sm text-foreground">
                  Lịch thi sắp tới
                </h3>
              </div>
              <Link href="/exams">
                <span className="text-xs text-muted-foreground hover:text-foreground font-medium cursor-pointer transition-colors duration-150">
                  Xem hết
                </span>
              </Link>
            </div>

            {upcomingExams.length > 0 ? (
              <div className="space-y-2.5">
                {upcomingExams.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-3 rounded-lg bg-muted/30 border border-border flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-xs font-mono text-primary font-medium mb-1">
                        <MapPin strokeWidth={1.5} className="w-3 h-3" />
                        {ex.room}
                      </span>
                      <h4 className="font-medium text-xs text-foreground leading-snug truncate">
                        {ex.subjectName}
                      </h4>
                      <p className="text-xs font-mono text-muted-foreground mt-0.5">
                        {ex.examDate} · {ex.examTime}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-mono font-medium text-muted-foreground">
                        {ex.studentNo || 'KMA'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-muted-foreground">
                <p>Chưa có lịch thi nào</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function mapEntriesSorted<T>(semMap: Map<string, T>) {
  return Array.from(semMap.entries()).sort((a, b) => {
    const [yA, tA] = a[0].split('|');
    const [yB, tB] = b[0].split('|');
    if (yA !== yB) return yA.localeCompare(yB);
    return tA.localeCompare(tB);
  });
}

export default DashboardPage;
