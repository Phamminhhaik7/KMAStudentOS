import { GpaStats } from "@/lib/utils";

export function DashboardStats({ stats }: { stats: GpaStats }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {/* GPA Hệ 10 */}
      <div className="bg-card border border-border p-5 rounded-xl flex flex-col justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">GPA hệ 10</p>
        <div className="flex items-baseline gap-2">
          <h2 className="text-3xl font-mono font-semibold text-foreground tracking-tight">
            {stats.gpa10.toFixed(2)}
          </h2>
          <span className="text-xs text-muted-foreground font-mono">/ 10.00</span>
        </div>
        <p className="text-xs text-muted-foreground">Điểm trung bình tích lũy</p>
      </div>

      {/* GPA Hệ 4 */}
      <div className="relative bg-card border border-border p-5 rounded-xl flex flex-col justify-between gap-2">
        <span aria-hidden="true" className="absolute left-0 top-4 bottom-4 w-0.5 rounded-r bg-primary" />
        <p className="text-xs font-medium text-muted-foreground">GPA hệ 4</p>
        <div className="flex items-baseline gap-2">
          <h2 className="text-3xl font-mono font-semibold text-primary tracking-tight">
            {stats.gpa4.toFixed(2)}
          </h2>
          <span className="text-xs text-muted-foreground font-mono">/ 4.00</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Xếp loại: <span className="text-foreground font-medium">{stats.classification === "N/A" ? "Chưa xếp loại" : stats.classification}</span>
        </p>
      </div>

      {/* Tín chỉ tích lũy */}
      <div className="bg-card border border-border p-5 rounded-xl flex flex-col justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">Tín chỉ tích lũy</p>
        <div className="flex items-baseline gap-2">
          <h2 className="text-3xl font-mono font-semibold text-foreground tracking-tight">
            {stats.credits}
          </h2>
          <span className="text-xs text-muted-foreground">tín chỉ</span>
        </div>
        <p className="text-xs text-muted-foreground">Đã hoàn thành</p>
      </div>
    </div>
  );
}