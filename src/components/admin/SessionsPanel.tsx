"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, AutoComplete, Button, Checkbox, DatePicker, Form, Input, InputNumber, Modal, Select, Space, TimePicker, Tooltip } from "antd";
import { CalendarOutlined, DeleteOutlined, EditOutlined, EyeOutlined, PlusOutlined, ScheduleOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { adminApi, type AdminSession, type TeacherRow } from "@/lib/api/adminApi";
import { EmptyState, FIVE_PM, PhaseTag, errorText, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ListToolbar, RowActions, SearchBox, TwoLine, actionColumn } from "@/components/admin/erp";
import { SUBJECT_SUGGESTIONS } from "@/lib/subjects";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Faculty = { teacherId: string; subjectLabel: string; teacherName: string };

type FormValues = {
  title: string;
  subject: string;
  startsAt: Dayjs;
  durationMinutes: number;
  teacher?: string;
  meetUrl?: string;
};

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

/** Teachers for a subject: the course's own faculty first, then everyone else who is active. */
function useTeacherOptions(faculty: Faculty[], subject: string | undefined, current?: string | null) {
  const { token } = useAdminAuth();
  const all = useQuery({
    queryKey: ["admin", "teachers", "picker"],
    queryFn: () => adminApi.teachersList(token!, { page: 1, limit: 100, active: true }),
  });
  const teachers: TeacherRow[] = all.data?.items ?? [];
  const label = (t: TeacherRow) => (t.phone ? t.name : `${t.name} (no mobile number — cannot start classes)`);
  const forSubject = faculty.filter((f) => !subject || f.subjectLabel.toLowerCase() === subject.toLowerCase());
  const facultyIds = new Set(forSubject.map((f) => f.teacherId));
  const options = [
    {
      label: subject ? `Teaches ${subject} in this course` : "This course's faculty",
      options: teachers.filter((t) => facultyIds.has(t.id)).map((t) => ({ value: t.id, label: label(t) })),
    },
    {
      label: "Other teachers",
      options: teachers.filter((t) => !facultyIds.has(t.id) && (t.isActive || t.id === current)).map((t) => ({ value: t.id, label: label(t) })),
    },
  ].filter((g) => g.options.length);
  return { options, loading: all.isLoading, firstForSubject: forSubject[0]?.teacherId };
}

function subjectOptions(faculty: Faculty[]) {
  const own = [...new Set(faculty.map((f) => f.subjectLabel))].map((s) => ({ value: s }));
  const rest = SUBJECT_SUGGESTIONS.filter((s) => !own.some((o) => o.value.toLowerCase() === s.value.toLowerCase()));
  return [...(own.length ? [{ label: "This course's subjects", options: own }] : []), { label: "Other subjects", options: rest }];
}

/** Classes of one batch: plan them one by one or a whole timetable at once, and open a started one to see its report. */
export function SessionsPanel({ batchId, faculty }: { batchId: string; faculty: Faculty[] }) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AdminSession | "new" | null>(null);
  const [planning, setPlanning] = useState(false);
  const list = useServerList<AdminSession, { when: "upcoming" | "past" | "all" }>(
    ["admin", "sessions", batchId],
    (p) => adminApi.sessionsList(token!, batchId, p),
    { initialFilters: { when: "upcoming" }, refetchInterval: 30_000 },
  );
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin", "sessions", batchId] });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 px-4 pt-3">
        {(["upcoming", "past", "all"] as const).map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => list.setFilter("when", w)}
            className={`mb-3 h-8 rounded-full border px-3.5 text-[13px] font-medium transition ${
              list.filters.when === w ? "border-orange-500 bg-orange-50 text-orange-600" : "border-slate-200 bg-white text-slate-600 hover:border-orange-300"
            }`}
          >
            {w === "upcoming" ? "Upcoming" : w === "past" ? "Past" : "All"}
          </button>
        ))}
        <span className="mb-3 ml-auto text-[13px] text-slate-500">{list.total} class{list.total === 1 ? "" : "es"}</span>
      </div>
      <ListToolbar
        right={
          <Space wrap>
            <Button icon={<ScheduleOutlined />} onClick={() => setPlanning(true)}>
              Plan a timetable
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
              Add a class
            </Button>
          </Space>
        }
      >
        <SearchBox placeholder="Search title, subject or teacher…" value={list.search} onChange={list.setSearch} />
      </ListToolbar>
      <DataTable<AdminSession>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pager={list.pagination}
        scroll={{ x: 1000 }}
        locale={{
          emptyText: (
            <EmptyState
              title={list.filters.when === "upcoming" ? "No classes planned" : "No classes"}
              hint="Add one class, or plan a whole timetable (e.g. Mon/Wed/Fri at 5 PM for 4 weeks)."
              action={
                <Button type="primary" icon={<ScheduleOutlined />} onClick={() => setPlanning(true)}>
                  Plan a timetable
                </Button>
              }
            />
          ),
        }}
        columns={[
          {
            title: "When",
            dataIndex: "startsAt",
            width: 190,
            render: (v: string, row) => <TwoLine title={dayjs(v).format("ddd D MMM, h:mm A")} sub={`${row.durationMinutes} min`} />,
          },
          {
            title: "Class",
            key: "t",
            render: (_, r) => <TwoLine title={r.title} sub={r.subject} href={`/live/${r.id}`} />,
          },
          {
            title: "Teacher",
            dataIndex: "teacherName",
            width: 180,
            render: (v: string) => v || <Tooltip title="Any teacher can start it in the studio"><span><Badge tone="amber">Not assigned</Badge></span></Tooltip>,
          },
          { title: "Status", dataIndex: "phase", width: 160, render: (v: AdminSession["phase"]) => <PhaseTag phase={v} /> },
          {
            title: "Joined",
            dataIndex: "joined",
            width: 90,
            align: "right",
            render: (v: number, r) => (r.heldInStudio ? v : <span className="text-slate-400">–</span>),
          },
          {
            title: "Where",
            key: "where",
            width: 120,
            render: (_, r) =>
              r.meetUrl ? (
                <a href={r.meetUrl} target="_blank" rel="noreferrer">
                  Google Meet
                </a>
              ) : (
                <span className="text-slate-500">In the app</span>
              ),
          },
          actionColumn<AdminSession>((row) => (
            <RowActions
              actions={[
                { key: "open", label: row.heldInStudio ? "Class report" : "Open class", icon: <EyeOutlined />, href: `/live/${row.id}` },
                { key: "edit", label: "Edit", icon: <EditOutlined />, hidden: row.heldInStudio, onClick: () => setEditing(row) },
                {
                  key: "delete",
                  label: "Delete",
                  icon: <DeleteOutlined />,
                  danger: true,
                  divider: true,
                  disabled: row.phase === "live",
                  confirm: { title: `Delete "${row.title}"?`, content: "Students will no longer see this class.", okText: "Delete" },
                  onClick: () =>
                    adminApi.sessionDelete(token!, row.id).then(
                      () => {
                        void message.success("Class deleted");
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
        <SessionModal
          batchId={batchId}
          faculty={faculty}
          session={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      ) : null}
      {planning ? (
        <PlanModal
          batchId={batchId}
          faculty={faculty}
          onClose={() => setPlanning(false)}
          onSaved={() => {
            setPlanning(false);
            refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function SessionModal({
  batchId,
  faculty,
  session,
  onClose,
  onSaved,
}: {
  batchId: string;
  faculty: Faculty[];
  session: AdminSession | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const subject = Form.useWatch("subject", form);
  const teachers = useTeacherOptions(faculty, subject, session?.teacher);
  const save = useMutation<unknown, unknown, FormValues>({
    mutationFn: (v) => {
      const body = {
        title: v.title.trim(),
        subject: v.subject.trim(),
        startsAt: v.startsAt.toISOString(),
        durationMinutes: v.durationMinutes,
        meetUrl: v.meetUrl?.trim() ?? "",
        teacher: v.teacher ?? null,
        // The API fills the name in from the teacher; without one it must not keep the old name.
        ...(v.teacher ? {} : { teacherName: "", teacherImageUrl: "" }),
      };
      return session ? adminApi.sessionPatch(token!, session.id, body) : adminApi.sessionCreate(token!, batchId, body);
    },
    onSuccess: () => {
      void message.success(session ? "Class updated" : "Class scheduled. Students in this batch see it in the app and on the website.");
      onSaved();
    },
    onError: (e) => void message.error(errorText(e)),
  });

  return (
    <Modal open title={session ? "Edit class" : "Add a class"} onCancel={onClose} footer={null} width={560}>
      <Form<FormValues>
        form={form}
        layout="vertical"
        initialValues={session ? { ...session, startsAt: dayjs(session.startsAt), teacher: session.teacher ?? undefined } : { durationMinutes: 45 }}
        onValuesChange={(changed) => {
          // Picking a subject suggests the course's teacher for it.
          if ("subject" in changed && !form.getFieldValue("teacher")) {
            const t = faculty.find((f) => f.subjectLabel.toLowerCase() === String(changed.subject ?? "").toLowerCase());
            if (t) form.setFieldValue("teacher", t.teacherId);
          }
        }}
        onFinish={(v) => save.mutate(v)}
      >
        <Form.Item name="subject" label="Subject" rules={[{ required: true, whitespace: true }]}>
          <AutoComplete options={subjectOptions(faculty)} filterOption={(input, o) => String((o as { value?: string } | undefined)?.value ?? "").toLowerCase().includes(input.toLowerCase())}>
            <Input maxLength={120} placeholder="Maths" />
          </AutoComplete>
        </Form.Item>
        <Form.Item name="teacher" label="Teacher" extra="Only this teacher can start the class in the studio. Leave empty to let any teacher take it.">
          <Select allowClear showSearch optionFilterProp="label" loading={teachers.loading} options={teachers.options} placeholder="Choose a teacher" />
        </Form.Item>
        <Form.Item name="title" label="Topic" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={200} placeholder="Fractions with pizza" />
        </Form.Item>
        <div className="grid grid-cols-3 gap-3">
          <Form.Item className="col-span-2" name="startsAt" label="Starts" rules={[{ required: true }]}>
            <DatePicker showTime={{ format: "h:mm A", minuteStep: 5, defaultOpenValue: FIVE_PM }} format="ddd D MMM YYYY, h:mm A" className="!w-full" />
          </Form.Item>
          <Form.Item name="durationMinutes" label="Minutes" rules={[{ required: true }]}>
            <InputNumber min={10} max={240} step={5} className="!w-full" />
          </Form.Item>
        </div>
        <Form.Item
          name="meetUrl"
          label="Google Meet link (optional)"
          extra="Only for a class held on Meet. Leave empty for a live class inside the app and website."
          rules={[{ type: "url", message: "Enter a full link starting with https://" }]}
        >
          <Input />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={save.isPending} block size="large">
          {session ? "Save" : "Schedule class"}
        </Button>
      </Form>
    </Modal>
  );
}

type Plan = {
  startDate: Dayjs;
  weekdays: number[];
  time: Dayjs;
  weeks: number;
  durationMinutes: number;
  subject: string;
  title: string;
  teacher?: string;
};

/** A whole timetable in one go: chosen weekdays, one time, N weeks. Days that already have a class at that time are skipped. */
function PlanModal({ batchId, faculty, onClose, onSaved }: { batchId: string; faculty: Faculty[]; onClose: () => void; onSaved: () => void }) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const [form] = Form.useForm<Plan>();
  const values = Form.useWatch([], form);
  const teachers = useTeacherOptions(faculty, values?.subject);
  const count = (() => {
    if (!values?.startDate || !values.weekdays?.length || !values.weeks) return 0;
    let n = 0;
    for (let i = 0; i < values.weeks * 7; i++) if (values.weekdays.includes(values.startDate.add(i, "day").day())) n++;
    return n;
  })();
  const save = useMutation({
    mutationFn: (v: Plan) =>
      adminApi.sessionsBulk(token!, batchId, {
        startDate: v.startDate.format("YYYY-MM-DD"),
        weekdays: v.weekdays,
        time: v.time.format("HH:mm"),
        weeks: v.weeks,
        durationMinutes: v.durationMinutes,
        subject: v.subject.trim(),
        title: v.title.trim(),
        teacher: v.teacher ?? null,
      }),
    onSuccess: (r) => {
      void message.success(`${r.created} classes planned${r.skipped ? ` (${r.skipped} already existed)` : ""}`);
      onSaved();
    },
    onError: (e) => void message.error(errorText(e)),
  });
  return (
    <Modal open title={<span><CalendarOutlined /> Plan a timetable</span>} onCancel={onClose} footer={null} width={620}>
      <Alert
        type="info"
        showIcon
        className="!mb-4"
        title="Every child in this batch sees these classes in the app and on the website, and joins each one at its time."
      />
      <Form<Plan>
        form={form}
        layout="vertical"
        initialValues={{ startDate: dayjs().add(1, "day"), weekdays: [1, 3, 5], time: FIVE_PM, weeks: 4, durationMinutes: 45, title: "Class {n}" }}
        onValuesChange={(changed) => {
          if ("subject" in changed && !form.getFieldValue("teacher")) {
            const t = faculty.find((f) => f.subjectLabel.toLowerCase() === String(changed.subject ?? "").toLowerCase());
            if (t) form.setFieldValue("teacher", t.teacherId);
          }
        }}
        onFinish={(v) => save.mutate(v)}
      >
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="subject" label="Subject" rules={[{ required: true, whitespace: true }]}>
            <AutoComplete options={subjectOptions(faculty)} filterOption={(input, o) => String((o as { value?: string } | undefined)?.value ?? "").toLowerCase().includes(input.toLowerCase())}>
              <Input placeholder="English" />
            </AutoComplete>
          </Form.Item>
          <Form.Item name="teacher" label="Teacher">
            <Select allowClear showSearch optionFilterProp="label" loading={teachers.loading} options={teachers.options} placeholder="Any teacher" />
          </Form.Item>
        </div>
        <Form.Item name="title" label="Class name" extra="{n} becomes the class number: “Phonics {n}” → Phonics 1, Phonics 2…" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="weekdays" label="On these days" rules={[{ required: true, message: "Choose at least one day" }]}>
          <Checkbox.Group options={WEEKDAYS} />
        </Form.Item>
        <div className="grid grid-cols-4 gap-3">
          <Form.Item className="col-span-2" name="startDate" label="Starting" rules={[{ required: true }]}>
            <DatePicker className="!w-full" format="ddd D MMM YYYY" disabledDate={(d) => d.isBefore(dayjs().startOf("day"))} />
          </Form.Item>
          <Form.Item name="time" label="At" rules={[{ required: true }]}>
            <TimePicker className="!w-full" format="h:mm A" minuteStep={5} use12Hours />
          </Form.Item>
          <Form.Item name="durationMinutes" label="Minutes" rules={[{ required: true }]}>
            <InputNumber min={10} max={240} step={5} className="!w-full" />
          </Form.Item>
        </div>
        <Form.Item name="weeks" label="For how many weeks" rules={[{ required: true }]}>
          <InputNumber min={1} max={52} className="!w-40" addonAfter="weeks" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={save.isPending} block size="large" disabled={!count}>
          {count ? `Plan ${count} classes` : "Choose days and weeks"}
        </Button>
      </Form>
    </Modal>
  );
}
