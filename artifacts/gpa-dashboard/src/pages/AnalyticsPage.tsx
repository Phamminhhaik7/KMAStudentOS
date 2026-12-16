import { useMemo } from 'react';
import { useGpaData } from '@/hooks/use-gpa-data';
import { useCurriculum } from '@/hooks/use-curriculum';
import { calculateGpa } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  BarChart3,
  TrendingUp,
  Award,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

export function AnalyticsPage() {
  const { grades, gpaScale } = useGpaData();
  const { progressStats } = useCurriculum();

  const overallStats = useMemo(() => calculateGpa(grades, gpaScale), [grades, gpaScale]);

  // Group by semester
  const semestersData = useMemo(() => {
    const map = new Map<string, typeof grades>();
    grades.forEach((g) => {
      const key = `${g.year}|${g.term}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(g);
    });

    const entries = Array.from(map.entries()).sort((a, b) => {
      const [yA, tA] = a[0].split('|');
      const [yB, tB] = b[0].split('|');
      if (yA !== yB) return yA.localeCompare(yB);
      return tA.localeCompare(tB);
    });

    let cumCredits = 0;
    let cumPoints4 = 0;

    return entries.map(([id, semGrades]) => {
      const [year, term] = id.split('|');
      const semStats = calculateGpa(semGrades, gpaScale);

      cumCredits += semStats.credits;
      cumPoints4 += semStats.gpa4 * semStats.credits;
      const cumGpa4 = cumCredits > 0 ? cumPoints4 / cumCredits : semStats.gpa4;

      return {
        id,
        label: `Kỳ ${term}\n(${year})`,
        credits: semStats.credits,
        gpaSem: parseFloat(semStats.gpa4.toFixed(2)),
        gpaCum: parseFloat(cumGpa4.toFixed(2)),
      };
    });
  }, [grades, gpaScale]);

  // Grade Letter Distribution Breakdown
  const gradeDistribution = useMemo(() => {
    const counts: Record<string, number> = {
      'A+': 0,
      A: 0,
      'B+': 0,
      B: 0,
      'C+': 0,
      C: 0,
      'D+': 0,
      D: 0,
      F: 0,
    };

    grades.forEach((g) => {
      if (g.letter && counts[g.letter] !== undefined) {
        counts[g.letter]++;
      }
    });

    return Object.entries(counts).map(([grade, count]) => ({
      grade,
      count,
    }));
  }, [grades]);

  // Best subjects vs subjects needing attention
  const validCoursesWithScore = useMemo(() => {
    return grades
      .filter((g) => g.course && !isNaN(parseFloat(g.course)))
      .map((g) => ({
        ...g,
        scoreNum: parseFloat(g.course),
      }))
      .sort((a, b) => b.scoreNum - a.scoreNum);
  }, [grades]);

  const topCourses = validCoursesWithScore.slice(0, 3);
  const lowestCourses = [...validCoursesWithScore].reverse().slice(0, 3);

  const GRADE_COLORS: Record<string, string> = {
    'A+': '#E11D48',
    A: '#E11D48',
    'B+': '#64748B',
    B: '#64748B',
    'C+': '#94A3B8',
    C: '#94A3B8',
    'D+': '#CBD5E1',
    D: '#CBD5E1',
    F: '#DC2626',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border">
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight flex items-center gap-2">
            <BarChart3 strokeWidth={1.5} className="w-5 h-5 text-muted-foreground" />
            Thống kê & phân tích học tập
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Xu hướng GPA, phân bố điểm chữ và tiến độ tích lũy tín chỉ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-muted-foreground">
            {overallStats.credits} / {progressStats.totalRequired} tín chỉ
          </span>
        </div>
      </div>

      {/* Hierarchical Charts Grid: Trend (3/5) + Distribution (2/5) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-card rounded-xl border border-border p-5 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">
              Biểu đồ GPA theo học kỳ
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            So sánh GPA từng kỳ và GPA tích lũy toàn khóa
          </p>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={semestersData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E11D48" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#E11D48" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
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
                  fill="url(#analyticsGrad)"
                  name="GPA tích lũy"
                />
                <Area
                  type="monotone"
                  dataKey="gpaSem"
                  stroke="#64748B"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  fill="none"
                  name="GPA học kỳ"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Award strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">
              Phân bố điểm chữ
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Số lượng học phần theo thang điểm chữ
          </p>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gradeDistribution} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="grade" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderRadius: '8px',
                    border: '1px solid hsl(var(--border))',
                    color: 'hsl(var(--foreground))',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} name="Số môn">
                  {gradeDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={GRADE_COLORS[entry.grade] || '#64748B'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top High Scoring Courses vs Courses to Improve */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl border border-border p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">
              Môn học điểm cao nhất
            </h3>
          </div>

          <div className="space-y-2.5">
            {topCourses.map((c, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-muted/30 border border-border flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h4 className="font-medium text-xs text-foreground leading-snug truncate">
                    {c.subject}
                  </h4>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">
                    {c.code || '—'} · {c.credits} tín chỉ
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-sm font-semibold text-foreground block">
                    {c.course}
                  </span>
                  <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                    {c.letter}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">
              Môn học cần cải thiện
            </h3>
          </div>

          <div className="space-y-2.5">
            {lowestCourses.map((c, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-muted/30 border border-border flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h4 className="font-medium text-xs text-foreground leading-snug truncate">
                    {c.subject}
                  </h4>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">
                    {c.code || '—'} · {c.credits} tín chỉ
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-sm font-semibold text-foreground block">
                    {c.course}
                  </span>
                  <span className="text-xs font-mono text-primary">
                    {c.letter}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AnalyticsPage;
