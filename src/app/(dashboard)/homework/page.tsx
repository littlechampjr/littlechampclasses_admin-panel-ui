"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, DatePicker, Drawer, Form, Input, Switch } from "antd";
import { DeleteOutlined, EditOutlined, PaperClipOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { adminApi, type AssignmentRow } from "@/lib/api/adminApi";
import { CourseBatchSelect, CourseSelect, EmptyState, FIVE_PM, LoadError, PageHeader, Panel, When, errorText, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, IdCode, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn, useTabCounts } from "@/components/admin/erp";

const WHEN = ["all", "upcoming", "past"] as const;
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Values = { courseId: string; batchId?: string | null; title: string; description?: string; dueAt: Dayjs; attachmentUrl?: string; isActive: boolean };
type Filters = { courseId?: string; when: "upcoming" | "past" | "all" };

export default function HomeworkPage() {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AssignmentRow | "new" | null>(null);
  const [form] = Form.useForm<Values>();
  const formCourse = Form.useWatch("courseId", form);
  const list = useServerList<AssignmentRow, Filters>(["admin", "assignments"], (p) => adminApi.assignmentsList(token!, p), {
    initialFilters: { when: "all" },
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin", "assignments"] });
  const counts = useTabCounts(["admin", "assignments"], WHEN, (when) => adminApi.assignmentsList(token!, { page: 1, limit: 1, when }));

  const save = useMutation<unknown, unknown, Values>({
    mutationFn: (v) => {
      const body = {
        batchId: v.batchId || null,
        title: v.title.trim(),
        description: v.description?.trim() ?? "",
        dueAt: v.dueAt.toISOString(),
        attachmentUrl: v.attachmentUrl?.trim() ?? "",
        isActive: v.isActive,
      };
      return editing && editing !== "new" ? adminApi.assignmentPatch(token!, editing.id, body) : adminApi.assignmentCreate(token!, { ...body, courseId: v.courseId });
    },
    onSuccess: () => {
      void message.success("Homework saved");
      setEditing(null);
      refresh();
    },
    onError: (e) => void message.error(errorText(e)),
  });
  const del = useMutation({
    mutationFn: (id: string) => adminApi.assignmentDelete(token!, id),
    onSuccess: () => {
      void message.success("Homework deleted");
      refresh();
    },
    onError: (e) => void message.error(errorText(e)),
  });

  return (
    <div>
      <PageHeader title="Homework" crumbs={[{ label: "Academics" }, { label: "Homework" }]} hint="Worksheets and PDFs for a course or one of its batches. Children see them in the app and on the website.">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          New homework
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <StatusTabs<Filters["when"]>
        value={list.filters.when}
        onChange={(v) => list.setFilter("when", v)}
        tabs={[
          { value: "all", label: "All", count: counts.all },
          { value: "upcoming", label: "Due ahead", count: counts.upcoming },
          { value: "past", label: "Past due", count: counts.past },
        ]}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="homework"
              title="Homework"
              columns={[
                { title: "Title", value: (r) => r.title },
                { title: "Instructions", value: (r) => r.description },
                { title: "Course", value: (r) => r.course },
                { title: "Batch", value: (r) => r.batchCode || "All batches" },
                { title: "Due", value: (r) => dayjs(r.dueAt).format("D MMM YYYY, h:mm A") },
                { title: "File", value: (r) => r.attachmentUrl },
                { title: "Shown", value: (r) => r.isActive },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search title or instructions…" value={list.search} onChange={list.setSearch} />
          <CourseSelect allowClear placeholder="All courses" className="!w-64" value={list.filters.courseId} onChange={(v) => list.setFilter("courseId", v as string | undefined)} />
        </ListToolbar>
        <DataTable<AssignmentRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pager={list.pagination}
          scroll={{ x: 960 }}
          locale={{ emptyText: <EmptyState title="No homework" /> }}
          columns={[
            {
              title: "Homework",
              dataIndex: "title",
              render: (v: string, r) => <TwoLine title={v} sub={r.description || undefined} />,
            },
            { title: "Course", dataIndex: "course", width: 220 },
            { title: "Batch", dataIndex: "batchCode", width: 120, render: (v: string) => (v ? <IdCode>{v}</IdCode> : <span className="text-slate-500">All batches</span>) },
            {
              title: "Due",
              dataIndex: "dueAt",
              width: 180,
              render: (v: string) => (
                <span className={dayjs(v).isBefore(dayjs()) ? "text-slate-500" : ""}>
                  <When at={v} />
                </span>
              ),
            },
            {
              title: "File",
              dataIndex: "attachmentUrl",
              width: 80,
              render: (v: string) =>
                v ? (
                  <a href={v} target="_blank" rel="noreferrer">
                    <PaperClipOutlined /> Open
                  </a>
                ) : (
                  "–"
                ),
            },
            { title: "Status", dataIndex: "isActive", width: 100, render: (v: boolean) => (v ? <Badge tone="green">Shown</Badge> : <Badge>Hidden</Badge>) },
            actionColumn<AssignmentRow>((row) => (
              <RowActions
                actions={[
                  { key: "edit", label: "Edit", icon: <EditOutlined />, onClick: () => setEditing(row) },
                  { key: "file", label: "Open file", icon: <PaperClipOutlined />, hidden: !row.attachmentUrl, onClick: () => window.open(row.attachmentUrl, "_blank", "noopener") },
                  {
                    key: "delete",
                    label: "Delete",
                    icon: <DeleteOutlined />,
                    danger: true,
                    divider: true,
                    confirm: { title: "Delete this homework?", okText: "Delete" },
                    onClick: () => del.mutateAsync(row.id),
                  },
                ]}
              />
            )),
          ]}
        />
      </Panel>
      <Drawer title={editing === "new" ? "New homework" : "Edit homework"} open={editing !== null} onClose={() => setEditing(null)} size={520} destroyOnHidden>
        {editing ? (
          <Form<Values>
            form={form}
            layout="vertical"
            initialValues={
              editing === "new"
                ? { isActive: true, courseId: list.filters.courseId }
                : { ...editing, batchId: editing.batchId ?? null, dueAt: dayjs(editing.dueAt) }
            }
            onValuesChange={(c) => {
              if ("courseId" in c) form.setFieldValue("batchId", null);
            }}
            onFinish={(v) => save.mutate(v)}
          >
            <Form.Item name="courseId" label="Course" rules={[{ required: true }]}>
              <CourseSelect disabled={editing !== "new"} />
            </Form.Item>
            <Form.Item name="batchId" label="Batch" extra="Leave empty for every batch of the course.">
              <CourseBatchSelect courseId={formCourse} allowClear placeholder="All batches" />
            </Form.Item>
            <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true }]}>
              <Input maxLength={300} />
            </Form.Item>
            <Form.Item name="description" label="Instructions">
              <Input.TextArea autoSize={{ minRows: 3, maxRows: 10 }} />
            </Form.Item>
            <Form.Item name="dueAt" label="Due" rules={[{ required: true }]}>
              <DatePicker showTime={{ format: "h:mm A", minuteStep: 5, defaultOpenValue: FIVE_PM }} format="ddd D MMM YYYY, h:mm A" className="!w-full" />
            </Form.Item>
            <Form.Item name="attachmentUrl" label="PDF or file link" rules={[{ type: "url", message: "Enter a full link" }]}>
              <Input placeholder="https://…" />
            </Form.Item>
            <Form.Item name="isActive" label="Shown to children" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={save.isPending} block>
              Save
            </Button>
          </Form>
        ) : null}
      </Drawer>
    </div>
  );
}
