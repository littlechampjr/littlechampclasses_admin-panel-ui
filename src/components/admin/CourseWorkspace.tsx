"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  AutoComplete,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Skeleton,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
} from "antd";
import {
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  RiseOutlined,
  TeamOutlined,
  UserOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import {
  adminApi,
  type AssignmentRow,
  type BatchRow,
  type BatchStudent,
  type MaterialRow,
  type TeacherRow,
} from "@/lib/api/adminApi";
import { SessionsPanel } from "@/components/admin/SessionsPanel";
import { CourseKind, SITE_URL, TRACKS, isPastBatch } from "@/components/admin/courseBits";
import {
  EmptyState,
  LoadError,
  PageHeader,
  Panel,
  PhaseTag,
  PhoneLink,
  StatCard,
  When,
  errorText,
  formatPhone,
  inr,
  useServerList,
} from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, IdCode, InfoGrid, ListToolbar, RowActions, SearchBox, TwoLine, actionColumn } from "@/components/admin/erp";
import { SUBJECT_SUGGESTIONS } from "@/lib/subjects";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string;
  detailDescription: string;
  track: string;
  pricePaise: number;
  compareAtPricePaise: number | null;
  isDemo: boolean;
  bookDemoEnabled: boolean;
  previewVideoUrl: string;
  thumbnailUrl: string;
  marketingTitle: string;
  status: "draft" | "published";
  tags: string[];
  isActive: boolean;
  purchaseFlowEnabled: boolean;
  scheduleStartsAt: string | null;
  scheduleEndsAt: string | null;
};

type FacultyLink = { id: string; teacherId: string; subjectLabel: string; teacher?: { name?: string; imageUrl?: string } };

type TabKey = "overview" | "details" | "faculty" | "batches" | "schedule" | "students" | "materials" | "outline" | "coupons";

export function CourseWorkspace({ courseId }: { courseId: string }) {
  const { token } = useAdminAuth();
  const { message, modal } = App.useApp();
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("overview");
  const [batchId, setBatchId] = useState<string | null>(null);

  const courseQ = useQuery({
    queryKey: ["admin", "course", courseId],
    queryFn: () => adminApi.courseGet(token!, courseId),
    enabled: Boolean(token),
  });
  const course = courseQ.data?.course as Course | undefined;

  const facultyQ = useQuery({
    queryKey: ["admin", "courseTeachers", courseId],
    queryFn: () => adminApi.teachersOnCourse(token!, courseId),
    enabled: Boolean(token),
  });
  const faculty = useMemo(
    () =>
      ((facultyQ.data?.links ?? []) as FacultyLink[]).map((l) => ({
        id: l.id,
        teacherId: l.teacherId,
        subjectLabel: l.subjectLabel,
        teacherName: l.teacher?.name ?? "",
      })),
    [facultyQ.data],
  );

  // Every batch for the pickers on the schedule, students and materials tabs.
  const allBatchesQ = useQuery({
    queryKey: ["admin", "batches", courseId, "all"],
    queryFn: () => adminApi.batchesList(token!, courseId, { page: 1, limit: 100 }),
    enabled: Boolean(token),
  });
  const allBatches = allBatchesQ.data?.items ?? [];
  // Default to the first batch that is still running, else the newest.
  const defaultBatch = allBatches.find((b) => b.isActive && !isPastBatch(b.endsAt))?.id ?? allBatches[0]?.id ?? null;
  const selectedBatch = batchId && allBatches.some((b) => b.id === batchId) ? batchId : defaultBatch;

  const validate = useMutation({
    mutationFn: () => adminApi.validatePublish(token!, courseId),
    onSuccess: (res) =>
      modal[res.ok ? "success" : "warning"]({
        title: res.ok ? "Ready to publish" : "Fix these before publishing",
        content: res.errors?.length ? (
          <ul className="list-disc pl-5">
            {res.errors.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        ) : (
          "Everything families need is filled in."
        ),
      }),
    onError: (e) => void message.error(errorText(e)),
  });

  const remove = useMutation({
    mutationFn: () => adminApi.courseDelete(token!, courseId),
    onSuccess: () => {
      void message.success("Course deleted");
      router.push("/courses");
    },
    onError: (e) => void message.error(errorText(e)),
  });

  const openBatch = (id: string, to: TabKey) => {
    setBatchId(id);
    setTab(to);
  };

  const batchPicker = (
    <Select
      className="!min-w-64"
      value={selectedBatch ?? undefined}
      onChange={setBatchId}
      loading={allBatchesQ.isLoading}
      placeholder="Choose a batch"
      options={allBatches.map((b) => ({
        value: b.id,
        label: `${b.code} · ${dayjs(b.startsAt).format("D MMM")} – ${dayjs(b.endsAt).format("D MMM YYYY")}${isPastBatch(b.endsAt) ? " (past)" : !b.isActive ? " (off)" : ""}`,
      }))}
    />
  );
  const needBatch = (
    <EmptyState
      title="This course has no batches yet"
      hint="Classes belong to a batch. Create one first, then plan its timetable."
      action={
        <Button type="primary" onClick={() => setTab("batches")}>
          Go to batches
        </Button>
      }
    />
  );

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Courses", href: "/courses" }, { label: course?.title ?? "Course" }]}
        title={courseQ.isLoading ? <Skeleton.Input active /> : (course?.title ?? "Course")}
        hint={course ? (course.marketingTitle && course.marketingTitle !== course.title ? course.marketingTitle : "Course workspace — details, faculty, batches, timetable, students and materials") : undefined}
        extra={
          course ? (
            <div className="mt-2">
              <CourseKind c={course} />
            </div>
          ) : null
        }
      >
        {course ? (
          <a href={`${SITE_URL}/courses/${course.slug}`} target="_blank" rel="noreferrer">
            <Button icon={<ExportOutlined />}>View on website</Button>
          </a>
        ) : null}
        <Button icon={<CheckCircleOutlined />} onClick={() => validate.mutate()} loading={validate.isPending}>
          Check before publishing
        </Button>
        <Button
          danger
          icon={<DeleteOutlined />}
          onClick={() =>
            modal.confirm({
              title: `Delete "${course?.title ?? "this course"}"?`,
              content: "Families will no longer see it. Paid programs and bookings stay in their records.",
              okText: "Delete",
              okButtonProps: { danger: true },
              onOk: () => remove.mutateAsync(),
            })
          }
        >
          Delete
        </Button>
      </PageHeader>
      <LoadError error={courseQ.error} />
      {course ? (
        <InfoGrid
          items={[
            { label: "Type", value: course.bookDemoEnabled ? "Demo class" : "Paid program" },
            {
              label: "Price",
              value: (
                <span>
                  {inr(course.pricePaise / 100)}
                  {course.compareAtPricePaise ? <span className="ml-2 text-sm font-normal text-slate-400 line-through">{inr(course.compareAtPricePaise / 100)}</span> : null}
                </span>
              ),
            },
            {
              label: "Status",
              value: (
                <span className="inline-flex flex-wrap gap-1.5">
                  {course.status === "published" ? <Badge tone="green" dot>Published</Badge> : <Badge>Draft</Badge>}
                  {course.isActive ? null : <Badge tone="red">Hidden</Badge>}
                </span>
              ),
            },
            { label: "Track", value: TRACKS.find((t) => t.value === course.track)?.label ?? course.track },
            { label: "Web address", value: <IdCode>/courses/{course.slug}</IdCode>, span: 2 },
            { label: "Faculty", value: faculty.length ? faculty.map((f) => `${f.subjectLabel}: ${f.teacherName || "–"}`).join(" · ") : <span className="text-amber-600">No teachers yet</span>, span: 2 },
            {
              label: "Batches",
              value: allBatches.length ? (
                <span className="inline-flex flex-wrap gap-1.5">
                  {allBatches.slice(0, 6).map((b) => (
                    <IdCode key={b.id}>{b.code}</IdCode>
                  ))}
                  {allBatches.length > 6 ? <span className="text-sm text-slate-400">+{allBatches.length - 6}</span> : null}
                </span>
              ) : (
                <span className="text-amber-600">None yet</span>
              ),
              span: 2,
            },
            { label: "Checkout", value: course.bookDemoEnabled ? "Book a demo" : course.purchaseFlowEnabled ? "Program checkout on" : "Checkout off" },
            { label: "Tags", value: course.tags.length ? course.tags.join(", ") : "–" },
          ]}
        />
      ) : null}

      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as TabKey)}
        destroyOnHidden
        items={[
          { key: "overview", label: "Overview", children: <OverviewTab courseId={courseId} course={course} onTab={setTab} /> },
          { key: "details", label: "Details & price", children: course ? <DetailsTab course={course} /> : <Skeleton active /> },
          { key: "faculty", label: `Faculty${faculty.length ? ` (${faculty.length})` : ""}`, children: <FacultyTab courseId={courseId} links={faculty} loading={facultyQ.isLoading} /> },
          { key: "batches", label: "Batches", children: <BatchesTab courseId={courseId} onOpen={openBatch} /> },
          {
            key: "schedule",
            label: "Schedule",
            children: (
              <Panel
                title="Timetable"
                extra={batchPicker}
                bodyClassName="p-0"
              >
                <HowLearnersSeeIt compact />
                {selectedBatch ? <SessionsPanel key={selectedBatch} batchId={selectedBatch} faculty={faculty} /> : allBatchesQ.isLoading ? <Skeleton active className="p-5" /> : needBatch}
              </Panel>
            ),
          },
          {
            key: "students",
            label: "Students",
            children: (
              <Panel title="Students in batch" extra={batchPicker} bodyClassName="p-0">
                {selectedBatch ? <BatchStudents key={selectedBatch} batchId={selectedBatch} /> : allBatchesQ.isLoading ? <Skeleton active className="p-5" /> : needBatch}
              </Panel>
            ),
          },
          { key: "materials", label: "Materials", children: <MaterialsTab courseId={courseId} batches={allBatches} /> },
          { key: "outline", label: "Study outline", children: <OutlineTab courseId={courseId} /> },
          { key: "coupons", label: "Coupons", children: <CouponsTab courseId={courseId} /> },
        ]}
      />
    </div>
  );
}

/** How a scheduled class reaches a child. Shown wherever classes are planned. */
function HowLearnersSeeIt({ compact = false }: { compact?: boolean }) {
  const steps = (
    <ol className="m-0 list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-slate-600">
      <li>
        A child who joins a <b>batch</b> (by booking a demo, buying the program, or being given access here) sees every class of that batch under{" "}
        <b>Live classes</b> in the app and on the website dashboard, at the date and time you set (India time).
      </li>
      <li>
        The <b>Join</b> button opens 10 minutes before the start. The teacher starts the class from <b>littlechampjunior.com/teach</b>, signing in with
        the mobile number saved on their teacher profile.
      </li>
      <li>After the class, its recording and files show under Class videos for the same children, and attendance appears here and on each student’s page.</li>
    </ol>
  );
  if (compact)
    return (
      <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
        <details>
          <summary className="cursor-pointer text-[13px] font-medium text-slate-700">How these classes appear to children on the website and app</summary>
          <div className="mt-2">{steps}</div>
        </details>
      </div>
    );
  return steps;
}

function OverviewTab({ courseId, course, onTab }: { courseId: string; course?: Course; onTab: (t: TabKey) => void }) {
  const { token } = useAdminAuth();
  const q = useQuery({ queryKey: ["admin", "course", courseId, "overview"], queryFn: () => adminApi.courseOverview(token!, courseId), enabled: Boolean(token) });
  const o = q.data;
  const loading = q.isLoading;
  return (
    <div className="space-y-5">
      <LoadError error={q.error} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" value={o?.students ?? 0} hint="With an active place in a batch" icon={<UserOutlined />} tone="blue" loading={loading} />
        <StatCard
          label="Batches"
          value={o ? `${o.activeBatches} / ${o.batches}` : 0}
          hint="Open / all"
          icon={<TeamOutlined />}
          tone="violet"
          loading={loading}
        />
        <StatCard
          label="Classes"
          value={o?.upcomingClasses ?? 0}
          hint={o ? `upcoming · ${o.classesHeld} held · ${o.recordings} recorded` : undefined}
          icon={<CalendarOutlined />}
          tone="orange"
          loading={loading}
        />
        <StatCard
          label="Revenue"
          value={inr(o?.revenueRupees ?? 0)}
          hint={o ? `${o.programSales} program sales · ${o.demoBookingsPaid} paid demos of ${o.demoBookingsTotal} bookings` : undefined}
          icon={<RiseOutlined />}
          tone="green"
          loading={loading}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Next classes"
          extra={
            <Button size="small" type="link" onClick={() => onTab("schedule")}>
              Open timetable
            </Button>
          }
          bodyClassName="p-0"
        >
          {loading ? (
            <Skeleton active className="p-5" />
          ) : o?.nextClasses.length ? (
            <ul className="m-0 list-none divide-y divide-slate-100 p-0">
              {o.nextClasses.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-24 shrink-0 text-xs text-slate-500">
                    <div className="font-semibold text-slate-800">{dayjs(c.startsAt).format("ddd D MMM")}</div>
                    {dayjs(c.startsAt).format("h:mm A")}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/live/${c.id}`} className="font-medium text-slate-800">
                      {c.title}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {c.subject} · {c.teacherName || <span className="text-amber-600">no teacher</span>} · {c.batch}
                    </div>
                  </div>
                  <PhaseTag phase={c.phase} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No classes planned"
              hint="Plan a timetable so enrolled children see their classes."
              action={
                <Button type="primary" onClick={() => onTab("schedule")}>
                  Plan classes
                </Button>
              }
            />
          )}
        </Panel>

        <div className="space-y-5">
          <Panel title="How children see this course">
            <HowLearnersSeeIt />
          </Panel>
          {course ? (
            <Panel title={course.bookDemoEnabled ? "This is a demo class" : "This is a paid program"}>
              <div className="space-y-2 text-[13px] leading-relaxed text-slate-600">
                {course.bookDemoEnabled ? (
                  <>
                    <p className="m-0">
                      Families book it from <b>Book a demo</b> on the website and app for <b>{inr(course.pricePaise / 100)}</b>, choosing one of the open batches. Each
                      booking appears in <Link href="/leads">Leads</Link> for a call, and the child is added to that batch straight after paying.
                    </p>
                    <p className="m-0">To offer a demo in a subject, plan that subject’s classes in the batches here; children in the batch see them all.</p>
                  </>
                ) : (
                  <p className="m-0">
                    Families buy it for <b>{inr(course.pricePaise / 100)}</b>
                    {course.purchaseFlowEnabled ? " through the program checkout" : " once the checkout is set up"}, and pick a batch. You can also give a child
                    access from their student page.
                  </p>
                )}
                <p className="m-0 text-xs text-slate-500">Only batches whose end date is today or later are offered for booking or purchase.</p>
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type DetailsValues = {
  title: string;
  marketingTitle?: string;
  slug: string;
  description: string;
  detailDescription: string;
  track: string;
  kind: "demo" | "paid";
  priceRupees: number;
  compareAtRupees?: number | null;
  status: "draft" | "published";
  isActive: boolean;
  tags?: string;
  thumbnailUrl?: string;
  previewVideoUrl?: string;
  scheduleStartsAt?: Dayjs | null;
  scheduleEndsAt?: Dayjs | null;
};

function DetailsTab({ course }: { course: Course }) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<DetailsValues>();
  useEffect(() => {
    form.setFieldsValue({
      title: course.title,
      marketingTitle: course.marketingTitle,
      slug: course.slug,
      description: course.description,
      detailDescription: course.detailDescription,
      track: course.track,
      kind: course.bookDemoEnabled ? "demo" : "paid",
      priceRupees: course.pricePaise / 100,
      compareAtRupees: course.compareAtPricePaise == null ? null : course.compareAtPricePaise / 100,
      status: course.status,
      isActive: course.isActive,
      tags: course.tags.join(", "),
      thumbnailUrl: course.thumbnailUrl,
      previewVideoUrl: course.previewVideoUrl,
      scheduleStartsAt: course.scheduleStartsAt ? dayjs(course.scheduleStartsAt) : null,
      scheduleEndsAt: course.scheduleEndsAt ? dayjs(course.scheduleEndsAt) : null,
    });
  }, [course, form]);
  const save = useMutation({
    mutationFn: (v: DetailsValues) =>
      adminApi.coursePatch(token!, course.id, {
        title: v.title.trim(),
        marketingTitle: v.marketingTitle?.trim() ?? "",
        slug: v.slug.trim(),
        description: v.description.trim(),
        detailDescription: v.detailDescription.trim(),
        track: v.track,
        bookDemoEnabled: v.kind === "demo",
        isDemo: v.kind === "demo",
        pricePaise: Math.round(v.priceRupees * 100),
        compareAtPricePaise: v.compareAtRupees == null ? null : Math.round(v.compareAtRupees * 100),
        status: v.status,
        isActive: v.isActive,
        tags: (v.tags ?? "").split(",").map((s) => s.trim()).filter(Boolean),
        thumbnailUrl: v.thumbnailUrl?.trim() ?? "",
        previewVideoUrl: v.previewVideoUrl?.trim() ?? "",
        scheduleStartsAt: v.scheduleStartsAt ? v.scheduleStartsAt.toISOString() : null,
        scheduleEndsAt: v.scheduleEndsAt ? v.scheduleEndsAt.toISOString() : null,
      }),
    onSuccess: () => {
      void message.success("Course saved");
      void qc.invalidateQueries({ queryKey: ["admin", "course", course.id] });
      void qc.invalidateQueries({ queryKey: ["admin", "courses"] });
    },
    onError: (e) => void message.error(errorText(e)),
  });
  const kind = Form.useWatch("kind", form);
  return (
    <Panel>
      <Form<DetailsValues> form={form} layout="vertical" onFinish={(v) => save.mutate(v)} className="max-w-4xl">
        <Form.Item name="kind" label="Type of course">
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            options={[
              { value: "demo", label: "Demo class (booked from “Book a demo”)" },
              { value: "paid", label: "Paid program" },
            ]}
          />
        </Form.Item>
        <div className="grid gap-x-4 md:grid-cols-2">
          <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true }]}>
            <Input maxLength={400} />
          </Form.Item>
          <Form.Item name="marketingTitle" label="Title on the website (optional)">
            <Input maxLength={400} />
          </Form.Item>
          <Form.Item name="slug" label="Web address" extra={`${SITE_URL.replace(/^https?:\/\//, "")}/courses/…`} rules={[{ required: true, pattern: /^[a-z0-9-]+$/, message: "Lowercase letters, numbers and dashes" }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="track" label="Track" rules={[{ required: true }]}>
            <Select options={TRACKS} />
          </Form.Item>
        </div>
        <Form.Item name="description" label="Short description" rules={[{ required: true, whitespace: true }]}>
          <Input.TextArea rows={2} showCount maxLength={600} />
        </Form.Item>
        <Form.Item name="detailDescription" label="Detailed description (course page)" rules={[{ required: true, whitespace: true, message: "Add a detailed description for the course page" }]}>
          <Input.TextArea rows={5} />
        </Form.Item>
        <div className="grid gap-x-4 md:grid-cols-4">
          <Form.Item name="priceRupees" label={kind === "demo" ? "Demo price" : "Price"} rules={[{ required: true }]}>
            <InputNumber min={0} prefix="₹" className="!w-full" />
          </Form.Item>
          <Form.Item name="compareAtRupees" label="Was (struck out)">
            <InputNumber min={0} prefix="₹" className="!w-full" />
          </Form.Item>
          <Form.Item name="status" label="Status">
            <Select
              options={[
                { value: "draft", label: "Draft" },
                { value: "published", label: "Published" },
              ]}
            />
          </Form.Item>
          <Form.Item name="isActive" label="Shown to families" valuePropName="checked">
            <Switch />
          </Form.Item>
        </div>
        <div className="grid gap-x-4 md:grid-cols-2">
          <Form.Item name="thumbnailUrl" label="Picture link" rules={[{ type: "url", message: "Enter a full link" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="previewVideoUrl" label="Preview video link" rules={[{ type: "url", message: "Enter a full link" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="tags" label="Tags (comma separated)">
            <Input />
          </Form.Item>
          <div className="grid grid-cols-2 gap-x-4">
            <Form.Item name="scheduleStartsAt" label="Runs from">
              <DatePicker className="!w-full" format="D MMM YYYY" />
            </Form.Item>
            <Form.Item name="scheduleEndsAt" label="Until">
              <DatePicker className="!w-full" format="D MMM YYYY" />
            </Form.Item>
          </div>
        </div>
        <Button type="primary" htmlType="submit" loading={save.isPending} size="large">
          Save course
        </Button>
      </Form>
    </Panel>
  );
}

type FacultyRow = { id: string; teacherId: string; subjectLabel: string; teacherName: string };

function FacultyTab({ courseId, links, loading }: { courseId: string; links: FacultyRow[]; loading: boolean }) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [form] = Form.useForm<{ teacherId: string; subjectLabel: string }>();
  const pool = useQuery({
    queryKey: ["admin", "teachers", "picker"],
    queryFn: () => adminApi.teachersList(token!, { page: 1, limit: 100, active: true }),
    enabled: Boolean(token),
  });
  const byId = new Map<string, TeacherRow>((pool.data?.items ?? []).map((t) => [t.id, t]));
  const replace = useMutation({
    mutationFn: (next: { teacherId: string; subjectLabel: string }[]) => adminApi.teachersOnCoursePut(token!, courseId, next),
    onSuccess: () => {
      void message.success("Faculty updated");
      setAdding(false);
      form.resetFields();
      void qc.invalidateQueries({ queryKey: ["admin", "courseTeachers", courseId] });
    },
    onError: (e) => void message.error(errorText(e)),
  });
  const plain = links.map((l) => ({ teacherId: l.teacherId, subjectLabel: l.subjectLabel }));
  return (
    <Panel
      title="Who teaches what"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>
          Add teacher
        </Button>
      }
      bodyClassName="p-0"
    >
      <div className="border-b border-slate-100 px-5 py-3 text-[13px] text-slate-500">
        Families see these teachers and subjects on the course page. When you add a class and pick a subject, its teacher here is suggested first.
      </div>
      <DataTable<FacultyRow>
        rowKey="id"
        loading={loading}
        dataSource={links}
        locale={{ emptyText: <EmptyState title="No teachers on this course" hint="Add who teaches each subject." /> }}
        columns={[
          { title: "Subject", dataIndex: "subjectLabel", render: (v: string) => <Badge tone="orange">{v}</Badge> },
          {
            title: "Teacher",
            key: "t",
            render: (_, r) => {
              const t = byId.get(r.teacherId);
              return (
                <div>
                  <div className="font-medium text-slate-800">{r.teacherName || t?.name || "Removed teacher"}</div>
                  {t?.bioLine ? <div className="text-xs text-slate-500">{t.bioLine}</div> : null}
                </div>
              );
            },
          },
          {
            title: "Can start classes",
            key: "p",
            width: 220,
            render: (_, r) => {
              const t = byId.get(r.teacherId);
              if (!t) return <span className="text-slate-400">–</span>;
              return t.phone ? (
                <span>
                  <CheckCircleOutlined className="text-emerald-500" /> <PhoneLink phone={t.phone} />
                </span>
              ) : (
                <Tooltip title="Add a mobile number on the Teachers page so they can sign in at /teach">
                  <span>
                    <Badge tone="amber">No mobile number</Badge>
                  </span>
                </Tooltip>
              );
            },
          },
          { title: "Upcoming classes", key: "u", width: 150, align: "right", render: (_, r) => byId.get(r.teacherId)?.upcomingClasses ?? "–" },
          actionColumn<FacultyRow>((r) => (
            <RowActions
              actions={[
                { key: "teacher", label: "Open teachers", icon: <UserOutlined />, href: "/teachers" },
                {
                  key: "remove",
                  label: "Remove from course",
                  icon: <DeleteOutlined />,
                  danger: true,
                  divider: true,
                  confirm: {
                    title: `Remove ${r.teacherName || "this teacher"} from ${r.subjectLabel}?`,
                    content: "Classes already planned keep their teacher.",
                    okText: "Remove",
                  },
                  onClick: () => replace.mutateAsync(links.filter((l) => l.id !== r.id).map((l) => ({ teacherId: l.teacherId, subjectLabel: l.subjectLabel }))),
                },
              ]}
            />
          )),
        ]}
      />
      <Modal title="Add a teacher to this course" open={adding} onCancel={() => setAdding(false)} onOk={() => form.submit()} confirmLoading={replace.isPending} okText="Add">
        <Form form={form} layout="vertical" onFinish={(v) => replace.mutate([...plain, { teacherId: v.teacherId, subjectLabel: v.subjectLabel.trim() }])}>
          <Form.Item name="subjectLabel" label="Subject" rules={[{ required: true, whitespace: true }]}>
            <AutoComplete options={SUBJECT_SUGGESTIONS} filterOption={(input, o) => String(o?.value ?? "").toLowerCase().includes(input.toLowerCase())}>
              <Input maxLength={120} placeholder="Maths" />
            </AutoComplete>
          </Form.Item>
          <Form.Item name="teacherId" label="Teacher" rules={[{ required: true }]} extra={<Link href="/teachers">Add a new teacher</Link>}>
            <Select
              showSearch
              optionFilterProp="label"
              loading={pool.isLoading}
              options={(pool.data?.items ?? []).map((t) => ({
                value: t.id,
                label: `${t.name}${t.subjectExpertise.length ? ` · ${t.subjectExpertise.join(", ")}` : ""}`,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Panel>
  );
}

type BatchValues = { code: string; range: [Dayjs, Dayjs]; isActive: boolean };

function BatchesTab({ courseId, onOpen }: { courseId: string; onOpen: (id: string, tab: TabKey) => void }) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<BatchRow | "new" | null>(null);
  const list = useServerList<BatchRow, { active?: boolean }>(["admin", "batches", courseId, "list"], (p) => adminApi.batchesList(token!, courseId, p));
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin", "batches", courseId] });
  const save = useMutation<unknown, unknown, BatchValues>({
    mutationFn: (v) => {
      const body = {
        code: v.code.trim().toUpperCase(),
        startsAt: v.range[0].startOf("day").toISOString(),
        endsAt: v.range[1].endOf("day").toISOString(),
        isActive: v.isActive,
      };
      return editing && editing !== "new" ? adminApi.batchPatch(token!, editing.id, body) : adminApi.batchCreate(token!, courseId, body);
    },
    onSuccess: () => {
      void message.success(editing === "new" ? "Batch created" : "Batch saved");
      setEditing(null);
      refresh();
    },
    onError: (e) => void message.error(errorText(e)),
  });
  return (
    <Panel bodyClassName="p-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 px-4 pt-3">
        {(["all", "on", "off"] as const).map((k) => {
          const on = (list.filters.active === undefined ? "all" : list.filters.active ? "on" : "off") === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => list.setFilter("active", k === "all" ? undefined : k === "on")}
              className={`mb-3 h-8 rounded-full border px-3.5 text-[13px] font-medium transition ${
                on ? "border-orange-500 bg-orange-50 text-orange-600" : "border-slate-200 bg-white text-slate-600 hover:border-orange-300"
              }`}
            >
              {k === "all" ? "All" : k === "on" ? "Open" : "Turned off"}
            </button>
          );
        })}
      </div>
      <ListToolbar
        right={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
            New batch
          </Button>
        }
      >
        <SearchBox placeholder="Search batch code…" value={list.search} onChange={list.setSearch} />
      </ListToolbar>
      <div className="border-b border-slate-100 px-5 py-2.5 text-[13px] text-slate-500">
        Families can book or buy only batches that are turned on and end today or later. Past batches stay here so enrolled children keep their classes.
      </div>
      <DataTable<BatchRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pager={list.pagination}
        scroll={{ x: 900 }}
        locale={{ emptyText: <EmptyState title="No batches" hint="A batch is a group of children who take the same timetable, e.g. “A · Mon/Wed/Fri 5 PM”." /> }}
        columns={[
          {
            title: "Batch",
            dataIndex: "code",
            render: (v: string, r) => (
              <Space size={8}>
                <IdCode>{v}</IdCode>
                {isPastBatch(r.endsAt) ? (
                  <Tooltip title="Ended — no longer offered for booking">
                    <span>
                      <Badge>Past</Badge>
                    </span>
                  </Tooltip>
                ) : r.isActive ? (
                  dayjs(r.startsAt).isAfter(dayjs()) ? <Badge tone="blue">Starts soon</Badge> : <Badge tone="green" dot>Running</Badge>
                ) : (
                  <Badge tone="red">Turned off</Badge>
                )}
              </Space>
            ),
          },
          {
            title: "Dates",
            key: "d",
            render: (_, r) => `${dayjs(r.startsAt).format("D MMM")} – ${dayjs(r.endsAt).format("D MMM YYYY")}`,
          },
          { title: "Students", dataIndex: "students", width: 110, align: "right" },
          { title: "Upcoming", dataIndex: "upcomingClasses", width: 120, align: "right" },
          { title: "Classes", dataIndex: "classes", width: 110, align: "right" },
          actionColumn<BatchRow>((r) => (
            <RowActions
              actions={[
                { key: "timetable", label: "Timetable", icon: <CalendarOutlined />, onClick: () => onOpen(r.id, "schedule") },
                { key: "students", label: "Students", icon: <UserOutlined />, onClick: () => onOpen(r.id, "students") },
                { key: "edit", label: "Edit", icon: <EditOutlined />, onClick: () => setEditing(r) },
                {
                  key: "delete",
                  label: "Delete",
                  icon: <DeleteOutlined />,
                  danger: true,
                  divider: true,
                  confirm: {
                    title: `Delete batch ${r.code}?`,
                    content: r.students
                      ? `${r.students} children are in this batch. Deleting it also deletes its ${r.classes} classes, and they will lose them. Turn the batch off instead to stop new bookings.`
                      : `Its ${r.classes} classes are deleted too.`,
                    okText: "Delete",
                  },
                  onClick: () =>
                    adminApi.batchDelete(token!, r.id).then(
                      () => {
                        void message.success("Batch deleted");
                        refresh();
                      },
                      (e: unknown) => void message.error(errorText(e)),
                    ),
                },
              ]}
            />
          )),
        ]}
      />
      {editing ? (
        <Modal open title={editing === "new" ? "New batch" : `Edit batch ${editing.code}`} onCancel={() => setEditing(null)} footer={null} destroyOnHidden>
          <Form<BatchValues>
            layout="vertical"
            initialValues={
              editing === "new"
                ? { isActive: true }
                : { code: editing.code, range: [dayjs(editing.startsAt), dayjs(editing.endsAt)], isActive: editing.isActive }
            }
            onFinish={(v) => save.mutate(v)}
          >
            <Form.Item name="code" label="Code" extra="Short and clear, e.g. A, EVE-5PM, JAN27" rules={[{ required: true, whitespace: true, max: 32 }]}>
              <Input maxLength={32} />
            </Form.Item>
            <Form.Item name="range" label="Runs" rules={[{ required: true }]}>
              <DatePicker.RangePicker className="!w-full" format="D MMM YYYY" />
            </Form.Item>
            <Form.Item name="isActive" label="Open for bookings" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={save.isPending} block>
              {editing === "new" ? "Create batch" : "Save"}
            </Button>
          </Form>
        </Modal>
      ) : null}
    </Panel>
  );
}

function BatchStudents({ batchId }: { batchId: string }) {
  const { token } = useAdminAuth();
  const list = useServerList<BatchStudent, { status: string }>(["admin", "batchStudents", batchId], (p) => adminApi.batchStudents(token!, batchId, p), {
    initialFilters: { status: "active" },
  });
  const held = (list.query.data as { classesHeld?: number } | undefined)?.classesHeld ?? 0;
  return (
    <>
      <ListToolbar
        right={
          <ExportButtons
            rows={list.items}
            fileName="batch-students"
            title="Students in batch"
            columns={[
              { title: "Child", value: (r) => r.name },
              { title: "Phone", value: (r) => r.phone },
              { title: "Class", value: (r) => r.grade },
              { title: "Joined through", value: (r) => r.source },
              { title: "Since", value: (r) => r.since },
              { title: "Attended", value: (r) => r.classesAttended },
              { title: "Minutes", value: (r) => r.minutes },
              { title: "Status", value: (r) => r.status },
            ]}
          />
        }
      >
        <SearchBox placeholder="Search name or phone…" value={list.search} onChange={list.setSearch} />
        <Select
          className="!w-36"
          value={list.filters.status}
          onChange={(v) => list.setFilter("status", String(v))}
          options={[
            { value: "active", label: "Active" },
            { value: "cancelled", label: "Stopped" },
            { value: "all", label: "All" },
          ]}
        />
        <span className="text-xs text-slate-500">{held} classes held so far</span>
      </ListToolbar>
      <DataTable<BatchStudent>
        rowKey="enrollmentId"
        loading={list.loading}
        dataSource={list.items}
        pager={list.pagination}
        scroll={{ x: 800 }}
        locale={{ emptyText: <EmptyState title="No children in this batch" hint="Children join by booking, buying, or being given access from their student page." /> }}
        columns={[
          {
            title: "Child",
            dataIndex: "name",
            render: (v: string, r) => <TwoLine title={v || "No name yet"} sub={r.phone ? formatPhone(r.phone) : undefined} href={`/students/${r.userId}`} />,
          },
          { title: "Class", dataIndex: "grade", width: 80, render: (v: number | null) => (v ? `Class ${v}` : "–") },
          { title: "Joined through", dataIndex: "source", render: (v: string) => <Badge tone="blue">{v.replace(/_/g, " ")}</Badge> },
          { title: "Since", dataIndex: "since", render: (v: string) => <When at={v} withTime={false} /> },
          {
            title: "Attended",
            key: "att",
            align: "right",
            render: (_, r) => (
              <span className="tabular-nums">
                {r.classesAttended}
                {held ? <span className="text-slate-400"> / {held}</span> : null}
              </span>
            ),
          },
          { title: "Minutes", dataIndex: "minutes", align: "right", width: 90 },
          { title: "Status", dataIndex: "status", width: 100, render: (v: string) => (v === "active" ? <Badge tone="green">Active</Badge> : <Badge>Stopped</Badge>) },
        ]}
      />
    </>
  );
}

function MaterialsTab({ courseId, batches }: { courseId: string; batches: BatchRow[] }) {
  const { token } = useAdminAuth();
  const list = useServerList<MaterialRow, { has: "any" | "recording" | "files" | ""; batchId?: string }>(
    ["admin", "materials", courseId],
    (p) => adminApi.courseMaterials(token!, courseId, p),
    { initialFilters: { has: "" } },
  );
  const homework = useServerList<AssignmentRow, { courseId: string }>(["admin", "assignments", "course", courseId], (p) => adminApi.assignmentsList(token!, p), {
    initialFilters: { courseId },
    pageSize: 5,
  });
  return (
    <div className="space-y-5">
      <Panel title="Class recordings and files" bodyClassName="p-0">
        <ListToolbar>
          <SearchBox placeholder="Search topic, subject or teacher…" value={list.search} onChange={list.setSearch} />
          <Select
            allowClear
            placeholder="All batches"
            className="!w-48"
            value={list.filters.batchId}
            onChange={(v) => list.setFilter("batchId", v)}
            options={batches.map((b) => ({ value: b.id, label: b.code }))}
          />
          <Select
            className="!w-44"
            value={list.filters.has}
            onChange={(v) => list.setFilter("has", v as "any" | "recording" | "files" | "")}
            options={[
              { value: "", label: "All past classes" },
              { value: "recording", label: "With recording" },
              { value: "files", label: "With files" },
              { value: "any", label: "With either" },
            ]}
          />
        </ListToolbar>
        <div className="border-b border-slate-100 px-5 py-2.5 text-[13px] text-slate-500">
          Add a recording or files from a class’s page. Children in that batch then find them under Class videos in the app and on the website.
        </div>
        <DataTable<MaterialRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pager={list.pagination}
          scroll={{ x: 900 }}
          locale={{ emptyText: <EmptyState title="Nothing here yet" hint="Classes appear here once they have taken place." /> }}
          columns={[
            { title: "When", dataIndex: "startsAt", width: 170, render: (v: string) => <When at={v} /> },
            {
              title: "Class",
              key: "c",
              render: (_, r) => <TwoLine title={r.title} sub={`${r.subject} · ${r.teacherName || "no teacher"} · ${r.batch}`} href={`/live/${r.id}`} />,
            },
            {
              title: "Recording",
              dataIndex: "recordingUrl",
              width: 140,
              render: (v: string, r) =>
                v ? (
                  <a href={v} target="_blank" rel="noreferrer">
                    <PlayCircleOutlined /> Watch
                  </a>
                ) : (
                  <Link href={`/live/${r.id}`} className="text-slate-400">
                    Add
                  </Link>
                ),
            },
            {
              title: "Files",
              dataIndex: "attachments",
              render: (v: MaterialRow["attachments"]) =>
                v.length ? (
                  <Space size={[4, 4]} wrap>
                    {v.map((a) => (
                      <a key={a.url} href={a.url} target="_blank" rel="noreferrer">
                        <Tag icon={<BookOutlined />}>{a.title || "File"}</Tag>
                      </a>
                    ))}
                  </Space>
                ) : (
                  <span className="text-slate-400">–</span>
                ),
            },
            {
              title: "Held in app",
              dataIndex: "heldInStudio",
              width: 110,
              render: (v: boolean) => (v ? <Badge tone="green"><VideoCameraOutlined /> Yes</Badge> : <Badge>No</Badge>),
            },
          ]}
        />
      </Panel>
      <Panel
        title="Homework"
        extra={
          <Link href="/homework">
            <Button size="small">Manage homework</Button>
          </Link>
        }
        bodyClassName="p-0"
      >
        <DataTable<AssignmentRow>
          rowKey="id"
          loading={homework.loading}
          dataSource={homework.items}
          pager={homework.pagination}
          locale={{ emptyText: <EmptyState title="No homework for this course" /> }}
          columns={[
            { title: "Homework", dataIndex: "title", render: (v: string) => <span className="font-medium">{v}</span> },
            { title: "Batch", dataIndex: "batchCode", render: (v: string) => (v ? <IdCode>{v}</IdCode> : "All batches") },
            { title: "Due", dataIndex: "dueAt", render: (v: string) => <When at={v} /> },
            {
              title: "File",
              dataIndex: "attachmentUrl",
              render: (v: string) =>
                v ? (
                  <a href={v} target="_blank" rel="noreferrer">
                    Open
                  </a>
                ) : (
                  "–"
                ),
            },
            { title: "Status", dataIndex: "isActive", width: 100, render: (v: boolean) => (v ? <Badge tone="green">Shown</Badge> : <Badge>Hidden</Badge>) },
          ]}
        />
      </Panel>
    </div>
  );
}

function JsonEditor({
  value,
  loading,
  onSave,
  saving,
  hint,
}: {
  value: string;
  loading: boolean;
  onSave: (text: string) => void;
  saving: boolean;
  hint: React.ReactNode;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  return (
    <Panel>
      {loading ? (
        <Skeleton active />
      ) : (
        <>
          <Alert type="info" showIcon className="!mb-3" title={hint} />
          <Input.TextArea rows={18} className="!font-mono !text-[13px]" value={text} onChange={(e) => setDraft(e.target.value)} />
          <Space className="!mt-3">
            <Button type="primary" loading={saving} disabled={draft === null} onClick={() => onSave(text)}>
              Save
            </Button>
            {draft !== null ? <Button onClick={() => setDraft(null)}>Discard changes</Button> : null}
          </Space>
        </>
      )}
    </Panel>
  );
}

function OutlineTab({ courseId }: { courseId: string }) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "outline", courseId], queryFn: () => adminApi.outlineGet(token!, courseId), enabled: Boolean(token) });
  const save = useMutation({
    mutationFn: (subjects: unknown[]) => adminApi.outlinePut(token!, courseId, { subjects }),
    onSuccess: () => {
      void message.success("Outline saved");
      void qc.invalidateQueries({ queryKey: ["admin", "outline", courseId] });
    },
    onError: (e) => void message.error(errorText(e)),
  });
  const value = JSON.stringify({ subjects: q.data?.outline?.subjects ?? [] }, null, 2);
  return (
    <JsonEditor
      key={value}
      value={value}
      loading={q.isLoading}
      saving={save.isPending}
      hint={<>Subjects → chapters → lectures and notes, shown on the course page. Keep the shape {`{ "subjects": [...] }`}.</>}
      onSave={(text) => {
        try {
          const parsed = JSON.parse(text) as { subjects?: unknown };
          if (!Array.isArray(parsed.subjects)) {
            void message.error('It must contain a "subjects" list');
            return;
          }
          save.mutate(parsed.subjects);
        } catch {
          void message.error("This is not valid JSON");
        }
      }}
    />
  );
}

function CouponsTab({ courseId }: { courseId: string }) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "coupons", courseId], queryFn: () => adminApi.couponsGet(token!, courseId), enabled: Boolean(token) });
  const save = useMutation({
    mutationFn: (coupons: unknown[]) => adminApi.couponsPut(token!, courseId, coupons),
    onSuccess: () => {
      void message.success("Coupons saved");
      void qc.invalidateQueries({ queryKey: ["admin", "coupons", courseId] });
    },
    onError: (e) => void message.error(errorText(e)),
  });
  const value = JSON.stringify(q.data?.coupons ?? [], null, 2);
  return (
    <JsonEditor
      key={value}
      value={value}
      loading={q.isLoading}
      saving={save.isPending}
      hint="A list of coupons for the program checkout."
      onSave={(text) => {
        try {
          const parsed = JSON.parse(text) as unknown;
          if (!Array.isArray(parsed)) {
            void message.error("Coupons must be a list [ … ]");
            return;
          }
          save.mutate(parsed);
        } catch {
          void message.error("This is not valid JSON");
        }
      }}
    />
  );
}
