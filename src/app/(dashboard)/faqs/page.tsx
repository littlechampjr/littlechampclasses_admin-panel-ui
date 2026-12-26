"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Drawer, Form, Input, InputNumber, Popconfirm, Segmented, Space, Switch, Table, Tag } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { adminApi, type FaqRow } from "@/lib/api/adminApi";
import { CourseSelect, EmptyState, LoadError, PageHeader, Panel, Toolbar, errorText, useServerList } from "@/components/admin/shared";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Values = { question: string; answer: string; courseIds?: string[]; isActive: boolean; sortOrder?: number };

export default function FaqsPage() {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<FaqRow | "new" | null>(null);
  const list = useServerList<FaqRow, { active?: boolean; courseId?: string }>(["admin", "faqs"], (p) => adminApi.faqsList(token!, p));
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin", "faqs"] });

  const save = useMutation<unknown, unknown, Values>({
    mutationFn: (v) => {
      const body = { ...v, question: v.question.trim(), answer: v.answer.trim(), courseIds: v.courseIds ?? [] };
      return editing && editing !== "new" ? adminApi.faqPatch(token!, editing.id, body) : adminApi.faqCreate(token!, body);
    },
    onSuccess: () => {
      void message.success("FAQ saved");
      setEditing(null);
      refresh();
    },
    onError: (e) => void message.error(errorText(e)),
  });
  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => adminApi.faqPatch(token!, id, body),
    onSuccess: refresh,
    onError: (e) => void message.error(errorText(e)),
  });
  const del = useMutation({
    mutationFn: (id: string) => adminApi.faqDelete(token!, id),
    onSuccess: () => {
      void message.success("FAQ deleted");
      refresh();
    },
    onError: (e) => void message.error(errorText(e)),
  });

  return (
    <div>
      <PageHeader title="FAQs" crumbs={[{ label: "System" }, { label: "FAQs" }]} hint="Questions and answers shown on the website. Link one to courses to show it only on those course pages.">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          Add FAQ
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <Toolbar>
          <Input.Search allowClear placeholder="Question or answer" className="!w-64" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
          <Segmented
            value={list.filters.active === undefined ? "all" : list.filters.active ? "on" : "off"}
            onChange={(v) => list.setFilter("active", v === "all" ? undefined : v === "on")}
            options={[
              { value: "all", label: "All" },
              { value: "on", label: "Shown" },
              { value: "off", label: "Hidden" },
            ]}
          />
          <CourseSelect allowClear placeholder="Any course" className="!w-64" value={list.filters.courseId} onChange={(v) => list.setFilter("courseId", v as string | undefined)} />
        </Toolbar>
        <Table<FaqRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pagination={{ ...list.pagination, className: "!px-5" }}
          locale={{ emptyText: <EmptyState title="No FAQs" /> }}
          columns={[
            { title: "Question", dataIndex: "question", width: "32%", render: (v: string) => <span className="font-medium text-slate-800">{v}</span> },
            { title: "Answer", dataIndex: "answer", ellipsis: true },
            {
              title: "Where",
              dataIndex: "courseIds",
              width: 140,
              render: (v: string[]) => (v.length ? <Tag>{v.length} course{v.length > 1 ? "s" : ""}</Tag> : <Tag color="orange">Everywhere</Tag>),
            },
            {
              title: "Shown",
              dataIndex: "isActive",
              width: 90,
              render: (v: boolean, row) => <Switch size="small" checked={v !== false} onChange={(c) => patch.mutate({ id: row.id, body: { isActive: c } })} />,
            },
            {
              title: "",
              key: "a",
              width: 140,
              render: (_, row) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => setEditing(row)}>
                    Edit
                  </Button>
                  <Popconfirm title="Delete this FAQ?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => del.mutate(row.id)}>
                    <Button type="link" size="small" danger>
                      Delete
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Panel>
      <Drawer title={editing === "new" ? "Add FAQ" : "Edit FAQ"} open={editing !== null} onClose={() => setEditing(null)} size={520} destroyOnHidden>
        {editing ? (
          <Form<Values>
            layout="vertical"
            initialValues={editing === "new" ? { isActive: true, courseIds: [] } : editing}
            onFinish={(v) => save.mutate(v)}
          >
            <Form.Item name="question" label="Question" rules={[{ required: true, whitespace: true }]}>
              <Input.TextArea autoSize={{ minRows: 2 }} maxLength={500} />
            </Form.Item>
            <Form.Item name="answer" label="Answer" rules={[{ required: true, whitespace: true }]}>
              <Input.TextArea autoSize={{ minRows: 5, maxRows: 14 }} />
            </Form.Item>
            <Form.Item name="courseIds" label="Show on these course pages" extra="Leave empty to show it everywhere.">
              <CourseSelect mode="multiple" allowClear placeholder="Everywhere" />
            </Form.Item>
            <div className="grid grid-cols-2 gap-4">
              <Form.Item name="sortOrder" label="Order">
                <InputNumber className="!w-full" />
              </Form.Item>
              <Form.Item name="isActive" label="Shown" valuePropName="checked">
                <Switch />
              </Form.Item>
            </div>
            <Button type="primary" htmlType="submit" loading={save.isPending} block>
              Save
            </Button>
          </Form>
        ) : null}
      </Drawer>
    </div>
  );
}
