import { useState, useMemo } from 'react';
import { useExams, ExamItem } from '@/hooks/use-exams';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  FileText,
  Plus,
  Trash2,
  Calendar,
  Clock,
  MapPin,
  User,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function ExamsPage() {
  const { toast } = useToast();
  const { exams, addExam, deleteExam } = useExams();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [examSubject, setExamSubject] = useState('');
  const [examCode, setExamCode] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('');
  const [examRoom, setExamRoom] = useState('');
  const [examStudentNo, setExamStudentNo] = useState('');
  const [examType, setExamType] = useState<'Cuối kỳ' | 'Giữa kỳ' | 'Thi lại'>('Cuối kỳ');
  const [examNotes, setExamNotes] = useState('');

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Sorted exams
  const sortedExams = useMemo(() => {
    return [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [exams]);

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examSubject.trim() || !examDate) {
      toast({
        variant: 'destructive',
        title: 'Thiếu thông tin',
        description: 'Vui lòng nhập tên môn thi và ngày thi.',
      });
      return;
    }

    addExam({
      subjectName: examSubject.trim(),
      courseCode: examCode.trim() || 'KMA',
      examDate: examDate,
      examTime: examTime.trim() || '09:00 - 10:30',
      room: examRoom.trim() || '402-TA1',
      studentNo: examStudentNo.trim() || undefined,
      examType: examType,
      notes: examNotes.trim() || undefined,
    });

    toast({
      title: 'Đã thêm lịch thi',
      description: `${examSubject} (${examDate})`,
    });

    setExamSubject('');
    setExamCode('');
    setExamDate('');
    setExamTime('');
    setExamRoom('');
    setExamStudentNo('');
    setExamNotes('');
    setCreateDialogOpen(false);
  };

  const getDaysDiff = (examDateStr: string) => {
    const diff = new Date(examDateStr).getTime() - new Date().setHours(0, 0, 0, 0);
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border">
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight flex items-center gap-2">
            <FileText strokeWidth={1.5} className="w-5 h-5 text-muted-foreground" />
            Lịch thi & phòng thi
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Theo dõi thời gian, phòng thi, số báo danh và đếm ngược ngày thi
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setCreateDialogOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 h-9 font-medium text-xs rounded-lg px-3.5"
          >
            <Plus strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
            Thêm lịch thi
          </Button>
        </div>
      </div>

      {/* Exam Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sortedExams.map((exam) => {
          const daysLeft = getDaysDiff(exam.examDate);
          const isPast = daysLeft < 0;
          const isToday = daysLeft === 0;

          return (
            <Card
              key={exam.id}
              className={`border-border bg-card rounded-xl shadow-none transition-colors duration-150 flex flex-col justify-between ${
                isPast ? 'opacity-50' : ''
              }`}
            >
              <CardContent className="p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-primary">
                    <MapPin strokeWidth={1.5} className="w-3.5 h-3.5" />
                    {exam.room}
                  </span>

                  <Badge
                    variant="outline"
                    className={`font-mono text-xs font-medium px-2 py-0.5 rounded-md ${
                      isToday
                        ? 'bg-destructive/10 text-destructive border-destructive/30'
                        : daysLeft > 0 && daysLeft <= 3
                        ? 'bg-amber-500/10 text-amber-700 border-amber-500/30'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {isPast ? 'Đã thi xong' : isToday ? 'Hôm nay thi' : `Còn ${daysLeft} ngày`}
                  </Badge>
                </div>

                <div>
                  <h3 className="font-semibold text-base text-foreground leading-snug">
                    {exam.subjectName}
                  </h3>
                  <div className="flex items-center gap-2 mt-1 font-mono text-xs text-muted-foreground">
                    <span>{exam.courseCode}</span>
                    <span>·</span>
                    <span>{exam.examType}</span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2.5 border-t border-border text-xs text-muted-foreground">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Calendar strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
                      Ngày thi
                    </span>
                    <span className="font-medium text-foreground font-mono">{exam.examDate}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Clock strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
                      Giờ thi
                    </span>
                    <span className="font-medium text-foreground font-mono">{exam.examTime}</span>
                  </div>

                  {exam.studentNo && (
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <User strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
                        Số báo danh
                      </span>
                      <span className="font-medium text-primary font-mono">{exam.studentNo}</span>
                    </div>
                  )}
                </div>

                {exam.notes && (
                  <p className="text-xs bg-muted/40 p-2.5 rounded-lg text-muted-foreground border border-border">
                    {exam.notes}
                  </p>
                )}

                <div className="pt-1 flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteExam(exam.id)}
                    className="h-7 text-xs text-muted-foreground hover:text-destructive gap-1 px-2"
                  >
                    <Trash2 strokeWidth={1.5} className="w-3.5 h-3.5" />
                    Xóa lịch
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {sortedExams.length === 0 && (
        <div className="py-16 text-center bg-card rounded-xl border border-dashed border-border p-6">
          <FileText strokeWidth={1.5} className="w-8 h-8 text-muted-foreground mx-auto mb-2.5" />
          <h3 className="font-semibold text-sm text-foreground">Chưa có lịch thi nào</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Thêm lịch thi các môn học để theo dõi phòng thi và đếm ngược ngày thi
          </p>
          <Button
            onClick={() => setCreateDialogOpen(true)}
            size="sm"
            className="mt-4 font-medium text-xs h-9 px-4 gap-1.5 bg-primary text-primary-foreground rounded-lg"
          >
            <Plus strokeWidth={1.5} className="w-3.5 h-3.5" />
            Thêm lịch thi
          </Button>
        </div>
      )}

      {/* Create Exam Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-[460px] rounded-xl p-6 border border-border bg-card shadow-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <Plus strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
              Thêm lịch thi mới
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateExam} className="space-y-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Tên môn thi</Label>
              <Input
                placeholder="Ví dụ: Vật lý đại cương 2"
                value={examSubject}
                onChange={(e) => setExamSubject(e.target.value)}
                className="text-xs h-9 rounded-lg"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Mã môn học</Label>
                <Input
                  placeholder="CBLH2"
                  value={examCode}
                  onChange={(e) => setExamCode(e.target.value)}
                  className="text-xs h-9 rounded-lg font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Hình thức thi</Label>
                <Select
                  value={examType}
                  onValueChange={(val: any) => setExamType(val)}
                >
                  <SelectTrigger className="text-xs h-9 rounded-lg">
                    <SelectValue placeholder="Loại thi" />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    <SelectItem value="Cuối kỳ" className="text-xs font-medium">Cuối kỳ</SelectItem>
                    <SelectItem value="Giữa kỳ" className="text-xs font-medium">Giữa kỳ</SelectItem>
                    <SelectItem value="Thi lại" className="text-xs font-medium text-destructive">Thi lại</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Ngày thi</Label>
                <Input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="text-xs h-9 rounded-lg font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Giờ thi</Label>
                <Input
                  placeholder="09:00 - 10:30"
                  value={examTime}
                  onChange={(e) => setExamTime(e.target.value)}
                  className="text-xs h-9 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Phòng thi</Label>
                <Input
                  placeholder="402-TA1"
                  value={examRoom}
                  onChange={(e) => setExamRoom(e.target.value)}
                  className="text-xs h-9 rounded-lg font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Số báo danh (SBD)</Label>
                <Input
                  placeholder="45"
                  value={examStudentNo}
                  onChange={(e) => setExamStudentNo(e.target.value)}
                  className="text-xs h-9 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Ghi chú (tùy chọn)</Label>
              <Input
                placeholder="Ví dụ: Mang máy tính, thi trắc nghiệm"
                value={examNotes}
                onChange={(e) => setExamNotes(e.target.value)}
                className="text-xs h-9 rounded-lg"
              />
            </div>

            <Button type="submit" className="w-full font-medium text-xs h-9 rounded-lg mt-2 bg-primary text-primary-foreground">
              <Plus strokeWidth={1.5} className="w-4 h-4 mr-1.5" />
              Lưu lịch thi
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ExamsPage;
