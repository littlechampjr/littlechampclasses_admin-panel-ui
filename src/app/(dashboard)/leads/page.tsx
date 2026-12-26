"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { App, Button, DatePicker, Input, Segmented, Select, Table, Tag, Tooltip } from "antd";
import { AlertOutlined, CalendarOutlined, DownloadOutlined, FireOutlined, PhoneOutlined, RiseOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { LeadDrawer } from "@/components/admin/LeadDrawer";
import {
  Ago,
  CALL_STATUS,
  CallStatusTag,
  EmptyState,
  LoadError,
  PAY_STATUS_OPTIONS,
  PageHeader,
  Panel,
  PayStatusTag,
  PhoneLink,
  StatCard,
  Toolbar,
  When,
  errorText,
  inr,
  useManageApi,
  useServerList,
} from "@/components/admin/shared";
import { adminApi } from "@/lib/api/adminApi";
import { downloadFile } from "@/lib/api/http";
import { listQuery } from "@/lib/api/paging";
import type { CallStatus, LeadKind, LeadRow } from "@/lib/api/manageApi";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Filters = {
  callStatus?: CallStatus;
  status?: string;
  source?: LeadKind;
  courseId?: string;
  from?: string;
  to?: string;
  due?: "today" | "overdue" | "upcoming" | "none";
  sort: "newest" | "oldest" | "followup";
};

export default function LeadsPage() {
  return (
    <Suspense>
      <Leads />
    </Suspense>
  );
}

function Leads() {
  const api = useManageApi();
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const params = useSearchParams();
  const initialDue = params.get("due");
  const [open, setOpen] = useState<{ kind: LeadKind; id: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const summary = useQuery({ queryKey: ["admin", "leads", "summary"], queryFn: () => api.leadSummary(), refetchInterval: 60_000 });
  const courses = useQuery({
    queryKey: ["admin", "courses", "picker"],
    queryFn: () => adminApi.coursesList(token!, { page: 1, limit: 100, sort: "title" }),
  });
  const list = useServerList<LeadRow, Filters>(["admin", "leads", "list"], (p) => api.leads(p), {
    initialFilters: {
      sort: initialDue ? "followup" : "newest",
      due: initialDue === "today" || initialDue === "overdue" ? initialDue : undefined,
    },
    refetchInterval: 60_000,
  });
  const f = list.filters;
  const s = summary.data;
  const counts = s?.byCallStatus;

  async function exportXlsx() {
    setExporting(true);
    try {
      const { sort, ...rest } = f;
      await downloadFile(`/api/admin/leads/export?${listQuery({ page: 1, limit: 100, q: list.search, sort, ...rest })}`, token!, `leads-${dayjs().format("YYYY-MM-DD")}.xlsx`);
    } catch (e) {
      void message.error(errorText(e));
    } finally {
      setExporting(false);
    }
  }

  const tabs: { value: string; label: string }[] = [
    { value: "all", label: `All${s ? ` · ${s.total}` : ""}` },
    ...(Object.keys(CALL_STATUS) as CallStatus[]).map((k) => ({
      value: k,
      label: `${CALL_STATUS[k].label}${counts ? ` · ${counts[k] ?? 0}` : ""}`,
    })),
  ];

  return (
    <div>
      <PageHeader
        title="Leads & bookings"
        crumbs={[{ label: "Sales" }, { label: "Leads" }]}
        hint="Every demo booking (paid or left half-way) and every “call me” request. Call the family, log what they said and set the next follow-up — the team sees the full history."
      >
        <Button icon={<DownloadOutlined />} loading={exporting} onClick={exportXlsx}>
          Export Excel
        </Button>
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Calls due today"
          value={s?.dueToday ?? 0}
          hint="Includes overdue"
          icon={<PhoneOutlined />}
          tone="orange"
          loading={summary.isLoading}
        />
        <StatCard label="Overdue" value={s?.overdue ?? 0} hint="Follow-up time has passed" icon={<AlertOutlined />} tone="red" loading={summary.isLoading} />
        <StatCard label="New today" value={s?.newToday ?? 0} icon={<FireOutlined />} tone="blue" loading={summary.isLoading} />
        <StatCard label="Paid demos today" value={s?.paidToday ?? 0} icon={<RiseOutlined />} tone="green" loading={summary.isLoading} />
        <StatCard label="Not yet called" value={counts?.new ?? 0} hint={`of ${s?.total ?? 0} leads`} icon={<CalendarOutlined />} tone="violet" loading={summary.isLoading} />
      </div>

      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <div className="overflow-x-auto border-b border-slate-100 px-5 pt-4 pb-3">
          <Segmented
            value={f.callStatus ?? "all"}
            onChange={(v) => list.setFilter("callStatus", v === "all" ? undefined : (v as CallStatus))}
            options={tabs}
          />
        </div>
        <Toolbar>
          <Input.Search
            allowClear
            placeholder="Phone, child's name or payment id"
            className="!w-72"
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
          />
          <Select
            allowClear
            placeholder="Payment"
            className="!w-44"
            value={f.status}
            onChange={(v) => list.setFilter("status", v)}
            options={PAY_STATUS_OPTIONS}
          />
          <Select
            allowClear
            placeholder="Follow-up"
            className="!w-44"
            value={f.due}
            onChange={(v) => list.setFilter("due", v)}
            options={[
              { value: "today", label: "Due today" },
              { value: "overdue", label: "Overdue" },
              { value: "upcoming", label: "Later" },
              { value: "none", label: "No follow-up set" },
            ]}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Course"
            className="!w-56"
            value={f.courseId}
            onChange={(v) => list.setFilter("courseId", v)}
            options={(courses.data?.items ?? []).map((c) => ({ value: c.id, label: c.marketingTitle || c.title }))}
          />
          <Select
            allowClear
            placeholder="Source"
            className="!w-40"
            value={f.source}
            onChange={(v) => list.setFilter("source", v)}
            options={[
              { value: "book_demo", label: "Demo booking" },
              { value: "interest", label: "Interest form" },
            ]}
          />
          <DatePicker.RangePicker
            value={f.from && f.to ? [dayjs(f.from), dayjs(f.to)] : null}
            onChange={(v) =>
              list.setFilters({ from: v?.[0]?.format("YYYY-MM-DD") ?? undefined, to: v?.[1]?.format("YYYY-MM-DD") ?? undefined })
            }
            presets={[
              { label: "Today", value: [dayjs(), dayjs()] },
              { label: "Last 7 days", value: [dayjs().subtract(6, "day"), dayjs()] },
              { label: "Last 30 days", value: [dayjs().subtract(29, "day"), dayjs()] },
            ]}
          />
          <Select
            className="!w-48"
            value={f.sort}
            onChange={(v) => list.setFilter("sort", v)}
            options={[
              { value: "newest", label: "Newest first" },
              { value: "followup", label: "Follow-up time" },
              { value: "oldest", label: "Oldest first" },
            ]}
          />
        </Toolbar>
        <Table<LeadRow>
          rowKey={(r) => `${r.kind}:${r.id}`}
          loading={list.loading}
          dataSource={list.items}
          pagination={{ ...list.pagination, className: "!px-5" }}
          scroll={{ x: 1250 }}
          rowClassName={(r) => (r.nextFollowUpAt && dayjs(r.nextFollowUpAt).isBefore(dayjs()) ? "lead-overdue" : "")}
          onRow={(r) => ({ onClick: () => setOpen({ kind: r.kind, id: r.id }), className: "cursor-pointer" })}
          locale={{ emptyText: <EmptyState title="No leads match" hint="Try clearing a filter." /> }}
          columns={[
            {
              title: "Family",
              key: "family",
              width: 230,
              render: (_, r) => (
                <div onClick={(e) => e.stopPropagation()}>
                  <div className="font-semibold text-slate-800">
                    {r.userId ? (
                      <Link href={`/students/${r.userId}`}>{r.childName || "Profile not filled"}</Link>
                    ) : (
                      <span className="text-slate-500">No account yet</span>
                    )}
                    {r.isCustomer ? (
                      <Tag color="green" className="!ml-2" variant="filled">
                        Customer
                      </Tag>
                    ) : null}
                  </div>
                  <PhoneLink phone={r.phone} />
                  {r.grade ? <span className="ml-2 text-xs text-slate-500">Class {r.grade}</span> : null}
                </div>
              ),
            },
            {
              title: "Interested in",
              key: "course",
              render: (_, r) => (
                <div>
                  <div className="font-medium">{r.course}</div>
                  <div className="text-xs text-slate-500">
                    {r.kind === "book_demo" ? `Demo booking${r.batchCode ? ` · Batch ${r.batchCode}` : ""}` : "Interest form"}
                  </div>
                </div>
              ),
            },
            {
              title: "Payment",
              key: "pay",
              width: 150,
              render: (_, r) => (
                <div>
                  <PayStatusTag status={r.payStatus} />
                  {r.amountRupees ? <div className="mt-0.5 text-xs text-slate-500">{inr(r.amountRupees)}</div> : null}
                </div>
              ),
            },
            {
              title: "Call status",
              key: "call",
              width: 150,
              render: (_, r) => (
                <div>
                  <CallStatusTag status={r.callStatus} />
                  <div className="mt-0.5 text-xs text-slate-500">{r.attempts ? `${r.attempts} call${r.attempts === 1 ? "" : "s"}` : "Not called"}</div>
                </div>
              ),
            },
            {
              title: "Next follow-up",
              dataIndex: "nextFollowUpAt",
              width: 160,
              render: (v: string | null) =>
                v ? (
                  <span className={dayjs(v).isBefore(dayjs()) ? "font-semibold text-rose-600" : ""}>
                    <When at={v} />
                  </span>
                ) : (
                  <span className="text-slate-400">–</span>
                ),
            },
            {
              title: "Last note",
              dataIndex: "lastNote",
              ellipsis: { showTitle: false },
              render: (v: string) =>
                v ? (
                  <Tooltip title={v} placement="topLeft">
                    <span className="text-slate-600">{v}</span>
                  </Tooltip>
                ) : (
                  <span className="text-slate-400">–</span>
                ),
            },
            { title: "Created", dataIndex: "createdAt", width: 130, render: (v: string) => <Ago at={v} /> },
            {
              title: "",
              key: "act",
              width: 110,
              fixed: "right",
              render: (_, r) => (
                <Button
                  size="small"
                  type="primary"
                  ghost
                  icon={<PhoneOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen({ kind: r.kind, id: r.id });
                  }}
                >
                  Log call
                </Button>
              ),
            },
          ]}
        />
      </Panel>
      <LeadDrawer lead={open} onClose={() => setOpen(null)} />
    </div>
  );
}
