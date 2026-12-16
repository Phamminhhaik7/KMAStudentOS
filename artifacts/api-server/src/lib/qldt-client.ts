import { createHash } from "node:crypto";
import * as cheerio from "cheerio";
import { parseTimetableHtml, type ParsedTimetable } from "./parse-timetable-html";
import { SAMPLE_TIMETABLE_DATA } from "./sample-timetable";

const QLDT_ORIGIN = "https://qldt.actvn.edu.vn";
const QLDT_LOGIN_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/Login.aspx`;
const QLDT_HOME_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/Home.aspx`;
const QLDT_TIMETABLE_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/Reports/Form/StudentTimeTable.aspx`;
const QLDT_CURRICULUM_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/CourseByFieldTree.aspx`;
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const FETCH_TIMEOUT_MS = 10000;

export function mergeCookies(existingCookie: string, setCookieHeaders: string[]): string {
  const cookieMap = new Map<string, string>();

  if (existingCookie) {
    existingCookie.split(";").forEach(part => {
      const eq = part.indexOf("=");
      if (eq !== -1) {
        cookieMap.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
      }
    });
  }

  for (const header of setCookieHeaders) {
    const mainPart = header.split(";")[0];
    const eq = mainPart.indexOf("=");
    if (eq !== -1) {
      cookieMap.set(mainPart.slice(0, eq).trim(), mainPart.slice(eq + 1).trim());
    }
  }

  return Array.from(cookieMap.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
): Promise<Response | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchGetFollowCookies(
  startUrl: string,
  initialCookie: string,
  extraHeaders: Record<string, string> = {},
): Promise<{ res: Response | null; cookie: string; finalUrl: string }> {
  let currentUrl = startUrl;
  let cookie = initialCookie;

  for (let hop = 0; hop < 5; hop++) {
    const headers: Record<string, string> = {
      "User-Agent": DEFAULT_USER_AGENT,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
      ...extraHeaders,
    };
    if (cookie) headers.Cookie = cookie;

    const res = await fetchWithTimeout(currentUrl, {
      method: "GET",
      headers,
      redirect: "manual",
    });

    if (!res) {
      return { res: null, cookie, finalUrl: currentUrl };
    }

    cookie = mergeCookies(cookie, res.headers.getSetCookie());

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) {
        return { res, cookie, finalUrl: currentUrl };
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    return { res, cookie, finalUrl: currentUrl };
  }

  return { res: null, cookie, finalUrl: currentUrl };
}

export interface QldtLoginResult {
  success: boolean;
  cookie?: string;
  studentInfo?: string;
  studentId?: string;
  studentName?: string;
  errorMessage?: string;
}

export async function loginQldt(username: string, password: string): Promise<QldtLoginResult> {
  // Step 1: GET login page to obtain ViewState, EventValidation, and initial session cookie
  const {
    res: getRes,
    cookie: sessionCookie,
    finalUrl: loginPageUrl,
  } = await fetchGetFollowCookies(QLDT_LOGIN_URL, "");

  if (!getRes || !getRes.ok) {
    return {
      success: false,
      errorMessage: "Không thể kết nối đến cổng đào tạo QLĐT ACTVN. Vui lòng thử lại sau.",
    };
  }

  const getHtml = await getRes.text();
  const $get = cheerio.load(getHtml);

  // Collect all hidden & default form inputs dynamically to ensure no ASP.NET tokens are missed
  const formData = new URLSearchParams();
  $get("form input").each((_, el) => {
    const type = ($get(el).attr("type") || "").toLowerCase();
    const name = $get(el).attr("name");
    const value = $get(el).attr("value") || "";
    if (
      name &&
      type !== "submit" &&
      type !== "button" &&
      !["txtUserName", "txtPassword", "btnSubmit"].includes(name)
    ) {
      formData.append(name, value);
    }
  });

  // Extract language GUID from select or hidden input
  const lang =
    $get("select[name='PageHeader1$drpNgonNgu'] option:selected").val() ||
    $get("select#PageHeader1_drpNgonNgu option:selected").val() ||
    $get("input[name='PageHeader1$hidLanguage']").val() ||
    "E43296C6F24C4410A894F46D57D2D3AB";

  // Login.aspx hashes txtPassword client-side via CryptoJS.MD5(txt.value).toString() (Includes/md5.js)
  // in txtPassword's onblur="md5(this);" and Enter keydown handler before ASP.NET postback.
  const txtPasswordOnBlur = $get("#txtPassword").attr("onblur") || "";
  const usesClientMd5 =
    /md5\s*\(/i.test(txtPasswordOnBlur) || /CryptoJS\.MD5/i.test(getHtml);
  const submittedPassword = usesClientMd5
    ? createHash("md5").update(password, "utf8").digest("hex")
    : password;

  formData.set("PageHeader1$drpNgonNgu", String(lang));
  if (formData.has("PageHeader1$hidLanguage")) {
    formData.set("PageHeader1$hidLanguage", String(lang));
  }
  formData.set("PageHeader1$hidisNotify", "0");
  formData.set("PageHeader1$hidValueNotify", ".");
  formData.set("txtUserName", username.trim());
  formData.set("txtPassword", submittedPassword);
  formData.set("btnSubmit", "Đăng nhập");
  if (!formData.has("hidUserId")) formData.append("hidUserId", "");
  if (!formData.has("hidUserFullName")) formData.append("hidUserFullName", "");
  if (!formData.has("hidTrainingSystemId")) formData.append("hidTrainingSystemId", "");

  const formAction = $get("form").attr("action");
  const postTargetUrl = formAction
    ? new URL(formAction, loginPageUrl).toString()
    : loginPageUrl;

  const postRes = await fetchWithTimeout(postTargetUrl, {
    method: "POST",
    headers: {
      "User-Agent": DEFAULT_USER_AGENT,
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: sessionCookie,
      Origin: QLDT_ORIGIN,
      Referer: loginPageUrl,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
    },
    body: formData.toString(),
    redirect: "manual",
  });

  if (!postRes) {
    return {
      success: false,
      errorMessage: "Không thể kết nối đến cổng QLĐT để đăng nhập.",
    };
  }

  let finalCookie = mergeCookies(sessionCookie, postRes.headers.getSetCookie());
  let postHtml = await postRes.text();
  const redirectLoc = postRes.headers.get("location");
  const redirectTarget = redirectLoc
    ? new URL(redirectLoc, postTargetUrl).toString()
    : "";

  // Follow redirect if present while preserving cookies
  if (redirectTarget && postRes.status >= 300 && postRes.status < 400) {
    const followed = await fetchGetFollowCookies(redirectTarget, finalCookie, {
      Referer: postTargetUrl,
    });
    finalCookie = followed.cookie;
    if (followed.res?.ok) {
      postHtml = await followed.res.text();
    }
  }

  const $post = cheerio.load(postHtml);

  const errorText =
    $post("#lblErrorInfo").text().trim() ||
    $post("span[id*='lblErrorInfo']").text().trim() ||
    $post("#lblError").text().trim();

  if (errorText && !errorText.includes("thành công") && !errorText.includes("Welcome")) {
    return {
      success: false,
      errorMessage: errorText,
    };
  }

  // Check if SignIn cookie is present or student name appeared on a non-login page
  const hasSignInCookie = finalCookie.includes("SignIn=");
  let studentFullName =
    $post("#PageHeader1_lblUserFullName").text().trim() ||
    $post("span[id*='lblUserFullName']").text().trim() ||
    "";

  if (hasSignInCookie && !studentFullName) {
    const homeFollow = await fetchGetFollowCookies(QLDT_HOME_URL, finalCookie, {
      Referer: loginPageUrl,
    });
    finalCookie = homeFollow.cookie;
    if (homeFollow.res?.ok) {
      const homeHtml = await homeFollow.res.text();
      const $home = cheerio.load(homeHtml);
      studentFullName =
        $home("#PageHeader1_lblUserFullName").text().trim() ||
        $home("span[id*='lblUserFullName']").text().trim();
    }
  }

  const stillOnLoginPage =
    postHtml.includes("txtPassword") && postHtml.includes("txtUserName");

  if (hasSignInCookie || (studentFullName && !stillOnLoginPage)) {
    let studentId = username.trim().toUpperCase();
    let studentName = studentFullName || username.trim();
    const parenMatch = studentFullName.match(/^(.*?)\s*\((.*?)\)$/);
    if (parenMatch) {
      studentName = parenMatch[1].trim();
      studentId = parenMatch[2].trim().toUpperCase();
    }

    return {
      success: true,
      cookie: finalCookie,
      studentInfo: `${studentId} - ${studentName}`,
      studentId,
      studentName,
    };
  }

  return {
    success: false,
    errorMessage: errorText || "Tên đăng nhập hoặc mật khẩu không chính xác.",
  };
}

export const DEFAULT_SEMESTERS = [
  { id: "3adc3043d44d4387abe44bddc0adb54a", name: "2_2026_2027", selected: true },
  { id: "45584e93d80340daa51ff2d2d83c59bd", name: "1_2026_2027", selected: false },
  { id: "40dfa224e67c40a1b07880473085873e", name: "3_2025_2026", selected: false },
  { id: "e2cfff3ec6ae4fae9e5383b250f8e3cb", name: "2_2025_2026", selected: false },
  { id: "c6e4c6b836db402d89ee0b79d4c2eb92", name: "1_2025_2026", selected: false },
  { id: "185fff76e5fc4094ad907abadf8e2c92", name: "2_2024_2025", selected: false },
  { id: "d3320f14e08b4763bcd2a360a07bd0cd", name: "1_2024_2025", selected: false },
];

export const EMPTY_TIMETABLE_DATA: ParsedTimetable = {
  studentInfo: "",
  studentId: "",
  studentName: "",
  studentMajor: "",
  semesterName: "Học kỳ 2 Năm học 2026_2027 Đợt học 1",
  semesterYear: "2026_2027",
  semesterTerm: "2",
  semesters: DEFAULT_SEMESTERS,
  totalCredits: 0,
  courses: [],
};

export async function fetchTimetableFromPortal(
  cookie: string | undefined,
  semesterId?: string,
): Promise<{ isLive: boolean; data: ParsedTimetable }> {
  if (!cookie) {
    return { isLive: false, data: EMPTY_TIMETABLE_DATA };
  }

  const headers = {
    "User-Agent": DEFAULT_USER_AGENT,
    Cookie: cookie,
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
    Referer: QLDT_HOME_URL,
  };

  const getRes = await fetchWithTimeout(QLDT_TIMETABLE_URL, {
    method: "GET",
    headers,
  });

  if (!getRes || !getRes.ok) {
    return { isLive: false, data: EMPTY_TIMETABLE_DATA };
  }

  let html = await getRes.text();

  // If redirected to login page, cookie is expired
  if (html.includes("txtUserName") && html.includes("txtPassword")) {
    return { isLive: false, data: EMPTY_TIMETABLE_DATA };
  }

  // If user requested a specific semester and it's not the currently selected one
  if (semesterId) {
    const $get = cheerio.load(html);
    const currentSelected = $get("select#drpSemester option:selected").attr("value");

    if (currentSelected !== semesterId) {
      const formData = new URLSearchParams();
      $get("form input").each((_, el) => {
        const type = ($get(el).attr("type") || "").toLowerCase();
        const name = $get(el).attr("name");
        const val = $get(el).attr("value") || "";
        if (name && type !== "submit" && type !== "button") {
          formData.set(name, val);
        }
      });
      $get("form select").each((_, el) => {
        const name = $get(el).attr("name");
        const selectedVal = $get(el).find("option:selected").attr("value");
        if (name && selectedVal !== undefined) {
          formData.set(name, selectedVal);
        }
      });

      formData.set("__EVENTTARGET", "drpSemester");
      formData.set("__EVENTARGUMENT", "");
      formData.set("__LASTFOCUS", "");
      formData.set("drpSemester", semesterId);

      const postRes = await fetchWithTimeout(QLDT_TIMETABLE_URL, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/x-www-form-urlencoded",
          Origin: QLDT_ORIGIN,
          Referer: QLDT_TIMETABLE_URL,
        },
        body: formData.toString(),
      });

      if (postRes && postRes.ok) {
        html = await postRes.text();
      }
    }
  }

  const isAuthenticatedPage =
    html.includes("gridRegistered") ||
    (html.includes("drpSemester") && !html.includes("txtPassword"));

  if (!isAuthenticatedPage) {
    return { isLive: false, data: EMPTY_TIMETABLE_DATA };
  }

  try {
    const parsed = parseTimetableHtml(html);
    if (parsed.courses.length > 0 || parsed.semesters.length > 0) {
      return { isLive: true, data: parsed };
    }
  } catch {
    // Return empty on error
  }

  return { isLive: false, data: EMPTY_TIMETABLE_DATA };
}

export async function fetchCurriculumFromPortal(
  cookie: string | undefined
): Promise<{ isLive: boolean; data: import("./parse-curriculum-html").ParsedCurriculum | null }> {
  if (!cookie) {
    return { isLive: false, data: null };
  }

  const headers = {
    "User-Agent": DEFAULT_USER_AGENT,
    Cookie: cookie,
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
    Referer: QLDT_HOME_URL,
  };

  const res = await fetchWithTimeout(QLDT_CURRICULUM_URL, {
    method: "GET",
    headers,
  });

  if (!res || !res.ok) {
    return { isLive: false, data: null };
  }

  const html = await res.text();
  if (!html.includes("tblCourse")) {
    return { isLive: false, data: null };
  }

  try {
    const { parseCurriculumHtml } = await import("./parse-curriculum-html");
    const data = parseCurriculumHtml(html);
    return { isLive: true, data };
  } catch {
    return { isLive: false, data: null };
  }
}

