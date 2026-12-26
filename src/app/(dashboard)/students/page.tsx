"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar, Button, Form, Input, Modal, Select, Table, Tag, Tooltip } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import {
  Ago,
  BatchSelect,
  EmptyState,
  LoadError,
  PageHeader,
  Panel,
  PhoneLink,
  Toolbar,
  When,
  useAction,
  useManageApi,
  useServerList,
} from "@/components/admin/shared";
import { GRADES } from "@/lib/grades";
import type { StudentRow } from "@/lib/api/manageApi";

type Filters = {
  grade?: number;
  enrolled?: boolean;
  source?: "book_demo" | "program" | "admin";
  batchId?: string;
  sort: "newest" | "oldest" | "name";
};

const SOURCE_LABEL: Record<string, { label: string; color: string }> = {
  book_demo: { label: "Demo", color: "orange" },
  program: { label: "Paid", color: "green" },
  admin: { label: "Added by admin", color: "blue" },
};

export default function StudentsPage() {
  const api = useManageApi();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const list = useServerList<StudentRow, Filters>(["admin", "students", "list"], (p) => api.students(p), {
    initialFilters: { sort: "newest" },
  });
  const f = list.filters;

  return (
    <div>
      <PageHeader
        title="Students"
        crumbs={[{ label: "Learners" }, { label: "Students" }]}
        hint="Every child who has signed in on the app or website. Open one to see their programs, payments, classes, tests and full history."
      >
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>
          Add student
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <Toolbar>
          <Input.Search
            allowClear
            placeholder="Name or mobile number"
            className="!w-72"
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
          />
          <Select allowClear placeholder="Class" className="!w-32" value={f.grade} onChange={(v) => list.setFilter("grade", v)} options={GRADES} />
          <Select
            allowClear
            placeholder="Programs"
            className="!w-44"
            value={f.enrolled === undefined ? undefined : f.enrolled ? "1" : "0"}
            onChange={(v) => list.setFilter("enrolled", v === undefined ? undefined : v === "1")}
            options={[
              { value: "1", label: "In a program" },
              { value: "0", label: "Not in any program" },
            ]}
          />
          <Select
            allowClear
            placeholder="Joined through"
            className="!w-44"
            value={f.source}
            onChange={(v) => list.setFilter("source", v)}
            options={Object.entries(SOURCE_LABEL).map(([value, s]) => ({ value, label: s.label }))}
          />
          <BatchSelect allowClear placeholder="Batch" className="!w-64" value={f.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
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
          <span className="ml-auto text-sm text-slate-500">{list.total.toLocaleString("en-IN")} students</span>
        </Toolbar>
        <Table<StudentRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          scroll={{ x: 1000 }}
          pagination={{ ...list.pagination, className: "!px-5" }}
          onRow={(r) => ({ onClick: () => router.push(`/students/${r.id}`), className: "cursor-pointer" })}
          locale={{ emptyText: <EmptyState title="No students match" hint="Try another search or clear the filters." /> }}
          columns={[
            {
              title: "Student",
              key: "name",
              render: (_, r) => (
                <div className="flex items-center gap-3">
                  <Avatar className="!bg-orange-100 !font-bold !text-orange-600">{(r.name || "?").slice(0, 1).toUpperCase()}</Avatar>
                  <div>
                    <Link href={`/students/${r.id}`} className="font-semibold" onClick={(e) => e.stopPropagation()}>
                      {r.name || "Profile not filled"}
                    </Link>
                    <div className="text-xs text-slate-500">{r.grade ? `Class ${r.grade}` : "Class not set"}</div>
                  </div>
                </div>
              ),
            },
            { title: "Parent's mobile", dataIndex: "phone", width: 170, render: (v: string) => <span onClick={(e) => e.stopPropagation()}><PhoneLink phone={v} /></span> },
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
                  v.map((s) => (
                    <Tag key={s} color={SOURCE_LABEL[s]?.color} variant="filled" className="!mb-1">
                      {SOURCE_LABEL[s]?.label ?? s}
                    </Tag>
                  ))
                ) : (
                  <span className="text-slate-400">Signed up</span>
                ),
            },
            { title: "Last active", dataIndex: "lastActiveAt", width: 130, render: (v: string | null) => <Ago at={v} /> },
            { title: "Joined", dataIndex: "joinedAt", width: 130, render: (v: string) => <When at={v} withTime={false} /> },
          ]}
        />
      </Panel>
      {adding ? <AddStudent onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

function AddStudent({ onClose }: { onClose: () => void }) {
  const api = useManageApi();
  const router = useRouter();
  const action = useAction(["admin", "students"]);
  const [form] = Form.useForm<{ name: string; phone: string; grade: number }>();
  return (
    <Modal open title="Add student" okText="Add" confirmLoading={action.isPending} onOk={form.submit} onCancel={onClose}>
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
