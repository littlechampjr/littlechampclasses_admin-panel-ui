import { ApiError, apiFetch } from "./http";

/** "bite" = Quick Bites (1–3 min vertical clips), "wonder" = Wonder of the Day. */
export type FunVideoKind = "bite" | "wonder";

export type FunVideo = {
  id: string;
  kind: FunVideoKind;
  title: string;
  subject: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationSec: number;
  /** Empty means every class. */
  grades: number[];
  isActive: boolean;
  publishAt: string;
  sortOrder: number;
  views: number;
};

export type FunVideoInput = Omit<FunVideo, "id" | "views">;

export type TestOption = { id: string; text: string };
export type TestQuestion = {
  publicId: string;
  sectionId: string;
  type: "single";
  text: string;
  options: TestOption[];
  correctOptionId: string;
  marks: number;
  negativeMarks?: number;
  explanation?: string;
};

export type DailyRow = {
  id: string;
  slug: string;
  title: string;
  isActive: boolean;
  kind: "daily";
  subject: string;
  grades: number[];
  dailyOn: string | null;
  durationMins: number;
  totalMarks: number;
  updatedAt: string;
};

/** The full test document, as the server stores it. */
export type TestDoc = {
  _id: string;
  slug: string;
  title: string;
  courseIds: string[];
  isActive: boolean;
  recommended: boolean;
  kind?: "test" | "daily";
  subject?: string;
  grades?: number[];
  dailyOn?: string | null;
  durationMins: number;
  totalMarks: number;
  attemptsCount?: number;
  generalInstructions?: string;
  testInstructions?: string;
  sections: { id: string; title: string; order?: number }[];
  questions: TestQuestion[];
};

export type TestUpsert = Omit<TestDoc, "_id">;

type Day = { ymd: string; weekdayShort: string; dateLabel: string };

export type ReportCard = {
  batch: { batchId: string; label: string };
  batches: { batchId: string; label: string }[];
  weekOffset: number;
  canGoBack: boolean;
  weekLabel: string;
  quizzes: {
    asked: number;
    answered: number;
    correct: number;
    accuracyPct: number;
    classAccuracyPct: number;
    bySubject: { subject: string; asked: number; answered: number; correct: number; accuracyPct: number }[];
  };
  learningTime: {
    totalMinutes: number;
    avgMinutesPerDay: number;
    goalMinutes: number;
    goalDays: number;
    goalPct: number;
    byDay: (Day & { minutes: number })[];
  };
  attendance: {
    held: number;
    attended: number;
    presentPct: number;
    classPresentPct: number;
    bySubject: { subject: string; held: number; attended: number; presentPct: number }[];
  };
  engagement: { chatMessages: number; handsRaised: number; cameOnStage: number };
  testsTaken: number;
  streak: {
    current: number;
    best: number;
    activeToday: boolean;
    minutesToday: number;
    minutesNeeded: number;
    week: { ymd: string; weekdayShort: string; active: boolean; isToday: boolean }[];
  };
};

type Ok = { ok: true };
type Presigned = { ok: true; uploadUrl: string; publicUrl: string; headers: Record<string, string> };

/** Fun Zone, Daily Challenge and report cards. Every call needs the admin's token. */
export function learnApi(token: string) {
  const call = <T>(method: string, path: string, body?: unknown) =>
    apiFetch<T>(`/api/admin${path}`, { method, token, body: body === undefined ? undefined : JSON.stringify(body) });
  return {
    funVideos: (kind: FunVideoKind) => call<{ videos: FunVideo[] }>("GET", `/learn/fun-videos?kind=${kind}`),
    funVideoCreate: (body: FunVideoInput) => call<{ video: FunVideo }>("POST", "/learn/fun-videos", body),
    funVideoUpdate: (id: string, body: Partial<FunVideoInput>) =>
      call<{ video: FunVideo }>("PATCH", `/learn/fun-videos/${id}`, body),
    funVideoDelete: (id: string) => call<Ok>("DELETE", `/learn/fun-videos/${id}`),

    /** Every daily challenge. The list is paged at 50 on the server, so this walks the pages. */
    dailyChallenges: async () => {
      const all: DailyRow[] = [];
      for (let page = 1; page <= 20; page++) {
        const res = await call<{ total: number; tests: DailyRow[] }>(
          "GET",
          `/tests?${new URLSearchParams({ kind: "daily", page: String(page), limit: "50" })}`,
        );
        all.push(...res.tests);
        if (all.length >= res.total || res.tests.length === 0) break;
      }
      return all;
    },
    test: (id: string) => call<{ test: TestDoc }>("GET", `/tests/${id}`),
    testCreate: (body: TestUpsert) => call<{ id: string }>("POST", "/tests", body),
    testReplace: (id: string, body: TestUpsert) => call<Ok>("PUT", `/tests/${id}`, body),
    testDelete: (id: string) => call<Ok>("DELETE", `/tests/${id}`),

    reportCard: (studentId: string, batchId: string | undefined, weekOffset: number) => {
      const q = new URLSearchParams({ weekOffset: String(weekOffset) });
      if (batchId) q.set("batchId", batchId);
      return call<ReportCard>("GET", `/learn/students/${studentId}/report-card?${q}`);
    },

    presign: (keySuffix: string, contentType: string) =>
      call<Presigned>("POST", "/uploads/presign", { keySuffix, contentType }),
  };
}

/** Thrown when the server has no file storage set up, so the form can suggest pasting a link. */
export const UPLOADS_OFF = "Uploading isn't set up on this server yet. Paste a link to the file instead.";

/**
 * Uploads a file straight to storage with a presigned link and returns its public address.
 * Uses XHR rather than fetch so large videos can report progress.
 */
export async function uploadFile(
  api: ReturnType<typeof learnApi>,
  folder: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  let signed: Presigned;
  try {
    signed = await api.presign(`${folder}/${Date.now()}-${safeName}`, file.type || "application/octet-stream");
  } catch (e) {
    if (e instanceof ApiError && e.status === 503) throw new Error(UPLOADS_OFF);
    throw e;
  }
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signed.uploadUrl);
    for (const [k, v] of Object.entries(signed.headers ?? {})) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress?.(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    xhr.send(file);
  });
  return signed.publicUrl;
}
