"use client";

import { useState } from "react";
import { Button, Form, Input, Modal, Popconfirm, Segmented, Table, Tag } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, Toolbar, When, useAction, useManageApi, useServerList } from "@/components/admin/shared";
import type { NoticeRow } from "@/lib/api/manageApi";

export default function NoticesPage() {
  const api = useManageApi();
  const action = useAction(["admin", "notices"]);
  const [writing, setWriting] = useState(false);
  const [form] = Form.useForm<{ title: string; body: string; batchId?: string }>();
  const list = useServerList<NoticeRow, { audience?: "everyone" | "batch"; batchId?: string }>(["admin", "notices"], (p) => api.notices(p));
  return (
    <div>
      <PageHeader title="Notices" crumbs={[{ label: "Engagement" }, { label: "Notices" }]} hint="Messages shown under the bell in the app and on the website for 60 days.">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setWriting(true)}>
          New notice
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
      <Toolbar>
        <Input.Search allowClear placeholder="Title or message" className="!w-64" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        <Segmented
          value={list.filters.audience ?? "all"}
          onChange={(v) => list.setFilters({ audience: v === "all" ? undefined : (v as "everyone" | "batch"), batchId: undefined })}
          options={[
            { value: "all", label: "All" },
            { value: "everyone", label: "To everyone" },
            { value: "batch", label: "To a batch" },
          ]}
        />
        {list.filters.audience === "batch" ? (
          <BatchSelect allowClear placeholder="Any batch" className="!w-56" value={list.filters.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
        ) : null}
      </Toolbar>
      <Table<NoticeRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pagination={{ ...list.pagination, className: "!px-5" }}
        locale={{ emptyText: <EmptyState title="No notices yet" /> }}
        columns={[
          { title: "Sent", dataIndex: "at", width: 170, render: (v: string) => <When at={v} /> },
          { title: "To", dataIndex: "audience", width: 240, render: (v: string) => <Tag color={v === "Everyone" ? "orange" : undefined}>{v}</Tag> },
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
      </Panel>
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
