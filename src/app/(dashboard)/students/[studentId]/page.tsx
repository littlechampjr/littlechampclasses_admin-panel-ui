"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Button, Form, Input, Modal, Pagination, Popconfirm, Select, Skeleton, Tabs, Timeline, Tooltip } from "antd";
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
  PhoneLink,
  StatCard,
  When,
  formatPhone,
  inr,
  useAction,
  useManageApi,
  useServerList,
} from "@/components/admin/shared";
import { GRADES } from "@/lib/grades";
import { Badge, DataTable, IdCode, InfoGrid, TwoLine } from "@/components/admin/erp";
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
        hint={`Student 360 · ${s.grade ? `Class ${s.grade}` : "Class not set"} · ${formatPhone(s.phone)}`}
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

      <InfoGrid
        aside={
          <div className="flex items-center gap-4 lg:w-56 lg:flex-col lg:items-start">
            <Avatar size={64} className="!bg-orange-500 !text-2xl !font-bold">
              {(s.name || "?").slice(0, 1).toUpperCase()}
            </Avatar>
            <div>
              <div className="text-lg font-semibold text-slate-900">{s.name || "Profile not filled"}</div>
              <div className="mt-0.5 font-mono text-xs text-orange-600">{s.id.slice(-8).toUpperCase()}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {active.length ? <Badge tone="green">In a program</Badge> : <Badge tone="amber">Not in any program</Badge>}
                {s.profileComplete ? null : <Badge tone="slate">Profile incomplete</Badge>}
              </div>
            </div>
          </div>
        }
        items={[
          { label: "Parent's mobile", value: <PhoneLink phone={s.phone} /> },
          { label: "Class", value: s.grade ? `Class ${s.grade}` : "Not set" },
          { label: "Learning goal", value: s.learningGoal || "–" },
          { label: "Day streak", value: <span><FireOutlined className="text-orange-500" /> {s.streak.current} <span className="text-sm font-normal text-slate-400">· best {s.streak.best}</span></span> },
          { label: "Joined", value: <When at={s.joinedAt} withTime={false} /> },
          { label: "Last active", value: <Ago at={s.lastActiveAt} /> },
          {
            label: "Programs",
            span: 2,
            value: active.length ? (
              <div className="flex flex-wrap gap-1.5">
                {active.map((e) => (
                  <Badge key={e.id} tone="orange">
                    {e.label}
                  </Badge>
                ))}
              </div>
            ) : (
              <span className="text-slate-400">None — use “Give program access”</span>
            ),
          },
          {
            label: "Next class",
            span: 4,
            value: s.nextClass ? (
              <Link href={`/live/${s.nextClass.id}`} className="!text-slate-900 hover:!text-orange-600">
                <CalendarOutlined className="text-orange-500" /> {s.nextClass.subject} · {s.nextClass.title}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  {dayjs(s.nextClass.startsAt).format("ddd D MMM, h:mm A")} · {s.nextClass.teacherName || "Teacher not assigned"}
                </span>
              </Link>
            ) : (
              <span className="text-slate-400">No upcoming class</span>
            ),
          },
        ]}
      />

      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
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
        <DataTable
          rowKey="id"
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
                    Batch <IdCode>{e.batchCode || "–"}</IdCode>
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
              render: (v: string) => (v === "active" ? <Badge tone="green">Active</Badge> : <Badge>Stopped</Badge>),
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
                  <Badge tone="blue">{d.subject}</Badge>
                  {d.answered ? <Badge tone="green">Answered</Badge> : <Badge tone="amber">Waiting</Badge>}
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
        <div className="flex gap-1.5">
          {(["upcoming", "past"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => list.setFilter("when", w)}
              className={`h-8 rounded-full border px-3.5 text-[13px] font-medium transition ${
                list.filters.when === w ? "border-orange-500 bg-orange-50 text-orange-600" : "border-slate-200 text-slate-600 hover:border-orange-300"
              }`}
            >
              {w === "upcoming" ? "Upcoming" : "Past"}
            </button>
          ))}
        </div>
      }
      bodyClassName="p-0"
    >
      <DataTable<StudentClass>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pager={list.pagination}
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
            render: (_, c) => <TwoLine title={`${c.subject} · ${c.title}`} sub={c.batch} href={`/live/${c.id}`} />,
          },
          { title: "Teacher", dataIndex: "teacherName", render: (v: string) => v || <Badge tone="amber">Not assigned</Badge> },
          { title: "Status", dataIndex: "phase", width: 150, render: (v: StudentClass["phase"]) => <PhaseTag phase={v} /> },
          {
            title: "Came?",
            key: "att",
            width: 150,
            render: (_, c) =>
              c.phase === "upcoming" || c.phase === "lobby" ? (
                <span className="text-slate-400">–</span>
              ) : c.attended ? (
                <Badge tone="green">
                  Yes · {c.minutes} min{c.rating ? ` · ${"★".repeat(c.rating)}` : ""}
                </Badge>
              ) : c.held ? (
                <Badge tone="red">Missed</Badge>
              ) : (
                <Tooltip title="The class was not started in the studio">
                  <span>
                    <Badge>Not held</Badge>
                  </span>
                </Tooltip>
              ),
          },
          { title: "Recording", dataIndex: "hasRecording", width: 110, render: (v: boolean) => (v ? <Badge tone="blue">Added</Badge> : "–") },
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
      <DataTable<StudentTest>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pager={list.pagination}
        locale={{ emptyText: <EmptyState title="No tests taken yet" /> }}
        columns={[
          { title: "Started", dataIndex: "startedAt", width: 160, render: (v: string) => <When at={v} /> },
          {
            title: "Test",
            key: "t",
            render: (_, t) => <TwoLine title={t.title} sub={`${t.kind === "daily" ? "Daily Challenge" : "Test"}${t.subject ? ` · ${t.subject}` : ""}`} />,
          },
          {
            title: "Score",
            key: "s",
            width: 120,
            render: (_, t) => (t.score === null ? <Badge tone="amber">In progress</Badge> : <b>{`${t.score}/${t.maxScore}`}</b>),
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
      <DataTable
        rowKey={(p) => `${p.kind}:${p.id}`}
        pagination={{ pageSize: 10, hideOnSinglePage: true, className: "!px-5" }}
        dataSource={s.payments}
        scroll={{ x: 1000 }}
        locale={{ emptyText: <EmptyState title="No payments" /> }}
        columns={[
          { title: "Date", dataIndex: "at", width: 170, render: (v: string) => <When at={v} /> },
          { title: "For", dataIndex: "kind", width: 100, render: (v: string) => (v === "demo" ? <Badge tone="orange">Demo</Badge> : <Badge tone="green">Program</Badge>) },
          {
            title: "Course",
            key: "c",
            render: (_, p) => <TwoLine title={p.course} sub={<>Batch <IdCode>{p.batchCode || "–"}</IdCode></>} />,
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
              <div className="font-mono text-xs text-orange-600">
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

