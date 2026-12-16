import { useState, useMemo } from 'react';
import { useTasks, Task } from '@/hooks/use-tasks';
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
  CheckSquare,
  Plus,
  Trash2,
  Clock,
  LayoutGrid,
  List as ListIcon,
  Search,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function TasksPage() {
  const { toast } = useToast();
  const { tasks, addTask, updateTask, deleteTask, toggleTaskStatus } = useTasks();

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // New task form state
  const [newTitle, setNewTitle] = useState('');
  const [newCourse, setNewCourse] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newNotes, setNewNotes] = useState('');

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchSearch =
        !searchQuery.trim() ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.courseName && t.courseName.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchPriority = priorityFilter === 'all' || t.priority === priorityFilter;

      return matchSearch && matchPriority;
    });
  }, [tasks, searchQuery, priorityFilter]);

  const todoTasks = useMemo(() => filteredTasks.filter((t) => t.status === 'todo'), [filteredTasks]);
  const doingTasks = useMemo(() => filteredTasks.filter((t) => t.status === 'doing'), [filteredTasks]);
  const doneTasks = useMemo(() => filteredTasks.filter((t) => t.status === 'done'), [filteredTasks]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDueDate) {
      toast({
        variant: 'destructive',
        title: 'Thiếu thông tin',
        description: 'Vui lòng nhập tên công việc và ngày hết hạn.',
      });
      return;
    }

    addTask({
      title: newTitle.trim(),
      courseName: newCourse.trim() || undefined,
      dueDate: newDueDate,
      priority: newPriority,
      status: 'todo',
      notes: newNotes.trim() || undefined,
    });

    toast({
      title: 'Đã tạo công việc mới',
      description: newTitle,
    });

    setNewTitle('');
    setNewCourse('');
    setNewDueDate('');
    setNewNotes('');
    setCreateDialogOpen(false);
  };

  const renderTaskCard = (task: Task) => {
    const isDone = task.status === 'done';
    return (
      <Card
        key={task.id}
        className={`border-border bg-card rounded-lg shadow-none transition-colors duration-150 ${
          isDone ? 'opacity-60 bg-muted/20' : ''
        }`}
      >
        <CardContent className="p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <input
                type="checkbox"
                checked={isDone}
                onChange={() => toggleTaskStatus(task.id)}
                className="mt-0.5 rounded cursor-pointer accent-primary"
              />
              <p className={`text-xs font-medium text-foreground leading-snug break-words ${isDone ? 'line-through text-muted-foreground' : ''}`}>
                {task.title}
              </p>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => deleteTask(task.id)}
              className="h-6 w-6 text-muted-foreground/50 hover:text-destructive shrink-0"
            >
              <Trash2 strokeWidth={1.5} className="w-3.5 h-3.5" />
            </Button>
          </div>

          {task.courseName && (
            <Badge variant="outline" className="text-xs font-mono font-normal rounded-md">
              {task.courseName}
            </Badge>
          )}

          {task.notes && (
            <p className="text-xs text-muted-foreground line-clamp-2">
              {task.notes}
            </p>
          )}

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border">
            <span className="font-mono flex items-center gap-1">
              <Clock strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
              {task.dueDate}
            </span>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-medium ${
                  task.priority === 'high'
                    ? 'text-destructive'
                    : task.priority === 'medium'
                    ? 'text-amber-600'
                    : 'text-muted-foreground'
                }`}
              >
                {task.priority === 'high' ? 'Gấp' : task.priority === 'medium' ? 'Vừa' : 'Thường'}
              </span>

              <select
                aria-label="Trạng thái công việc"
                value={task.status}
                onChange={(e) => updateTask(task.id, { status: e.target.value as any })}
                className="text-xs font-medium bg-muted text-foreground rounded-md px-1.5 py-0.5 border border-border cursor-pointer"
              >
                <option value="todo">Cần làm</option>
                <option value="doing">Đang làm</option>
                <option value="done">Hoàn thành</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border">
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight flex items-center gap-2">
            <CheckSquare strokeWidth={1.5} className="w-5 h-5 text-muted-foreground" />
            Công việc & hạn nộp
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Quản lý bài tập lớn, hạn nộp học phần và kế hoạch tự học
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setCreateDialogOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 h-9 font-medium text-xs rounded-lg px-3.5"
          >
            <Plus strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
            Thêm công việc
          </Button>
        </div>
      </div>

      {/* Filter & View Switcher Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-4 rounded-xl border border-border">
        <div className="relative flex-1 max-w-md">
          <Search strokeWidth={1.5} className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Tìm công việc hoặc môn học"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-xs h-9 rounded-lg border-border bg-muted/30"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            id="tasks-priority-select"
            name="priorityFilter"
            aria-label="Lọc theo độ ưu tiên"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 px-3 text-xs font-medium rounded-lg border border-border bg-card text-foreground cursor-pointer"
          >
            <option value="all">Tất cả mức độ</option>
            <option value="high">Ưu tiên cao</option>
            <option value="medium">Ưu tiên vừa</option>
            <option value="low">Ưu tiên thấp</option>
          </select>

          <div className="flex items-center bg-muted p-0.5 rounded-lg border border-border">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('kanban')}
              className={`h-8 px-2.5 rounded-md text-xs font-medium ${
                viewMode === 'kanban' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              <LayoutGrid strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
              Kanban
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('list')}
              className={`h-8 px-2.5 rounded-md text-xs font-medium ${
                viewMode === 'list' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              <ListIcon strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
              Danh sách
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content: Kanban or List */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-3 bg-muted/20 p-4 rounded-xl border border-border min-h-[300px]">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                <h3 className="font-medium text-xs text-foreground">
                  Cần làm
                </h3>
              </div>
              <span className="text-xs font-mono text-muted-foreground">
                {todoTasks.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {todoTasks.map((t) => renderTaskCard(t))}
              {todoTasks.length === 0 && (
                <p className="text-center text-xs text-muted-foreground py-8">Không có việc cần làm</p>
              )}
            </div>
          </div>

          <div className="space-y-3 bg-muted/20 p-4 rounded-xl border border-border min-h-[300px]">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <h3 className="font-medium text-xs text-foreground">
                  Đang làm
                </h3>
              </div>
              <span className="text-xs font-mono text-muted-foreground">
                {doingTasks.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {doingTasks.map((t) => renderTaskCard(t))}
              {doingTasks.length === 0 && (
                <p className="text-center text-xs text-muted-foreground py-8">Không có việc đang làm</p>
              )}
            </div>
          </div>

          <div className="space-y-3 bg-muted/20 p-4 rounded-xl border border-border min-h-[300px]">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <h3 className="font-medium text-xs text-foreground">
                  Hoàn thành
                </h3>
              </div>
              <span className="text-xs font-mono text-muted-foreground">
                {doneTasks.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {doneTasks.map((t) => renderTaskCard(t))}
              {doneTasks.length === 0 && (
                <p className="text-center text-xs text-muted-foreground py-8">Chưa có việc hoàn thành</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((t) => renderTaskCard(t))}
          {filteredTasks.length === 0 && (
            <div className="py-16 text-center bg-card rounded-xl border border-dashed border-border p-6">
              <CheckSquare strokeWidth={1.5} className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="font-semibold text-sm text-foreground">Không có công việc nào phù hợp</p>
            </div>
          )}
        </div>
      )}

      {/* Create Task Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-[460px] rounded-xl p-6 border border-border bg-card shadow-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <Plus strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
              Thêm công việc mới
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateTask} className="space-y-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Tên công việc</Label>
              <Input
                placeholder="Ví dụ: Bài tập lớn Lập trình Web"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="text-xs h-9 rounded-lg"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Hạn nộp</Label>
                <Input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="text-xs h-9 rounded-lg font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">Mức ưu tiên</Label>
                <Select
                  value={newPriority}
                  onValueChange={(val: any) => setNewPriority(val)}
                >
                  <SelectTrigger className="text-xs h-9 rounded-lg">
                    <SelectValue placeholder="Ưu tiên" />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    <SelectItem value="high" className="text-xs text-destructive font-medium">Cao</SelectItem>
                    <SelectItem value="medium" className="text-xs text-amber-600 font-medium">Vừa</SelectItem>
                    <SelectItem value="low" className="text-xs text-muted-foreground font-medium">Thấp</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Môn học (tùy chọn)</Label>
              <Input
                placeholder="Ví dụ: Xác suất thống kê"
                value={newCourse}
                onChange={(e) => setNewCourse(e.target.value)}
                className="text-xs h-9 rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Ghi chú (tùy chọn)</Label>
              <Input
                placeholder="Ví dụ: Nhóm 4 người, nộp qua LMS"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                className="text-xs h-9 rounded-lg"
              />
            </div>

            <Button type="submit" className="w-full font-medium text-xs h-9 rounded-lg mt-2 bg-primary text-primary-foreground">
              <Plus strokeWidth={1.5} className="w-4 h-4 mr-1.5" />
              Tạo công việc
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default TasksPage;
