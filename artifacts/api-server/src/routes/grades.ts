import { Router, type IRouter, type Request, type Response as ExpressResponse } from "express";
import * as cheerio from "cheerio";
import { GetGradesResponse } from "@workspace/api-zod";
import { GPA_SCALE } from "../lib/gpa-data";
import { SAMPLE_GRADES, SAMPLE_SUBJECTS_CATALOG } from "../lib/sample-data";
import {
  parsePortalHtml,
  parsePortalUserInfo,
  isBadStudentName,
  isBadStudentId,
} from "../lib/parse-portal-html";

const router: IRouter = Router();

// Endpoints of KTDBCL ACTVN portal (list[limit]=0 fetches all grade rows in one request)
const GRADES_URL = "https://ktdbcl.actvn.edu.vn/hvsv.html?view=learnerexams&list[limit]=0";
const USER_INFO_URL = "https://ktdbcl.actvn.edu.vn/hvsv.html";

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const FETCH_TIMEOUT_MS = 10000;

// Current and legacy Joomla session cookie names for ktdbcl.actvn.edu.vn
const JOOMLA_COOKIE_NAMES = [
  "25304f1771d7ad44d73e395ef9f8d63b",
  "23782a59952067715128532cfcd568f5",
  "cc70e48ec639b3a206b5458ea23dbecb",
];

function buildCookieHeader(rawCookie: string | undefined): string {
  const fallback = "joomla_user_state=logged_in";
  if (!rawCookie) return fallback;

  let cookie = rawCookie.trim();
  if (cookie.toLowerCase().startsWith("cookie:")) {
    cookie = cookie.slice("cookie:".length).trim();
  }

  // Bare session ID (typically 26-32 alphanumeric characters)
  if (/^[a-zA-Z0-9]{24,36}$/.test(cookie)) {
    const cookiePairs = JOOMLA_COOKIE_NAMES.map((name) => `${name}=${cookie}`).join("; ");
    return `joomla_user_state=logged_in; ${cookiePairs}`;
  }

  // Already a full "key=value; key2=value2" cookie string.
  if (!cookie.includes("joomla_user_state")) {
    cookie = `joomla_user_state=logged_in; ${cookie}`;
  }
  return cookie;
}

function isAccessibleLearnerExamsHtml(html: string): boolean {
  if (
    !html ||
    html.includes("Không xác định được thí sinh") ||
    html.includes("Hãy đăng nhập")
  ) {
    return false;
  }
  return (
    html.includes("Học viên, sinh viên") ||
    html.includes("Danh sách môn thi của thí sinh") ||
    html.includes("table-bordered")
  );
}

function extractPaginationUrls(html: string): string[] {
  const $ = cheerio.load(html);
  const urls = new Set<string>();
  $("ul.pagination a[href*='start=']").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    try {
      const abs = new URL(href, "https://ktdbcl.actvn.edu.vn").toString();
      urls.add(abs);
    } catch {
      // ignore invalid link
    }
  });
  return Array.from(urls);
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
): Promise<Response | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

router.get("/grades", async (req: Request, res: ExpressResponse): Promise<void> => {
  const customCookie = req.header("X-Portal-Cookie");
  const customUserAgent = req.header("X-Portal-User-Agent");

  const headers: Record<string, string> = {
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "accept-language": "vi,en-US;q=0.9,en;q=0.8",
    cookie: buildCookieHeader(customCookie),
    referer: "https://ktdbcl.actvn.edu.vn/hvsv.html",
    "user-agent": customUserAgent || DEFAULT_USER_AGENT,
  };

  let isLive = false;
  let userInfo = null;
  let grades: any[] = [];
  let subjects = SAMPLE_SUBJECTS_CATALOG;

  if (customCookie) {
    const [gradesRes, userInfoRes] = await Promise.all([
      fetchWithTimeout(GRADES_URL, headers),
      fetchWithTimeout(USER_INFO_URL, headers),
    ]);

    if (userInfoRes?.ok) {
      try {
        const infoHtml = await userInfoRes.text();
        userInfo = parsePortalUserInfo(infoHtml);
      } catch (err) {
        req.log?.warn?.({ err }, "Failed to parse portal user info");
      }
    }

    if (gradesRes?.ok) {
      const html = await gradesRes.text();
      // Ensure the student was identified and grades are accessible
      if (isAccessibleLearnerExamsHtml(html)) {
        try {
          const parsed = parsePortalHtml(html);
          if (parsed.grades.length > 0) {
            const seenStt = new Set(parsed.grades.map((g) => g.stt));
            const mergedGrades = [...parsed.grades];

            // Fallback if Joomla still paginated despite list[limit]=0
            const extraPageUrls = extractPaginationUrls(html);
            if (extraPageUrls.length > 0) {
              const extraPages = await Promise.all(
                extraPageUrls.map((u) => fetchWithTimeout(u, headers)),
              );
              for (const extraRes of extraPages) {
                if (!extraRes?.ok) continue;
                const extraHtml = await extraRes.text();
                const extraParsed = parsePortalHtml(extraHtml);
                for (const g of extraParsed.grades) {
                  if (!seenStt.has(g.stt)) {
                    seenStt.add(g.stt);
                    mergedGrades.push(g);
                  }
                }
              }
            }

            grades = mergedGrades;
            subjects = parsed.subjects.length > 0 ? parsed.subjects : subjects;
            isLive = true;
          }
        } catch (err) {
          req.log?.error?.({ err }, "Failed to parse live portal grades HTML");
        }

        // Also extract or refine userInfo from the grades page HTML
        try {
          const userFromGrades = parsePortalUserInfo(html);
          if (userFromGrades) {
            if (!userInfo) {
              userInfo = userFromGrades;
            } else {
              if (
                (!userInfo.id || !userFromGrades.id || userInfo.id === userFromGrades.id) &&
                userFromGrades.name &&
                !isBadStudentName(userFromGrades.name)
              ) {
                userInfo.name = userFromGrades.name;
              }
              if (
                (!userInfo.id || isBadStudentId(userInfo.id)) &&
                userFromGrades.id &&
                !isBadStudentId(userFromGrades.id)
              ) {
                userInfo.id = userFromGrades.id;
              }
              if (!userInfo.email && userFromGrades.email) {
                userInfo.email = userFromGrades.email;
              }
            }
          }
        } catch (err) {
          req.log?.warn?.({ err }, "Failed to refine user info from grades HTML");
        }
      }
    } else {
      req.log?.info?.(
        { status: gradesRes?.status },
        "Live portal grades fetch did not succeed, falling back to sample data",
      );
    }
  }

  const data = GetGradesResponse.parse({
    isLive,
    grades,
    subjects,
    gpaScale: GPA_SCALE,
    userInfo,
  });

  res.json(data);
});

export default router;
