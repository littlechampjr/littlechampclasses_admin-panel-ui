"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Button, Form, Input, Modal, Pagination, Popconfirm, Segmented, Select, Skeleton, Table, Tabs, Tag, Timeline, Tooltip } from "antd";
import {
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  FireOutlined,
  PhoneOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  TrophyOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { StudentReportCard } from "@/components/admin/StudentReportCard";
import {
  Ago,
  BatchSelect,
  CallStatusTag,
  EmptyState,
  LoadError,
  PageHeader,
  Panel,
  PayStatusTag,
  PhaseTag,
  StatCard,
  When,
  formatPhone,
  inr,
  useAction,
  useManageApi,
  useServerList,
} from "@/components/admin/shared";
import { GRADES } from "@/lib/grades";
import type { StudentClass, StudentDetail, StudentTest, TimelineEvent } from "@/lib/api/manageApi";

const SOURCE: Record<string, string> = { admin: "Added by admin", book_demo: "Demo booking", program: "Purchase" };

const EVENT_COLOR: Record<string, string> = {
  signup: "gray",
  enrolment: "green",
  payment: "green",
  booking: "orange",
  class: "blue",
  test: "purple",
  doubt: "cyan",
  feedback: "gold",
  fun_zone: "magenta",
  call: "orange",
};

export default function StudentPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const api = useManageApi();
  const router = useRouter();
  const action = useAction(["admin", "students"]);
  const [editing, setEditing] = useState(false);
  const [granting, setGranting] = useState(false);
  const detail = useQuery({ queryKey: ["admin", "students", "detail", studentId], queryFn: () => api.student(studentId) });
  const s = detail.data;

  if (!s)
    return detail.isError ? (
      <LoadError error={detail.error} />
    ) : (
      <div className="space-y-4">
        <Skeleton.Input active block style={{ height: 140 }} />
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  const { stats } = s;
  const active = s.enrollments.filter((e) => e.status === "active");

  return (
    <div>
      <PageHeader
        title={s.name || "Profile not filled"}
        crumbs={[{ label: "Students", href: "/students" }, { label: s.name || formatPhone(s.phone) }]}
      >
        <a href={`tel:${s.phone}`}>
          <Button icon={<PhoneOutlined />}>Call parent</Button>
        </a>
        <Button icon={<EditOutlined />} onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setGranting(true)}>
          Give program access
        </Button>
        <Popconfirm
          title="Delete this student?"
          description="Their profile, attendance, chat, tests and program access are erased. Payment records stay."
          okText="Delete"
          okButtonProps={{ danger: true }}
          onConfirm={() =>
            action.mutate({
              run: async () => {
                await api.studentDelete(s.id);
                router.replace("/students");
              },
              done: "Student deleted",
            })
          }
        >
          <Button danger icon={<DeleteOutlined />} />
        </Popconfirm>
      </PageHeader>

      <div className="mb-5 overflow-hidden rounded-3xl bg-[#0b1020] bg-[radial-gradient(90%_120%_at_100%_0%,rgba(249,115,22,0.28),transparent_55%)] p-6 text-white">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar size={72} className="!bg-orange-500 !text-3xl !font-extrabold">
            {(s.name || "?").slice(0, 1).toUpperCase()}
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="text-2xl font-extrabold tracking-tight">{s.name || "Profile not filled"}</div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300">
              <span>{s.grade ? `Class ${s.grade}` : "Class not set"}</span>
              <a href={`tel:${s.phone}`} className="text-white hover:text-orange-300">
                <PhoneOutlined /> {formatPhone(s.phone)}
              </a>
              <span>Goal: {s.learningGoal || "–"}</span>
              <span>
                Joined <When at={s.joinedAt} withTime={false} />
              </span>
              <span>
                Last active <Ago at={s.lastActiveAt} />
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {active.length ? (
                active.map((e) => (
                  <span key={e.id} className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
                    {e.label}
                  </span>
                ))
              ) : (
                <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-200">Not in any program</span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <div className="text-2xl font-extrabold">
                <FireOutlined className="text-orange-400" /> {s.streak.current}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-slate-300">Day streak</div>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <div className="text-2xl font-extrabold">{s.streak.best}</div>
              <div className="text-[11px] uppercase tracking-wider text-slate-300">Best streak</div>
            </div>
          </div>
        </div>
        {s.nextClass ? (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 text-sm">
            <CalendarOutlined className="text-orange-400" />
            <span className="text-slate-300">Next class</span>
            <span className="font-semibold">
              {s.nextClass.subject} · {s.nextClass.title}
            </span>
            <span className="text-slate-300">
              {dayjs(s.nextClass.startsAt).format("ddd D MMM, h:mm A")} · {s.nextClass.teacherName || "Teacher not assigned"}
            </span>
            <Link href={`/live/${s.nextClass.id}`} className="ml-auto text-orange-300 hover:text-orange-200">
              Open class →
            </Link>
          </div>
        ) : null}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Classes attended" value={stats.classesAttended} icon={<CheckCircleOutlined />} tone="blue" />
        <StatCard label="Minutes in class" value={stats.minutes.toLocaleString("en-IN")} icon={<ClockCircleOutlined />} tone="violet" />
        <StatCard
          label="Quiz answers right"
          value={stats.pollsAnswered ? `${Math.round((stats.pollsCorrect / stats.pollsAnswered) * 100)}%` : "–"}
          hint={`${stats.pollsCorrect}/${stats.pollsAnswered} in live classes`}
          icon={<TrophyOutlined />}
          tone="orange"
        />
        <StatCard
          label="Test accuracy"
          value={stats.testAccuracyPct === null ? "–" : `${stats.testAccuracyPct}%`}
          hint={`${stats.testsTaken} taken`}
          icon={<BookOutlined />}
          tone="green"
        />
        <StatCard label="Fun Zone" value={`${stats.funZoneMinutes} min`} hint={`${stats.doubtsAsked} doubts asked`} icon={<PlayCircleOutlined />} tone="red" />
        <StatCard label="Total paid" value={inr(stats.totalPaidRupees)} icon={<WalletOutlined />} tone="slate" />
      </div>

      <Tabs
        destroyOnHidden
        items={[
          { key: "overview", label: "Overview", children: <Overview s={s} /> },
          { key: "classes", label: "Classes", children: <Classes id={s.id} /> },
          { key: "tests", label: `Tests (${stats.testsTaken})`, children: <Tests id={s.id} /> },
          { key: "payments", label: `Payments (${s.payments.length})`, children: <Payments s={s} /> },
          { key: "report", label: "Report card", children: <StudentReportCard studentId={s.id} /> },
          { key: "timeline", label: "Timeline", children: <History id={s.id} /> },
        ]}
      />
      {editing ? <EditStudent student={s} onClose={() => setEditing(false)} /> : null}
      {granting ? <GrantAccess student={s} onClose={() => setGranting(false)} /> : null}
    </div>
  );
}

function Overview({ s }: { s: StudentDetail }) {
  const api = useManageApi();
  const action = useAction(["admin", "students"]);
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <Panel className="xl:col-span-2" title="Programs" bodyClassName="p-0">
        <Table
          rowKey="id"
          pagination={false}
          dataSource={s.enrollments}
          locale={{ emptyText: <EmptyState title="Not in any program" hint="Use “Give program access” above." /> }}
          columns={[
            {
              title: "Program",
              key: "p",
              render: (_, e) => (
                <div>
                  {e.courseId ? (
                    <Link href={`/courses/${e.courseId}`} className="font-semibold">
                      {e.course}
                    </Link>
                  ) : (
                    <span className="font-semibold">{e.course}</span>
                  )}
                  <div className="text-xs text-slate-500">
                    Batch {e.batchCode || "–"}
                    {e.batchStartsAt ? ` · ${dayjs(e.batchStartsAt).format("D MMM")} – ${dayjs(e.batchEndsAt).format("D MMM YYYY")}` : ""}
                  </div>
                </div>
              ),
            },
            { title: "Since", dataIndex: "since", width: 120, render: (v: string) => <When at={v} withTime={false} /> },
            { title: "Through", dataIndex: "source", width: 140, render: (v: string) => SOURCE[v] ?? v },
            {
              title: "Access",
              dataIndex: "status",
              width: 100,
              render: (v: string) => (v === "active" ? <Tag color="green">Active</Tag> : <Tag>Stopped</Tag>),
            },
            {
              title: "",
              key: "a",
              width: 120,
              render: (_, e) => {
                const on = e.status === "active";
                return e.batchId ? (
                  <Popconfirm
                    title={on ? "Stop access to this program?" : "Give access again?"}
                    description={on ? "The child stops seeing its classes in the app and website." : undefined}
                    onConfirm={() =>
                      action.mutate({ run: () => api.studentAccess(s.id, e.batchId, !on), done: on ? "Access stopped" : "Access given" })
                    }
                  >
                    <Button type="link" danger={on}>
                      {on ? "Stop access" : "Give back"}
                    </Button>
                  </Popconfirm>
                ) : null;
              },
            },
          ]}
        />
      </Panel>
      <Panel title="Demo bookings & calls" bodyClassName="p-3">
        {s.bookings.length ? (
          <div className="space-y-2">
            {s.bookings.map((b) => (
              <Link key={b.id} href={`/leads?q=${encodeURIComponent(s.phone.slice(-10))}`} className="block rounded-xl border border-slate-200 p-3 hover:border-orange-300">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-slate-800">{b.course}</span>
                  <PayStatusTag status={b.status} />
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    <When at={b.at} /> · Class {b.grade}
                  </span>
                  <CallStatusTag status={b.callStatus} />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="No demo bookings" />
        )}
      </Panel>
      <Panel title="Recent doubts" bodyClassName="p-3">
        {s.doubts.length ? (
          <ul className="space-y-2">
            {s.doubts.map((d) => (
              <li key={d.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <Tag>{d.subject}</Tag>
                  {d.answered ? <Tag color="green">Answered</Tag> : <Tag color="gold">Waiting</Tag>}
                </div>
                <div className="mt-1 line-clamp-2 text-slate-700">{d.text}</div>
                <div className="mt-1 text-xs text-slate-500">
                  <Ago at={d.askedAt} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No doubts asked" />
        )}
      </Panel>
      <Panel title="Feedback given" bodyClassName="p-3">
        {s.feedback.length ? (
          <ul className="space-y-2">
            {s.feedback.map((f) => (
              <li key={f.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <span className="text-amber-500">{"★".repeat(f.rating)}</span>
                <span className="text-xs text-slate-500">
                  <When at={f.at} withTime={false} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No feedback yet" />
        )}
      </Panel>
      <Panel title="In live classes" bodyClassName="p-4">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <dt className="text-slate-500">Chat messages</dt>
          <dd className="text-right font-semibold">{s.stats.chatMessages}</dd>
          <dt className="text-slate-500">Quiz answers</dt>
          <dd className="text-right font-semibold">{s.stats.pollsAnswered}</dd>
          <dt className="text-slate-500">Right answers</dt>
          <dd className="text-right font-semibold">{s.stats.pollsCorrect}</dd>
          <dt className="text-slate-500">Profile complete</dt>
          <dd className="text-right font-semibold">{s.profileComplete ? "Yes" : "No"}</dd>
        </dl>
      </Panel>
    </div>
  );
}

function Classes({ id }: { id: string }) {
  const api = useManageApi();
  const list = useServerList<StudentClass, { when: "upcoming" | "past" }>(
    ["admin", "students", id, "classes"],
    (p) => api.studentClasses(id, p),
    { initialFilters: { when: "upcoming" } },
  );
  return (
    <Panel
      title="Classes in this child's batches"
      extra={
        <Segmented
          value={list.filters.when}
          onChange={(v) => list.setFilter("when", v as "upcoming" | "past")}
          options={[
            { value: "upcoming", label: "Upcoming" },
            { value: "past", label: "Past" },
          ]}
        />
      }
      bodyClassName="p-0"
    >
      <Table<StudentClass>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pagination={{ ...list.pagination, className: "!px-5" }}
        scroll={{ x: 900 }}
        locale={{
          emptyText: (
            <EmptyState
              title={list.filters.when === "upcoming" ? "No upcoming classes" : "No past classes"}
              hint={list.filters.when === "upcoming" ? "Give program access, or plan classes in the course's Schedule tab." : undefined}
            />
          ),
        }}
        columns={[
          { title: "When", dataIndex: "startsAt", width: 170, render: (v: string) => dayjs(v).format("ddd D MMM, h:mm A") },
          {
            title: "Class",
            key: "c",
            render: (_, c) => (
              <Link href={`/live/${c.id}`}>
                <div className="font-medium">
                  {c.subject} · {c.title}
                </div>
                <div className="text-xs text-slate-500">{c.batch}</div>
              </Link>
            ),
          },
          { title: "Teacher", dataIndex: "teacherName", render: (v: string) => v || <span className="text-amber-600">Not assigned</span> },
          { title: "Status", dataIndex: "phase", width: 150, render: (v: StudentClass["phase"]) => <PhaseTag phase={v} /> },
          {
            title: "Came?",
            key: "att",
            width: 150,
            render: (_, c) =>
              c.phase === "upcoming" || c.phase === "lobby" ? (
                <span className="text-slate-400">–</span>
              ) : c.attended ? (
                <Tag color="green">
                  Yes · {c.minutes} min{c.rating ? ` · ${"★".repeat(c.rating)}` : ""}
                </Tag>
              ) : c.held ? (
                <Tag color="red">Missed</Tag>
              ) : (
                <Tooltip title="The class was not started in the studio">
                  <Tag>Not held</Tag>
                </Tooltip>
              ),
          },
          { title: "Recording", dataIndex: "hasRecording", width: 110, render: (v: boolean) => (v ? <Tag color="blue">Added</Tag> : "–") },
        ]}
      />
    </Panel>
  );
}

function Tests({ id }: { id: string }) {
  const api = useManageApi();
  const list = useServerList<StudentTest>(["admin", "students", id, "tests"], (p) => api.studentTests(id, p));
  return (
    <Panel title="Tests, homework quizzes and Daily Challenges" bodyClassName="p-0">
      <Table<StudentTest>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pagination={{ ...list.pagination, className: "!px-5" }}
        locale={{ emptyText: <EmptyState title="No tests taken yet" /> }}
        columns={[
          { title: "Started", dataIndex: "startedAt", width: 160, render: (v: string) => <When at={v} /> },
          {
            title: "Test",
            key: "t",
            render: (_, t) => (
              <div>
                <div className="font-medium">{t.title}</div>
                <div className="text-xs text-slate-500">
                  {t.kind === "daily" ? "Daily Challenge" : "Test"}
                  {t.subject ? ` · ${t.subject}` : ""}
                </div>
              </div>
            ),
          },
          {
            title: "Score",
            key: "s",
            width: 120,
            render: (_, t) => (t.score === null ? <Tag color="gold">In progress</Tag> : <b>{`${t.score}/${t.maxScore}`}</b>),
          },
          { title: "Accuracy", dataIndex: "accuracyPct", width: 110, render: (v: number | null) => (v === null ? "–" : `${v}%`) },
          {
            title: "Time taken",
            dataIndex: "timeTakenSec",
            width: 120,
            render: (v: number | null) => (v === null ? "–" : `${Math.floor(v / 60)}m ${v % 60}s`),
          },
        ]}
      />
    </Panel>
  );
}

function Payments({ s }: { s: StudentDetail }) {
  return (
    <Panel title="Every payment attempt" bodyClassName="p-0">
      <Table
        rowKey={(p) => `${p.kind}:${p.id}`}
        pagination={{ pageSize: 10, hideOnSinglePage: true, className: "!px-5" }}
        dataSource={s.payments}
        scroll={{ x: 1000 }}
        locale={{ emptyText: <EmptyState title="No payments" /> }}
        columns={[
          { title: "Date", dataIndex: "at", width: 170, render: (v: string) => <When at={v} /> },
          { title: "For", dataIndex: "kind", width: 100, render: (v: string) => (v === "demo" ? <Tag color="orange">Demo</Tag> : <Tag color="green">Program</Tag>) },
          {
            title: "Course",
            key: "c",
            render: (_, p) => (
              <div>
                <div className="font-medium">{p.course}</div>
                <div className="text-xs text-slate-500">Batch {p.batchCode || "–"}</div>
              </div>
            ),
          },
          {
            title: "Amount",
            key: "a",
            width: 130,
            render: (_, p) => (
              <div>
                <b>{inr(p.amountRupees)}</b>
                {p.coupon ? <div className="text-xs text-slate-500">Coupon {p.coupon}</div> : null}
              </div>
            ),
          },
          { title: "Status", dataIndex: "status", width: 140, render: (v: string) => <PayStatusTag status={v} /> },
          {
            title: "Razorpay",
            key: "r",
            render: (_, p) => (
              <div className="font-mono text-xs text-slate-600">
                {p.paymentId || "–"}
                {p.orderId ? <div className="text-slate-400">{p.orderId}</div> : null}
              </div>
            ),
          },
        ]}
      />
    </Panel>
  );
}

function History({ id }: { id: string }) {
  const api = useManageApi();
  const list = useServerList<TimelineEvent>(["admin", "students", id, "timeline"], (p) => api.studentTimeline(id, p), { pageSize: 20 });
  return (
    <Panel title="Everything that happened, newest first">
      {list.loading && !list.items.length ? (
        <Skeleton active />
      ) : list.items.length ? (
        <>
          <Timeline
            items={list.items.map((e, i) => ({
              key: `${e.at}-${i}`,
              color: EVENT_COLOR[e.type] ?? "gray",
              content: (
                <div>
                  <div className="font-medium text-slate-800">{e.title}</div>
                  <div className="text-sm text-slate-600">{e.detail}</div>
                  <div className="text-xs text-slate-400">{dayjs(e.at).format("ddd D MMM YYYY, h:mm A")}</div>
                </div>
              ),
            }))}
          />
          <div className="flex justify-end">
            <Pagination {...list.pagination} />
          </div>
        </>
      ) : (
        <EmptyState title="Nothing yet" />
      )}
    </Panel>
  );
}

function GrantAccess({ student, onClose }: { student: StudentDetail; onClose: () => void }) {
  const api = useManageApi();
  const action = useAction(["admin", "students"]);
  const [batchId, setBatchId] = useState<string | null>(null);
  return (
    <Modal
      open
      title={`Give ${student.name || "this child"} a program`}
      okText="Give access"
      okButtonProps={{ disabled: !batchId }}
      confirmLoading={action.isPending}
      onCancel={onClose}
      onOk={() => action.mutate({ run: () => api.studentAccess(student.id, batchId!, true).then(onClose), done: "Access given" })}
    >
      <p className="text-sm text-slate-500">
        The child sees this batch’s classes in the app and on the website straight away, and can join each class at its time.
      </p>
      <BatchSelect className="w-full" value={batchId} onChange={(v) => setBatchId(v as string)} />
    </Modal>
  );
}

function EditStudent({ student, onClose }: { student: StudentDetail; onClose: () => void }) {
  const api = useManageApi();
  const action = useAction(["admin", "students"]);
  const [form] = Form.useForm<{ name: string; grade: number }>();
  return (
    <Modal open title="Edit student" okText="Save" confirmLoading={action.isPending} onOk={form.submit} onCancel={onClose}>
      <Form
        form={form}
        layout="vertical"
        initialValues={{ name: student.name, grade: student.grade ?? undefined }}
        onFinish={(v) => action.mutate({ run: () => api.studentUpdate(student.id, v).then(onClose), done: "Saved" })}
      >
        <Form.Item name="name" label="Child's name" rules={[{ required: true, whitespace: true, message: "Enter a name" }]}>
          <Input maxLength={120} />
        </Form.Item>
        <Form.Item name="grade" label="Class" rules={[{ required: true, message: "Choose a class" }]}>
          <Select options={GRADES} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

