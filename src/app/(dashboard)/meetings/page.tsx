"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Table, Tag } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { BatchSelect, FIVE_PM, LoadError, PageHeader, useAction, useManageApi } from "@/components/admin/shared";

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
  const list = useQuery({ queryKey: ["admin", "meetings"], queryFn: () => api.meetings(), refetchInterval: 60_000 });
  return (
    <div className="space-y-4">
      <PageHeader title="Parent meetings" hint="Open time slots here. Parents book one in the app and get the meeting link.">
        <Button type="primary" onClick={() => setAdding(true)}>
          Add slots
        </Button>
      </PageHeader>
      <LoadError error={list.error} />
      <Table
        bordered
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data?.meetings ?? []}
        pagination={{ pageSize: 50, hideOnSinglePage: true }}
        scroll={{ x: true }}
        locale={{ emptyText: "No meeting slots" }}
        columns={[
          {
            title: "When",
            dataIndex: "startsAt",
            render: (v: string, m) => `${dayjs(v).format("ddd D MMM, h:mm A")} · ${m.durationMinutes} min`,
          },
          { title: "Batch", dataIndex: "batch" },
          { title: "Teacher", dataIndex: "teacherName" },
          { title: "Booked by", dataIndex: "bookedBy", render: (v: string | null) => v ?? <Tag color="green">Free</Tag> },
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
