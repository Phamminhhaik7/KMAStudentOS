import { memo, useMemo, useState } from "react";
import { Grade, GradesResponseGpaScale } from "@workspace/api-client-react";
import { calculateGpa, isPhysicalEducation, isRetakePrevious } from "@/lib/utils";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GradeRow } from "./grade-row";
import { ChevronDown, ChevronUp, Trash2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface SemesterCardProps {
  semesterId: string;
  grades: Grade[];
  allGrades?: Grade[];
  gpaScale: GradesResponseGpaScale;
  onUpdate: (stt: string, field: keyof Grade, value: string) => void;
  onDelete: (stt: string) => void;
  index: number;
}

export const SemesterCard = memo(({ semesterId: _semesterId, grades, allGrades = [], gpaScale, onUpdate, onDelete, index }: SemesterCardProps) => {
  const [isOpen, setIsOpen] = useState(index === 0);
  const { year, term } = grades[0] || { year: "", term: "" };
  
  const effectiveAllGrades = allGrades.length > 0 ? allGrades : grades;
  const stats = useMemo(() => calculateGpa(grades, gpaScale), [grades, gpaScale]);
  const plannedCount = grades.filter(g => g.stt.startsWith('planned_') || g.course === '-').length;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden mb-4">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 bg-card hover:bg-muted/30 cursor-pointer transition-colors duration-150 border-b border-transparent data-[state=open]:border-border">
            <div className="flex items-center gap-3 mb-3 sm:mb-0">
              <div className="bg-muted border border-border text-foreground w-10 h-10 rounded-lg flex flex-col items-center justify-center shrink-0">
                <span className="text-[10px] leading-none text-muted-foreground">Kỳ</span>
                <span className="text-sm font-mono font-semibold leading-none mt-1">{term}</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-base text-foreground">Học kỳ {term}</h3>
                  {plannedCount > 0 && (
                    <span className="text-xs text-muted-foreground font-mono">
                      · {plannedCount} môn đang học
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground font-mono">Năm học {year}</p>
              </div>
            </div>
            
            <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-8 flex-1">
              <div className="flex gap-6 text-xs sm:text-sm">
                <div className="text-left">
                  <p className="text-muted-foreground text-xs mb-0.5">Tín chỉ</p>
                  <p className="font-mono font-medium text-sm text-foreground">{stats.credits}</p>
                </div>
                <div className="text-left">
                  <p className="text-muted-foreground text-xs mb-0.5">Hệ 10</p>
                  <p className="font-mono font-medium text-sm text-foreground">{stats.credits > 0 ? stats.gpa10.toFixed(2) : "-"}</p>
                </div>
                <div className="text-left">
                  <p className="text-muted-foreground text-xs mb-0.5">Hệ 4</p>
                  <p className="font-mono font-semibold text-primary text-sm">{stats.credits > 0 ? stats.gpa4.toFixed(2) : "-"}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-muted shrink-0 rounded-lg">
                {isOpen ? <ChevronUp strokeWidth={1.5} className="h-4 w-4" /> : <ChevronDown strokeWidth={1.5} className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CollapsibleTrigger>
        
        <CollapsibleContent>
          {plannedCount > 0 && (
            <div className="px-4 py-2.5 bg-muted/40 border-b border-border text-xs text-muted-foreground flex items-center gap-2">
              <AlertCircle strokeWidth={1.5} className="w-4 h-4 shrink-0 text-muted-foreground" />
              <span>Các môn từ thời khóa biểu chưa có điểm thi có thể chỉnh sửa trực tiếp để mô phỏng GPA</span>
            </div>
          )}

          {/* Desktop Table View (sm+) */}
          <div className="hidden sm:block overflow-x-auto p-0">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent border-b border-border text-xs">
                  <TableHead className="w-20 font-medium text-xs">Mã HP</TableHead>
                  <TableHead className="font-medium text-xs">Môn học</TableHead>
                  <TableHead className="text-center w-14 font-medium text-xs">TC</TableHead>
                  <TableHead className="text-center w-16 font-medium text-xs" title="Thành phần 1 (10%)">TP1</TableHead>
                  <TableHead className="text-center w-16 font-medium text-xs" title="Thành phần 2 (10%)">TP2</TableHead>
                  <TableHead className="text-center w-16 font-medium text-xs" title="Điểm quá trình (30%)">ĐQT</TableHead>
                  <TableHead className="text-center w-16 font-medium text-xs" title="Điểm thi (70%)">Thi</TableHead>
                  <TableHead className="text-center w-20 font-medium text-xs text-foreground">Tổng kết</TableHead>
                  <TableHead className="text-center w-14 font-medium text-xs text-primary">Chữ</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {grades.map(grade => (
                  <GradeRow 
                    key={grade.stt}
                    grade={grade}
                    allGrades={effectiveAllGrades}
                    gpaScale={gpaScale}
                    onUpdate={onUpdate}
                    onDelete={onDelete}
                  />
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Card View (< sm) */}
          <div className="sm:hidden p-3 space-y-3 bg-muted/20">
            {grades.map(grade => {
              const isPE = isPhysicalEducation(grade.subject);
              const isRetakePrev = isRetakePrevious(grade, effectiveAllGrades);
              const isExcluded = isPE || isRetakePrev;
              return (
                <div 
                  key={grade.stt} 
                  className={`p-3 bg-card border border-border rounded-lg space-y-2.5 ${
                    isExcluded ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono text-muted-foreground">{grade.code}</span>
                      <h4 className="font-medium text-xs text-foreground leading-snug">{grade.subject}</h4>
                      {isPE && (
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <AlertCircle strokeWidth={1.5} className="w-3.5 h-3.5"/> Không tính GPA
                        </div>
                      )}
                      {!isPE && isRetakePrev && (
                        <div className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1 mt-0.5">
                          <AlertCircle strokeWidth={1.5} className="w-3.5 h-3.5"/> Thi lại - Không tính GPA
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono font-semibold text-xs px-2 py-0.5 rounded-md bg-muted text-foreground">
                        {grade.letter || '-'}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => onDelete(grade.stt)}
                      >
                        <Trash2 strokeWidth={1.5} className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Score Inputs Grid for Mobile */}
                  <div className="grid grid-cols-5 gap-1.5 pt-1 text-center">
                    <div className="bg-muted/50 p-1.5 rounded-md">
                      <p className="text-[11px] text-muted-foreground">TC</p>
                      <p className="font-mono font-medium text-xs mt-0.5">{grade.credits}</p>
                    </div>
                    <div className="bg-muted/50 p-1.5 rounded-md">
                      <p className="text-[11px] text-muted-foreground">TP1</p>
                      <input
                        type="text"
                        value={grade.tp1 === '-' ? '' : grade.tp1}
                        onChange={(e) => onUpdate(grade.stt, 'tp1', e.target.value)}
                        placeholder="-"
                        className="w-full text-center font-mono font-medium text-xs bg-card border border-border rounded mt-0.5 py-0.5"
                      />
                    </div>
                    <div className="bg-muted/50 p-1.5 rounded-md">
                      <p className="text-[11px] text-muted-foreground">TP2</p>
                      <input
                        type="text"
                        value={grade.tp2 === '-' ? '' : grade.tp2}
                        onChange={(e) => onUpdate(grade.stt, 'tp2', e.target.value)}
                        placeholder="-"
                        className="w-full text-center font-mono font-medium text-xs bg-card border border-border rounded mt-0.5 py-0.5"
                      />
                    </div>
                    <div className="bg-muted/50 p-1.5 rounded-md">
                      <p className="text-[11px] text-muted-foreground">ĐQT</p>
                      <input
                        type="text"
                        value={grade.dqt === '-' ? '' : grade.dqt}
                        onChange={(e) => onUpdate(grade.stt, 'dqt', e.target.value)}
                        placeholder="-"
                        className="w-full text-center font-mono font-medium text-xs bg-card border border-border rounded mt-0.5 py-0.5"
                      />
                    </div>
                    <div className="bg-muted/50 p-1.5 rounded-md">
                      <p className="text-[11px] text-muted-foreground">Thi</p>
                      <input
                        type="text"
                        value={grade.exam === '-' ? '' : grade.exam}
                        onChange={(e) => onUpdate(grade.stt, 'exam', e.target.value)}
                        placeholder="-"
                        className="w-full text-center font-mono font-medium text-xs bg-card border border-border rounded mt-0.5 py-0.5"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
});