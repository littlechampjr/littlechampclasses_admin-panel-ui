"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Card, DatePicker, Modal, Popconfirm, Select, Space, Typography } from "antd";
import { CheckOutlined, DeleteOutlined, EyeOutlined, UndoOutlined } from "@ant-design/icons";
import type { TableRowSelection } from "antd/es/table/interface";
import dayjs, { type Dayjs } from "dayjs";
import { ApiError, downloadFile } from "@/lib/api/http";
import { adminApi, type FeedbackRow } from "@/lib/api/adminApi";
import { listQuery } from "@/lib/api/paging";
import { EmptyState, LoadError, PageHeader, Panel, PhoneLink, When, errorText, formatPhone, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn } from "@/components/admin/erp";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Filters = { status?: "new" | "reviewed"; rating?: number; from?: string; to?: string };

function Stars({ value }: { value: number }) {
  return (
    <span aria-label={`${value} stars`} className="whitespace-nowrap text-amber-500">
      {"★".repeat(value)}
      <span className="text-foreground/20">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export default function FeedbackPage() {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const qc = useQueryClient();

  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [viewId, setViewId] = useState<string | null>(null);
  const list = useServerList<FeedbackRow, Filters>(["admin", "feedback", "list"], (p) => adminApi.feedbackList(token!, p));
  const stats = useQuery({ queryKey: ["admin", "feedback", "stats"], queryFn: () => adminApi.feedbackStats(token!), enabled: Boolean(token) });

  const detail = useQuery({
    queryKey: ["admin", "feedback", "detail", viewId],
    queryFn: () => adminApi.feedbackGet(token!, viewId!),
    enabled: Boolean(token && viewId),
  });

  const patch = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "new" | "reviewed" }) =>
      adminApi.feedbackPatch(token!, id, { status }),
    onSuccess: () => {
      message.success("Updated");
      void qc.invalidateQueries({ queryKey: ["admin", "feedback"] });
    },
    onError: (e) => message.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const bulk = useMutation({
    mutationFn: (body: { ids: string[]; status: "new" | "reviewed" }) =>
      adminApi.feedbackBulkStatus(token!, body),
    onSuccess: (r) => {
      message.success(`Updated ${r.affected} feedback${r.affected === 1 ? "" : "s"}`);
      setSelectedIds([]);
      void qc.invalidateQueries({ queryKey: ["admin", "feedback"] });
    },
    onError: (e) => message.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const del = useMutation({
    mutationFn: (id: string) => adminApi.feedbackDelete(token!, id),
    onSuccess: () => {
      message.success("Deleted");
      setViewId(null);
      void qc.invalidateQueries({ queryKey: ["admin", "feedback"] });
    },
    onError: (e) => message.error(e instanceof ApiError ? e.message : "Failed"),
  });

  async function exportXlsx() {
    if (!token) return;
    const { status, rating, from, to } = list.filters;
    const q = listQuery({ page: 1, limit: 1, search: list.search.trim(), status, rating, from, to });
    try {
      await downloadFile(`/api/admin/feedback/export?${q}`, token, `feedback-${dayjs().format("YYYY-MM-DD")}.xlsx`);
    } catch (e) {
      void message.error(errorText(e));
    }
  }

  const rowSelection: TableRowSelection<FeedbackRow> = {
    selectedRowKeys: selectedIds,
    onChange: (keys) => setSelectedIds(keys as string[]),
  };

  return (
    <div>
      <PageHeader title="Feedback" crumbs={[{ label: "Support" }, { label: "Feedback" }]} hint="Ratings and comments parents send from the app and website.">
        {selectedIds.length > 0 ? (
          <Button onClick={() => bulk.mutate({ ids: selectedIds, status: "reviewed" })} loading={bulk.isPending}>
            Mark {selectedIds.length} as reviewed
          </Button>
        ) : null}
      </PageHeader>
      <LoadError error={list.query.error} />
      <StatusTabs<"all" | "new" | "reviewed">
        value={list.filters.status ?? "all"}
        onChange={(v) => list.setFilter("status", v === "all" ? undefined : v)}
        tabs={[
          { value: "all", label: "All", count: stats.data?.total },
          { value: "new", label: "New", count: stats.data?.unread },
          { value: "reviewed", label: "Reviewed", count: stats.data ? stats.data.total - stats.data.unread : undefined },
        ]}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="feedback"
              title="Feedback"
              serverExcel={exportXlsx}
              columns={[
                { title: "Name", value: (r) => r.name },
                { title: "Mobile", value: (r) => (r.mobileNumber ? formatPhone(r.mobileNumber) : "") },
                { title: "Email", value: (r) => r.email },
                { title: "Rating", value: (r) => r.rating },
                { title: "Sent", value: (r) => dayjs(r.createdAt).format("D MMM YYYY, h:mm A") },
                { title: "Status", value: (r) => r.status },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search name, mobile or email…" value={list.search} onChange={list.setSearch} />
          <Select
            placeholder="Any rating"
            allowClear
            value={list.filters.rating}
            onChange={(v) => list.setFilter("rating", v)}
            className="!w-36"
            options={[5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${"★".repeat(n)} (${n})` }))}
          />
          <DatePicker.RangePicker
            format="D MMM YYYY"
            value={range}
            onChange={(v) => {
              setRange(v);
              list.setFilters({ from: v?.[0]?.startOf("day").toISOString(), to: v?.[1]?.endOf("day").toISOString() });
            }}
          />
        </ListToolbar>
        <DataTable<FeedbackRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          rowSelection={rowSelection}
          onRow={(row) => ({ onClick: () => setViewId(row.id), className: "cursor-pointer" })}
          pager={list.pagination}
          scroll={{ x: 960 }}
          locale={{ emptyText: <EmptyState title="No feedback" /> }}
          columns={[
            {
              title: "From",
              dataIndex: "name",
              render: (v: string, r) => <TwoLine title={v || (r.userId ? "No name" : "Guest")} sub={r.email || undefined} href={r.userId ? `/students/${r.userId}` : undefined} />,
            },
            { title: "Mobile", dataIndex: "mobileNumber", width: 170, render: (v: string) => (v ? <PhoneLink phone={v} /> : "–") },
            { title: "Rating", dataIndex: "rating", width: 130, render: (v: number) => <Stars value={v} /> },
            { title: "Sent", dataIndex: "createdAt", width: 180, render: (v: string) => <When at={v} /> },
            {
              title: "Status",
              dataIndex: "status",
              width: 110,
              render: (v: "new" | "reviewed") => (v === "new" ? <Badge tone="orange">New</Badge> : <Badge tone="green">Reviewed</Badge>),
            },
            actionColumn<FeedbackRow>((r) => (
              <RowActions
                actions={[
                  { key: "view", label: "View", icon: <EyeOutlined />, onClick: () => setViewId(r.id) },
                  {
                    key: "status",
                    label: r.status === "new" ? "Mark as reviewed" : "Mark as new",
                    icon: r.status === "new" ? <CheckOutlined /> : <UndoOutlined />,
                    onClick: () => patch.mutate({ id: r.id, status: r.status === "new" ? "reviewed" : "new" }),
                  },
                  {
                    key: "delete",
                    label: "Delete",
                    icon: <DeleteOutlined />,
                    danger: true,
                    divider: true,
                    confirm: { title: "Delete this feedback?", okText: "Delete" },
                    onClick: () => del.mutateAsync(r.id),
                  },
                ]}
              />
            )),
          ]}
        />
      </Panel>

      <Modal
        title="Feedback details"
        open={Boolean(viewId)}
        onCancel={() => setViewId(null)}
        width={720}
        footer={null}
        destroyOnHidden
      >
        {detail.isLoading || !detail.data ? (
          <Typography.Text type="secondary">Loading…</Typography.Text>
        ) : (
          <div className="space-y-5">
            <Card size="small" title="User information">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label="Name" value={detail.data.feedback.name} />
                <Field label="Mobile" value={detail.data.feedback.mobileNumber} />
                <Field label="Email" value={detail.data.feedback.email || "—"} />
                <Field label="User ID" value={detail.data.feedback.userId ?? "guest"} mono />
              </div>
            </Card>

            <Card size="small" title="Rating">
              <span className="text-2xl">
                <Stars value={detail.data.feedback.rating} />
              </span>
            </Card>

            <Card size="small" title="Responses">
              <div className="space-y-4">
                <Response label="Features requested" value={detail.data.feedback.featureSuggestions} />
                <Response label="Improvements suggested" value={detail.data.feedback.improvementSuggestions} />
                <Response label="Activities requested" value={detail.data.feedback.activitiesSuggestions} />
                <Response
                  label="One Academic Year Program suggestions"
                  value={detail.data.feedback.academicYearProgramSuggestions}
                />
                <Response label="Additional feedback" value={detail.data.feedback.additionalFeedback} />
              </div>
            </Card>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Typography.Text type="secondary" className="text-xs">
                Submitted {dayjs(detail.data.feedback.createdAt).format("MMM D, YYYY h:mm A")}
              </Typography.Text>
              <Space>
                {detail.data.feedback.status === "new" ? (
                  <Button
                    type="primary"
                    onClick={() =>
                      patch.mutate({ id: detail.data!.feedback.id, status: "reviewed" })
                    }
                    loading={patch.isPending}
                  >
                    Mark as reviewed
                  </Button>
                ) : (
                  <Button
                    onClick={() => patch.mutate({ id: detail.data!.feedback.id, status: "new" })}
                    loading={patch.isPending}
                  >
                    Mark as new
                  </Button>
                )}
                <Popconfirm
                  title="Delete this feedback?"
                  okText="Delete"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => del.mutate(detail.data!.feedback.id)}
                >
                  <Button danger loading={del.isPending}>
                    Delete
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-xs uppercase text-[var(--muted)]">{label}</div>
      <div className={mono ? "font-mono text-sm" : "text-sm"}>{value}</div>
    </div>
  );
}

function Response({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase text-[var(--muted)]">{label}</div>
      <div className="mt-1 whitespace-pre-wrap text-sm">
        {value?.trim() ? value : <em className="text-[var(--muted)]">No response</em>}
      </div>
    </div>
  );
}
