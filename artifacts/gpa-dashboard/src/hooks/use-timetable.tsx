import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react';
import { useGetTimetable, useLoginQldt, getTimetable } from '@workspace/api-client-react';
import type { TimetableResponse, TimetableCourse, TimetableScheduleItem } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { useGpaData } from './use-gpa-data';
import { isNetworkError } from './use-online-status';

const CACHE_BY_SEMESTER_KEY = 'actvn_cached_timetables_by_semester';
const SELECTED_SEMESTER_KEY = 'actvn_selected_semester';

function parseVnDate(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.trim().split('/');
  if (parts.length !== 3) return null;
  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const year = parseInt(parts[2], 10);
  const d = new Date(year, month, day);
  return isNaN(d.getTime()) ? null : d;
}

function resolveSemesterKey(tt: TimetableResponse): string {
  const selected = tt.semesters?.find((s) => s.selected)?.id;
  if (selected) return selected;
  if (tt.semesterTerm && tt.semesterYear) return `${tt.semesterTerm}_${tt.semesterYear}`;
  return 'default';
}

function hasCurrentOrPastLessons(tt: TimetableResponse): boolean {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  for (const course of tt.courses || []) {
    for (const sch of course.schedules || []) {
      const start = parseVnDate(sch.startDate);
      if (start && start <= endOfToday) {
        return true;
      }
    }
  }
  return false;
}

function isActiveOrUpcomingSemester(tt: TimetableResponse): boolean {
  if (!tt.courses || tt.courses.length === 0) return false;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 45);
  cutoff.setHours(0, 0, 0, 0);

  for (const course of tt.courses) {
    for (const sch of course.schedules || []) {
      const end = parseVnDate(sch.endDate) || parseVnDate(sch.startDate);
      if (end && end >= cutoff) {
        return true;
      }
    }
  }
  return false;
}

function mergeTimetables(
  items: TimetableResponse[],
  primaryMeta?: TimetableResponse | null,
): TimetableResponse | null {
  const nonEmpty = items.filter((item) => item && item.courses && item.courses.length > 0);
  if (nonEmpty.length === 0) return primaryMeta || items[0] || null;

  const meta = primaryMeta && primaryMeta.courses?.length > 0 ? primaryMeta : nonEmpty[0];
  const seenCourses = new Set<string>();
  const mergedCourses: TimetableCourse[] = [];
  let totalCredits = 0;

  for (const item of nonEmpty) {
    for (const course of item.courses) {
      const key = `${course.className}|${course.courseCode}`;
      if (!seenCourses.has(key)) {
        seenCourses.add(key);
        mergedCourses.push(course);
        totalCredits += course.credits || 0;
      }
    }
  }

  return {
    ...meta,
    isLive: nonEmpty.some((i) => i.isLive),
    semesters: primaryMeta?.semesters?.length ? primaryMeta.semesters : meta.semesters,
    semesterName:
      nonEmpty.length > 1
        ? `Tổng hợp ${nonEmpty.length} học kỳ (${nonEmpty.map((i) => `HK${i.semesterTerm} ${i.semesterYear}`).join(' + ')})`
        : meta.semesterName,
    totalCredits,
    courses: mergedCourses,
  };
}

export interface DayLessonSlot {
  course: TimetableCourse;
  schedule: TimetableScheduleItem;
  periodStart: number;
  periodCount: number;
}

interface QldtCredentials {
  username: string;
  password: string;
}

interface TimetableContextType {
  timetable: TimetableResponse | null;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isLive: boolean;
  hasCookie: boolean;
  savedUsername: string;
  selectedSemester: string;
  setSelectedSemester: (semId: string) => void;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  saveCookieDirectly: (cookie: string) => void;
  logout: () => void;
  syncTimetable: () => Promise<{
    success: boolean;
    reauthenticated: boolean;
    requireLogin: boolean;
    error?: string;
  }>;
}

const TimetableContext = createContext<TimetableContextType | null>(null);

export function TimetableProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const [cookie, setCookie] = useState<string>(() => localStorage.getItem('actvn_qldt_cookie') || '');
  const [selectedSemester, setSelectedSemesterState] = useState<string>(
    () => localStorage.getItem(SELECTED_SEMESTER_KEY) || 'all',
  );

  const setSelectedSemester = useCallback((semId: string) => {
    const next = semId || 'all';
    setSelectedSemesterState(next);
    localStorage.setItem(SELECTED_SEMESTER_KEY, next);
  }, []);

  // Cached timetable (latest single fallback)
  const [cachedTimetable, setCachedTimetable] = useState<TimetableResponse | null>(() => {
    try {
      const saved = localStorage.getItem('actvn_cached_timetable');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Per-semester cached timetables so registering next semester never overwrites current semester
  const [cachedBySemester, setCachedBySemester] = useState<Record<string, TimetableResponse>>(() => {
    try {
      const savedMap = localStorage.getItem(CACHE_BY_SEMESTER_KEY);
      const parsedMap: Record<string, TimetableResponse> = savedMap ? JSON.parse(savedMap) : {};
      const legacy = localStorage.getItem('actvn_cached_timetable');
      if (legacy) {
        const legacyData: TimetableResponse = JSON.parse(legacy);
        if (legacyData?.courses?.length > 0) {
          const key = resolveSemesterKey(legacyData);
          if (!parsedMap[key]) parsedMap[key] = legacyData;
        }
      }
      return parsedMap;
    } catch {
      return {};
    }
  });

  const prefetchedRef = useRef<Set<string>>(new Set());

  const saveSemesterCache = useCallback((tt: TimetableResponse, explicitKey?: string) => {
    if (!tt || !tt.courses) return;
    const key = explicitKey || resolveSemesterKey(tt);
    setCachedBySemester((prev) => {
      const next = { ...prev, [key]: tt };
      localStorage.setItem(CACHE_BY_SEMESTER_KEY, JSON.stringify(next));
      return next;
    });
    if (tt.courses.length > 0) {
      setCachedTimetable(tt);
      localStorage.setItem('actvn_cached_timetable', JSON.stringify(tt));
    }
  }, []);

  // Saved credentials for auto-relogin
  const [savedCreds, setSavedCreds] = useState<QldtCredentials | null>(() => {
    try {
      const saved = localStorage.getItem('actvn_qldt_credentials');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem('actvn_qldt_cookie', cookie);
  }, [cookie]);

  const headers = useMemo(() => {
    const h: Record<string, string> = {};
    if (cookie) h['X-Qldt-Cookie'] = cookie;
    return h;
  }, [cookie]);

  const queryParams = useMemo(() => {
    return selectedSemester && selectedSemester !== 'all' ? { semester: selectedSemester } : undefined;
  }, [selectedSemester]);

  const { data, isLoading, isError, refetch, isFetching } = useGetTimetable(
    queryParams,
    {
      query: {
        queryKey: ['/timetable', cookie, selectedSemester],
        refetchOnWindowFocus: false,
        staleTime: 1000 * 60 * 5,
      },
      request: {
        headers,
      },
    }
  );

  const { importSubjectsFromTimetable } = useGpaData();

  const prefetchAdjacentActiveSemester = useCallback(
    async (primaryData: TimetableResponse, activeCookie: string) => {
      if (!activeCookie || !primaryData?.isLive || hasCurrentOrPastLessons(primaryData)) {
        return;
      }
      const sems = primaryData.semesters || [];
      const selectedIdx = sems.findIndex((s) => s.selected);
      const adjacentSem = sems[selectedIdx >= 0 ? selectedIdx + 1 : 1];
      if (!adjacentSem || prefetchedRef.current.has(adjacentSem.id)) {
        return;
      }
      prefetchedRef.current.add(adjacentSem.id);
      try {
        const adjData = await getTimetable(
          { semester: adjacentSem.id },
          { headers: { 'X-Qldt-Cookie': activeCookie } },
        );
        if (adjData?.isLive && adjData.courses?.length > 0) {
          saveSemesterCache(adjData, adjacentSem.id);
        }
      } catch {
        // Ignore optional adjacent semester prefetch failure
      }
    },
    [saveSemesterCache],
  );

  // When live timetable data arrives, persist to per-semester cache and prefetch current active term if default term starts in the future
  useEffect(() => {
    if (data && data.isLive) {
      const targetKey =
        selectedSemester && selectedSemester !== 'all' ? selectedSemester : resolveSemesterKey(data);
      saveSemesterCache(data, targetKey);
      if (cookie && (!selectedSemester || selectedSemester === 'all')) {
        prefetchAdjacentActiveSemester(data, cookie);
      }
    }
  }, [data, selectedSemester, cookie, saveSemesterCache, prefetchAdjacentActiveSemester]);

  // Auto-sync each cached semester's courses into planned subjects using its own year & term
  useEffect(() => {
    const entries = Object.values(cachedBySemester);
    const list = entries.length > 0 ? entries : cachedTimetable ? [cachedTimetable] : [];
    for (const item of list) {
      if (item?.courses && item.courses.length > 0) {
        const year = item.semesterYear || '2026_2027';
        const term = item.semesterTerm || '1';
        const coursesToImport = item.courses.map((c) => ({
          subjectName: c.subjectName,
          courseCode: c.courseCode,
          credits: c.credits,
        }));
        importSubjectsFromTimetable(coursesToImport, year, term);
      }
    }
  }, [cachedBySemester, cachedTimetable, importSubjectsFromTimetable]);

  const loginMutation = useLoginQldt();

  // Login handler that saves credentials locally for seamless re-authentication
  const handleLogin = useCallback(
    async (username: string, password: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const res = await loginMutation.mutateAsync({
          data: { username, password },
        });

        if (res.cookie) {
          const freshCookie = res.cookie;
          localStorage.setItem('actvn_qldt_cookie', freshCookie);
          setCookie(freshCookie);
          const creds: QldtCredentials = { username, password };
          setSavedCreds(creds);
          localStorage.setItem('actvn_qldt_credentials', JSON.stringify(creds));

          try {
            const liveData = await getTimetable(queryParams, {
              headers: { 'X-Qldt-Cookie': freshCookie },
            });
            if (liveData?.isLive) {
              const key =
                selectedSemester && selectedSemester !== 'all'
                  ? selectedSemester
                  : resolveSemesterKey(liveData);
              saveSemesterCache(liveData, key);
              await prefetchAdjacentActiveSemester(liveData, freshCookie);
            }
            queryClient.setQueryData(['/timetable', freshCookie, selectedSemester], liveData);
          } catch {
            // Ignore immediate fetch error
          }

          queryClient.invalidateQueries({ queryKey: ['/timetable'] });
          return { success: true };
        }
        return { success: false, error: 'Không nhận được phiên đăng nhập hợp lệ.' };
      } catch (err: any) {
        const message =
          err?.data?.error || err?.response?.data?.error || err?.message || 'Đăng nhập không thành công.';
        return { success: false, error: message };
      }
    },
    [loginMutation, queryClient, queryParams, selectedSemester]
  );

  const saveCookieDirectly = useCallback((newCookie: string) => {
    localStorage.setItem('actvn_qldt_cookie', newCookie.trim());
    setCookie(newCookie.trim());
    queryClient.invalidateQueries();
    setTimeout(() => {
      refetch();
    }, 50);
  }, [queryClient, refetch]);

  const logout = useCallback(() => {
    localStorage.removeItem('actvn_qldt_cookie');
    localStorage.removeItem('actvn_qldt_credentials');
    localStorage.removeItem('actvn_cached_timetable');
    localStorage.removeItem(CACHE_BY_SEMESTER_KEY);
    localStorage.removeItem(SELECTED_SEMESTER_KEY);
    prefetchedRef.current.clear();
    setCookie('');
    setSavedCreds(null);
    setCachedTimetable(null);
    setCachedBySemester({});
    setSelectedSemesterState('all');
    queryClient.invalidateQueries();
  }, [queryClient]);

  // Unified sync method that auto-relies on saved credentials when expired
  const syncTimetable = useCallback(async (): Promise<{
    success: boolean;
    reauthenticated: boolean;
    requireLogin: boolean;
    error?: string;
  }> => {
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return {
          success: false,
          reauthenticated: false,
          requireLogin: false,
          error: 'Bạn đang ngoại tuyến. Không thể đồng bộ thời khóa biểu khi mất mạng.',
        };
      }

      // 1. Try with current cookie first
      const currentCookie = localStorage.getItem('actvn_qldt_cookie') || cookie;
      if (currentCookie) {
        try {
          const checkRes = await getTimetable(queryParams, {
            headers: { 'X-Qldt-Cookie': currentCookie },
          });
          if (checkRes?.isLive && checkRes.courses && checkRes.courses.length > 0) {
            const key =
              selectedSemester && selectedSemester !== 'all'
                ? selectedSemester
                : resolveSemesterKey(checkRes);
            saveSemesterCache(checkRes, key);
            await prefetchAdjacentActiveSemester(checkRes, currentCookie);
            queryClient.setQueryData(['/timetable', currentCookie, selectedSemester], checkRes);
            queryClient.invalidateQueries({ queryKey: ['/timetable'] });
            return { success: true, reauthenticated: false, requireLogin: false };
          }
        } catch {
          // Current cookie failed/expired, proceed to auto-login
        }
      }

      // 2. Read saved credentials from localStorage
      const rawCreds = localStorage.getItem('actvn_qldt_credentials');
      let creds: QldtCredentials | null = null;
      if (rawCreds) {
        try {
          creds = JSON.parse(rawCreds);
        } catch {
          creds = null;
        }
      }

      // 3. If credentials exist, perform auto-login seamlessly
      if (creds?.username && creds?.password) {
        try {
          const res = await loginMutation.mutateAsync({
            data: { username: creds.username, password: creds.password },
          });

          if (res.cookie) {
            const freshCookie = res.cookie;
            localStorage.setItem('actvn_qldt_cookie', freshCookie);
            setCookie(freshCookie);
            setSavedCreds(creds);

            const liveData = await getTimetable(queryParams, {
              headers: { 'X-Qldt-Cookie': freshCookie },
            });

            if (liveData?.isLive) {
              const key =
                selectedSemester && selectedSemester !== 'all'
                  ? selectedSemester
                  : resolveSemesterKey(liveData);
              saveSemesterCache(liveData, key);
              await prefetchAdjacentActiveSemester(liveData, freshCookie);
            }
            queryClient.setQueryData(['/timetable', freshCookie, selectedSemester], liveData);
            queryClient.invalidateQueries({ queryKey: ['/timetable'] });

            return { success: true, reauthenticated: true, requireLogin: false };
          } else {
            return {
              success: false,
              reauthenticated: false,
              requireLogin: true,
              error: 'Không nhận được phiên đăng nhập hợp lệ từ Cổng QLĐT.',
            };
          }
        } catch (loginErr: any) {
          if (isNetworkError(loginErr)) {
            return {
              success: false,
              reauthenticated: false,
              requireLogin: false,
              error: 'Không có kết nối mạng. Vui lòng thử đồng bộ lại khi có Internet.',
            };
          }
          const errMsg =
            loginErr?.data?.error ||
            loginErr?.response?.data?.error ||
            loginErr?.message ||
            'Tài khoản hoặc mật khẩu đã lưu không còn đúng. Vui lòng đăng nhập lại.';
          return {
            success: false,
            reauthenticated: false,
            requireLogin: true,
            error: errMsg,
          };
        }
      }

      // 4. No saved credentials
      return {
        success: false,
        reauthenticated: false,
        requireLogin: true,
        error: 'Chưa có thông tin đăng nhập QLĐT đã lưu. Vui lòng đăng nhập.',
      };
    } catch (err: any) {
      return {
        success: false,
        reauthenticated: false,
        requireLogin: false,
        error: err?.message || 'Không thể kết nối đến Cổng QLĐT.',
      };
    }
  }, [cookie, queryParams, selectedSemester, loginMutation, queryClient]);

  // Active timetable data (supports merged "all" view for current + upcoming terms, plus per-semester isolation)
  const activeTimetable = useMemo(() => {
    if (selectedSemester && selectedSemester !== 'all') {
      if (data?.isLive) return data;
      const semCached = cachedBySemester[selectedSemester];
      if (semCached) return semCached;
      return data || cachedTimetable || null;
    }

    const allCached = Object.values(cachedBySemester);
    const activeItems = allCached.filter(isActiveOrUpcomingSemester);
    if (activeItems.length > 0) {
      return mergeTimetables(activeItems, data?.isLive ? data : cachedTimetable);
    }

    if (data?.isLive) return data;
    if (cachedTimetable && cachedTimetable.courses && cachedTimetable.courses.length > 0) {
      return cachedTimetable;
    }
    return data || cachedTimetable || null;
  }, [selectedSemester, data, cachedBySemester, cachedTimetable]);

  const value: TimetableContextType = {
    timetable: activeTimetable,
    isLoading,
    isFetching,
    isError,
    isLive: data?.isLive || false,
    hasCookie: !!cookie,
    savedUsername: savedCreds?.username || '',
    selectedSemester,
    setSelectedSemester,
    login: handleLogin,
    saveCookieDirectly,
    logout,
    syncTimetable,
  };

  return <TimetableContext.Provider value={value}>{children}</TimetableContext.Provider>;
}

export function useTimetable() {
  const context = useContext(TimetableContext);
  if (!context) {
    throw new Error('useTimetable must be used within a TimetableProvider');
  }
  return context;
}
