import { Router, type IRouter, type Request, type Response as ExpressResponse } from "express";
import * as cheerio from "cheerio";
import {
  ExchangeMicrosoftCodeBody,
  ExchangeMicrosoftCodeResponse,
  GetMicrosoftAuthUrlResponse,
  LoginKtdbclBody,
  LoginKtdbclResponse,
} from "@workspace/api-zod";
import { loginKtdbcl, mergeCookies } from "../lib/ktdbcl-client";
import { parsePortalUserInfo } from "../lib/parse-portal-html";

const router: IRouter = Router();

const KTDBCL_BASE_URL = "https://ktdbcl.actvn.edu.vn";
const KTDBCL_LOGIN_PAGE_URL = `${KTDBCL_BASE_URL}/dang-nhap.html`;
const KTDBCL_HVSV_URL = `${KTDBCL_BASE_URL}/hvsv.html`;
const FINISH_LOGIN_URL = `${KTDBCL_BASE_URL}/index.php/aksociallogin_finishLogin/microsoft.raw`;
const FALLBACK_MICROSOFT_AUTH_URL =
  "https://login.microsoftonline.com/0aa16d8a-a396-4e21-aa14-2a68a45786bc/oauth2/v2.0/authorize?response_type=code&client_id=fbad147e-ffd3-419f-989a-7aceae620f77&redirect_uri=https%3A%2F%2Fktdbcl.actvn.edu.vn%2Findex.php%2Faksociallogin_finishLogin%2Fmicrosoft.raw&scope=user.read&response_mode=fragment";
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const FETCH_TIMEOUT_MS = 10000;
const OAUTH_STATE_TTL_MS = 15 * 60 * 1000;

interface PendingOAuthSession {
  cookie: string;
  createdAt: number;
}

const pendingOAuthSessions = new Map<string, PendingOAuthSession>();

function pruneExpiredOAuthSessions(): void {
  const now = Date.now();
  for (const [state, entry] of pendingOAuthSessions.entries()) {
    if (now - entry.createdAt > OAUTH_STATE_TTL_MS) {
      pendingOAuthSessions.delete(state);
    }
  }
  if (pendingOAuthSessions.size > 500) {
    const oldestKey = pendingOAuthSessions.keys().next().value;
    if (oldestKey) pendingOAuthSessions.delete(oldestKey);
  }
}

function extractOAuthParams(redirectUrl: string): { code: string | null; state: string | null } {
  try {
    const url = new URL(redirectUrl);
    const hash = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
    const hashParams = new URLSearchParams(hash);
    return {
      code: url.searchParams.get("code") || hashParams.get("code"),
      state: url.searchParams.get("state") || hashParams.get("state"),
    };
  } catch {
    const codeMatch = redirectUrl.match(/(?:^|[?&#])code=([^&\s#]+)/);
    const stateMatch = redirectUrl.match(/(?:^|[?&#])state=([^&\s#]+)/);
    return {
      code: codeMatch?.[1] ? decodeURIComponent(codeMatch[1]) : null,
      state: stateMatch?.[1] ? decodeURIComponent(stateMatch[1]) : null,
    };
  }
}

function extractJoomlaMessages(html: string): string | null {
  const $ = cheerio.load(html);
  const alertText = $(".alert-danger, .alert-warning").first().text().trim();
  if (alertText) return alertText;

  const scriptJson = $("script.joomla-script-options").text();
  if (scriptJson) {
    try {
      const parsed = JSON.parse(scriptJson);
      const msgs = parsed?.["joomla.messages"];
      if (Array.isArray(msgs)) {
        for (const item of msgs) {
          const errList = item?.error || item?.warning;
          if (Array.isArray(errList) && errList.length > 0) {
            return String(errList[0]);
          }
        }
      }
    } catch {
      // Ignore malformed JSON
    }
  }
  return null;
}

/**
 * Merges the portal's Set-Cookie headers, keeping the LAST value for any
 * duplicate cookie name. This is required because Joomla's aksociallogin
 * plugin creates a throw-away session, destroys it, then creates the real
 * one — emitting two Set-Cookie headers with the same name.
 */
function resolveSetCookies(setCookieHeaders: string[], initialCookie = ""): string {
  const merged = mergeCookies(initialCookie, setCookieHeaders);
  if (!merged) return "";
  return merged.includes("joomla_user_state")
    ? merged
    : `joomla_user_state=logged_in; ${merged}`;
}

/**
 * Fetch a fresh Joomla session cookie + Akeeba SocialLogin state from ktdbcl.actvn.edu.vn
 * and build the Microsoft OAuth authorize URL with response_mode=fragment.
 */
router.get("/auth/microsoft-url", async (req: Request, res: ExpressResponse): Promise<void> => {
  pruneExpiredOAuthSessions();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const pageRes = await fetch(KTDBCL_LOGIN_PAGE_URL, {
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
      },
      signal: controller.signal,
    });

    if (!pageRes.ok) {
      res.status(502).json({ error: "Không thể kết nối tới Cổng Khảo thí ACTVN." });
      return;
    }

    const sessionCookie = mergeCookies("", pageRes.headers.getSetCookie());
    const html = await pageRes.text();
    const $ = cheerio.load(html);

    const rawSocialUrl =
      $("[data-socialurl*='login.microsoftonline.com']").attr("data-socialurl") ||
      FALLBACK_MICROSOFT_AUTH_URL;

    const authUrlObj = new URL(rawSocialUrl);
    authUrlObj.searchParams.set("response_mode", "fragment");
    const state = authUrlObj.searchParams.get("state") || "";

    if (state && sessionCookie) {
      pendingOAuthSessions.set(state, {
        cookie: sessionCookie,
        createdAt: Date.now(),
      });
    }

    const data = GetMicrosoftAuthUrlResponse.parse({
      authUrl: authUrlObj.toString(),
      state,
    });
    res.json(data);
  } catch (err) {
    req.log?.error?.({ err }, "Failed to fetch Microsoft auth URL from KTDBCL");
    res.status(502).json({
      error: "Không thể khởi tạo phiên đăng nhập Microsoft từ Cổng Khảo thí.",
    });
  } finally {
    clearTimeout(timeout);
  }
});

/**
 * Direct login with student username & password on ktdbcl.actvn.edu.vn
 */
router.post("/auth/ktdbcl-login", async (req: Request, res: ExpressResponse): Promise<void> => {
  try {
    const parsed = LoginKtdbclBody.safeParse(req.body);
    if (!parsed.success || !parsed.data.username.trim() || !parsed.data.password) {
      res.status(400).json({ error: "Vui lòng nhập đầy đủ Mã sinh viên và Mật khẩu." });
      return;
    }

    const { username, password } = parsed.data;
    const result = await loginKtdbcl(username, password);
    if (!result.success || !result.cookie) {
      res.status(401).json({
        error: result.errorMessage || "Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.",
      });
      return;
    }

    const data = LoginKtdbclResponse.parse({
      cookie: result.cookie,
      studentInfo: result.studentInfo || username,
      studentId: result.studentId || username,
      studentName: result.studentName || username,
    });
    res.json(data);
  } catch (err: any) {
    req.log?.error?.({ err }, "Failed to login to KTDBCL");
    res.status(500).json({ error: "Lỗi hệ thống khi đăng nhập Cổng Khảo thí." });
  }
});

/**
 * Microsoft Edu OAuth code exchange
 */
router.post(
  "/auth/microsoft-exchange",
  async (req: Request, res: ExpressResponse): Promise<void> => {
    const body = ExchangeMicrosoftCodeBody.parse(req.body);
    const { code, state } = extractOAuthParams(body.redirectUrl);

    if (!code) {
      res.status(400).json({
        error: "Không tìm thấy tham số 'code' trong đường dẫn đã dán.",
      });
      return;
    }

    pruneExpiredOAuthSessions();
    const pendingSession = state ? pendingOAuthSessions.get(state) : undefined;
    const initialCookie = pendingSession?.cookie || "";

    const callbackUrl = new URL(FINISH_LOGIN_URL);
    callbackUrl.searchParams.set("code", code);
    if (state) {
      callbackUrl.searchParams.set("state", state);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let response: Response;
    try {
      const requestHeaders: Record<string, string> = {
        "User-Agent": DEFAULT_USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
      };
      if (initialCookie) {
        requestHeaders.Cookie = initialCookie;
      }

      response = await fetch(callbackUrl.toString(), {
        headers: requestHeaders,
        redirect: "manual",
        signal: controller.signal,
      });
    } catch (err) {
      req.log.error({ err }, "Failed to reach ACTVN portal for Microsoft code exchange");
      res.status(502).json({
        error: "Không thể kết nối tới cổng thông tin ACTVN. Vui lòng thử lại.",
      });
      return;
    } finally {
      clearTimeout(timeout);
    }

    const setCookieHeaders = response.headers.getSetCookie();
    let cookie = resolveSetCookies(setCookieHeaders, initialCookie);

    if (!cookie) {
      req.log.warn(
        { status: response.status },
        "ACTVN portal did not return any Set-Cookie headers for the Microsoft code",
      );
      res.status(502).json({
        error:
          "Mã đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại và dán đường dẫn mới.",
      });
      return;
    }

    // Verify that the resulting Joomla session is actually authenticated
    let portalMessage: string | null = null;
    try {
      const location = response.headers.get("location");
      if (location) {
        const redirectTarget = new URL(location, KTDBCL_BASE_URL).href;
        const followRes = await fetch(redirectTarget, {
          headers: {
            "User-Agent": DEFAULT_USER_AGENT,
            Cookie: cookie,
          },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (followRes.ok) {
          cookie = resolveSetCookies(followRes.headers.getSetCookie(), cookie);
          const followHtml = await followRes.text();
          portalMessage = extractJoomlaMessages(followHtml);
        }
      }

      const verifyRes = await fetch(KTDBCL_HVSV_URL, {
        headers: {
          "User-Agent": DEFAULT_USER_AGENT,
          Cookie: cookie,
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (verifyRes.ok) {
        const verifyHtml = await verifyRes.text();
        const isUnauthenticated =
          verifyHtml.includes("Hãy đăng nhập để sử dụng Cổng HVSV") ||
          (!verifyHtml.includes("eqa-learner-portal") &&
            !verifyHtml.includes("Cổng HVSV") &&
            !parsePortalUserInfo(verifyHtml));

        if (isUnauthenticated) {
          const detail = portalMessage
            ? ` (${portalMessage})`
            : "";
          res.status(401).json({
            error: `Xác thực Microsoft chưa thành công hoặc mã 'code' đã hết hạn${detail}. Hãy bấm nút Đăng nhập Microsoft Online lại và dán URL mới.`,
          });
          return;
        }
      }
    } catch (err) {
      req.log?.warn?.({ err }, "Failed to verify Microsoft OAuth session against hvsv.html");
    }

    if (state) {
      pendingOAuthSessions.delete(state);
    }

    const data = ExchangeMicrosoftCodeResponse.parse({ cookie });
    res.json(data);
  },
);

export default router;
