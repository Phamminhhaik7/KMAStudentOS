import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <Card className="w-full max-w-md mx-4 rounded-xl border-border">
        <CardContent className="pt-6">
          <div className="flex mb-3 items-center gap-2">
            <AlertCircle strokeWidth={1.5} className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">
              Không tìm thấy trang
            </h1>
          </div>

          <p className="text-sm text-muted-foreground">
            Đường dẫn không tồn tại hoặc đã bị thay đổi
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
