"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Form, Input, Modal, Popconfirm, Table, Tag } from "antd";
import dayjs from "dayjs";
import { BatchSelect, LoadError, PageHeader, useAction, useManageApi } from "@/components/admin/shared";

export default function NoticesPage() {
  const api = useManageApi();
  const action = useAction(["admin", "notices"]);
  const [writing, setWriting] = useState(false);
  const [form] = Form.useForm<{ title: string; body: string; batchId?: string }>();
  const list = useQuery({ queryKey: ["admin", "notices"], queryFn: () => api.notices() });
  return (
    <div className="space-y-4">
      <PageHeader title="Notices" hint="Messages shown under the bell in the app for 60 days.">
        <Button type="primary" onClick={() => setWriting(true)}>
          New notice
        </Button>
      </PageHeader>
      <LoadError error={list.error} />
      <Table
        bordered
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data?.notices ?? []}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: "No notices yet" }}
        columns={[
          { title: "Sent", dataIndex: "at", width: 170, render: (v: string) => dayjs(v).format("D MMM, h:mm A") },
          { title: "To", dataIndex: "audience", width: 240, render: (v: string) => <Tag>{v}</Tag> },
          {
            title: "Notice",
            dataIndex: "title",
            render: (v: string, n) => (
              <>
                <strong>{v}</strong>
                <div className="whitespace-pre-wrap">{n.body}</div>
              </>
            ),
          },
          {
            title: "",
            width: 100,
            render: (_, n) => (
              <Popconfirm
                title="Delete this notice?"
                description="It also disappears from the app."
                onConfirm={() => action.mutate({ run: () => api.supportDelete("notices", n.id), done: "Notice deleted" })}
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
        open={writing}
        title="New notice"
        okText="Send"
        destroyOnHidden
        confirmLoading={action.isPending}
        onOk={form.submit}
        onCancel={() => setWriting(false)}
      >
        <Form
          form={form}
          layout="vertical"
          preserve={false}
          onFinish={({ batchId, ...v }) =>
            action.mutate({
              run: () => api.noticeCreate({ ...v, batchId: batchId ?? null }).then(() => setWriting(false)),
              done: "Notice sent",
            })
          }
        >
          <Form.Item name="batchId" label="Send to">
            <BatchSelect allowClear placeholder="Everyone" />
          </Form.Item>
          <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true, message: "Enter a title" }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="body" label="Message" rules={[{ required: true, whitespace: true, message: "Enter a message" }]}>
            <Input.TextArea maxLength={2000} showCount autoSize={{ minRows: 4, maxRows: 10 }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
