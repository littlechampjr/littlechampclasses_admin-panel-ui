import type { AdminSession, SessionReport } from "./adminApi";
import { apiFetch } from "./http";
import { listQuery, type ListParams, type Paged } from "./paging";

export type LiveRow = {
  id: string;
  title: string;
  subject: string;
  teacherName: string;
  hasTeacher: boolean;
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
  profileComplete: boolean;
  joinedAt: string;
  lastActiveAt: string | null;
  programs: string[];
  courseCount: number;
  sources: string[];
};

export type CallStatus = "new" | "no_answer" | "call_back" | "interested" | "converted" | "not_interested";
export type PayStatus = "draft" | "otp_verified" | "payment_pending" | "paid" | "failed" | "cancelled" | "interested";

export type StudentDetail = {
  id: string;
  name: string;
  phone: string;
  grade: number | null;
  learningGoal: string;
  profileComplete: boolean;
  joinedAt: string;
  lastActiveAt: string | null;
  enrollments: {
    id: string;
    batchId: string;
    courseId: string;
    course: string;
    batchCode: string;
    label: string;
    status: string;
    source: string;
    since: string;
    batchStartsAt: string | null;
    batchEndsAt: string | null;
  }[];
  stats: {
    classesAttended: number;
    minutes: number;
    pollsAnswered: number;
    pollsCorrect: number;
    chatMessages: number;
    testsTaken: number;
    testAccuracyPct: number | null;
    funZoneMinutes: number;
    doubtsAsked: number;
    totalPaidRupees: number;
  };
  streak: { current: number; best: number; activeToday: boolean };
  nextClass: {
    id: string;
    title: string;
    subject: string;
    teacherName: string;
    startsAt: string;
    durationMinutes: number;
    batch: string;
  } | null;
  payments: {
    id: string;
    kind: "program" | "demo";
    course: string;
    batchCode: string;
    amountRupees: number;
    listRupees: number;
    status: string;
    coupon: string;
    orderId: string;
    paymentId: string;
    at: string;
  }[];
  bookings: {
    id: string;
    course: string;
    batchCode: string;
    grade: number;
    status: string;
    amountRupees: number;
    at: string;
    callStatus: CallStatus;
    nextFollowUpAt: string | null;
  }[];
  doubts: { id: string; subject: string; text: string; answered: boolean; askedAt: string }[];
  feedback: { id: string; rating: number; status: string; at: string }[];
};

export type StudentClass = {
  id: string;
  title: string;
  subject: string;
  teacherName: string;
  startsAt: string;
  durationMinutes: number;
  batch: string;
  phase: AdminSession["phase"];
  held: boolean;
  attended: boolean;
  minutes: number;
  rating: number | null;
  hasRecording: boolean;
};

export type StudentTest = {
  id: string;
  title: string;
  kind: string;
  subject: string;
  status: string;
  score: number | null;
  maxScore: number | null;
  accuracyPct: number | null;
  timeTakenSec: number | null;
  startedAt: string;
  submittedAt: string | null;
};

export type TimelineEvent = { at: string; type: string; title: string; detail: string };

export type LeadKind = "book_demo" | "interest";

export type LeadRow = {
  id: string;
  kind: LeadKind;
  phone: string;
  childName: string;
  grade: number | null;
  userId: string | null;
  isCustomer: boolean;
  courseId: string;
  course: string;
  batchCode: string;
  payStatus: PayStatus;
  amountRupees: number;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  createdAt: string;
  callStatus: CallStatus;
  nextFollowUpAt: string | null;
  lastContactedAt: string | null;
  lastNote: string;
  attempts: number;
};

export type LeadDetail = {
  lead: LeadRow;
  history: {
    id: string;
    at: string;
    adminEmail: string;
    previousStatus: CallStatus | null;
    callStatus: CallStatus | null;
    note: string;
    nextFollowUpAt: string | null;
  }[];
  otherLeads: LeadRow[];
  programs: string[];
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
  studentId: string | null;
  grade: number | null;
  batch: string;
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
  studentId: string | null;
};

type Ok = { ok: true };

/** Live classes, students and parent support. Every call needs the admin's token. */
export function manageApi(token: string) {
  const call = <T>(method: string, path: string, body?: unknown) =>
    apiFetch<T>(`/api/admin${path}`, { method, token, body: body === undefined ? undefined : JSON.stringify(body) });
  return {
    liveList: (params: ListParams & { from: string; to: string }) => call<Paged<LiveRow>>("GET", `/live/sessions?${listQuery(params)}`),
    live: (id: string) => call<LiveDetail>("GET", `/live/sessions/${id}`),
    liveEnd: (id: string) => call<Ok>("POST", `/live/sessions/${id}/end`),
    liveChat: (id: string, chatEnabled: boolean) => call<unknown>("PATCH", `/live/sessions/${id}/settings`, { chatEnabled }),
    liveMaterials: (id: string, body: Materials) => call<Ok>("PUT", `/live/sessions/${id}/materials`, body),
    liveDeleteMessage: (id: string, messageId: string) => call<Ok>("DELETE", `/live/sessions/${id}/messages/${messageId}`),
    liveStudent: (id: string, userId: string, action: "remove" | "allow") =>
      call<Ok>("POST", `/live/sessions/${id}/participants/${userId}/${action}`),
    leaderboard: (batchId: string, params: ListParams & { days: 7 | 30 }) =>
      call<Paged<Rank> & { totalPolls: number }>("GET", `/live/batches/${batchId}/leaderboard?${listQuery(params)}`),

    batches: () => call<{ batches: { id: string; label: string }[] }>("GET", "/support/batches"),

    students: (params: ListParams) => call<Paged<StudentRow>>("GET", `/students?${listQuery(params)}`),
    student: (id: string) => call<StudentDetail>("GET", `/students/${id}`),
    studentClasses: (id: string, params: ListParams & { when: "upcoming" | "past" }) =>
      call<Paged<StudentClass>>("GET", `/students/${id}/classes?${listQuery(params)}`),
    studentTests: (id: string, params: ListParams) => call<Paged<StudentTest>>("GET", `/students/${id}/tests?${listQuery(params)}`),
    studentTimeline: (id: string, params: ListParams) =>
      call<Paged<TimelineEvent>>("GET", `/students/${id}/timeline?${listQuery(params)}`),
    studentCreate: (body: { name: string; phone: string; grade: number }) => call<{ id: string }>("POST", "/students", body),
    studentUpdate: (id: string, body: { name: string; grade: number }) => call<Ok>("PATCH", `/students/${id}`, body),
    studentDelete: (id: string) => call<Ok>("DELETE", `/students/${id}`),
    studentAccess: (id: string, batchId: string, active: boolean) =>
      call<Ok>("PUT", `/students/${id}/enrollments`, { batchId, active }),

    doubts: (params: ListParams & { answered: "0" | "1" }) => call<Paged<DoubtRow>>("GET", `/support/doubts?${listQuery(params)}`),
    doubtAnswer: (id: string, answer: string) => call<Ok>("POST", `/support/doubts/${id}/answer`, { answer }),
    notices: (params: ListParams) => call<Paged<NoticeRow>>("GET", `/support/notices?${listQuery(params)}`),
    noticeCreate: (body: { title: string; body: string; batchId: string | null }) =>
      call<{ id: string }>("POST", "/support/notices", body),
    meetings: (params: ListParams) => call<Paged<MeetingRow>>("GET", `/support/meetings?${listQuery(params)}`),
    meetingsCreate: (body: {
      batchId: string;
      teacherName: string;
      startsAt: string;
      durationMinutes: number;
      count: number;
      meetUrl: string;
    }) => call<{ created: number }>("POST", "/support/meetings", body),
    leads: (params: ListParams) => call<Paged<LeadRow>>("GET", `/leads?${listQuery(params)}`),
    leadSummary: () =>
      call<{ total: number; newToday: number; dueToday: number; overdue: number; paidToday: number; byCallStatus: Record<CallStatus, number> }>(
        "GET",
        "/leads/summary",
      ),
    lead: (kind: LeadKind, id: string) => call<LeadDetail>("GET", `/leads/${kind}/${id}`),
    leadLog: (kind: LeadKind, id: string, body: { callStatus?: CallStatus; note?: string; nextFollowUpAt?: string | null }) =>
      call<Ok>("POST", `/leads/${kind}/${id}/activity`, body),
    supportDelete: (kind: "doubts" | "notices" | "meetings", id: string) => call<Ok>("DELETE", `/support/${kind}/${id}`),
  };
}
