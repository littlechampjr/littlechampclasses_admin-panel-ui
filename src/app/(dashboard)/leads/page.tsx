"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { App, Button, DatePicker, Select, Tooltip } from "antd";
import { AlertOutlined, CalendarOutlined, DownloadOutlined, EyeOutlined, FireOutlined, FormOutlined, PhoneOutlined, RiseOutlined } from "@ant-design/icons";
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
  When,
  errorText,
  formatPhone,
  inr,
  useManageApi,
  useServerList,
} from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, actionColumn } from "@/components/admin/erp";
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
      <LeadsForUrl />
    </Suspense>
  );
}

/** The menu links here with ?source= or ?due=; a new link starts the list afresh with that filter. */
function LeadsForUrl() {
  const params = useSearchParams();
  return <Leads key={`${params.get("source") ?? ""}|${params.get("due") ?? ""}`} />;
}

function Leads() {
  const api = useManageApi();
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const params = useSearchParams();
  const initialDue = params.get("due");
  const initialSource = params.get("source");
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
      source: initialSource === "book_demo" || initialSource === "interest" ? initialSource : undefined,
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

  const tabs = [
    { value: "all", label: "All", count: s?.total },
    ...(Object.keys(CALL_STATUS) as CallStatus[]).map((k) => ({ value: k, label: CALL_STATUS[k].label, count: counts ? (counts[k] ?? 0) : undefined })),
  ];
  const title = f.source === "book_demo" ? "Demo bookings" : f.source === "interest" ? "Call-me requests" : "Leads & bookings";

  return (
    <div>
      <PageHeader
        title={title}
        crumbs={[{ label: "Sales & CRM" }, { label: title }]}
        hint="Every demo booking (paid or left half-way) and every “call me” request. Call the family, log what they said and set the next follow-up."
      >
        <Button icon={<DownloadOutlined />} loading={exporting} onClick={exportXlsx}>
          Export all to Excel
        </Button>
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-5">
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
      <StatusTabs value={f.callStatus ?? "all"} onChange={(v) => list.setFilter("callStatus", v === "all" ? undefined : (v as CallStatus))} tabs={tabs} />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="leads"
              title={title}
              serverExcel={exportXlsx}
              columns={[
                { title: "Child", value: (r) => r.childName },
                { title: "Mobile", value: (r) => formatPhone(r.phone) },
                { title: "Class", value: (r) => r.grade },
                { title: "Course", value: (r) => r.course },
                { title: "Source", value: (r) => (r.kind === "book_demo" ? "Demo booking" : "Interest form") },
                { title: "Batch", value: (r) => r.batchCode },
                { title: "Payment", value: (r) => r.payStatus },
                { title: "Amount (₹)", value: (r) => r.amountRupees },
                { title: "Call status", value: (r) => CALL_STATUS[r.callStatus]?.label ?? r.callStatus },
                { title: "Calls", value: (r) => r.attempts },
                { title: "Next follow-up", value: (r) => (r.nextFollowUpAt ? dayjs(r.nextFollowUpAt).format("D MMM YYYY, h:mm A") : "") },
                { title: "Last note", value: (r) => r.lastNote },
                { title: "Created", value: (r) => dayjs(r.createdAt).format("D MMM YYYY, h:mm A") },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search phone, child's name or payment id…" value={list.search} onChange={list.setSearch} />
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
        </ListToolbar>
        <DataTable<LeadRow>
          rowKey={(r) => `${r.kind}:${r.id}`}
          loading={list.loading}
          dataSource={list.items}
          pager={list.pagination}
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
                <div onClick={(e) => e.stopPropagation()} className="leading-snug">
                  <div className="flex items-center gap-2 font-semibold text-slate-800">
                    {r.userId ? (
                      <Link href={`/students/${r.userId}`} className="!text-slate-800 hover:!text-orange-600">
                        {r.childName || "Profile not filled"}
                      </Link>
                    ) : (
                      <span className="text-slate-500">No account yet</span>
                    )}
                    {r.isCustomer ? <Badge tone="green">Customer</Badge> : null}
                  </div>
                  <div className="text-xs">
                    <PhoneLink phone={r.phone} />
                    {r.grade ? <span className="ml-2 text-slate-500">Class {r.grade}</span> : null}
                  </div>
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
            actionColumn<LeadRow>((r) => (
              <RowActions
                actions={[
                  { key: "log", label: "Log a call", icon: <FormOutlined />, onClick: () => setOpen({ kind: r.kind, id: r.id }) },
                  { key: "call", label: "Call now", icon: <PhoneOutlined />, onClick: () => (window.location.href = `tel:${r.phone}`) },
                  { key: "student", label: "Open student", icon: <EyeOutlined />, href: r.userId ? `/students/${r.userId}` : undefined, hidden: !r.userId },
                ]}
              />
            )),
          ]}
        />
      </Panel>
      <LeadDrawer lead={open} onClose={() => setOpen(null)} />
    </div>
  );
}
