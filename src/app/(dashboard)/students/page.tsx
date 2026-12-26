"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Avatar, Button, Form, Input, Modal, Select, Tag, Tooltip } from "antd";
import { EyeOutlined, PhoneOutlined, PlusOutlined } from "@ant-design/icons";
import {
  Ago,
  BatchSelect,
  EmptyState,
  LoadError,
  PageHeader,
  Panel,
  When,
  formatPhone,
  useAction,
  useManageApi,
  useServerList,
} from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn, useTabCounts, type BadgeTone } from "@/components/admin/erp";
import { GRADES } from "@/lib/grades";
import type { StudentRow } from "@/lib/api/manageApi";

type Filters = {
  grade?: number;
  enrolled?: boolean;
  source?: "book_demo" | "program" | "admin";
  batchId?: string;
  sort: "newest" | "oldest" | "name";
};

const SOURCE_LABEL: Record<string, { label: string; tone: BadgeTone }> = {
  book_demo: { label: "Demo", tone: "orange" },
  program: { label: "Paid", tone: "green" },
  admin: { label: "Added by admin", tone: "blue" },
};

const TABS = ["all", "in", "none"] as const;
type Tab = (typeof TABS)[number];
const tabFilter = (t: Tab) => (t === "all" ? undefined : t === "in");

export default function StudentsPage() {
  return (
    <Suspense>
      <Students />
    </Suspense>
  );
}

function Students() {
  const api = useManageApi();
  const router = useRouter();
  const params = useSearchParams();
  // "Enroll student" in the menu and top bar opens the form straight away.
  const [addingNow, setAdding] = useState(false);
  const adding = addingNow || params.get("add") === "1";
  const list = useServerList<StudentRow, Filters>(["admin", "students", "list"], (p) => api.students(p), {
    initialFilters: { sort: "newest" },
  });
  const f = list.filters;
  const counts = useTabCounts(["admin", "students"], TABS, (t) => api.students({ page: 1, limit: 1, enrolled: tabFilter(t) }));
  const tab: Tab = f.enrolled === undefined ? "all" : f.enrolled ? "in" : "none";
  const closeAdd = () => {
    setAdding(false);
    if (params.get("add")) router.replace("/students");
  };

  return (
    <div>
      <PageHeader
        title="Students"
        crumbs={[{ label: "Students" }, { label: "All students" }]}
        hint="Every child who has signed in on the app or website. Open one to see their programs, payments, classes, tests and full history."
      >
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>
          Enroll student
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <StatusTabs<Tab>
        value={tab}
        onChange={(t) => list.setFilter("enrolled", tabFilter(t))}
        tabs={[
          { value: "all", label: "All", count: counts.all },
          { value: "in", label: "In a program", count: counts.in },
          { value: "none", label: "Not in any program", count: counts.none },
        ]}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="students"
              title="Students"
              columns={[
                { title: "Name", value: (r) => r.name },
                { title: "Class", value: (r) => r.grade },
                { title: "Parent's mobile", value: (r) => formatPhone(r.phone) },
                { title: "Programs", value: (r) => r.programs.join("; ") },
                { title: "Joined through", value: (r) => r.sources.map((x) => SOURCE_LABEL[x]?.label ?? x).join(", ") },
                { title: "Last active", value: (r) => r.lastActiveAt },
                { title: "Joined", value: (r) => r.joinedAt },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search name or mobile number…" value={list.search} onChange={list.setSearch} />
          <Select allowClear placeholder="Class" className="!w-32" value={f.grade} onChange={(v) => list.setFilter("grade", v)} options={GRADES} />
          <Select
            allowClear
            placeholder="Joined through"
            className="!w-44"
            value={f.source}
            onChange={(v) => list.setFilter("source", v)}
            options={Object.entries(SOURCE_LABEL).map(([value, s]) => ({ value, label: s.label }))}
          />
          <BatchSelect allowClear placeholder="Batch" className="!w-60" value={f.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
          <Select
            className="!w-40"
            value={f.sort}
            onChange={(v) => list.setFilter("sort", v)}
            options={[
              { value: "newest", label: "Newest first" },
              { value: "oldest", label: "Oldest first" },
              { value: "name", label: "Name A–Z" },
            ]}
          />
        </ListToolbar>
        <DataTable<StudentRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          scroll={{ x: 1050 }}
          pager={list.pagination}
          onRow={(r) => ({ onClick: () => router.push(`/students/${r.id}`), className: "cursor-pointer" })}
          locale={{ emptyText: <EmptyState title="No students match" hint="Try another search or clear the filters." /> }}
          columns={[
            {
              title: "Student",
              dataIndex: "name",
              render: (_, r) => (
                <TwoLine
                  title={r.name || "Profile not filled"}
                  sub={formatPhone(r.phone)}
                  href={`/students/${r.id}`}
                  leading={<Avatar className="!bg-orange-100 !font-bold !text-orange-600">{(r.name || "?").slice(0, 1).toUpperCase()}</Avatar>}
                />
              ),
            },
            { title: "Class", dataIndex: "grade", width: 90, render: (v: number | null) => (v ? `Class ${v}` : <span className="text-slate-400">–</span>) },
            {
              title: "Programs",
              key: "programs",
              render: (_, r) =>
                r.programs.length ? (
                  <Tooltip title={r.programs.join(" · ")}>
                    <div className="flex flex-wrap gap-1">
                      {r.programs.slice(0, 2).map((p) => (
                        <Tag key={p} className="!m-0 max-w-[220px] truncate">
                          {p}
                        </Tag>
                      ))}
                      {r.programs.length > 2 ? <Tag className="!m-0">+{r.programs.length - 2}</Tag> : null}
                    </div>
                  </Tooltip>
                ) : (
                  <span className="text-slate-400">None</span>
                ),
            },
            {
              title: "Through",
              dataIndex: "sources",
              width: 150,
              render: (v: string[]) =>
                v.length ? (
                  <div className="flex flex-wrap gap-1">
                    {v.map((s) => (
                      <Badge key={s} tone={SOURCE_LABEL[s]?.tone}>
                        {SOURCE_LABEL[s]?.label ?? s}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <Badge>Signed up</Badge>
                ),
            },
            { title: "Last active", dataIndex: "lastActiveAt", width: 130, render: (v: string | null) => <Ago at={v} /> },
            { title: "Joined", dataIndex: "joinedAt", width: 130, render: (v: string) => <When at={v} withTime={false} /> },
            actionColumn<StudentRow>((r) => (
              <RowActions
                actions={[
                  { key: "view", label: "View student 360", icon: <EyeOutlined />, href: `/students/${r.id}` },
                  { key: "call", label: "Call parent", icon: <PhoneOutlined />, onClick: () => (window.location.href = `tel:${r.phone}`) },
                ]}
              />
            )),
          ]}
        />
      </Panel>
      {adding ? <AddStudent onClose={closeAdd} /> : null}
    </div>
  );
}

function AddStudent({ onClose }: { onClose: () => void }) {
  const api = useManageApi();
  const router = useRouter();
  const action = useAction(["admin", "students"]);
  const [form] = Form.useForm<{ name: string; phone: string; grade: number }>();
  return (
    <Modal open title="Enroll student" okText="Add" confirmLoading={action.isPending} onOk={form.submit} onCancel={onClose}>
      <p className="text-sm text-slate-500">For a family who paid outside the website, e.g. by bank transfer. Give them a program on the next screen.</p>
      <Form
        form={form}
        layout="vertical"
        onFinish={(v) =>
          action.mutate({
            run: async () => router.push(`/students/${(await api.studentCreate(v)).id}`),
            done: "Student added. Now choose a program.",
          })
        }
      >
        <Form.Item name="name" label="Child's name" rules={[{ required: true, whitespace: true, message: "Enter a name" }]}>
          <Input maxLength={120} />
        </Form.Item>
        <Form.Item
          name="phone"
          label="Parent's mobile number"
          extra="They sign in to the app with this number."
          rules={[{ required: true, pattern: /^[6-9]\d{9}$/, message: "Enter a 10-digit mobile number" }]}
        >
          <Input addonBefore="+91" inputMode="numeric" maxLength={10} />
        </Form.Item>
        <Form.Item name="grade" label="Class" rules={[{ required: true, message: "Choose a class" }]}>
          <Select options={GRADES} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
