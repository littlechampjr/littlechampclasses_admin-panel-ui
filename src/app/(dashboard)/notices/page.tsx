"use client";

import { useState } from "react";
import { Button, Form, Input, Modal } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, When, useAction, useManageApi, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, actionColumn, useTabCounts } from "@/components/admin/erp";

const AUDIENCES = ["all", "everyone", "batch"] as const;
type Audience = (typeof AUDIENCES)[number];
import type { NoticeRow } from "@/lib/api/manageApi";

export default function NoticesPage() {
  const api = useManageApi();
  const action = useAction(["admin", "notices"]);
  const [writing, setWriting] = useState(false);
  const [form] = Form.useForm<{ title: string; body: string; batchId?: string }>();
  const list = useServerList<NoticeRow, { audience?: "everyone" | "batch"; batchId?: string }>(["admin", "notices"], (p) => api.notices(p));
  const counts = useTabCounts(["admin", "notices"], AUDIENCES, (a) => api.notices({ page: 1, limit: 1, audience: a === "all" ? undefined : a }));
  return (
    <div>
      <PageHeader title="Notices" crumbs={[{ label: "Engagement" }, { label: "Notices" }]} hint="Messages shown under the bell in the app and on the website for 60 days.">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setWriting(true)}>
          New notice
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <StatusTabs<Audience>
        value={list.filters.audience ?? "all"}
        onChange={(v) => list.setFilters({ audience: v === "all" ? undefined : v, batchId: undefined })}
        tabs={[
          { value: "all", label: "All", count: counts.all },
          { value: "everyone", label: "To everyone", count: counts.everyone },
          { value: "batch", label: "To a batch", count: counts.batch },
        ]}
      />
      <Panel bodyClassName="p-0">
      <ListToolbar
        right={
          <ExportButtons
            rows={list.items}
            fileName="notices"
            title="Notices"
            columns={[
              { title: "Sent", value: (n) => dayjs(n.at).format("D MMM YYYY, h:mm A") },
              { title: "To", value: (n) => n.audience },
              { title: "Title", value: (n) => n.title },
              { title: "Message", value: (n) => n.body },
            ]}
          />
        }
      >
        <SearchBox placeholder="Search title or message…" value={list.search} onChange={list.setSearch} />
        {list.filters.audience === "batch" ? (
          <BatchSelect allowClear placeholder="Any batch" className="!w-56" value={list.filters.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
        ) : null}
      </ListToolbar>
      <DataTable<NoticeRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.items}
        pager={list.pagination}
        scroll={{ x: 820 }}
        locale={{ emptyText: <EmptyState title="No notices yet" /> }}
        columns={[
          { title: "Sent", dataIndex: "at", width: 170, render: (v: string) => <When at={v} /> },
          { title: "To", dataIndex: "audience", width: 240, render: (v: string) => <Badge tone={v === "Everyone" ? "orange" : "blue"}>{v}</Badge> },
          {
            title: "Notice",
            dataIndex: "title",
            render: (v: string, n) => (
              <div className="leading-snug">
                <div className="font-semibold text-slate-800">{v}</div>
                <div className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-[13px] text-slate-600">{n.body}</div>
              </div>
            ),
          },
          actionColumn<NoticeRow>((n) => (
            <RowActions
              actions={[
                {
                  key: "delete",
                  label: "Delete",
                  icon: <DeleteOutlined />,
                  danger: true,
                  confirm: { title: "Delete this notice?", content: "It also disappears from the app.", okText: "Delete" },
                  onClick: () => action.mutateAsync({ run: () => api.supportDelete("notices", n.id), done: "Notice deleted" }),
                },
              ]}
            />
          )),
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
