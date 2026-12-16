import { useState } from 'react';
import { useGpaData } from '@/hooks/use-gpa-data';
import { useTimetable } from '@/hooks/use-timetable';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Settings,
  RefreshCw,
  Trash2,
  Server,
  User,
  Shield,
  Loader2,
  Github,
  Mail,
  MessageCircle,
  ExternalLink,
  Code2,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { QldtLoginDialog } from '@/components/qldt-login-dialog';
import { AuthDialog } from '@/components/cookie-dialog';

export function SettingsPage() {
  const { toast } = useToast();
  const {
    userInfo,
    isLive: isGpaLive,
    hasCookie: hasGpaCookie,
    saveCredentials: saveGpaCredentials,
    clearCredentials: clearGpaCredentials,
    refetch: refetchGpa,
    grades,
  } = useGpaData();

  const {
    timetable,
    hasCookie: hasTimetableCookie,
    login: loginQldt,
    saveCookieDirectly: saveQldtCookie,
    logout: logoutQldt,
    syncTimetable,
  } = useTimetable();

  const [isSyncing, setIsSyncing] = useState(false);
  const [qldtDialogOpen, setQldtDialogOpen] = useState(false);
  const [gpaDialogOpen, setGpaDialogOpen] = useState(false);

  const studentName = userInfo?.name || timetable?.studentName || 'CHƯA ĐĂNG NHẬP';
  const studentId = userInfo?.id || timetable?.studentId || 'Chưa cập nhật';

  const handleSyncAll = async () => {
    setIsSyncing(true);
    try {
      const gpaPromise = refetchGpa();
      const timetablePromise = syncTimetable();
      const [gpaRes, timetableRes] = await Promise.all([gpaPromise, timetablePromise]);

      if (timetableRes.success || gpaRes.data?.isLive) {
        toast({
          title: 'Đồng bộ dữ liệu thành công',
          description: 'Thời khóa biểu và bảng điểm đã được làm mới.',
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Cần đăng nhập cổng trường',
          description: 'Vui lòng đăng nhập lại để cập nhật dữ liệu.',
        });
        setQldtDialogOpen(true);
      }
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Lỗi đồng bộ',
        description: err?.message || 'Không thể kết nối máy chủ nhà trường.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearCache = () => {
    if (confirm('Bạn có chắc chắn muốn xóa toàn bộ bộ nhớ đệm cục bộ không?')) {
      localStorage.removeItem('actvn_cookie');
      localStorage.removeItem('actvn_ua');
      localStorage.removeItem('actvn_cached_grades_data');
      localStorage.removeItem('actvn_local_edits');
      localStorage.removeItem('actvn_planned_subjects');
      localStorage.removeItem('actvn_deleted_stts');
      localStorage.removeItem('actvn_qldt_cookie');
      localStorage.removeItem('actvn_qldt_credentials');
      localStorage.removeItem('actvn_cached_timetable');
      localStorage.removeItem('actvn_cached_timetables_by_semester');
      localStorage.removeItem('actvn_selected_semester');
      localStorage.removeItem('kma_curriculum_latest');
      localStorage.removeItem('kma_academic_tasks_v2');
      localStorage.removeItem('kma_academic_exams_v2');
      localStorage.removeItem('kma_academic_notifications_v2');
      toast({
        title: 'Đã xóa bộ nhớ đệm thành công',
        description: 'Tải lại trang để áp dụng.',
      });
      setTimeout(() => window.location.reload(), 1000);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border">
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight flex items-center gap-2">
            <Settings strokeWidth={1.5} className="w-5 h-5 text-muted-foreground" />
            Cài đặt & đồng bộ
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Quản lý kết nối Cổng QLĐT, Cổng Khảo thí và dữ liệu cục bộ
          </p>
        </div>
      </div>

      {/* Sync Status Hub */}
      <Card className="border-border bg-card rounded-xl shadow-none p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">
              Trạng thái đồng bộ cổng trường
            </h3>
          </div>

          <Button
            onClick={handleSyncAll}
            disabled={isSyncing}
            size="sm"
            className="bg-primary text-primary-foreground font-medium text-xs h-9 rounded-lg px-3.5 hover:bg-primary/90 transition-colors duration-150 cursor-pointer"
          >
            {isSyncing ? (
              <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <RefreshCw strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
            )}
            Đồng bộ ngay
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="p-4 rounded-lg bg-muted/40 border border-border flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-xs text-foreground">Cổng QLĐT (Thời khóa biểu)</span>
                <span className={`w-1.5 h-1.5 rounded-full ${timetable?.isLive ? 'bg-emerald-600' : 'bg-muted-foreground/50'}`} />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 font-mono">qldt.actvn.edu.vn</p>
              <p className="text-xs text-muted-foreground mt-2">
                {timetable?.courses ? `Đã đồng bộ ${timetable.courses.length} học phần` : 'Chưa có dữ liệu'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setQldtDialogOpen(true)}
              className="text-xs h-8 rounded-lg font-medium border-border"
            >
              Cấu hình
            </Button>
          </div>

          <div className="p-4 rounded-lg bg-muted/40 border border-border flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-xs text-foreground">Cổng Khảo thí (Bảng điểm)</span>
                <span className={`w-1.5 h-1.5 rounded-full ${isGpaLive ? 'bg-emerald-600' : 'bg-muted-foreground/50'}`} />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 font-mono">ktdbcl.actvn.edu.vn</p>
              <p className="text-xs text-muted-foreground mt-2">
                {grades ? `Đã đồng bộ ${grades.length} môn học` : 'Chưa có dữ liệu'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setGpaDialogOpen(true)}
              className="text-xs h-8 rounded-lg font-medium border-border"
            >
              Cấu hình
            </Button>
          </div>
        </div>
      </Card>

      {/* Student Profile Card */}
      <Card className="border-border bg-card rounded-xl shadow-none p-5 space-y-4">
        <div className="flex items-center gap-2">
          <User strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
          <h3 className="font-semibold text-sm text-foreground">
            Thông tin tài khoản
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
          <div className="space-y-1">
            <p className="text-muted-foreground text-xs font-sans">Họ và tên</p>
            <p className="font-medium text-sm text-foreground">{studentName === 'CHƯA ĐĂNG NHẬP' ? 'Chưa đăng nhập' : studentName}</p>
          </div>

          <div className="space-y-1">
            <p className="text-muted-foreground text-xs font-sans">Mã sinh viên</p>
            <p className="font-medium text-sm text-foreground">{studentId}</p>
          </div>

          <div className="space-y-1">
            <p className="text-muted-foreground text-xs font-sans">Học viện</p>
            <p className="font-medium text-xs text-foreground font-sans">Học viện Kỹ thuật Mật mã (KMA)</p>
          </div>

          <div className="space-y-1">
            <p className="text-muted-foreground text-xs font-sans">Lưu trữ dữ liệu</p>
            <p className="font-medium text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-sans">
              <Shield strokeWidth={1.5} className="w-3.5 h-3.5" />
              Lưu cục bộ trên trình duyệt (LocalStorage)
            </p>
          </div>
        </div>
      </Card>

      {/* Developer & Contact Card */}
      <Card className="border-border bg-card rounded-xl shadow-none p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-semibold text-sm shrink-0">
              MH
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm text-foreground">
                  Sinh viên Mật mã
                </h3>
                <span className="text-xs font-mono text-muted-foreground">
                  · Gehihi
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Học viện Kỹ thuật Mật mã
              </p>
            </div>
          </div>

          <a
            href="https://github.com/Phamminhhaik7/KMAStudentOS"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs font-medium gap-1.5 rounded-lg border-border hover:bg-muted/60 cursor-pointer"
            >
              <Github strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span>GitHub</span>
              <ExternalLink strokeWidth={1.5} className="w-3 h-3 opacity-60" />
            </Button>
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a
            href="mailto:CT100127@actvn.edu.vn"
            className="p-3 rounded-lg bg-muted/30 border border-border hover:border-foreground/20 transition-colors duration-150 flex items-center gap-3"
          >
            <Mail strokeWidth={1.5} className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Email liên hệ</p>
              <p className="text-xs font-medium text-foreground truncate">CT100127@actvn.edu.vn</p>
            </div>
          </a>

          <a
            href="https://github.com/Phamminhhaik7/KMAStudentOS"
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-lg bg-muted/30 border border-border hover:border-foreground/20 transition-colors duration-150 flex items-center gap-3"
          >
            <Code2 strokeWidth={1.5} className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Mã nguồn</p>
              <p className="text-xs font-medium text-foreground truncate">KMAStudentOS</p>
            </div>
          </a>

          <a
            href="https://github.com/Phamminhhaik7/KMAStudentOS/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-lg bg-muted/30 border border-border hover:border-foreground/20 transition-colors duration-150 flex items-center gap-3"
          >
            <MessageCircle strokeWidth={1.5} className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Phản hồi</p>
              <p className="text-xs font-medium text-foreground truncate">Gửi Issues</p>
            </div>
          </a>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="border-destructive/30 bg-destructive/5 rounded-xl shadow-none p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Trash2 strokeWidth={1.5} className="w-4 h-4 text-destructive" />
          <h3 className="font-semibold text-sm text-destructive">
            Xóa bộ nhớ đệm cục bộ
          </h3>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Xóa toàn bộ token phiên đăng nhập đã lưu, bảng điểm cache, thời khóa biểu, bài tập và lịch thi trên trình duyệt này
        </p>
        <Button
          variant="destructive"
          size="sm"
          onClick={handleClearCache}
          className="font-medium text-xs h-8 rounded-lg px-4"
        >
          Xóa toàn bộ cache
        </Button>
      </Card>

      {/* Dialogs */}
      <QldtLoginDialog
        open={qldtDialogOpen}
        onOpenChange={setQldtDialogOpen}
        hasCookie={hasTimetableCookie}
        isLive={timetable?.isLive || false}
        studentInfo={timetable?.studentInfo}
        onLogin={loginQldt}
        onSaveCookie={saveQldtCookie}
        onLogout={logoutQldt}
      />

      <AuthDialog
        open={gpaDialogOpen}
        onOpenChange={setGpaDialogOpen}
        hasCookie={hasGpaCookie}
        isLive={isGpaLive}
        onSave={saveGpaCredentials}
        onClear={clearGpaCredentials}
      />
    </div>
  );
}

export default SettingsPage;
