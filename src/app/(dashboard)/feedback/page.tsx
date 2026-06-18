"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  App,
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { TableRowSelection } from "antd/es/table/interface";
import dayjs, { type Dayjs } from "dayjs";
import { ApiError } from "@/lib/api/http";
import { adminApi } from "@/lib/api/adminApi";
import { getApiBase } from "@/lib/api/http";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type FeedbackRow = {
  id: string;
  userId: string | null;
  name: string;
  mobileNumber: string;
  email: string;
  rating: number;
  status: "new" | "reviewed";
  createdAt: string;
};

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

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 320);
  const [status, setStatus] = useState<"new" | "reviewed" | undefined>(undefined);
  const [rating, setRating] = useState<number | undefined>(undefined);
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [viewId, setViewId] = useState<string | null>(null);

  const queryParams = useMemo(
    () => ({
      page,
      limit: 20,
      search: debounced || undefined,
      status,
      rating,
      from: range?.[0]?.startOf("day").toISOString(),
      to: range?.[1]?.endOf("day").toISOString(),
    }),
    [page, debounced, status, rating, range],
  );

  const list = useQuery({
    queryKey: ["admin", "feedback", "list", queryParams],
    queryFn: () => adminApi.feedbackList(token!, queryParams),
    enabled: Boolean(token),
    placeholderData: (p) => p,
  });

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
    const q = new URLSearchParams();
    if (queryParams.search) q.set("search", queryParams.search);
    if (queryParams.status) q.set("status", queryParams.status);
    if (queryParams.rating) q.set("rating", String(queryParams.rating));
    if (queryParams.from) q.set("from", queryParams.from);
    if (queryParams.to) q.set("to", queryParams.to);
    try {
      const res = await fetch(`${getApiBase()}/api/admin/feedback/export?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `feedback-${dayjs().format("YYYY-MM-DD")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      message.error(e instanceof Error ? e.message : "Export failed");
    }
  }

  const rowSelection: TableRowSelection<FeedbackRow> = {
    selectedRowKeys: selectedIds,
    onChange: (keys) => setSelectedIds(keys as string[]),
  };

  const rows = (list.data?.feedbacks ?? []) as FeedbackRow[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Typography.Title level={2} className="!mb-0">
          Feedback
        </Typography.Title>
        <Space wrap>
          {selectedIds.length > 0 ? (
            <Button
              onClick={() => bulk.mutate({ ids: selectedIds, status: "reviewed" })}
              loading={bulk.isPending}
            >
              Mark {selectedIds.length} as reviewed
            </Button>
          ) : null}
          <Button type="primary" onClick={exportXlsx}>
            Export to Excel
          </Button>
        </Space>
      </div>

      <Card bordered className="shadow-sm">
        <Space wrap size={12}>
          <Input.Search
            placeholder="Search name, mobile, email"
            allowClear
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            style={{ width: 280 }}
          />
          <Select
            placeholder="Status"
            allowClear
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            style={{ width: 140 }}
            options={[
              { value: "new", label: "New" },
              { value: "reviewed", label: "Reviewed" },
            ]}
          />
          <Select
            placeholder="Rating"
            allowClear
            value={rating}
            onChange={(v) => {
              setRating(v);
              setPage(1);
            }}
            style={{ width: 140 }}
            options={[5, 4, 3, 2, 1].map((n) => ({
              value: n,
              label: `${"★".repeat(n)} (${n})`,
            }))}
          />
          <DatePicker.RangePicker
            value={range as [Dayjs | null, Dayjs | null] | null}
            onChange={(v) => {
              setRange(v as [Dayjs | null, Dayjs | null] | null);
              setPage(1);
            }}
          />
        </Space>
      </Card>

      <Table<FeedbackRow>
        bordered
        rowKey="id"
        loading={list.isLoading}
        dataSource={rows}
        rowSelection={rowSelection}
        onRow={(row) => ({
          onClick: () => setViewId(row.id),
          style: { cursor: "pointer" },
        })}
        pagination={{
          current: page,
          total: list.data?.total ?? 0,
          pageSize: 20,
          onChange: setPage,
          showSizeChanger: false,
        }}
        columns={[
          {
            title: "ID",
            dataIndex: "id",
            width: 90,
            render: (v: string) => <span className="font-mono text-xs">{v.slice(-8)}</span>,
          },
          { title: "Name", dataIndex: "name", ellipsis: true },
          { title: "Mobile", dataIndex: "mobileNumber", width: 130 },
          { title: "Email", dataIndex: "email", ellipsis: true },
          {
            title: "User ID",
            dataIndex: "userId",
            width: 110,
            render: (v: string | null) =>
              v ? <span className="font-mono text-xs">{v.slice(-8)}</span> : <em>guest</em>,
          },
          {
            title: "Rating",
            dataIndex: "rating",
            width: 130,
            render: (v: number) => <Stars value={v} />,
          },
          {
            title: "Submitted",
            dataIndex: "createdAt",
            width: 180,
            render: (v: string) => dayjs(v).format("MMM D, YYYY h:mm A"),
          },
          {
            title: "Status",
            dataIndex: "status",
            width: 110,
            render: (v: "new" | "reviewed") =>
              v === "new" ? <Tag color="orange">New</Tag> : <Tag color="green">Reviewed</Tag>,
          },
        ]}
      />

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
            <Card size="small" title="User information" bordered>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label="Name" value={detail.data.feedback.name} />
                <Field label="Mobile" value={detail.data.feedback.mobileNumber} />
                <Field label="Email" value={detail.data.feedback.email || "—"} />
                <Field label="User ID" value={detail.data.feedback.userId ?? "guest"} mono />
              </div>
            </Card>

            <Card size="small" title="Rating" bordered>
              <span className="text-2xl">
                <Stars value={detail.data.feedback.rating} />
              </span>
            </Card>

            <Card size="small" title="Responses" bordered>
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
