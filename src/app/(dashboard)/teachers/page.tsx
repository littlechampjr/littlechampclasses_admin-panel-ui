"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Avatar, Button, Drawer, Form, Input, InputNumber, Select, Space, Switch, Tooltip, Typography, Upload } from "antd";
import { DeleteOutlined, EditOutlined, PhoneOutlined, PlusOutlined, UploadOutlined } from "@ant-design/icons";
import type { UploadRequestOption } from "@rc-component/upload/lib/interface";
import { ApiError } from "@/lib/api/http";
import { adminApi, type TeacherRow } from "@/lib/api/adminApi";
import { CourseSelect, EmptyState, LoadError, PageHeader, Panel, PhoneLink, formatPhone, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn, useTabCounts } from "@/components/admin/erp";

const TABS = ["all", "on", "off"] as const;
type Tab = (typeof TABS)[number];
const activeOf = (t: Tab) => (t === "all" ? undefined : t === "on");
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Filters = { active?: boolean; hasPhone?: boolean; courseId?: string };

type FormValues = {
  name: string;
  imageUrl?: string;
  bioLine?: string;
  subjectExpertise?: string;
  modalTagline?: string;
  highlights?: string[];
  displayOrder?: number;
  isActive?: boolean;
  phone?: string;
};

export default function TeachersPage() {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherRow | null>(null);
  const [form] = Form.useForm<FormValues>();
  const [imageUrl, setImageUrl] = useState<string>("");
  const [uploading, setUploading] = useState(false);

  const list = useServerList<TeacherRow, Filters>(["admin", "teachers", "list"], (p) => adminApi.teachersList(token!, p));
  const counts = useTabCounts(["admin", "teachers"], TABS, (t) => adminApi.teachersList(token!, { page: 1, limit: 1, active: activeOf(t) }));
  const tab: Tab = list.filters.active === undefined ? "all" : list.filters.active ? "on" : "off";

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        name: editing.name,
        imageUrl: editing.imageUrl,
        bioLine: editing.bioLine,
        subjectExpertise: (editing.subjectExpertise ?? []).join(", "),
        modalTagline: editing.modalTagline,
        highlights: editing.highlights?.length ? editing.highlights : [""],
        displayOrder: editing.displayOrder ?? 0,
        isActive: editing.isActive,
        phone: editing.phone,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ highlights: [""], displayOrder: 0, isActive: true });
    }
  }, [open, editing, form]);

  const closeDrawer = () => {
    setOpen(false);
    setEditing(null);
  };

  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => adminApi.teacherCreate(token!, body),
    onSuccess: () => {
      message.success("Teacher created");
      closeDrawer();
      void qc.invalidateQueries({ queryKey: ["admin", "teachers"] });
    },
    onError: (e) => message.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      adminApi.teacherPatch(token!, id, body),
    onSuccess: () => {
      message.success("Updated");
      closeDrawer();
      void qc.invalidateQueries({ queryKey: ["admin", "teachers"] });
    },
    onError: (e) => message.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const del = useMutation({
    mutationFn: (id: string) => adminApi.teacherDelete(token!, id),
    onSuccess: () => {
      message.success("Removed");
      void qc.invalidateQueries({ queryKey: ["admin", "teachers"] });
    },
    onError: (e) => message.error(e instanceof ApiError ? e.message : "Failed"),
  });

  async function handleUpload(opts: UploadRequestOption) {
    const file = opts.file as File;
    if (!file) return;
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const keySuffix = `teachers/${Date.now()}-${safeName}`;
      const signed = await adminApi.presignUpload(token!, {
        keySuffix,
        contentType: file.type || "application/octet-stream",
      });
      const put = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: signed.headers,
        body: file,
      });
      if (!put.ok) throw new Error(`Upload failed (${put.status})`);
      setImageUrl(signed.publicUrl);
      form.setFieldValue("imageUrl", signed.publicUrl);
      message.success("Image uploaded");
      opts.onSuccess?.({}, file as unknown as XMLHttpRequest);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Upload failed";
      message.error(msg);
      opts.onError?.(new Error(msg));
    } finally {
      setUploading(false);
    }
  }

  function onSubmit(values: FormValues) {
    const subjectExpertise =
      typeof values.subjectExpertise === "string"
        ? values.subjectExpertise.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
    const highlights = (values.highlights ?? [])
      .map((s) => (s ?? "").trim())
      .filter(Boolean);
    const body = {
      name: values.name.trim(),
      imageUrl: imageUrl || values.imageUrl || "",
      bioLine: (values.bioLine ?? "").trim(),
      subjectExpertise,
      modalTagline: (values.modalTagline ?? "").trim(),
      highlights,
      displayOrder: values.displayOrder ?? 0,
      isActive: values.isActive ?? true,
      phone: values.phone ?? "",
    };
    if (editing) {
      patch.mutate({ id: editing.id, body });
    } else {
      create.mutate(body);
    }
  }

  const edit = (row: TeacherRow | null) => {
    setEditing(row);
    setImageUrl(row?.imageUrl ?? "");
    setOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Teachers"
        crumbs={[{ label: "Academics" }, { label: "Teachers" }]}
        hint="Teachers shown on course pages. A teacher with a mobile number can sign in at littlechampjunior.com/teach to host live classes."
      >
        <Button type="primary" icon={<PlusOutlined />} onClick={() => edit(null)}>
          Add teacher
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <StatusTabs<Tab>
        value={tab}
        onChange={(t) => list.setFilter("active", activeOf(t))}
        tabs={[
          { value: "all", label: "All", count: counts.all },
          { value: "on", label: "Active", count: counts.on },
          { value: "off", label: "Inactive", count: counts.off },
        ]}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="teachers"
              title="Teachers"
              columns={[
                { title: "Name", value: (r) => r.name },
                { title: "Mobile", value: (r) => (r.phone ? formatPhone(r.phone) : "") },
                { title: "Teaches", value: (r) => r.courses.map((c) => `${c.subject} · ${c.course}`).join("; ") },
                { title: "Subjects", value: (r) => r.subjectExpertise.join(", ") },
                { title: "Upcoming classes", value: (r) => r.upcomingClasses },
                { title: "Active", value: (r) => r.isActive !== false },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search name, subject or mobile…" value={list.search} onChange={list.setSearch} />
          <Select
            allowClear
            placeholder="Studio sign-in"
            className="!w-44"
            value={list.filters.hasPhone === undefined ? undefined : list.filters.hasPhone ? "1" : "0"}
            onChange={(v) => list.setFilter("hasPhone", v === undefined ? undefined : v === "1")}
            options={[
              { value: "1", label: "Has mobile number" },
              { value: "0", label: "No mobile number" },
            ]}
          />
          <CourseSelect allowClear placeholder="Any course" className="!w-60" value={list.filters.courseId} onChange={(v) => list.setFilter("courseId", v as string | undefined)} />
        </ListToolbar>
        <DataTable<TeacherRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pager={list.pagination}
          scroll={{ x: 1050 }}
          locale={{ emptyText: <EmptyState title="No teachers" /> }}
          columns={[
            {
              title: "Teacher",
              dataIndex: "name",
              render: (v: string, row) => (
                <TwoLine
                  title={v}
                  sub={row.bioLine || row.modalTagline || undefined}
                  leading={
                    <Avatar src={row.imageUrl || undefined} size={40} className="!bg-orange-500">
                      {v?.[0] ?? "?"}
                    </Avatar>
                  }
                />
              ),
            },
            {
              title: "Teaches",
              dataIndex: "courses",
              render: (v: TeacherRow["courses"], row) =>
                v.length ? (
                  <Space size={[4, 4]} wrap>
                    {v.map((c) => (
                      <Link key={`${c.courseId}-${c.subject}`} href={`/courses/${c.courseId}`}>
                        <Badge tone="orange">
                          {c.subject} · {c.course}
                        </Badge>
                      </Link>
                    ))}
                  </Space>
                ) : row.subjectExpertise.length ? (
                  <span className="text-xs text-slate-500">{row.subjectExpertise.join(", ")} · not on a course</span>
                ) : (
                  <span className="text-slate-400">–</span>
                ),
            },
            {
              title: "Studio sign-in",
              dataIndex: "phone",
              width: 170,
              render: (v: string) =>
                v ? (
                  <PhoneLink phone={v} />
                ) : (
                  <Tooltip title="Add a mobile number so they can host live classes">
                    <span>
                      <Badge tone="amber">No mobile number</Badge>
                    </span>
                  </Tooltip>
                ),
            },
            { title: "Upcoming classes", dataIndex: "upcomingClasses", width: 140, align: "right" },
            { title: "Order", dataIndex: "displayOrder", width: 70, align: "right" },
            {
              title: "Active",
              dataIndex: "isActive",
              width: 80,
              render: (v: boolean, row) => <Switch size="small" checked={v !== false} onChange={(checked) => patch.mutate({ id: row.id, body: { isActive: checked } })} />,
            },
            actionColumn<TeacherRow>((row) => (
              <RowActions
                actions={[
                  { key: "edit", label: "Edit", icon: <EditOutlined />, onClick: () => edit(row) },
                  { key: "call", label: "Call", icon: <PhoneOutlined />, hidden: !row.phone, onClick: () => (window.location.href = `tel:+91${row.phone.replace(/\D/g, "").slice(-10)}`) },
                  {
                    key: "delete",
                    label: "Delete",
                    icon: <DeleteOutlined />,
                    danger: true,
                    divider: true,
                    confirm: {
                      title: `Delete ${row.name}?`,
                      content: row.courses.length ? "They are also removed from their courses' faculty." : undefined,
                      okText: "Delete",
                    },
                    onClick: () => del.mutateAsync(row.id),
                  },
                ]}
              />
            )),
          ]}
        />
      </Panel>
      <Drawer
        title={editing ? "Edit teacher" : "Create teacher"}
        open={open}
        onClose={closeDrawer}
        size={520}
        destroyOnHidden
      >
        <Form layout="vertical" form={form} onFinish={onSubmit}>
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Shubham Sir" />
          </Form.Item>

          <Form.Item
            name="phone"
            label="Mobile number for the teacher studio"
            extra="The teacher signs in to take live classes with this number. It is never shown to the public."
            rules={[{ pattern: /^[6-9]\d{9}$/, message: "Enter a 10-digit mobile number" }]}
          >
            <Input prefix="+91" inputMode="numeric" maxLength={10} />
          </Form.Item>

          <Form.Item label="Photo">
            <Space orientation="vertical" size={8} style={{ width: "100%" }}>
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="Teacher"
                  style={{
                    width: 120,
                    height: 120,
                    objectFit: "cover",
                    borderRadius: 12,
                    border: "1px solid #eee",
                  }}
                />
              ) : null}
              <Upload
                accept="image/*"
                showUploadList={false}
                customRequest={handleUpload}
                disabled={uploading}
              >
                <Button icon={<UploadOutlined />} loading={uploading}>
                  {imageUrl ? "Replace photo" : "Upload photo"}
                </Button>
              </Upload>
              <Form.Item name="imageUrl" hidden>
                <Input />
              </Form.Item>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Square images work best (e.g. 600×600).
              </Typography.Text>
            </Space>
          </Form.Item>

          <Form.Item
            name="bioLine"
            label="Bio line (shown on card)"
            extra="Short description under the name on the card. e.g. 'B.Sc. Graduate, CTET qualified with 4+ years of teaching experience.'"
          >
            <Input.TextArea rows={2} maxLength={280} showCount />
          </Form.Item>

          <Form.Item
            name="modalTagline"
            label="Modal tagline"
            extra="Subheader in the 'Know More' modal. e.g. 'Expertise in Mathematics'."
          >
            <Input maxLength={200} placeholder="Expertise in Mathematics" />
          </Form.Item>

          <Form.Item label="Highlights (modal bullets)">
            <Form.List name="highlights">
              {(fields, { add, remove }) => (
                <Space orientation="vertical" size={8} style={{ width: "100%" }}>
                  {fields.map((field) => (
                    <Space.Compact key={field.key} style={{ width: "100%" }}>
                      <Form.Item
                        {...field}
                        noStyle
                        rules={[{ max: 200, message: "Max 200 chars" }]}
                      >
                        <Input placeholder="e.g. 7+ Years Teaching CBSE, ICSE, IB Boards" />
                      </Form.Item>
                      <Button
                        icon={<DeleteOutlined />}
                        onClick={() => remove(field.name)}
                        disabled={fields.length <= 1}
                      />
                    </Space.Compact>
                  ))}
                  <Button
                    type="dashed"
                    icon={<PlusOutlined />}
                    onClick={() => add("")}
                    disabled={fields.length >= 8}
                    block
                  >
                    Add highlight
                  </Button>
                </Space>
              )}
            </Form.List>
          </Form.Item>

          <Form.Item
            name="subjectExpertise"
            label="Subjects (internal tags, comma separated)"
            extra="Used for filtering inside the admin only. Not shown to public."
          >
            <Input placeholder="Mathematics, English" />
          </Form.Item>

          <Form.Item
            name="displayOrder"
            label="Display order"
            extra="Lower numbers appear first in the public carousel."
          >
            <InputNumber min={0} style={{ width: 160 }} />
          </Form.Item>

          <Form.Item name="isActive" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            loading={create.isPending || patch.isPending}
            block
          >
            {editing ? "Save changes" : "Create"}
          </Button>
        </Form>
      </Drawer>
    </div>
  );
}
