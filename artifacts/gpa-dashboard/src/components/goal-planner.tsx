import { useState, useMemo } from 'react';
import { Trophy, ArrowRight, XCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Grade } from '@workspace/api-client-react';
import { isPhysicalEducation, isRetakePrevious } from '@/lib/utils';

export function GoalPlanner({ grades, currentGpa4, totalCredits }: { grades: Grade[], currentGpa4: number, totalCredits: number }) {
  const [target, setTarget] = useState<string>('3.20');

  const { remainingCredits, result } = useMemo(() => {
    const pending = grades.filter(g => 
      !isPhysicalEducation(g.subject) && 
      !isRetakePrevious(g, grades) &&
      (!g.course || g.course === '-' || g.stt.startsWith('planned_'))
    );
    
    const remCredits = pending.reduce((acc, g) => acc + g.credits, 0);
    
    if (!target) return { remainingCredits: remCredits, result: null };
    
    const t = parseFloat(target);
    if (isNaN(t) || t <= 0 || t > 4.0) return { remainingCredits: remCredits, result: null };

    if (remCredits === 0) {
      if (currentGpa4 >= t) {
        return { remainingCredits: remCredits, result: { type: 'achieved', msg: "Đã đạt mục tiêu hiện tại" } };
      }
      return { remainingCredits: remCredits, result: { type: 'impossible', msg: "Không còn tín chỉ dự kiến để cải thiện GPA" } };
    }

    const requiredTotalPoints = t * (totalCredits + remCredits);
    const currentPoints = currentGpa4 * totalCredits;
    const neededPoints = requiredTotalPoints - currentPoints;
    const neededAvg = neededPoints / remCredits;

    if (neededAvg > 4.0) {
      return { remainingCredits: remCredits, result: { type: 'impossible', msg: `Cần trung bình ${neededAvg.toFixed(2)} / 4.00 nên không khả thi` } };
    }
    
    if (neededAvg <= 0) {
      return { remainingCredits: remCredits, result: { type: 'achieved', msg: "Đang vượt tiến độ so với mục tiêu" } };
    }

    return { 
      remainingCredits: remCredits, 
      result: { 
        type: 'possible', 
        neededAvg: neededAvg.toFixed(2),
        msg: `Cần trung bình ${neededAvg.toFixed(2)} cho ${remCredits} tín chỉ dự kiến` 
      } 
    };
  }, [grades, currentGpa4, totalCredits, target]);

  return (
    <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Trophy strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
          Dự phóng mục tiêu GPA
        </h3>
        <span className="text-xs font-mono text-muted-foreground">Thang 4.00</span>
      </div>
      
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="flex items-center justify-between gap-3 bg-muted/50 px-3 py-2 rounded-lg border border-border shrink-0">
          <label htmlFor="gpa-goal-input" className="text-xs font-medium text-foreground whitespace-nowrap">Mục tiêu</label>
          <Input 
            id="gpa-goal-input"
            type="number" 
            step="0.05"
            min="0"
            max="4.0"
            value={target}
            onChange={e => setTarget(e.target.value)}
            className="w-20 font-mono font-semibold text-foreground bg-card border-border text-center text-sm h-8 rounded-md"
          />
        </div>
        
        <div className="hidden sm:flex text-muted-foreground shrink-0">
          <ArrowRight strokeWidth={1.5} className="w-4 h-4" />
        </div>
        
        <div className="flex-1 min-w-0">
          {remainingCredits === 0 ? (
            <p className="text-xs text-muted-foreground flex items-center gap-2 bg-muted/40 px-3 py-2.5 rounded-lg border border-border">
              <XCircle strokeWidth={1.5} className="w-4 h-4 text-muted-foreground shrink-0" />
              <span>Thêm môn dự kiến để tính điểm mục tiêu</span>
            </p>
          ) : result ? (
            <div
              className={`text-xs p-3 rounded-lg flex items-center gap-3 border ${
                result.type === 'achieved' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' :
                result.type === 'impossible' ? 'bg-destructive/10 text-destructive border-destructive/20' :
                'bg-muted/40 text-foreground border-border'
              }`}
            >
              {result.type === 'possible' ? (
                <>
                  <div className="flex items-center justify-center bg-primary text-primary-foreground px-2.5 h-9 rounded-md shrink-0 font-mono text-sm font-semibold">
                    {result.neededAvg}
                  </div>
                  <span className="leading-snug text-muted-foreground text-xs">
                    Mức trung bình cần đạt cho <span className="text-foreground font-medium">{remainingCredits} tín chỉ</span> còn lại
                  </span>
                </>
              ) : (
                <span className="leading-snug font-medium">{result.msg}</span>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}