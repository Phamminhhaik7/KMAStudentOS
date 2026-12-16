import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LogOut, CheckCircle2, AlertCircle, RefreshCw, ShieldCheck, KeyRound, Cookie, LogIn, Loader2 } from 'lucide-react';
import {
  useExchangeMicrosoftCode,
  useGetMicrosoftAuthUrl,
  getGetMicrosoftAuthUrlQueryKey,
  useLoginKtdbcl,
} from '@workspace/api-client-react';
import { KmaAuth } from '@/lib/kma-native-auth';

const FALLBACK_MS_URL =
  'https://login.microsoftonline.com/0aa16d8a-a396-4e21-aa14-2a68a45786bc/oauth2/v2.0/authorize?response_type=code&client_id=fbad147e-ffd3-419f-989a-7aceae620f77&redirect_uri=https%3A%2F%2Fktdbcl.actvn.edu.vn%2Findex.php%2Faksociallogin_finishLogin%2Fmicrosoft.raw&scope=user.read&response_mode=fragment';

function getApiErrorMessage(err: any, fallback: string): string {
  return err?.data?.error || err?.response?.data?.error || err?.message || fallback;
}

export function AuthDialog({
  open,
  onOpenChange,
  onSave,
  onClear,
  hasCookie,
  isLive,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (cookie: string, ua: string) => void;
  onClear: () => void;
  hasCookie: boolean;
  isLive: boolean;
}) {
  const [urlInput, setUrlInput] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [manualCookie, setManualCookie] = useState('');
  const [error, setError] = useState('');
  const [isNativeLoginPending, setIsNativeLoginPending] = useState(false);
  const isNative = Capacitor.isNativePlatform();

  const {
    data: msAuthData,
    isFetching: isLoadingMsUrl,
    refetch: refetchMsUrl,
  } = useGetMicrosoftAuthUrl({
    query: {
      queryKey: getGetMicrosoftAuthUrlQueryKey(),
      enabled: open && !isNative,
      staleTime: 0,
      gcTime: 0,
      retry: 1,
    },
  });

  useEffect(() => {
    if (open) {
      setError('');
      if (!isNative) {
        refetchMsUrl();
      }
    }
  }, [open, isNative, refetchMsUrl]);

  const exchangeCode = useExchangeMicrosoftCode();
  const loginDirect = useLoginKtdbcl();

  const handleLoginClick = async () => {
    setError('');
    if (!isNative) {
      const targetUrl = msAuthData?.authUrl || FALLBACK_MS_URL;
      window.open(targetUrl, '_blank');
      return;
    }

    setIsNativeLoginPending(true);
    try {
      const res = await KmaAuth.startMicrosoftLogin();
      if (res.cancelled) {
        return;
      }

      if (res.cookie) {
        onSave(res.cookie, res.userAgent || navigator.userAgent);
        setUrlInput('');
        setError('');
        onOpenChange(false);
        return;
      }

      if (res.redirectUrl) {
        exchangeCode.mutate(
          { data: { redirectUrl: res.redirectUrl } },
          {
            onSuccess: (exchangeRes) => {
              onSave(exchangeRes.cookie, res.userAgent || navigator.userAgent);
              setUrlInput('');
              setError('');
              onOpenChange(false);
            },
            onError: (err: any) => {
              setError(
                getApiErrorMessage(
                  err,
                  'Xác thực Microsoft chưa thành công. Vui lòng thử đăng nhập lại.',
                ),
              );
              refetchMsUrl();
            },
          },
        );
      } else {
        setError('Không lấy được phiên đăng nhập từ Cổng Khảo thí. Vui lòng thử lại.');
      }
    } catch (err: any) {
      setError(err?.message || 'Không thể mở trình đăng nhập Microsoft.');
    } finally {
      setIsNativeLoginPending(false);
    }
  };

  const handleMicrosoftSubmit = () => {
    setError('');
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError('Vui lòng dán liên kết (URL) sau khi đăng nhập Microsoft.');
      return;
    }

    exchangeCode.mutate(
      { data: { redirectUrl: trimmed } },
      {
        onSuccess: (res) => {
          onSave(res.cookie, navigator.userAgent);
          setUrlInput('');
          setError('');
          onOpenChange(false);
        },
        onError: (err: any) => {
          setError(
            getApiErrorMessage(
              err,
              'Không thể đồng bộ. Vui lòng kiểm tra lại liên kết hoặc bấm Đăng nhập Microsoft lại.',
            ),
          );
          refetchMsUrl();
        },
      },
    );
  };

  const handleDirectLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Mã sinh viên và Mật khẩu.');
      return;
    }

    loginDirect.mutate(
      { data: { username: username.trim(), password } },
      {
        onSuccess: (res) => {
          onSave(res.cookie, navigator.userAgent);
          setPassword('');
          setError('');
          onOpenChange(false);
        },
        onError: (err: any) => {
          setError(
            getApiErrorMessage(
              err,
              'Đăng nhập không thành công. Nếu tài khoản chỉ dùng SSO Microsoft, hãy dùng tab Microsoft SSO.',
            ),
          );
        },
      },
    );
  };

  const handleManualCookieSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleaned = manualCookie.trim();
    if (!cleaned) {
      setError('Vui lòng dán chuỗi Cookie hoặc Session ID từ ktdbcl.actvn.edu.vn.');
      return;
    }
    onSave(cleaned, navigator.userAgent);
    setManualCookie('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto p-0 rounded-xl bg-card border border-border shadow-md">
        <div className="bg-muted/40 px-6 py-5 border-b border-border">
          <DialogTitle className="text-base font-semibold flex items-center gap-2 text-foreground">
            <ShieldCheck strokeWidth={1.5} className="w-4 h-4 text-muted-foreground" />
            Đăng nhập Cổng Khảo thí
          </DialogTitle>
          <DialogDescription className="pt-1 text-muted-foreground text-xs leading-relaxed">
            ktdbcl.actvn.edu.vn · Đồng bộ bảng điểm qua Microsoft SSO hoặc tài khoản
          </DialogDescription>
        </div>

        <div className="p-6 space-y-4">
          {hasCookie && isLive && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 strokeWidth={1.5} className="w-4 h-4 text-emerald-600 shrink-0" />
                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  Đã kết nối Cổng Khảo thí
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClear}
                className="text-xs h-8 text-destructive border-destructive/30 hover:bg-destructive/10 rounded-lg font-medium cursor-pointer"
              >
                <LogOut strokeWidth={1.5} className="w-3.5 h-3.5 mr-1" />
                Đăng xuất
              </Button>
            </div>
          )}

          <Tabs defaultValue="microsoft" onValueChange={() => setError('')} className="w-full">
            <TabsList className="grid w-full grid-cols-3 rounded-lg h-9 bg-muted p-1">
              <TabsTrigger value="microsoft" className="text-xs font-medium rounded-md">
                Microsoft SSO
              </TabsTrigger>
              <TabsTrigger value="credentials" className="text-xs font-medium rounded-md">
                Tài khoản
              </TabsTrigger>
              <TabsTrigger value="cookie" className="text-xs font-medium rounded-md">
                Cookie
              </TabsTrigger>
            </TabsList>

            <TabsContent value="microsoft" className="space-y-3 pt-3">
              {/* Step 1 */}
              <div className="flex items-start gap-3 bg-muted/30 p-4 rounded-lg border border-border">
                {!isNative && (
                  <div className="w-6 h-6 rounded-md bg-muted border border-border text-foreground flex items-center justify-center font-mono text-xs shrink-0 mt-0.5">
                    1
                  </div>
                )}
                <div className="flex-1">
                  <p className="text-xs font-medium text-foreground mb-1.5">
                    Đăng nhập tài khoản Microsoft trường cấp (@actvn.edu.vn)
                  </p>
                  {isNative && (
                    <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                      Mở trang Microsoft ngay trong ứng dụng và tự động đồng bộ sau khi xác thực xong.
                    </p>
                  )}
                  <div className="flex items-center gap-3 flex-wrap">
                    <Button
                      type="button"
                      onClick={handleLoginClick}
                      disabled={(isLoadingMsUrl && !msAuthData?.authUrl) || isNativeLoginPending || exchangeCode.isPending}
                      size="sm"
                      className="bg-[#0078D4] hover:bg-[#006CBE] text-white font-medium text-xs h-9 px-3.5 rounded-lg cursor-pointer flex items-center gap-1.5"
                    >
                      {(isLoadingMsUrl && !msAuthData?.authUrl) || isNativeLoginPending || exchangeCode.isPending ? (
                        <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 23 23">
                          <path fill="#f35325" d="M1 1h10v10H1z"/>
                          <path fill="#81bc06" d="M12 1h10v10H12z"/>
                          <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                          <path fill="#ffba08" d="M12 12h10v10H12z"/>
                        </svg>
                      )}
                      {isNativeLoginPending || exchangeCode.isPending
                        ? 'Đang xác thực Microsoft...'
                        : isNative
                          ? 'Đăng nhập Microsoft tự động'
                          : 'Đăng nhập Microsoft Online'}
                    </Button>
                    {msAuthData?.state && !isNativeLoginPending && (
                      <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                        Phiên sẵn sàng
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 2 (automatic on native APK; kept collapsed as manual fallback) */}
              {isNative ? (
                <details className="bg-muted/20 px-4 py-3 rounded-lg border border-border">
                  <summary className="text-xs font-medium text-muted-foreground cursor-pointer select-none">
                    Hoặc dán liên kết thủ công (dự phòng)
                  </summary>
                  <div className="pt-3">
                    <Input
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        setError('');
                      }}
                      placeholder="https://ktdbcl.actvn.edu.vn/#code=..."
                      className="font-mono text-xs mb-2.5 h-9 rounded-lg"
                    />
                    <Button
                      type="button"
                      onClick={handleMicrosoftSubmit}
                      disabled={!urlInput.trim() || exchangeCode.isPending}
                      size="sm"
                      className="w-full font-medium text-xs h-9 rounded-lg bg-primary text-primary-foreground cursor-pointer"
                    >
                      {exchangeCode.isPending ? (
                        <RefreshCw strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      ) : null}
                      Xác nhận & đồng bộ bảng điểm
                    </Button>
                  </div>
                </details>
              ) : (
                <div className="flex items-start gap-3 bg-muted/30 p-4 rounded-lg border border-border">
                  <div className="w-6 h-6 rounded-md bg-muted border border-border text-foreground flex items-center justify-center font-mono text-xs shrink-0 mt-0.5">
                    2
                  </div>
                  <div className="w-full min-w-0">
                    <p className="text-xs font-medium text-foreground mb-1">
                      Dán liên kết chuyển hướng
                    </p>
                    <p className="text-xs text-muted-foreground mb-2.5 leading-relaxed">
                      Sao chép toàn bộ địa chỉ URL sau khi Microsoft chuyển hướng về trang trường và dán vào đây
                    </p>
                    <Input
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        setError('');
                      }}
                      placeholder="https://ktdbcl.actvn.edu.vn/#code=..."
                      className="font-mono text-xs mb-3 h-9 rounded-lg"
                    />
                    <Button
                      type="button"
                      onClick={handleMicrosoftSubmit}
                      disabled={!urlInput.trim() || exchangeCode.isPending}
                      size="sm"
                      className="w-full font-medium text-xs h-9 rounded-lg bg-primary text-primary-foreground cursor-pointer"
                    >
                      {exchangeCode.isPending ? (
                        <RefreshCw strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      ) : null}
                      Xác nhận & đồng bộ bảng điểm
                    </Button>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="credentials" className="pt-3">
              <form onSubmit={handleDirectLoginSubmit} className="space-y-3 bg-muted/30 p-4 rounded-lg border border-border">
                <div className="space-y-1.5">
                  <Label htmlFor="ktdbcl-username" className="text-xs font-medium text-foreground">
                    Mã sinh viên
                  </Label>
                  <Input
                    id="ktdbcl-username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setError('');
                    }}
                    placeholder="CT100127"
                    className="font-mono text-xs h-9 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ktdbcl-password" className="text-xs font-medium text-foreground">
                    Mật khẩu Cổng Khảo thí
                  </Label>
                  <Input
                    id="ktdbcl-password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Mật khẩu"
                    className="text-xs h-9 rounded-lg"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loginDirect.isPending}
                  size="sm"
                  className="w-full font-medium text-xs h-9 rounded-lg bg-primary text-primary-foreground cursor-pointer"
                >
                  {loginDirect.isPending ? (
                    <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <LogIn strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Đăng nhập trực tiếp
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="cookie" className="pt-3">
              <form onSubmit={handleManualCookieSubmit} className="space-y-3 bg-muted/30 p-4 rounded-lg border border-border">
                <div className="space-y-1.5">
                  <Label htmlFor="ktdbcl-cookie" className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Cookie strokeWidth={1.5} className="w-3.5 h-3.5 text-muted-foreground" />
                    Cookie hoặc Session ID (ktdbcl.actvn.edu.vn)
                  </Label>
                  <Input
                    id="ktdbcl-cookie"
                    value={manualCookie}
                    onChange={(e) => {
                      setManualCookie(e.target.value);
                      setError('');
                    }}
                    placeholder="25304f1771d7ad44d73e395ef9f8d63b=... hoặc Session ID"
                    className="font-mono text-xs h-9 rounded-lg"
                  />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Sao chép giá trị cookie phiên từ DevTools (Application → Cookies) nếu bạn đã đăng nhập sẵn trên trình duyệt
                  </p>
                </div>
                <Button
                  type="submit"
                  disabled={!manualCookie.trim()}
                  size="sm"
                  className="w-full font-medium text-xs h-9 rounded-lg bg-primary text-primary-foreground cursor-pointer"
                >
                  <KeyRound strokeWidth={1.5} className="w-3.5 h-3.5 mr-1.5" />
                  Lưu Cookie & đồng bộ
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          {error && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-lg flex items-center gap-2">
              <AlertCircle strokeWidth={1.5} className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}