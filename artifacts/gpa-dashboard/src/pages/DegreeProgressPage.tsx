import { useMemo } from 'react';
import { useGpaData } from '@/hooks/use-gpa-data';
import { useCurriculum } from '@/hooks/use-curriculum';
import { calculateGpa } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Award,
  CheckCircle2,
  Layers,
  RefreshCw,
  Clock,
  School,
} from 'lucide-react';

const GROUP_COLORS = [
  { bar: 'bg-primary', text: 'text-foreground' },
  { bar: 'bg-slate-600 dark:bg-slate-400', text: 'text-foreground' },
  { bar: 'bg-emerald-600', text: 'text-foreground' },
  { bar: 'bg-slate-500', text: 'text-foreground' },
];

export function DegreeProgressPage() {
  const { grades, gpaScale } = useGpaData();
  const { curriculum, isLoading, progressStats, refreshCurriculum } = useCurriculum();

  const {
    totalRequired,
    totalCompleted,
    totalRemaining,
    percent: overallPercent,
    groupsSummary,
    majorName,
    academicYear,
  } = progressStats;

  // Set of completed course codes for lookup
  const completedCodes = useMemo(() => {
    const set = new Set<string>();
    grades.forEach((g) => {
      if (g.course && g.course !== '-' && g.letter !== 'F') {
        set.add(g.code.trim().toUpperCase());
      }
    });
    return set;
  }, [grades]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border">
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight flex items-center gap-2">
            <Award strokeWidth={1.5} className="w-5 h-5 text-muted-foreground" />
            Tiến độ tốt nghiệp & khung đào tạo
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Ngành <span className="text-foreground font-medium">{majorName}</span> ({academicYear}) · Tổng chuẩn{' '}
            <span className="text-foreground font-medium font-mono">{totalRequired} tín chỉ</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-medium text-primary">
            {overallPercent}% hoàn thành
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={refreshCurriculum}
            disabled={isLoading}
            className="h-9 text-xs font-medium rounded-lg border-border hover:bg-muted/60 gap-1.5 cursor-pointer"
          >
            <RefreshCw strokeWidth={1.5} className={`w-3.5 h-3.5 text-muted-foreground ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới khung</span>
          </Button>
        </div>
      </div>

      {/* Main Graduation Card */}
      <Card className="border-border bg-card shadow-none rounded-xl p-5">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Tổng tín chỉ tích lũy thực tế
              </p>
              <h2 className="text-3xl font-mono font-semibold text-foreground mt-1">
                {totalCompleted}{' '}
                <span className="text-sm text-muted-foreground font-normal">
                  / {totalRequired} tín chỉ
                </span>
              </h2>
            </div>
            <div className="sm:text-right">
              <span className="text-xs font-mono text-muted-foreground">
                Còn thiếu <span className="text-primary font-medium">{totalRemaining} tín chỉ</span> để tốt nghiệp
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-colors duration-300"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-xs font-mono text-muted-foreground">
              <span>0 TC</span>
              <span>{totalRequired} TC</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Knowledge Groups Breakdown */}
      <div className="space-y-4">
        <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
          <Layers strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
          Phân bố theo khối kiến thức
        </h3>

        {groupsSummary.length === 0 ? (
          <Card className="border-border bg-card shadow-none rounded-xl p-8 text-center">
            <School strokeWidth={1.5} className="w-7 h-7 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-medium text-foreground">Chưa có khung chương trình đào tạo</p>
            <p className="text-xs text-muted-foreground mt-1">
              Đăng nhập Cổng QLĐT để tải khung môn học theo ngành
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groupsSummary.map((group, idx) => {
              const theme = GROUP_COLORS[idx % GROUP_COLORS.length];
              return (
                <Card
                  key={group.groupName}
                  className="border-border bg-card rounded-xl shadow-none p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <span className="text-xs font-mono text-muted-foreground">
                        {group.courses.length} học phần
                      </span>
                      <h4 className="font-semibold text-sm text-foreground leading-snug truncate">
                        {group.groupName}
                      </h4>
                    </div>

                    <span className="font-mono text-xs font-medium text-foreground whitespace-nowrap">
                      {group.completedCredits} / {group.totalCredits} TC
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-colors duration-300 ${theme.bar}`}
                        style={{ width: `${group.percent}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground font-mono">
                      <span>Tiến độ</span>
                      <span>{group.percent}%</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {group.courses.map((c) => {
                      const isPassed = completedCodes.has(c.courseCode.trim().toUpperCase());
                      return (
                        <div
                          key={c.courseCode}
                          className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-lg bg-muted/30"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isPassed ? (
                              <CheckCircle2 strokeWidth={1.5} className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <Clock strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            )}
                            <span
                              className={`truncate ${
                                isPassed ? 'text-foreground font-medium' : 'text-muted-foreground'
                              }`}
                              title={c.subjectName}
                            >
                              {c.subjectName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs text-muted-foreground">
                              {c.credits} TC
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                isPassed
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              {isPassed ? 'Đạt' : 'Chưa học'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default DegreeProgressPage;
