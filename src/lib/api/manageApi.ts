import type { AdminSession, SessionReport } from "./adminApi";
import { apiFetch } from "./http";

export type LiveRow = {
  id: string;
  title: string;
  subject: string;
  teacherName: string;
  startsAt: string;
  durationMinutes: number;
  batch: string;
  phase: AdminSession["phase"];
  joined: number;
  messages: number;
  polls: number;
  hasRecording: boolean;
};

export type Rank = { rank: number; userId: string; name: string; correct: number; attempted: number };
export type Materials = { recordingUrl: string; attachments: { title: string; url: string }[] };

export type LiveDetail = Materials & {
  id: string;
  title: string;
  subject: string;
  teacherName: string;
  startsAt: string;
  durationMinutes: number;
  phase: AdminSession["phase"];
  chatEnabled: boolean;
  messages: {
    id: string;
    userId: string;
    name: string;
    role: "teacher" | "student";
    text: string;
    at: string;
    deleted: boolean;
  }[];
  polls: { id: string; question: string; options: string[]; correctIndex: number; counts: number[] }[];
  leaderboard: Rank[];
  hands: { userId: string; name: string; status: string }[];
  removed: { userId: string; name: string }[];
  report: SessionReport;
};

export type StudentRow = {
  id: string;
  name: string;
  phone: string;
  grade: number | null;
  joinedAt: string;
  programs: string[];
};

export type StudentDetail = {
  id: string;
  name: string;
  phone: string;
  grade: number | null;
  enrollments: { id: string; batchId: string; label: string; status: string; source: string; since: string }[];
  stats: {
    classesAttended: number;
    minutes: number;
    pollsAnswered: number;
    pollsCorrect: number;
    chatMessages: number;
    testsTaken: number;
    testAccuracyPct: number | null;
  };
  payments: { id: string; course: string; amountRupees: number; coupon: string; paymentId: string; at: string }[];
};

export type DoubtRow = {
  id: string;
  subject: string;
  text: string;
  answer: string;
  answeredBy: string;
  answeredAt: string | null;
  askedAt: string;
  student: string;
  grade: number | null;
};

export type NoticeRow = { id: string; title: string; body: string; audience: string; at: string };

export type MeetingRow = {
  id: string;
  batch: string;
  teacherName: string;
  startsAt: string;
  durationMinutes: number;
  meetUrl: string;
  bookedBy: string | null;
};

type Ok = { ok: true };

/** Live classes, students and parent support. Every call needs the admin's token. */
export function manageApi(token: string) {
  const call = <T>(method: string, path: string, body?: unknown) =>
    apiFetch<T>(`/api/admin${path}`, { method, token, body: body === undefined ? undefined : JSON.stringify(body) });
  return {
    liveList: (from: string, to: string) =>
      call<{ sessions: LiveRow[] }>("GET", `/live/sessions?${new URLSearchParams({ from, to })}`),
    live: (id: string) => call<LiveDetail>("GET", `/live/sessions/${id}`),
    liveEnd: (id: string) => call<Ok>("POST", `/live/sessions/${id}/end`),
    liveChat: (id: string, chatEnabled: boolean) => call<unknown>("PATCH", `/live/sessions/${id}/settings`, { chatEnabled }),
    liveMaterials: (id: string, body: Materials) => call<Ok>("PUT", `/live/sessions/${id}/materials`, body),
    liveDeleteMessage: (id: string, messageId: string) => call<Ok>("DELETE", `/live/sessions/${id}/messages/${messageId}`),
    liveStudent: (id: string, userId: string, action: "remove" | "allow") =>
      call<Ok>("POST", `/live/sessions/${id}/participants/${userId}/${action}`),
    leaderboard: (batchId: string, days: 7 | 30) =>
      call<{ top: Rank[] }>("GET", `/live/batches/${batchId}/leaderboard?days=${days}`),

    batches: () => call<{ batches: { id: string; label: string }[] }>("GET", "/support/batches"),

    students: (page: number, search: string) =>
      call<{ total: number; students: StudentRow[] }>("GET", `/students?${new URLSearchParams({ page: String(page), search })}`),
    student: (id: string) => call<StudentDetail>("GET", `/students/${id}`),
    studentCreate: (body: { name: string; phone: string; grade: number }) => call<{ id: string }>("POST", "/students", body),
    studentUpdate: (id: string, body: { name: string; grade: number }) => call<Ok>("PATCH", `/students/${id}`, body),
    studentDelete: (id: string) => call<Ok>("DELETE", `/students/${id}`),
    studentAccess: (id: string, batchId: string, active: boolean) =>
      call<Ok>("PUT", `/students/${id}/enrollments`, { batchId, active }),

    doubts: (answered: boolean) => call<{ doubts: DoubtRow[] }>("GET", `/support/doubts${answered ? "?answered=1" : ""}`),
    doubtAnswer: (id: string, answer: string) => call<Ok>("POST", `/support/doubts/${id}/answer`, { answer }),
    notices: () => call<{ notices: NoticeRow[] }>("GET", "/support/notices"),
    noticeCreate: (body: { title: string; body: string; batchId: string | null }) =>
      call<{ id: string }>("POST", "/support/notices", body),
    meetings: () => call<{ meetings: MeetingRow[] }>("GET", "/support/meetings"),
    meetingsCreate: (body: {
      batchId: string;
      teacherName: string;
      startsAt: string;
      durationMinutes: number;
      count: number;
      meetUrl: string;
    }) => call<{ created: number }>("POST", "/support/meetings", body),
    supportDelete: (kind: "doubts" | "notices" | "meetings", id: string) => call<Ok>("DELETE", `/support/${kind}/${id}`),
  };
}
