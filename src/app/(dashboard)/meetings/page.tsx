"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, DatePicker, Form, Input, InputNumber, Modal, Select } from "antd";
import { DeleteOutlined, LinkOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { BatchSelect, EmptyState, FIVE_PM, LoadError, PageHeader, Panel, useAction, useManageApi, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, IdCode, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn, useTabCounts } from "@/components/admin/erp";

const WHEN = ["upcoming", "past", "all"] as const;
type When = (typeof WHEN)[number];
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
  const counts = useTabCounts(["admin", "meetings"], WHEN, (when) => api.meetings({ page: 1, limit: 1, when }));
  return (
    <div>
      <PageHeader title="Parent meetings" crumbs={[{ label: "Support" }, { label: "Parent meetings" }]} hint="Open time slots here. Parents book one in the app and get the meeting link.">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>
          Add slots
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <StatusTabs<When>
        value={list.filters.when}
        onChange={(v) => list.setFilter("when", v)}
        tabs={[
          { value: "upcoming", label: "Upcoming", count: counts.upcoming },
          { value: "past", label: "Past", count: counts.past },
          { value: "all", label: "All", count: counts.all },
        ]}
      />
      <Panel bodyClassName="p-0">
      <ListToolbar
        right={
          <ExportButtons
            rows={list.items}
            fileName="parent-meetings"
            title="Parent meetings"
            columns={[
              { title: "When", value: (m) => dayjs(m.startsAt).format("D MMM YYYY, h:mm A") },
              { title: "Minutes", value: (m) => m.durationMinutes },
              { title: "Batch", value: (m) => m.batch },
              { title: "Teacher", value: (m) => m.teacherName },
              { title: "Booked by", value: (m) => m.bookedBy ?? "Free" },
              { title: "Link", value: (m) => m.meetUrl },
            ]}
          />
        }
      >
        <SearchBox placeholder="Search teacher…" value={list.search} onChange={list.setSearch} />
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
      </ListToolbar>
      <DataTable<MeetingRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pager={list.pagination}
        scroll={{ x: 860 }}
        locale={{ emptyText: <EmptyState title="No meeting slots" hint="Add a few slots so parents can book a talk with the teacher." /> }}
        columns={[
          {
            title: "When",
            dataIndex: "startsAt",
            render: (v: string, m) => <TwoLine title={dayjs(v).format("ddd D MMM, h:mm A")} sub={`${m.durationMinutes} min`} />,
          },
          { title: "Batch", dataIndex: "batch", render: (v: string) => <IdCode>{v}</IdCode> },
          { title: "Teacher", dataIndex: "teacherName" },
          {
            title: "Booked by",
            dataIndex: "bookedBy",
            render: (v: string | null, m) =>
              v ? (m.studentId ? <Link href={`/students/${m.studentId}`}>{v}</Link> : v) : <Badge tone="green">Free</Badge>,
          },
          actionColumn<MeetingRow>((m) => (
            <RowActions
              actions={[
                { key: "open", label: "Open meeting link", icon: <LinkOutlined />, onClick: () => window.open(m.meetUrl, "_blank", "noopener") },
                {
                  key: "delete",
                  label: "Delete slot",
                  icon: <DeleteOutlined />,
                  danger: true,
                  divider: true,
                  confirm: {
                    title: "Delete this slot?",
                    content: m.bookedBy ? "A parent has booked it. Tell them before you delete it." : undefined,
                    okText: "Delete",
                  },
                  onClick: () => action.mutateAsync({ run: () => api.supportDelete("meetings", m.id), done: "Slot deleted" }),
                },
              ]}
            />
          )),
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
