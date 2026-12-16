import { useMemo, useState } from 'react';
import { useGpaData } from '@/hooks/use-gpa-data';
import { calculateGpa } from '@/lib/utils';
import { DashboardStats } from '@/components/dashboard-stats';
import { GoalPlanner } from '@/components/goal-planner';
import { SemesterCard } from '@/components/semester-card';
import { AddSubjectDialog } from '@/components/add-subject-dialog';
import { AuthDialog } from '@/components/cookie-dialog';
import { Button } from '@/components/ui/button';
import { Grade } from '@workspace/api-client-react';
import { Plus, RotateCcw, BookOpen, GraduationCap, TrendingUp, School, RefreshCw, Loader2 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { isNetworkError } from '@/hooks/use-online-status';

export function GpaPage() {
  const { toast } = useToast();
  const {
    grades,
    subjects,
    gpaScale,
    hasEdits,
    hasCookie,
    isLive,
    saveCredentials,
    clearCredentials,
    updateGrade,
    deleteGrade,
    addPlannedSubject,
    resetEdits,
    refetch,
  } = useGpaData();

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncGpa = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      toast({
        title: 'Đang ở chế độ ngoại tuyến',
        description: 'Không có kết nối mạng. Bạn vẫn có thể xem bảng điểm và tính GPA trên dữ liệu đã lưu.',
      });
      return;
    }

    setIsSyncing(true);
    try {
      const res = await refetch();
      if (res.data?.isLive && res.data.grades.length > 0) {
        toast({
          title: 'Đồng bộ điểm thi thành công',
          description: `Đã cập nhật bảng điểm (${res.data.grades.length} môn học).`,
        });
      } else if (res.isError && isNetworkError(res.error)) {
        toast({
          title: 'Không có kết nối mạng',
          description: 'Không thể kết nối máy chủ để đồng bộ. Bạn vẫn xem được dữ liệu đã lưu ngoại tuyến.',
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Phiên đăng nhập Khảo thí đã hết hạn',
          description: 'Vui lòng đăng nhập lại để đồng bộ bảng điểm.',
        });
        setAuthDialogOpen(true);
      }
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Lỗi đồng bộ',
        description: err?.message || 'Không thể kết nối đến Cổng Khảo thí.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const semesters = useMemo(() => {
    const map = new Map<string, Grade[]>();
    grades.forEach((g) => {
      const key = `${g.year}|${g.term}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(g);
    });

    return Array.from(map.entries())
      .sort((a, b) => {
        const [yA, tA] = a[0].split('|');
        const [yB, tB] = b[0].split('|');
        if (yA !== yB) return yB.localeCompare(yA);
        return tB.localeCompare(tA);
      })
      .map(([id, grades]) => ({ id, grades }));
  }, [grades]);

  const existingSemesters = useMemo(() => {
    return semesters.map((s) => {
      const [y, t] = s.id.split('|');
      return { year: y, term: t };
    });
  }, [semesters]);

  const overallStats = useMemo(() => calculateGpa(grades, gpaScale), [grades, gpaScale]);

  const gpaTrendData = useMemo(() => {
    const entries = [...semesters].reverse();
    let cumCredits = 0;
    let cumPoints4 = 0;

    return entries.map(({ id, grades: semGrades }) => {
      const [year, term] = id.split('|');
      const semStats = calculateGpa(semGrades, gpaScale);

      cumCredits += semStats.credits;
      cumPoints4 += semStats.gpa4 * semStats.credits;
      const cumGpa4 = cumCredits > 0 ? cumPoints4 / cumCredits : semStats.gpa4;

      return {
        semester: `Kỳ ${term} (${year})`,
        gpaSem: parseFloat(semStats.gpa4.toFixed(2)),
        gpaCum: parseFloat(cumGpa4.toFixed(2)),
      };
    });
  }, [semesters, gpaScale]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border">
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight flex items-center gap-2">
            <GraduationCap strokeWidth={1.5} className="w-5 h-5 text-muted-foreground" />
            GPA & bảng điểm
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Bảng điểm từng học kỳ, dự phóng điểm số và mục tiêu GPA
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSyncGpa}
            disabled={isSyncing}
            className="h-9 text-xs font-medium rounded-lg border-border hover:bg-muted/60 gap-1.5 cursor-pointer"
          >
            {isSyncing ? (
              <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
            ) : (
              <RefreshCw strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
            )}
            <span>Cập nhật điểm</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setAuthDialogOpen(true)}
            className="h-9 text-xs font-medium rounded-lg border-border hover:bg-muted/60 gap-1.5 cursor-pointer"
          >
            <School strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Đăng nhập Khảo thí</span>
          </Button>

          {hasEdits && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetEdits}
              className="text-destructive hover:text-destructive hover:bg-destructive/10 h-9 px-3 font-medium text-xs rounded-lg"
            >
              <RotateCcw strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
              Đặt lại
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => setAddDialogOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 h-9 font-medium text-xs rounded-lg px-3.5 cursor-pointer"
          >
            <Plus strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
            Thêm môn dự kiến
          </Button>
        </div>
      </div>

      {/* 3 Summary Stat Cards */}
      <DashboardStats stats={overallStats} />

      {/* Hierarchical Grid: Wide Chart (3/5) + Goal Planner (2/5) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-card rounded-xl border border-border p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">
              Biểu đồ xu hướng GPA tích lũy
            </h3>
          </div>

          {gpaTrendData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={gpaTrendData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gpaChartGrad" x1="0" y1="0" x2="0" y2="1">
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
                    fill="url(#gpaChartGrad)"
                    name="GPA tích lũy"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-muted-foreground">
              <p>Chưa có dữ liệu bảng điểm</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <GoalPlanner
            grades={grades}
            currentGpa4={overallStats.gpa4}
            totalCredits={overallStats.credits}
          />
        </div>
      </div>

      {/* Semester Breakdown Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            Bảng điểm theo học kỳ ({semesters.length} học kỳ)
          </h2>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            Nhấp vào ô điểm để chỉnh sửa hoặc mô phỏng
          </span>
        </div>

        <div className="space-y-4">
          {semesters.map((sem, idx) => (
            <SemesterCard
              key={sem.id}
              semesterId={sem.id}
              grades={sem.grades}
              allGrades={grades}
              gpaScale={gpaScale}
              onUpdate={updateGrade}
              onDelete={deleteGrade}
              index={idx}
            />
          ))}

          {semesters.length === 0 && (
            <div className="text-center py-16 bg-card border border-dashed border-border rounded-xl p-6">
              <div className="w-10 h-10 bg-muted rounded-lg flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                <BookOpen strokeWidth={1.5} className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Chưa có bảng điểm</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 leading-relaxed">
                Đăng nhập Cổng Khảo thí để đồng bộ bảng điểm cá nhân hoặc thêm môn học dự kiến
              </p>
              <Button
                onClick={() => setAddDialogOpen(true)}
                size="sm"
                className="mt-4 font-medium text-xs h-9 px-4 gap-1.5 bg-primary text-primary-foreground rounded-lg"
              >
                <Plus strokeWidth={1.5} className="w-3.5 h-3.5" />
                Thêm môn dự kiến
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Add Planned Subject Dialog */}
      <AddSubjectDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        subjects={subjects}
        existingSemesters={existingSemesters}
        onAdd={addPlannedSubject}
      />

      {/* Cổng Khảo thí Login Dialog */}
      <AuthDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        hasCookie={hasCookie}
        isLive={isLive}
        onSave={saveCredentials}
        onClear={clearCredentials}
      />
    </div>
  );
}

export default GpaPage;
