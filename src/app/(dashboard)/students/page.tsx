"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Form, Input, Modal, Select, Table, Tag } from "antd";
import dayjs from "dayjs";
import { LoadError, PageHeader, useAction, useManageApi } from "@/components/admin/shared";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { GRADES } from "@/lib/grades";
import type { StudentRow } from "@/lib/api/manageApi";

export default function StudentsPage() {
  const api = useManageApi();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const text = useDebouncedValue(search, 300);
  const list = useQuery({
    queryKey: ["admin", "students", "list", page, text],
    queryFn: () => api.students(page, text),
    placeholderData: (p) => p,
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Students" hint="Everyone who has signed in on the app or website.">
        <Button type="primary" onClick={() => setAdding(true)}>
          Add student
        </Button>
      </PageHeader>
      <Input.Search
        allowClear
        placeholder="Search name or mobile number"
        className="max-w-sm"
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <LoadError error={list.error} />
      <Table<StudentRow>
        bordered
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data?.students ?? []}
        scroll={{ x: true }}
        pagination={{ current: page, pageSize: 20, total: list.data?.total ?? 0, onChange: setPage, showSizeChanger: false }}
        columns={[
          { title: "Name", dataIndex: "name", render: (v: string, r) => <Link href={`/students/${r.id}`}>{v || "Profile not filled"}</Link> },
          { title: "Mobile", dataIndex: "phone" },
          { title: "Class", dataIndex: "grade", render: (v: number | null) => v ?? "–" },
          {
            title: "Programs",
            dataIndex: "programs",
            render: (v: string[]) => (v.length ? v.map((p) => <Tag key={p}>{p}</Tag>) : "None"),
          },
          { title: "Joined", dataIndex: "joinedAt", render: (v: string) => dayjs(v).format("D MMM YYYY") },
        ]}
      />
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
