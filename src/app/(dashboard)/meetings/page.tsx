"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Table, Tag } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { BatchSelect, EmptyState, FIVE_PM, LoadError, PageHeader, Panel, Toolbar, useAction, useManageApi, useServerList } from "@/components/admin/shared";
import type { MeetingRow } from "@/lib/api/manageApi";

type Values = {
  batchId: string;
  teacherName: string;
  startsAt: Dayjs;
  durationMinutes: number;
  count: number;
  meetUrl: string;
};

export default function MeetingsPage() {
  const api = useManageApi();
  const action = useAction(["admin", "meetings"]);
  const [adding, setAdding] = useState(false);
  const [form] = Form.useForm<Values>();
  const list = useServerList<MeetingRow, { when: "upcoming" | "past" | "all"; booked?: "0" | "1"; batchId?: string }>(
    ["admin", "meetings"],
    (p) => api.meetings(p),
    { initialFilters: { when: "upcoming" }, refetchInterval: 60_000 },
  );
  return (
    <div>
      <PageHeader title="Parent meetings" crumbs={[{ label: "Support" }, { label: "Parent meetings" }]} hint="Open time slots here. Parents book one in the app and get the meeting link.">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>
          Add slots
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
      <Toolbar>
        <Segmented
          value={list.filters.when}
          onChange={(v) => list.setFilter("when", v as "upcoming" | "past" | "all")}
          options={[
            { value: "upcoming", label: "Upcoming" },
            { value: "past", label: "Past" },
            { value: "all", label: "All" },
          ]}
        />
        <Select
          allowClear
          placeholder="Booked or free"
          className="!w-40"
          value={list.filters.booked}
          onChange={(v) => list.setFilter("booked", v)}
          options={[
            { value: "1", label: "Booked" },
            { value: "0", label: "Free" },
          ]}
        />
        <BatchSelect allowClear placeholder="All batches" className="!w-56" value={list.filters.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
        <Input.Search allowClear placeholder="Teacher" className="!w-48" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
      </Toolbar>
      <Table<MeetingRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pagination={{ ...list.pagination, className: "!px-5" }}
        scroll={{ x: 800 }}
        locale={{ emptyText: <EmptyState title="No meeting slots" hint="Add a few slots so parents can book a talk with the teacher." /> }}
        columns={[
          {
            title: "When",
            dataIndex: "startsAt",
            render: (v: string, m) => `${dayjs(v).format("ddd D MMM, h:mm A")} · ${m.durationMinutes} min`,
          },
          { title: "Batch", dataIndex: "batch" },
          { title: "Teacher", dataIndex: "teacherName" },
          {
            title: "Booked by",
            dataIndex: "bookedBy",
            render: (v: string | null, m) =>
              v ? (m.studentId ? <Link href={`/students/${m.studentId}`}>{v}</Link> : v) : <Tag color="green">Free</Tag>,
          },
          {
            title: "Link",
            dataIndex: "meetUrl",
            render: (v: string) => (
              <a href={v} target="_blank" rel="noreferrer">
                Open
              </a>
            ),
          },
          {
            title: "",
            render: (_, m) => (
              <Popconfirm
                title="Delete this slot?"
                description={m.bookedBy ? "A parent has booked it. Tell them before you delete it." : undefined}
                onConfirm={() => action.mutate({ run: () => api.supportDelete("meetings", m.id), done: "Slot deleted" })}
              >
                <Button type="link" danger>
                  Delete
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />
      </Panel>
      <Modal
        open={adding}
        title="Add meeting slots"
        okText="Add"
        destroyOnHidden
        confirmLoading={action.isPending}
        onOk={form.submit}
        onCancel={() => setAdding(false)}
      >
        <Form<Values>
          form={form}
          layout="vertical"
          preserve={false}
          initialValues={{ durationMinutes: 15, count: 4 }}
          onFinish={(v) =>
            action.mutate({
              run: () =>
                api
                  .meetingsCreate({ ...v, meetUrl: v.meetUrl.trim(), startsAt: v.startsAt.toISOString() })
                  .then(() => setAdding(false)),
              done: "Slots added. Parents can book them now.",
            })
          }
        >
          <Form.Item name="batchId" label="Batch" rules={[{ required: true, message: "Choose a batch" }]}>
            <BatchSelect />
          </Form.Item>
          <Form.Item name="teacherName" label="Teacher" rules={[{ required: true, whitespace: true, message: "Enter a name" }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="startsAt" label="First slot" rules={[{ required: true, message: "Choose a time" }]}>
            <DatePicker showTime={{ format: "h:mm A", minuteStep: 5, defaultOpenValue: FIVE_PM }} format="ddd D MMM YYYY, h:mm A" className="w-full" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="durationMinutes" label="Minutes each" rules={[{ required: true }]}>
              <InputNumber min={5} max={120} className="!w-full" />
            </Form.Item>
            <Form.Item name="count" label="How many, back to back" rules={[{ required: true }]}>
              <InputNumber min={1} max={30} className="!w-full" />
            </Form.Item>
          </div>
          <Form.Item
            name="meetUrl"
            label="Meeting link"
            extra="For example Google Meet. Only the parent who books sees it."
            rules={[{ required: true, pattern: /^\s*https:\/\/\S+\s*$/, message: "Use a full https:// link" }]}
          >
            <Input placeholder="https://meet.google.com/…" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
