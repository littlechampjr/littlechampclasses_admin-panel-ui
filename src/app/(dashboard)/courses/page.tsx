"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Drawer, Form, Input, InputNumber, Radio, Select, Switch, Tooltip } from "antd";
import { CheckCircleOutlined, EyeInvisibleOutlined, EyeOutlined, PlusOutlined, StopOutlined } from "@ant-design/icons";
import { adminApi, type CourseRow } from "@/lib/api/adminApi";
import { CourseKind, TRACKS } from "@/components/admin/courseBits";
import { EmptyState, LoadError, PageHeader, Panel, When, errorText, inr, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn, useTabCounts } from "@/components/admin/erp";

const STATUSES = ["all", "published", "draft"] as const;
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Filters = {
  status: "all" | "draft" | "published";
  kind?: "demo" | "paid";
  track?: string;
  sort: "updated" | "newest" | "title";
};

export default function CoursesAdminPage() {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const router = useRouter();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<React.Key[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form] = Form.useForm();
  const list = useServerList<CourseRow, Filters>(["admin", "courses", "list"], (p) => adminApi.coursesList(token!, p), {
    initialFilters: { status: "all", sort: "updated" },
  });
  const f = list.filters;
  const counts = useTabCounts(["admin", "courses"], STATUSES, (status) => adminApi.coursesList(token!, { page: 1, limit: 1, status }));

  const bulk = useMutation({
    mutationFn: (payload: { courseIds: string[]; action: "deactivate" | "publish" | "draft" }) => adminApi.courseBulk(token!, payload),
    onSuccess: (data) => {
      void message.success(`Updated ${data.affected} courses`);
      void qc.invalidateQueries({ queryKey: ["admin", "courses"] });
      setSelected([]);
    },
    onError: (e) => void message.error(errorText(e)),
  });

  const createCourse = useMutation({
    mutationFn: (values: Record<string, unknown>) => adminApi.courseCreate(token!, values),
    onSuccess: ({ id }) => {
      void message.success("Course created. Add faculty, a batch and classes next.");
      setDrawerOpen(false);
      form.resetFields();
      void qc.invalidateQueries({ queryKey: ["admin", "courses"] });
      router.push(`/courses/${id}`);
    },
    onError: (e) => void message.error(errorText(e)),
  });

  return (
    <div>
      <PageHeader
        title="Courses"
        crumbs={[{ label: "Academics" }, { label: "Courses" }]}
        hint="A course has faculty (teacher + subject), one or more batches, and a timetable of live classes for each batch. Demo classes are booked from the website and app; paid programs are bought through checkout."
      >
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawerOpen(true)}>
          New course
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <StatusTabs<Filters["status"]>
        value={f.status}
        onChange={(v) => list.setFilter("status", v)}
        tabs={[
          { value: "all", label: "All", count: counts.all },
          { value: "published", label: "Published", count: counts.published },
          { value: "draft", label: "Draft (hidden)", count: counts.draft },
        ]}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="courses"
              title="Courses"
              columns={[
                { title: "Title", value: (r) => r.marketingTitle || r.title },
                { title: "Web address", value: (r) => `/${r.slug}` },
                { title: "Type", value: (r) => (r.bookDemoEnabled ? "Demo class" : "Paid program") },
                { title: "Price (₹)", value: (r) => r.pricePaise / 100 },
                { title: "Status", value: (r) => (r.status === "draft" ? "Draft" : r.isActive ? "Live" : "Inactive") },
                { title: "Faculty", value: (r) => r.faculty },
                { title: "Batches", value: (r) => r.batches },
                { title: "Students", value: (r) => r.students },
                { title: "Upcoming classes", value: (r) => r.upcomingClasses },
                { title: "Edited", value: (r) => r.updatedAt },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search title or web address…" value={list.search} onChange={list.setSearch} />
          <Select
            allowClear
            placeholder="Type"
            className="!w-40"
            value={f.kind}
            onChange={(v) => list.setFilter("kind", v)}
            options={[
              { value: "demo", label: "Demo classes" },
              { value: "paid", label: "Paid programs" },
            ]}
          />
          <Select allowClear placeholder="Track" className="!w-36" value={f.track} onChange={(v) => list.setFilter("track", v)} options={TRACKS} />
          <Select
            className="!w-40"
            value={f.sort}
            onChange={(v) => list.setFilter("sort", v)}
            options={[
              { value: "updated", label: "Recently edited" },
              { value: "newest", label: "Newest" },
              { value: "title", label: "Title A–Z" },
            ]}
          />
          {selected.length ? (
            <Select
              placeholder={`${selected.length} selected…`}
              className="!w-48"
              value={null}
              onChange={(action) => action && bulk.mutate({ courseIds: selected as string[], action })}
              options={[
                { value: "publish", label: "Publish selected" },
                { value: "draft", label: "Hide (mark draft)" },
                { value: "deactivate", label: "Deactivate" },
              ]}
            />
          ) : null}
        </ListToolbar>
        <DataTable<CourseRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          scroll={{ x: 1150 }}
          pager={list.pagination}
          onRow={(r) => ({ onClick: () => router.push(`/courses/${r.id}`), className: "cursor-pointer" })}
          rowSelection={{ selectedRowKeys: selected, onChange: setSelected }}
          locale={{ emptyText: <EmptyState title="No courses match" /> }}
          columns={[
            {
              title: "Course",
              dataIndex: "title",
              width: 320,
              render: (_, r) => (
                <TwoLine
                  title={r.marketingTitle || r.title}
                  sub={<span className="font-mono text-[11.5px] text-orange-600">/{r.slug}</span>}
                  href={`/courses/${r.id}`}
                  leading={
                    <div className="size-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-gradient-to-br from-orange-100 to-amber-50">
                      {r.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.thumbnailUrl} alt="" className="size-full object-cover" />
                      ) : null}
                    </div>
                  }
                />
              ),
            },
            { title: "Type", key: "kind", width: 190, render: (_, r) => <CourseKind c={r} /> },
            {
              title: "Price",
              dataIndex: "pricePaise",
              width: 110,
              align: "right",
              render: (v: number, r) => (
                <div className="leading-tight">
                  <div className="font-semibold tabular-nums">{inr(v / 100)}</div>
                  {r.compareAtPricePaise ? <div className="text-xs text-slate-400 line-through">{inr(r.compareAtPricePaise / 100)}</div> : null}
                </div>
              ),
            },
            {
              title: "Status",
              key: "status",
              width: 130,
              render: (_, r) =>
                r.status === "draft" ? (
                  <Tooltip title="Hidden from the website and app">
                    <span>
                      <Badge tone="slate">Draft</Badge>
                    </span>
                  </Tooltip>
                ) : r.isActive ? (
                  <Badge tone="green" dot>
                    Live
                  </Badge>
                ) : (
                  <Badge tone="red">Inactive</Badge>
                ),
            },
            { title: "Faculty", dataIndex: "faculty", width: 90, align: "right" },
            { title: "Batches", dataIndex: "batches", width: 90, align: "right" },
            { title: "Students", dataIndex: "students", width: 100, align: "right" },
            {
              title: "Upcoming classes",
              dataIndex: "upcomingClasses",
              width: 150,
              align: "right",
              render: (v: number) => (v ? v : <span className="font-medium text-amber-600">None planned</span>),
            },
            { title: "Edited", dataIndex: "updatedAt", width: 120, render: (v: string) => <When at={v} withTime={false} /> },
            actionColumn<CourseRow>((r) => (
              <RowActions
                actions={[
                  { key: "open", label: "Open workspace", icon: <EyeOutlined />, href: `/courses/${r.id}` },
                  {
                    key: "publish",
                    label: "Publish",
                    icon: <CheckCircleOutlined />,
                    divider: true,
                    hidden: r.status === "published" && r.isActive,
                    onClick: () => bulk.mutate({ courseIds: [r.id], action: "publish" }),
                  },
                  {
                    key: "draft",
                    label: "Hide (mark draft)",
                    icon: <EyeInvisibleOutlined />,
                    hidden: r.status === "draft",
                    onClick: () => bulk.mutate({ courseIds: [r.id], action: "draft" }),
                  },
                  {
                    key: "deactivate",
                    label: "Deactivate",
                    icon: <StopOutlined />,
                    danger: true,
                    hidden: !r.isActive,
                    confirm: { title: `Deactivate “${r.title}”?`, content: "Families stop seeing it. Enrolled children keep their classes.", okText: "Deactivate" },
                    onClick: () => bulk.mutateAsync({ courseIds: [r.id], action: "deactivate" }),
                  },
                ]}
              />
            )),
          ]}
        />
      </Panel>

      <Drawer title="New course" open={drawerOpen} onClose={() => setDrawerOpen(false)} size={560}>
        <Form
          layout="vertical"
          form={form}
          initialValues={{ kind: "demo", track: "after-school", status: "draft", isActive: true, priceRupees: 1 }}
          onFinish={(v) => {
            const tags = typeof v.tags === "string" ? v.tags.split(",").map((s: string) => s.trim()).filter(Boolean) : [];
            createCourse.mutate({
              title: v.title,
              slug: v.slug,
              description: v.description,
              detailDescription: v.detailDescription,
              track: v.track,
              status: v.status,
              isActive: v.isActive,
              tags,
              bookDemoEnabled: v.kind === "demo",
              isDemo: v.kind === "demo",
              pricePaise: Math.round(Number(v.priceRupees) * 100),
              compareAtPricePaise: v.compareAtRupees ? Math.round(Number(v.compareAtRupees) * 100) : null,
            });
          }}
        >
          <Form.Item name="kind" label="What is it?">
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              options={[
                { value: "demo", label: "Demo class (booked for a small fee)" },
                { value: "paid", label: "Paid program" },
              ]}
            />
          </Form.Item>
          <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true }]}>
            <Input
              placeholder="Learn Maths: Patterns & Play"
              onChange={(e) => {
                if (!form.isFieldTouched("slug"))
                  form.setFieldValue(
                    "slug",
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, ""),
                  );
              }}
            />
          </Form.Item>
          <Form.Item name="slug" label="Web address" extra="littlechampjunior.com/courses/…" rules={[{ required: true, pattern: /^[a-z0-9-]+$/, message: "Lowercase letters, numbers and dashes" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Short description (cards)" rules={[{ required: true, whitespace: true }]}>
            <Input.TextArea rows={2} maxLength={400} showCount />
          </Form.Item>
          <Form.Item name="detailDescription" label="Course page description" rules={[{ required: true, whitespace: true, message: "Shown on the course page" }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="priceRupees" label="Price (₹)" rules={[{ required: true }]}>
              <InputNumber min={0} className="!w-full" />
            </Form.Item>
            <Form.Item name="compareAtRupees" label="Strike-through price (₹)">
              <InputNumber min={0} className="!w-full" />
            </Form.Item>
            <Form.Item name="track" label="Track" rules={[{ required: true }]}>
              <Select options={TRACKS} />
            </Form.Item>
            <Form.Item name="status" label="Visibility">
              <Select
                options={[
                  { value: "draft", label: "Draft (hidden)" },
                  { value: "published", label: "Published" },
                ]}
              />
            </Form.Item>
          </div>
          <Form.Item name="isActive" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="tags" label="Tags (comma separated)">
            <Input placeholder="CBSE, ICSE" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={createCourse.isPending} block size="large">
            Create course
          </Button>
        </Form>
      </Drawer>
    </div>
  );
}
