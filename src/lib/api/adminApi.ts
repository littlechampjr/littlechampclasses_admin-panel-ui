import { apiFetch } from "./http";
import { listQuery, type ListParams, type Paged } from "./paging";

export async function adminLogin(body: { email: string; password: string }) {
  return apiFetch<{ token: string; admin: { id: string; email: string; role: string; permissions: string[] } }>(
    "/api/admin/auth/login",
    { method: "POST", body: JSON.stringify(body), timeoutMs: 25_000 },
  );
}

export type AdminSession = {
  id: string;
  title: string;
  subject: string;
  startsAt: string;
  durationMinutes: number;
  teacher: string | null;
  teacherName: string;
  meetUrl: string;
  phase: "upcoming" | "lobby" | "live" | "ended";
  heldInStudio: boolean;
  joined: number;
  hasRecording: boolean;
};

export type CourseRow = {
  id: string;
  title: string;
  marketingTitle: string;
  slug: string;
  status: "draft" | "published";
  isActive: boolean;
  tags: string[];
  track: string;
  thumbnailUrl: string;
  pricePaise: number;
  compareAtPricePaise: number | null;
  bookDemoEnabled: boolean;
  isDemo: boolean;
  purchaseFlowEnabled: boolean;
  updatedAt: string;
  batches: number;
  students: number;
  faculty: number;
  upcomingClasses: number;
};

export type CourseOverview = {
  batches: number;
  activeBatches: number;
  students: number;
  faculty: number;
  upcomingClasses: number;
  classesHeld: number;
  recordings: number;
  programSales: number;
  demoBookingsPaid: number;
  demoBookingsTotal: number;
  revenueRupees: number;
  nextClasses: {
    id: string;
    title: string;
    subject: string;
    teacherName: string;
    startsAt: string;
    durationMinutes: number;
    batch: string;
    phase: AdminSession["phase"];
  }[];
};

export type BatchRow = {
  id: string;
  code: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  sortOrder: number;
  students: number;
  upcomingClasses: number;
  classes: number;
};

export type BatchStudent = {
  enrollmentId: string;
  userId: string;
  name: string;
  phone: string;
  grade: number | null;
  status: string;
  source: string;
  since: string;
  classesAttended: number;
  minutes: number;
};

export type TeacherRow = {
  id: string;
  name: string;
  imageUrl: string;
  bioLine: string;
  subjectExpertise: string[];
  modalTagline: string;
  highlights: string[];
  displayOrder: number;
  isActive: boolean;
  phone: string;
  courses: { courseId: string; course: string; subject: string }[];
  upcomingClasses: number;
};

export type TestRow = {
  id: string;
  slug: string;
  title: string;
  isActive: boolean;
  recommended: boolean;
  kind: "test" | "daily";
  subject: string;
  grades: number[];
  dailyOn: string | null;
  durationMins: number;
  totalMarks: number;
  questionCount: number;
  courseIds: string[];
  submissions: number;
  avgAccuracyPct: number | null;
  updatedAt: string;
};

export type AssignmentRow = {
  id: string;
  courseId: string;
  course: string;
  batchId: string | null;
  batchCode: string;
  title: string;
  description: string;
  dueAt: string;
  attachmentUrl: string;
  isActive: boolean;
};

export type FaqRow = { id: string; question: string; answer: string; courseIds: string[]; isActive: boolean; sortOrder: number };

export type AuditRow = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorEmail: string;
  summary: string;
  ip: string;
  createdAt: string;
};

export type FeedbackRow = {
  id: string;
  userId: string | null;
  name: string;
  mobileNumber: string;
  email: string;
  rating: number;
  status: "new" | "reviewed";
  createdAt: string;
};

export type LeadSummary = {
  total: number;
  newToday: number;
  dueToday: number;
  overdue: number;
  paidToday: number;
  byCallStatus: Record<string, number>;
};

export type Overview = {
  today: string;
  liveNow: number;
  classesToday: {
    id: string;
    title: string;
    subject: string;
    teacherName: string;
    hasTeacher: boolean;
    startsAt: string;
    durationMinutes: number;
    batch: string;
    phase: AdminSession["phase"];
  }[];
  leads: LeadSummary;
  sales: Record<"today" | "last7" | "last30", { programSales: number; demoBookings: number; revenueRupees: number }>;
  students: { total: number; newToday: number; new7: number; activeEnrollments: number };
  recentLeads: {
    id: string;
    kind: "book_demo";
    phone: string;
    childName: string;
    course: string;
    grade: number;
    payStatus: string;
    amountRupees: number;
    createdAt: string;
  }[];
};

export type MaterialRow = {
  id: string;
  title: string;
  subject: string;
  teacherName: string;
  startsAt: string;
  batch: string;
  heldInStudio: boolean;
  recordingUrl: string;
  attachments: { title: string; url: string }[];
};

export type BulkPlan = {
  startDate: string;
  weekdays: number[];
  time: string;
  weeks: number;
  durationMinutes: number;
  subject: string;
  title: string;
  teacher: string | null;
};

export type SessionReport = {
  polls: number;
  attended: number;
  averageRating: number | null;
  students: {
    userId: string;
    name: string;
    attended: boolean;
    minutes: number;
    correct: number;
    rating: number | null;
  }[];
};

/** Authenticated helpers — pass Bearer token from `useAdminAuth()`. */
export const adminApi = {
  metricsSummary: (token: string) =>
    apiFetch<{
      totalUsers: number;
      paidUsers: number;
      unpaidUsers: number;
      demoEnrolledUsers: number;
      activeCourses: number;
    }>("/api/admin/metrics/summary", { token }),

  overview: (token: string) => apiFetch<Overview>("/api/admin/metrics/overview", { token }),

  enrollSeries: (token: string, from: string, to: string) =>
    apiFetch<{ points: { date: string; count: number }[] }>(
      `/api/admin/metrics/enrollments-timeseries?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      { token },
    ),

  revenueSeries: (token: string, from: string, to: string) =>
    apiFetch<{ points: { date: string; amountPaise: number; amountRupees: number }[] }>(
      `/api/admin/metrics/revenue-timeseries?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      { token },
    ),

  recentEnrollments: (token: string, cursor?: string) =>
    apiFetch<{ items: { id: string; createdAt: string; userPhone: string; courseTitle: string }[]; nextCursor: string | null }>(
      `/api/admin/activity/recent-enrollments?limit=15${cursor ? `&cursor=${cursor}` : ""}`,
      { token },
    ),

  recentPayments: (token: string, cursor?: string) =>
    apiFetch<{
      items: {
        id: string;
        createdAt: string;
        amountRupees: number;
        userPhone: string;
        courseTitle: string;
      }[];
      nextCursor: string | null;
    }>(`/api/admin/activity/recent-payments?limit=15${cursor ? `&cursor=${cursor}` : ""}`, { token }),

  auditLogs: (token: string, params: ListParams) =>
    apiFetch<Paged<AuditRow> & { entityTypes: string[] }>(`/api/admin/audit-logs?${listQuery(params)}`, { token }),

  coursesList: (token: string, params: ListParams) =>
    apiFetch<Paged<CourseRow>>(`/api/admin/courses?${listQuery(params)}`, { token }),

  courseOverview: (token: string, courseId: string) =>
    apiFetch<CourseOverview>(`/api/admin/courses/${courseId}/overview`, { token }),

  courseMaterials: (token: string, courseId: string, params: ListParams) =>
    apiFetch<Paged<MaterialRow>>(`/api/admin/courses/${courseId}/materials?${listQuery(params)}`, { token }),

  courseGet: (token: string, courseId: string) =>
    apiFetch<{ course: Record<string, unknown> }>(`/api/admin/courses/${courseId}`, { token }),

  courseCreate: (token: string, body: Record<string, unknown>) =>
    apiFetch<{ id: string }>("/api/admin/courses", { method: "POST", body: JSON.stringify(body), token }),

  coursePatch: (token: string, courseId: string, body: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/admin/courses/${courseId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  courseDelete: (token: string, courseId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/courses/${courseId}`, { method: "DELETE", token }),

  courseBulk: (token: string, body: { courseIds: string[]; action: "deactivate" | "publish" | "draft" }) =>
    apiFetch<{ ok: boolean; affected: number }>("/api/admin/courses/bulk-actions", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  validatePublish: (token: string, courseId: string) =>
    apiFetch<{ ok: boolean; errors: string[] }>(`/api/admin/courses/${courseId}/validate-publish`, {
      method: "POST",
      token,
    }),

  outlineGet: (token: string, courseId: string) =>
    apiFetch<{ outline: { subjects?: unknown[] }; updatedAt: string | null }>(
      `/api/admin/courses/${courseId}/outline`,
      { token },
    ),

  outlinePut: (token: string, courseId: string, body: { subjects: unknown[] }) =>
    apiFetch<{ ok: boolean }>(`/api/admin/courses/${courseId}/outline`, {
      method: "PUT",
      body: JSON.stringify(body),
      token,
    }),

  teachersOnCourse: (token: string, courseId: string) =>
    apiFetch<{ links: { id: string; teacherId: string; subjectLabel: string; teacher?: unknown }[] }>(
      `/api/admin/courses/${courseId}/teachers`,
      { token },
    ),

  teachersOnCoursePut: (token: string, courseId: string, links: { teacherId: string; subjectLabel: string }[]) =>
    apiFetch<{ ok: boolean }>(`/api/admin/courses/${courseId}/teachers`, {
      method: "PUT",
      body: JSON.stringify({ links }),
      token,
    }),

  couponsGet: (token: string, courseId: string) =>
    apiFetch<{ coupons: unknown[] }>(`/api/admin/courses/${courseId}/coupons`, { token }),

  couponsPut: (token: string, courseId: string, couponRows: unknown[]) =>
    apiFetch<{ ok: boolean }>(`/api/admin/courses/${courseId}/coupons`, {
      method: "PUT",
      body: JSON.stringify({ coupons: couponRows }),
      token,
    }),

  batchesList: (token: string, courseId: string, params: ListParams = { page: 1, limit: 100 }) =>
    apiFetch<Paged<BatchRow>>(`/api/admin/courses/${courseId}/batches?${listQuery(params)}`, { token }),

  batchStudents: (token: string, batchId: string, params: ListParams) =>
    apiFetch<Paged<BatchStudent> & { classesHeld: number }>(`/api/admin/batches/${batchId}/students?${listQuery(params)}`, {
      token,
    }),

  batchCreate: (token: string, courseId: string, body: Record<string, unknown>) =>
    apiFetch<{ id: string }>(`/api/admin/courses/${courseId}/batches`, {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  batchPatch: (token: string, batchId: string, body: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/admin/batches/${batchId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  batchDelete: (token: string, batchId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/batches/${batchId}`, { method: "DELETE", token }),

  sessionsList: (token: string, batchId: string, params: ListParams) =>
    apiFetch<Paged<AdminSession>>(`/api/admin/batches/${batchId}/sessions?${listQuery(params)}`, { token }),

  sessionsBulk: (token: string, batchId: string, body: BulkPlan) =>
    apiFetch<{ created: number; skipped: number }>(`/api/admin/batches/${batchId}/sessions/bulk`, {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  sessionCreate: (token: string, batchId: string, body: Record<string, unknown>) =>
    apiFetch<{ id: string }>(`/api/admin/batches/${batchId}/sessions`, {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  sessionPatch: (token: string, sessionId: string, body: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/admin/sessions/${sessionId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  sessionDelete: (token: string, sessionId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/sessions/${sessionId}`, { method: "DELETE", token }),

  teachersList: (token: string, params: ListParams) =>
    apiFetch<Paged<TeacherRow>>(`/api/admin/teachers?${listQuery(params)}`, { token }),

  teacherCreate: (token: string, body: Record<string, unknown>) =>
    apiFetch<{ id: string }>("/api/admin/teachers", { method: "POST", body: JSON.stringify(body), token }),

  teacherPatch: (token: string, id: string, body: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/admin/teachers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  teacherDelete: (token: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/teachers/${id}`, { method: "DELETE", token }),

  faqsList: (token: string, params: ListParams) => apiFetch<Paged<FaqRow>>(`/api/admin/faqs?${listQuery(params)}`, { token }),

  faqCreate: (token: string, body: Record<string, unknown>) =>
    apiFetch<{ id: string }>("/api/admin/faqs", { method: "POST", body: JSON.stringify(body), token }),

  faqPatch: (token: string, id: string, body: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/admin/faqs/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  faqDelete: (token: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/faqs/${id}`, { method: "DELETE", token }),

  /** Daily challenges (kind "daily") have their own page, so the Tests list asks for kind "test". */
  testsList: (token: string, params: ListParams) => apiFetch<Paged<TestRow>>(`/api/admin/tests?${listQuery(params)}`, { token }),

  testGet: (token: string, testId: string) =>
    apiFetch<{ test: Record<string, unknown> }>(`/api/admin/tests/${testId}`, { token }),

  testCreate: (token: string, body: Record<string, unknown>) =>
    apiFetch<{ id: string }>("/api/admin/tests", { method: "POST", body: JSON.stringify(body), token }),

  testPut: (token: string, testId: string, body: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/admin/tests/${testId}`, {
      method: "PUT",
      body: JSON.stringify(body),
      token,
    }),

  testDelete: (token: string, testId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/tests/${testId}`, { method: "DELETE", token }),

  assignmentsList: (token: string, params: ListParams) =>
    apiFetch<Paged<AssignmentRow>>(`/api/admin/assignments?${listQuery(params)}`, { token }),

  assignmentCreate: (token: string, body: Record<string, unknown>) =>
    apiFetch<{ id: string }>("/api/admin/assignments", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  assignmentPatch: (token: string, id: string, body: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/admin/assignments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  assignmentDelete: (token: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/assignments/${id}`, { method: "DELETE", token }),

  presignUpload: (token: string, body: { keySuffix: string; contentType: string }) =>
    apiFetch<{ ok: true; uploadUrl: string; publicUrl: string; headers: Record<string, string> }>(
      "/api/admin/uploads/presign",
      { method: "POST", body: JSON.stringify(body), token },
    ),

  feedbackStats: (token: string) =>
    apiFetch<{
      total: number;
      unread: number;
      latest: {
        id: string;
        name: string;
        rating: number;
        createdAt: string;
        preview: string;
      } | null;
    }>("/api/admin/feedback/stats", { token }),

  feedbackList: (token: string, params: ListParams) =>
    apiFetch<Paged<FeedbackRow>>(`/api/admin/feedback?${listQuery(params)}`, { token }),

  feedbackGet: (token: string, id: string) =>
    apiFetch<{
      feedback: {
        id: string;
        userId: string | null;
        name: string;
        mobileNumber: string;
        email: string;
        rating: number;
        status: "new" | "reviewed";
        featureSuggestions: string;
        improvementSuggestions: string;
        activitiesSuggestions: string;
        academicYearProgramSuggestions: string;
        additionalFeedback: string;
        ipAddress: string;
        userAgent: string;
        createdAt: string;
        updatedAt: string;
      };
    }>(`/api/admin/feedback/${id}`, { token }),

  feedbackPatch: (token: string, id: string, body: { status?: "new" | "reviewed" }) =>
    apiFetch<{ ok: boolean }>(`/api/admin/feedback/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  feedbackBulkStatus: (token: string, body: { ids: string[]; status: "new" | "reviewed" }) =>
    apiFetch<{ ok: boolean; affected: number }>("/api/admin/feedback/bulk-status", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  feedbackDelete: (token: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/feedback/${id}`, { method: "DELETE", token }),
};
