import { CapacitorCookies, CapacitorHttp, type HttpHeaders } from '@capacitor/core';
import * as cheerio from 'cheerio';
import { GPA_SCALE } from '@api-lib/gpa-data';
import {
  isBadStudentId,
  isBadStudentName,
  parsePortalHtml,
  parsePortalUserInfo,
} from '@api-lib/parse-portal-html';
import { parseCurriculumHtml } from '@api-lib/parse-curriculum-html';
import { parseTimetableHtml, type ParsedTimetable } from '@api-lib/parse-timetable-html';
import { SAMPLE_SUBJECTS_CATALOG } from '@api-lib/sample-data';
import { md5Hex } from './md5';

const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36';

const KTDBCL_BASE_URL = 'https://ktdbcl.actvn.edu.vn';
const KTDBCL_LOGIN_PAGE_URL = `${KTDBCL_BASE_URL}/dang-nhap.html`;
const KTDBCL_LOGIN_ACTION_URL = `${KTDBCL_BASE_URL}/dang-nhap.html?task=user.login`;
const KTDBCL_HVSV_URL = `${KTDBCL_BASE_URL}/hvsv.html`;
const KTDBCL_GRADES_URL = `${KTDBCL_BASE_URL}/hvsv.html?view=learnerexams&list[limit]=0`;
const KTDBCL_FINISH_LOGIN_URL = `${KTDBCL_BASE_URL}/index.php/aksociallogin_finishLogin/microsoft.raw`;
const FALLBACK_MICROSOFT_AUTH_URL =
  'https://login.microsoftonline.com/0aa16d8a-a396-4e21-aa14-2a68a45786bc/oauth2/v2.0/authorize?response_type=code&client_id=fbad147e-ffd3-419f-989a-7aceae620f77&redirect_uri=https%3A%2F%2Fktdbcl.actvn.edu.vn%2Findex.php%2Faksociallogin_finishLogin%2Fmicrosoft.raw&scope=user.read&response_mode=fragment';

const QLDT_ORIGIN = 'https://qldt.actvn.edu.vn';
const QLDT_LOGIN_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/Login.aspx`;
const QLDT_HOME_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/Home.aspx`;
const QLDT_TIMETABLE_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/Reports/Form/StudentTimeTable.aspx`;
const QLDT_CURRICULUM_URL = `${QLDT_ORIGIN}/CMCSoft.IU.Web.Info/CourseByFieldTree.aspx`;

const JOOMLA_COOKIE_NAMES = [
  '25304f1771d7ad44d73e395ef9f8d63b',
  '23782a59952067715128532cfcd568f5',
  'cc70e48ec639b3a206b5458ea23dbecb',
];

const DEFAULT_SEMESTERS = [
  { id: '3adc3043d44d4387abe44bddc0adb54a', name: '2_2026_2027', selected: true },
  { id: '45584e93d80340daa51ff2d2d83c59bd', name: '1_2026_2027', selected: false },
  { id: '40dfa224e67c40a1b07880473085873e', name: '3_2025_2026', selected: false },
  { id: 'e2cfff3ec6ae4fae9e5383b250f8e3cb', name: '2_2025_2026', selected: false },
  { id: 'c6e4c6b836db402d89ee0b79d4c2eb92', name: '1_2025_2026', selected: false },
  { id: '185fff76e5fc4094ad907abadf8e2c92', name: '2_2024_2025', selected: false },
  { id: 'd3320f14e08b4763bcd2a360a07bd0cd', name: '1_2024_2025', selected: false },
];

const EMPTY_TIMETABLE_DATA: ParsedTimetable = {
  studentInfo: '',
  studentId: '',
  studentName: '',
  studentMajor: '',
  semesterName: 'Học kỳ 2 Năm học 2026_2027 Đợt học 1',
  semesterYear: '2026_2027',
  semesterTerm: '2',
  semesters: DEFAULT_SEMESTERS,
  totalCredits: 0,
  courses: [],
};

const pendingOAuthSessions = new Map<string, { cookie: string; createdAt: number }>();

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function getHeader(headers: HttpHeaders, name: string): string | null {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers || {})) {
    if (k.toLowerCase() === lower) return v;
  }
  return null;
}

function splitSetCookieHeader(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/,(?=\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+=)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function mergeCookies(existingCookie: string, setCookieHeaders: string[]): string {
  const cookieMap = new Map<string, string>();
  if (existingCookie) {
    existingCookie.split(';').forEach((part) => {
      const eq = part.indexOf('=');
      if (eq !== -1) {
        cookieMap.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
      }
    });
  }
  for (const header of setCookieHeaders) {
    const mainPart = header.split(';')[0] ?? '';
    const eq = mainPart.indexOf('=');
    if (eq === -1) continue;
    const key = mainPart.slice(0, eq).trim();
    const val = mainPart.slice(eq + 1).trim();
    if (!key) continue;
    if (val === 'deleted' || /max-age\s*=\s*0|expires=.*1970/i.test(header)) {
      cookieMap.delete(key);
    } else {
      cookieMap.set(key, val);
    }
  }
  return Array.from(cookieMap.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function mergeCookieMap(existingCookie: string, cookieMap: Record<string, string>): string {
  const pairs = Object.entries(cookieMap || {}).map(([k, v]) => `${k}=${v}`);
  return mergeCookies(existingCookie, pairs);
}

async function clearDomainCookies(url: string): Promise<void> {
  try {
    await CapacitorCookies.clearCookies({ url });
  } catch {
    // ignore when cookie clearing is unsupported
  }
}

async function nativeHttp(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    data?: string;
    disableRedirects?: boolean;
  } = {},
) {
  const res = await CapacitorHttp.request({
    url,
    method: options.method || 'GET',
    headers: options.headers || {},
    data: options.data,
    disableRedirects: options.disableRedirects ?? true,
    connectTimeout: 15000,
    readTimeout: 15000,
    responseType: 'text',
  });
  const html = typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
  const setCookieHeader = getHeader(res.headers, 'set-cookie');
  const setCookies = splitSetCookieHeader(setCookieHeader);
  let jarCookies: Record<string, string> = {};
  try {
    jarCookies = await CapacitorCookies.getCookies({ url });
  } catch {
    jarCookies = {};
  }
  return {
    status: res.status,
    ok: res.status >= 200 && res.status < 300,
    headers: res.headers,
    setCookies,
    jarCookies,
    location: getHeader(res.headers, 'location'),
    text: html,
  };
}

async function nativeGetFollowCookies(
  startUrl: string,
  initialCookie: string,
  extraHeaders: Record<string, string> = {},
) {
  let currentUrl = startUrl;
  let cookie = initialCookie;

  for (let hop = 0; hop < 5; hop++) {
    const headers: Record<string, string> = {
      'User-Agent': DEFAULT_USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
      ...extraHeaders,
    };
    if (cookie) headers.Cookie = cookie;

    const res = await nativeHttp(currentUrl, {
      method: 'GET',
      headers,
      disableRedirects: true,
    });

    cookie = mergeCookies(cookie, res.setCookies);
    cookie = mergeCookieMap(cookie, res.jarCookies);

    if (res.status >= 300 && res.status < 400 && res.location) {
      currentUrl = new URL(res.location, currentUrl).toString();
      continue;
    }

    return { res, cookie, finalUrl: currentUrl };
  }

  return { res: null, cookie, finalUrl: currentUrl };
}

function buildKtdbclCookieHeader(rawCookie?: string | null): string {
  const fallback = 'joomla_user_state=logged_in';
  if (!rawCookie) return fallback;
  let cookie = rawCookie.trim();
  if (cookie.toLowerCase().startsWith('cookie:')) {
    cookie = cookie.slice('cookie:'.length).trim();
  }
  if (/^[a-zA-Z0-9]{24,36}$/.test(cookie)) {
    const cookiePairs = JOOMLA_COOKIE_NAMES.map((name) => `${name}=${cookie}`).join('; ');
    return `joomla_user_state=logged_in; ${cookiePairs}`;
  }
  if (!cookie.includes('joomla_user_state')) {
    cookie = `joomla_user_state=logged_in; ${cookie}`;
  }
  return cookie;
}

function resolveJoomlaCookies(setCookies: string[], jarCookies: Record<string, string>, initial = ''): string {
  let merged = mergeCookies(initial, setCookies);
  merged = mergeCookieMap(merged, jarCookies);
  if (!merged) return '';
  return merged.includes('joomla_user_state') ? merged : `joomla_user_state=logged_in; ${merged}`;
}

function extractOAuthParams(redirectUrl: string): { code: string | null; state: string | null } {
  try {
    const url = new URL(redirectUrl);
    const hash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
    const hashParams = new URLSearchParams(hash);
    return {
      code: url.searchParams.get('code') || hashParams.get('code'),
      state: url.searchParams.get('state') || hashParams.get('state'),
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

async function handleMicrosoftAuthUrl(): Promise<Response> {
  try {
    await clearDomainCookies(KTDBCL_BASE_URL);
    const res = await nativeHttp(KTDBCL_LOGIN_PAGE_URL, {
      method: 'GET',
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
      },
      disableRedirects: false,
    });
    if (!res.ok) {
      return jsonResponse({ error: 'Không thể kết nối tới Cổng Khảo thí ACTVN.' }, 502);
    }
    const sessionCookie = mergeCookieMap(mergeCookies('', res.setCookies), res.jarCookies);
    const $ = cheerio.load(res.text);
    const rawSocialUrl =
      $("[data-socialurl*='login.microsoftonline.com']").attr('data-socialurl') ||
      FALLBACK_MICROSOFT_AUTH_URL;
    const authUrlObj = new URL(rawSocialUrl);
    authUrlObj.searchParams.set('response_mode', 'fragment');
    const state = authUrlObj.searchParams.get('state') || '';
    if (state && sessionCookie) {
      pendingOAuthSessions.set(state, { cookie: sessionCookie, createdAt: Date.now() });
    }
    return jsonResponse({ authUrl: authUrlObj.toString(), state });
  } catch {
    return jsonResponse(
      { error: 'Không thể khởi tạo phiên đăng nhập Microsoft từ Cổng Khảo thí.' },
      502,
    );
  }
}

async function handleMicrosoftExchange(bodyText: string): Promise<Response> {
  let parsedBody: { redirectUrl?: string } = {};
  try {
    parsedBody = JSON.parse(bodyText || '{}');
  } catch {
    return jsonResponse({ error: 'Dữ liệu yêu cầu không hợp lệ.' }, 400);
  }
  const { code, state } = extractOAuthParams(parsedBody.redirectUrl || '');
  if (!code) {
    return jsonResponse({ error: "Không tìm thấy tham số 'code' trong đường dẫn đã dán." }, 400);
  }

  const initialCookie = (state && pendingOAuthSessions.get(state)?.cookie) || '';
  const callbackUrl = new URL(KTDBCL_FINISH_LOGIN_URL);
  callbackUrl.searchParams.set('code', code);
  if (state) callbackUrl.searchParams.set('state', state);

  try {
    const res = await nativeHttp(callbackUrl.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        ...(initialCookie ? { Cookie: initialCookie } : {}),
      },
      disableRedirects: true,
    });

    let cookie = resolveJoomlaCookies(res.setCookies, res.jarCookies, initialCookie);
    if (!cookie) {
      return jsonResponse(
        { error: 'Mã đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.' },
        502,
      );
    }

    if (res.location) {
      const target = new URL(res.location, KTDBCL_BASE_URL).href;
      const follow = await nativeGetFollowCookies(target, cookie);
      cookie = resolveJoomlaCookies([], {}, follow.cookie);
    }

    const verify = await nativeGetFollowCookies(KTDBCL_HVSV_URL, cookie);
    if (verify.res?.ok) {
      const html = verify.res.text;
      const isUnauth =
        html.includes('Hãy đăng nhập để sử dụng Cổng HVSV') ||
        (!html.includes('eqa-learner-portal') &&
          !html.includes('Cổng HVSV') &&
          !parsePortalUserInfo(html));
      if (isUnauth) {
        return jsonResponse(
          { error: 'Xác thực Microsoft chưa thành công hoặc mã code đã hết hạn.' },
          401,
        );
      }
    }

    if (state) pendingOAuthSessions.delete(state);
    return jsonResponse({ cookie });
  } catch {
    return jsonResponse({ error: 'Không thể kết nối tới cổng thông tin ACTVN.' }, 502);
  }
}

async function handleKtdbclLogin(bodyText: string): Promise<Response> {
  let username = '';
  let password = '';
  try {
    const parsed = JSON.parse(bodyText || '{}');
    username = String(parsed.username || '').trim();
    password = String(parsed.password || '');
  } catch {
    return jsonResponse({ error: 'Dữ liệu đăng nhập không hợp lệ.' }, 400);
  }
  if (!username || !password) {
    return jsonResponse({ error: 'Vui lòng nhập đầy đủ Mã sinh viên và Mật khẩu.' }, 400);
  }

  try {
    await clearDomainCookies(KTDBCL_BASE_URL);
    const getPage = await nativeGetFollowCookies(KTDBCL_LOGIN_PAGE_URL, '');
    if (!getPage.res || !getPage.res.ok) {
      return jsonResponse(
        { error: 'Không thể kết nối đến Cổng Khảo thí ACTVN (ktdbcl.actvn.edu.vn).' },
        401,
      );
    }

    const $get = cheerio.load(getPage.res.text);
    const formData = new URLSearchParams();
    $get("form#com-users-login__form input[type=hidden], form[action*='user.login'] input[type=hidden]").each(
      (_, el) => {
        const name = $get(el).attr('name');
        const val = $get(el).attr('value') || '';
        if (name) formData.set(name, val);
      },
    );
    if (!formData.has('return')) {
      formData.set('return', String($get('input[name=return]').val() || 'MTA0'));
    }
    $get('input[type=hidden]').each((_, el) => {
      const name = $get(el).attr('name') || '';
      const val = $get(el).attr('value') || '';
      if (val === '1' && /^[a-f0-9]{32}$/i.test(name)) {
        formData.set(name, '1');
      }
    });
    formData.set('username', username);
    formData.set('password', password);
    formData.set('remember', 'yes');

    const postRes = await nativeHttp(KTDBCL_LOGIN_ACTION_URL, {
      method: 'POST',
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: getPage.cookie,
        Origin: KTDBCL_BASE_URL,
        Referer: KTDBCL_LOGIN_PAGE_URL,
      },
      data: formData.toString(),
      disableRedirects: true,
    });

    let currentCookie = resolveJoomlaCookies(postRes.setCookies, postRes.jarCookies, getPage.cookie);
    let checkHtml = postRes.text;

    if (postRes.location) {
      const follow = await nativeGetFollowCookies(
        new URL(postRes.location, KTDBCL_BASE_URL).href,
        currentCookie,
        { Referer: KTDBCL_LOGIN_PAGE_URL },
      );
      currentCookie = resolveJoomlaCookies([], {}, follow.cookie);
      checkHtml = follow.res?.text || '';
    }

    if (checkHtml) {
      const $check = cheerio.load(checkHtml);
      const errorAlert = $check('.alert-danger, .alert-warning').text().trim();
      if (/không phù hợp|không đúng|không chính xác|Tên đăng nhập và mật khẩu/i.test(errorAlert)) {
        return jsonResponse({ error: errorAlert }, 401);
      }
    }

    const infoRes = await nativeGetFollowCookies(KTDBCL_HVSV_URL, currentCookie, {
      Referer: KTDBCL_LOGIN_PAGE_URL,
    });
    const infoHtml = infoRes.res?.text || '';
    if (
      !infoRes.res?.ok ||
      infoHtml.includes('Hãy đăng nhập để sử dụng Cổng HVSV') ||
      (!infoHtml.includes('eqa-learner-portal') && !infoHtml.includes('Cổng HVSV'))
    ) {
      return jsonResponse(
        { error: 'Đăng nhập không thành công. Vui lòng kiểm tra lại tài khoản và mật khẩu.' },
        401,
      );
    }

    const parsedUser = parsePortalUserInfo(infoHtml);
    const studentId = parsedUser?.id || username;
    const studentName = parsedUser?.name || username;
    return jsonResponse({
      cookie: infoRes.cookie || currentCookie,
      studentInfo: `${studentId} - ${studentName}`,
      studentId,
      studentName,
    });
  } catch (err: any) {
    return jsonResponse(
      { error: err?.message || 'Lỗi kết nối Cổng Khảo thí ACTVN.' },
      401,
    );
  }
}

async function handleGetGrades(reqHeaders: Record<string, string>): Promise<Response> {
  const customCookie = getHeader(reqHeaders, 'x-portal-cookie');
  const customUa = getHeader(reqHeaders, 'x-portal-user-agent');
  let isLive = false;
  let userInfo = null;
  let grades: any[] = [];
  let subjects = SAMPLE_SUBJECTS_CATALOG;

  if (customCookie) {
    try {
      const headers = {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
        Cookie: buildKtdbclCookieHeader(customCookie),
        Referer: KTDBCL_HVSV_URL,
        'User-Agent': customUa || DEFAULT_USER_AGENT,
      };

      const [gradesRes, userInfoRes] = await Promise.all([
        nativeHttp(KTDBCL_GRADES_URL, { headers, disableRedirects: false }),
        nativeHttp(KTDBCL_HVSV_URL, { headers, disableRedirects: false }),
      ]);

      if (userInfoRes.ok) {
        userInfo = parsePortalUserInfo(userInfoRes.text);
      }

      if (gradesRes.ok) {
        const html = gradesRes.text;
        const accessible =
          html &&
          !html.includes('Không xác định được thí sinh') &&
          !html.includes('Hãy đăng nhập') &&
          (html.includes('Học viên, sinh viên') ||
            html.includes('Danh sách môn thi của thí sinh') ||
            html.includes('table-bordered'));

        if (accessible) {
          const parsed = parsePortalHtml(html);
          if (parsed.grades.length > 0) {
            const seenStt = new Set(parsed.grades.map((g) => g.stt));
            const merged = [...parsed.grades];

            const $ = cheerio.load(html);
            const pageUrls = new Set<string>();
            $("ul.pagination a[href*='start=']").each((_, el) => {
              const href = $(el).attr('href');
              if (href) pageUrls.add(new URL(href, KTDBCL_BASE_URL).toString());
            });
            if (pageUrls.size > 0) {
              const extraPages = await Promise.all(
                Array.from(pageUrls).map((u) => nativeHttp(u, { headers, disableRedirects: false })),
              );
              for (const extra of extraPages) {
                if (!extra.ok) continue;
                const extraParsed = parsePortalHtml(extra.text);
                for (const g of extraParsed.grades) {
                  if (!seenStt.has(g.stt)) {
                    seenStt.add(g.stt);
                    merged.push(g);
                  }
                }
              }
            }

            grades = merged;
            if (parsed.subjects.length > 0) subjects = parsed.subjects;
            isLive = true;
          }

          const fromGrades = parsePortalUserInfo(html);
          if (fromGrades) {
            if (!userInfo) {
              userInfo = fromGrades;
            } else {
              if (
                (!userInfo.id || !fromGrades.id || userInfo.id === fromGrades.id) &&
                fromGrades.name &&
                !isBadStudentName(fromGrades.name)
              ) {
                userInfo.name = fromGrades.name;
              }
              if ((!userInfo.id || isBadStudentId(userInfo.id)) && fromGrades.id && !isBadStudentId(fromGrades.id)) {
                userInfo.id = fromGrades.id;
              }
            }
          }
        }
      }
    } catch {
      // Return fallback empty payload on network failure
    }
  }

  return jsonResponse({
    isLive,
    grades,
    subjects,
    gpaScale: GPA_SCALE,
    userInfo,
  });
}

async function handleQldtLogin(bodyText: string): Promise<Response> {
  let username = '';
  let password = '';
  try {
    const parsed = JSON.parse(bodyText || '{}');
    username = String(parsed.username || '').trim();
    password = String(parsed.password || '');
  } catch {
    return jsonResponse({ error: 'Dữ liệu đăng nhập không hợp lệ.' }, 400);
  }
  if (!username || !password) {
    return jsonResponse({ error: 'Vui lòng nhập đầy đủ Mã sinh viên và Mật khẩu.' }, 400);
  }

  try {
    await clearDomainCookies(QLDT_ORIGIN);
    const getPage = await nativeGetFollowCookies(QLDT_LOGIN_URL, '');
    if (!getPage.res || !getPage.res.ok) {
      return jsonResponse(
        { error: 'Không thể kết nối đến cổng đào tạo QLĐT ACTVN. Vui lòng thử lại sau.' },
        401,
      );
    }

    const getHtml = getPage.res.text;
    const $get = cheerio.load(getHtml);
    const formData = new URLSearchParams();
    $get('form input').each((_, el) => {
      const type = ($get(el).attr('type') || '').toLowerCase();
      const name = $get(el).attr('name');
      const value = $get(el).attr('value') || '';
      if (
        name &&
        type !== 'submit' &&
        type !== 'button' &&
        !['txtUserName', 'txtPassword', 'btnSubmit'].includes(name)
      ) {
        formData.append(name, value);
      }
    });

    const lang =
      $get("select[name='PageHeader1$drpNgonNgu'] option:selected").val() ||
      $get('select#PageHeader1_drpNgonNgu option:selected').val() ||
      $get("input[name='PageHeader1$hidLanguage']").val() ||
      'E43296C6F24C4410A894F46D57D2D3AB';

    const txtPasswordOnBlur = $get('#txtPassword').attr('onblur') || '';
    const usesClientMd5 = /md5\s*\(/i.test(txtPasswordOnBlur) || /CryptoJS\.MD5/i.test(getHtml);
    const submittedPassword = usesClientMd5 ? md5Hex(password) : password;

    formData.set('PageHeader1$drpNgonNgu', String(lang));
    if (formData.has('PageHeader1$hidLanguage')) {
      formData.set('PageHeader1$hidLanguage', String(lang));
    }
    formData.set('PageHeader1$hidisNotify', '0');
    formData.set('PageHeader1$hidValueNotify', '.');
    formData.set('txtUserName', username);
    formData.set('txtPassword', submittedPassword);
    formData.set('btnSubmit', 'Đăng nhập');
    if (!formData.has('hidUserId')) formData.append('hidUserId', '');
    if (!formData.has('hidUserFullName')) formData.append('hidUserFullName', '');
    if (!formData.has('hidTrainingSystemId')) formData.append('hidTrainingSystemId', '');

    const formAction = $get('form').attr('action');
    const postTargetUrl = formAction
      ? new URL(formAction, getPage.finalUrl).toString()
      : getPage.finalUrl;

    const postRes = await nativeHttp(postTargetUrl, {
      method: 'POST',
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: getPage.cookie,
        Origin: QLDT_ORIGIN,
        Referer: getPage.finalUrl,
      },
      data: formData.toString(),
      disableRedirects: true,
    });

    let finalCookie = mergeCookieMap(
      mergeCookies(getPage.cookie, postRes.setCookies),
      postRes.jarCookies,
    );
    let postHtml = postRes.text;

    if (postRes.status >= 300 && postRes.status < 400 && postRes.location) {
      const follow = await nativeGetFollowCookies(
        new URL(postRes.location, postTargetUrl).toString(),
        finalCookie,
        { Referer: postTargetUrl },
      );
      finalCookie = follow.cookie;
      if (follow.res?.ok) postHtml = follow.res.text;
    }

    const $post = cheerio.load(postHtml);
    const errorText =
      $post('#lblErrorInfo').text().trim() ||
      $post("span[id*='lblErrorInfo']").text().trim() ||
      $post('#lblError').text().trim();

    if (errorText && !errorText.includes('thành công') && !errorText.includes('Welcome')) {
      return jsonResponse({ error: errorText }, 401);
    }

    const hasSignInCookie = finalCookie.includes('SignIn=');
    let studentFullName =
      $post('#PageHeader1_lblUserFullName').text().trim() ||
      $post("span[id*='lblUserFullName']").text().trim() ||
      '';

    if (hasSignInCookie && !studentFullName) {
      const home = await nativeGetFollowCookies(QLDT_HOME_URL, finalCookie, {
        Referer: getPage.finalUrl,
      });
      finalCookie = home.cookie;
      if (home.res?.ok) {
        const $home = cheerio.load(home.res.text);
        studentFullName =
          $home('#PageHeader1_lblUserFullName').text().trim() ||
          $home("span[id*='lblUserFullName']").text().trim();
      }
    }

    const stillOnLogin = postHtml.includes('txtPassword') && postHtml.includes('txtUserName');
    if (hasSignInCookie || (studentFullName && !stillOnLogin)) {
      let studentId = username.toUpperCase();
      let studentName = studentFullName || username;
      const parenMatch = studentFullName.match(/^(.*?)\s*\((.*?)\)$/);
      if (parenMatch) {
        studentName = parenMatch[1].trim();
        studentId = parenMatch[2].trim().toUpperCase();
      }
      return jsonResponse({
        cookie: finalCookie,
        studentInfo: `${studentId} - ${studentName}`,
        studentId,
        studentName,
      });
    }

    return jsonResponse(
      { error: errorText || 'Tên đăng nhập hoặc mật khẩu không chính xác.' },
      401,
    );
  } catch (err: any) {
    return jsonResponse(
      { error: err?.message || 'Không thể kết nối đến cổng đào tạo QLĐT ACTVN.' },
      401,
    );
  }
}

async function handleGetTimetable(reqHeaders: Record<string, string>, urlObj: URL): Promise<Response> {
  const customCookie = getHeader(reqHeaders, 'x-qldt-cookie');
  const semesterId = urlObj.searchParams.get('semester') || undefined;

  if (!customCookie) {
    return jsonResponse({ isLive: false, ...EMPTY_TIMETABLE_DATA });
  }

  try {
    const headers = {
      'User-Agent': DEFAULT_USER_AGENT,
      Cookie: customCookie,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
      Referer: QLDT_HOME_URL,
    };

    const getRes = await nativeHttp(QLDT_TIMETABLE_URL, { headers, disableRedirects: false });
    if (!getRes.ok) {
      return jsonResponse({ isLive: false, ...EMPTY_TIMETABLE_DATA });
    }

    let html = getRes.text;
    if (html.includes('txtUserName') && html.includes('txtPassword')) {
      return jsonResponse({ isLive: false, ...EMPTY_TIMETABLE_DATA });
    }

    if (semesterId) {
      const $get = cheerio.load(html);
      const currentSelected = $get('select#drpSemester option:selected').attr('value');
      if (currentSelected !== semesterId) {
        const formData = new URLSearchParams();
        $get('form input').each((_, el) => {
          const type = ($get(el).attr('type') || '').toLowerCase();
          const name = $get(el).attr('name');
          const val = $get(el).attr('value') || '';
          if (name && type !== 'submit' && type !== 'button') formData.set(name, val);
        });
        $get('form select').each((_, el) => {
          const name = $get(el).attr('name');
          const selectedVal = $get(el).find('option:selected').attr('value');
          if (name && selectedVal !== undefined) formData.set(name, selectedVal);
        });
        formData.set('__EVENTTARGET', 'drpSemester');
        formData.set('__EVENTARGUMENT', '');
        formData.set('__LASTFOCUS', '');
        formData.set('drpSemester', semesterId);

        const postRes = await nativeHttp(QLDT_TIMETABLE_URL, {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/x-www-form-urlencoded',
            Origin: QLDT_ORIGIN,
            Referer: QLDT_TIMETABLE_URL,
          },
          data: formData.toString(),
          disableRedirects: false,
        });
        if (postRes.ok) html = postRes.text;
      }
    }

    const isAuth =
      html.includes('gridRegistered') ||
      (html.includes('drpSemester') && !html.includes('txtPassword'));
    if (isAuth) {
      const parsed = parseTimetableHtml(html);
      if (parsed.courses.length > 0 || parsed.semesters.length > 0) {
        return jsonResponse({ isLive: true, ...parsed });
      }
    }
  } catch {
    // Fallback to empty data below
  }

  return jsonResponse({ isLive: false, ...EMPTY_TIMETABLE_DATA });
}

async function handleGetCurriculum(reqHeaders: Record<string, string>): Promise<Response> {
  const customCookie = getHeader(reqHeaders, 'x-qldt-cookie');
  if (!customCookie) {
    return jsonResponse({ isLive: false, data: null });
  }

  try {
    const res = await nativeHttp(QLDT_CURRICULUM_URL, {
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Cookie: customCookie,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        Referer: QLDT_HOME_URL,
      },
      disableRedirects: false,
    });
    if (res.ok && res.text.includes('tblCourse')) {
      return jsonResponse({ isLive: true, data: parseCurriculumHtml(res.text) });
    }
  } catch {
    // ignore
  }
  return jsonResponse({ isLive: false, data: null });
}

async function extractRequestDetails(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<{ url: string; method: string; headers: Record<string, string>; body: string }> {
  let url = '';
  let method = init?.method || 'GET';
  const headers: Record<string, string> = {};
  let body = '';

  if (typeof input === 'string') {
    url = input;
  } else if (input instanceof URL) {
    url = input.toString();
  } else {
    url = input.url;
    if (!init?.method) method = input.method;
    input.headers.forEach((v, k) => {
      headers[k] = v;
    });
    if (!init?.body && method !== 'GET' && method !== 'HEAD') {
      try {
        body = await input.clone().text();
      } catch {
        body = '';
      }
    }
  }

  if (init?.headers) {
    new Headers(init.headers).forEach((v, k) => {
      headers[k] = v;
    });
  }
  if (typeof init?.body === 'string') {
    body = init.body;
  }

  return { url, method: method.toUpperCase(), headers, body };
}

let installed = false;

/**
 * Intercepts relative `/api/*` requests inside native Capacitor builds so all KMA portal calls
 * execute directly from the device via CapacitorHttp without requiring a remote backend server.
 */
export function installNativeApiInterceptor(): void {
  if (installed) return;
  installed = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    const urlObj = new URL(rawUrl, window.location.origin);
    if (!urlObj.pathname.startsWith('/api/')) {
      return originalFetch(input, init);
    }

    const { method, headers, body } = await extractRequestDetails(input, init);
    const path = urlObj.pathname;

    if (path === '/api/healthz') {
      return jsonResponse({ status: 'ok' });
    }
    if (path === '/api/auth/microsoft-url' && method === 'GET') {
      return handleMicrosoftAuthUrl();
    }
    if (path === '/api/auth/microsoft-exchange' && method === 'POST') {
      return handleMicrosoftExchange(body);
    }
    if ((path === '/api/auth/ktdbcl-login' || path === '/api/auth/login') && method === 'POST') {
      return handleKtdbclLogin(body);
    }
    if (path === '/api/grades' && method === 'GET') {
      return handleGetGrades(headers);
    }
    if (path === '/api/timetable/login' && method === 'POST') {
      return handleQldtLogin(body);
    }
    if (path === '/api/timetable' && method === 'GET') {
      return handleGetTimetable(headers, urlObj);
    }
    if (path === '/api/curriculum' && method === 'GET') {
      return handleGetCurriculum(headers);
    }

    return jsonResponse({ error: `Unsupported native API route: ${method} ${path}` }, 404);
  };
}
