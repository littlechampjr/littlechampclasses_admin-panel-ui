"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Breadcrumb, Empty, Select, Skeleton, Table, Tag, Tooltip, Typography, type SelectProps, type TablePaginationConfig } from "antd";
import { PhoneOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { adminApi, type AdminSession } from "@/lib/api/adminApi";
import { ApiError } from "@/lib/api/http";
import { learnApi } from "@/lib/api/learnApi";
import { manageApi, type CallStatus, type PayStatus, type Rank } from "@/lib/api/manageApi";
import { DEFAULT_PAGE_SIZE, type Paged } from "@/lib/api/paging";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

dayjs.extend(relativeTime);

export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");

const PHASES: Record<AdminSession["phase"], { label: string; color?: string }> = {
  upcoming: { label: "Upcoming", color: "blue" },
  lobby: { label: "Waiting room open", color: "gold" },
  live: { label: "Live now", color: "red" },
  ended: { label: "Ended" },
};

export const PhaseTag = ({ phase }: { phase: AdminSession["phase"] }) => (
  <Tag color={PHASES[phase].color} className={phase === "live" ? "animate-pulse" : undefined}>
    {PHASES[phase].label}
  </Tag>
);

export const CALL_STATUS: Record<CallStatus, { label: string; color: string }> = {
  new: { label: "New", color: "blue" },
  no_answer: { label: "No answer", color: "default" },
  call_back: { label: "Call back", color: "gold" },
  interested: { label: "Interested", color: "cyan" },
  converted: { label: "Converted", color: "green" },
  not_interested: { label: "Not interested", color: "red" },
};
export const CALL_STATUS_OPTIONS = (Object.keys(CALL_STATUS) as CallStatus[]).map((k) => ({ value: k, label: CALL_STATUS[k].label }));

export const CallStatusTag = ({ status }: { status: CallStatus }) => (
  <Tag color={CALL_STATUS[status]?.color} variant="filled">
    {CALL_STATUS[status]?.label ?? status}
  </Tag>
);

export const PAY_STATUS: Record<PayStatus | "pending", { label: string; color: string; hint: string }> = {
  draft: { label: "Started", color: "default", hint: "Entered a number, did not verify the code" },
  otp_verified: { label: "Verified", color: "geekblue", hint: "Verified the number, did not pay" },
  payment_pending: { label: "Payment pending", color: "orange", hint: "Opened payment, did not finish" },
  paid: { label: "Paid", color: "green", hint: "Paid for the demo" },
  failed: { label: "Payment failed", color: "red", hint: "Payment failed" },
  cancelled: { label: "Cancelled", color: "default", hint: "Cancelled" },
  interested: { label: "Interested", color: "purple", hint: "Asked to be called about this course" },
  pending: { label: "Pending", color: "orange", hint: "Payment not finished" },
};
export const PAY_STATUS_OPTIONS = (["paid", "payment_pending", "otp_verified", "draft", "failed", "interested"] as const).map((k) => ({
  value: k,
  label: PAY_STATUS[k].label,
}));

export const PayStatusTag = ({ status }: { status: string }) => {
  const s = PAY_STATUS[status as PayStatus] ?? { label: status, color: "default", hint: "" };
  return (
    <Tooltip title={s.hint}>
      <Tag color={s.color} variant="filled">
        {s.label}
      </Tag>
    </Tooltip>
  );
};

export const inr = (rupees: number) =>
  `₹${(Number(rupees) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** "+91 98765 43210" */
export function formatPhone(e164: string) {
  const d = e164.replace(/\D/g, "");
  const ten = d.length >= 10 ? d.slice(-10) : d;
  return ten.length === 10 ? `+91 ${ten.slice(0, 5)} ${ten.slice(5)}` : e164;
}

/** Tap-to-call on a phone; the number itself on a computer. */
export const PhoneLink = ({ phone }: { phone: string }) => (
  <a href={`tel:${phone.startsWith("+") ? phone.replace(/\s/g, "") : `+91${phone.replace(/\D/g, "").slice(-10)}`}`} className="inline-flex items-center gap-1 whitespace-nowrap font-medium tabular-nums">
    <PhoneOutlined className="text-xs text-orange-500" />
    {formatPhone(phone)}
  </a>
);

export const When = ({ at, withTime = true }: { at: string | null | undefined; withTime?: boolean }) =>
  at ? (
    <Tooltip title={dayjs(at).format("ddd D MMM YYYY, h:mm A")}>
      <span className="whitespace-nowrap">{dayjs(at).format(withTime ? "D MMM, h:mm A" : "D MMM YYYY")}</span>
    </Tooltip>
  ) : (
    <span className="text-slate-400">–</span>
  );

export const Ago = ({ at }: { at: string | null | undefined }) =>
  at ? (
    <Tooltip title={dayjs(at).format("ddd D MMM YYYY, h:mm A")}>
      <span className="whitespace-nowrap">{dayjs(at).fromNow()}</span>
    </Tooltip>
  ) : (
    <span className="text-slate-400">Never</span>
  );

/** The dashboard layout only renders signed in, so the token is always there. */
export function useManageApi() {
  const { token } = useAdminAuth();
  return useMemo(() => manageApi(token ?? ""), [token]);
}

/** Fun Zone, Daily Challenge and report cards. */
export function useLearnApi() {
  const { token } = useAdminAuth();
  return useMemo(() => learnApi(token ?? ""), [token]);
}

/** Runs a change, says how it went, and reloads the lists under `queryKey`. */
export function useAction(queryKey: string[]) {
  const qc = useQueryClient();
  const { message } = App.useApp();
  return useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; done: string }) => run(),
    onSuccess: (_, { done }) => {
      void message.success(done);
      return qc.invalidateQueries({ queryKey });
    },
    onError: (e) => void message.error(errorText(e)),
  });
}

type Filters = Record<string, string | number | boolean | undefined | null>;

/**
 * State for a list paged on the server: page, page size, a debounced search and filters.
 * Changing the search or a filter goes back to page one.
 */
export function useServerList<T, F extends Filters = Filters>(
  key: unknown[],
  fetcher: (params: { page: number; limit: number; q: string } & F) => Promise<Paged<T>>,
  opts: { initialFilters?: F; pageSize?: number; refetchInterval?: number; enabled?: boolean } = {},
) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(opts.pageSize ?? DEFAULT_PAGE_SIZE);
  const [search, setSearchRaw] = useState("");
  const [filters, setFiltersRaw] = useState<F>((opts.initialFilters ?? {}) as F);
  const q = useDebouncedValue(search.trim(), 350);
  const query = useQuery({
    queryKey: [...key, { page, limit, q, ...filters }],
    queryFn: () => fetcher({ page, limit, q, ...filters }),
    placeholderData: keepPreviousData,
    refetchInterval: opts.refetchInterval,
    enabled: opts.enabled ?? true,
  });
  const setSearch = (v: string) => {
    setSearchRaw(v);
    setPage(1);
  };
  const setFilter = <K extends keyof F>(k: K, v: F[K]) => {
    setFiltersRaw((f) => ({ ...f, [k]: v }));
    setPage(1);
  };
  const setFilters = (next: Partial<F>) => {
    setFiltersRaw((f) => ({ ...f, ...next }));
    setPage(1);
  };
  const pagination: TablePaginationConfig = {
    current: page,
    pageSize: limit,
    total: query.data?.total ?? 0,
    showSizeChanger: true,
    pageSizeOptions: [10, 20, 50, 100],
    showTotal: (total, [from, to]) => `${from}–${to} of ${total.toLocaleString("en-IN")}`,
    onChange: (p, size) => {
      if (size !== limit) {
        setLimit(size);
        setPage(1);
      } else setPage(p);
    },
  };
  return {
    query,
    items: query.data?.items ?? [],
    total: query.data?.total ?? 0,
    loading: query.isLoading || (query.isFetching && query.isPlaceholderData),
    page,
    setPage,
    search,
    setSearch,
    filters,
    setFilter,
    setFilters,
    pagination,
  };
}

export type Crumb = { label: ReactNode; href?: string };

export function PageHeader({
  title,
  hint,
  crumbs,
  children,
  extra,
}: {
  title: ReactNode;
  hint?: ReactNode;
  crumbs?: Crumb[];
  children?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <div className="mb-5">
      {crumbs?.length ? (
        <Breadcrumb
          className="!mb-2"
          items={[
            { title: <Link href="/dashboard">Home</Link> },
            ...crumbs.map((c) => ({ title: c.href ? <Link href={c.href}>{c.label}</Link> : c.label })),
          ]}
        />
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {hint ? <div className="mt-1 max-w-3xl text-sm text-slate-500">{hint}</div> : null}
          {extra}
        </div>
        {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
      </div>
    </div>
  );
}

/** A white panel with an optional title row, for tables and forms. */
export function Panel({
  title,
  extra,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}>
      {title || extra ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="text-[15px] font-semibold text-slate-800">{title}</div>
          {extra ? <div className="flex flex-wrap items-center gap-2">{extra}</div> : null}
        </div>
      ) : null}
      <div className={bodyClassName || "p-5"}>{children}</div>
    </section>
  );
}

/** A filter bar that sits above a table. */
export const Toolbar = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3">{children}</div>
);

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "slate",
  href,
  loading,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "orange" | "green" | "blue" | "red" | "violet" | "slate";
  href?: string;
  loading?: boolean;
}) {
  const tones = {
    orange: "bg-orange-50 text-orange-600",
    green: "bg-emerald-50 text-emerald-600",
    blue: "bg-sky-50 text-sky-600",
    red: "bg-rose-50 text-rose-600",
    violet: "bg-violet-50 text-violet-600",
    slate: "bg-slate-100 text-slate-600",
  };
  const body = (
    <div className="flex h-full items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-orange-200 hover:shadow-md">
      {icon ? <div className={`grid size-10 shrink-0 place-items-center rounded-xl text-lg ${tones[tone]}`}>{icon}</div> : null}
      <div className="min-w-0">
        <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
        {loading ? (
          <Skeleton.Input active size="small" className="!mt-1" />
        ) : (
          <div className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">{value}</div>
        )}
        {hint ? <div className="mt-0.5 text-xs text-slate-500">{hint}</div> : null}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

export const EmptyState = ({ title, hint, action }: { title: string; hint?: ReactNode; action?: ReactNode }) => (
  <Empty
    image={Empty.PRESENTED_IMAGE_SIMPLE}
    description={
      <div className="space-y-1">
        <div className="font-medium text-slate-700">{title}</div>
        {hint ? <div className="text-xs text-slate-500">{hint}</div> : null}
      </div>
    }
  >
    {action}
  </Empty>
);

export const LoadError = ({ error }: { error: unknown }) =>
  error ? <Alert type="error" showIcon title={errorText(error)} className="!mb-4" /> : null;

export function BatchSelect(props: SelectProps) {
  const api = useManageApi();
  const batches = useQuery({ queryKey: ["admin", "batches", "picker"], queryFn: () => api.batches() });
  return (
    <Select
      showSearch
      optionFilterProp="label"
      placeholder="Choose a batch"
      loading={batches.isLoading}
      options={(batches.data?.batches ?? []).map((b) => ({ value: b.id, label: b.label }))}
      {...props}
    />
  );
}

/** Pick a course (up to the first 100, by title). */
export function CourseSelect(props: SelectProps) {
  const { token } = useAdminAuth();
  const courses = useQuery({
    queryKey: ["admin", "courses", "picker"],
    queryFn: () => adminApi.coursesList(token!, { page: 1, limit: 100, sort: "title" }),
    enabled: Boolean(token),
  });
  return (
    <Select
      showSearch
      optionFilterProp="label"
      placeholder="Choose a course"
      loading={courses.isLoading}
      options={(courses.data?.items ?? []).map((c) => ({ value: c.id, label: `${c.title}${c.bookDemoEnabled ? " · demo" : ""}` }))}
      {...props}
    />
  );
}

/** Pick one of a course's batches. */
export function CourseBatchSelect({ courseId, ...props }: SelectProps & { courseId?: string }) {
  const { token } = useAdminAuth();
  const batches = useQuery({
    queryKey: ["admin", "batches", courseId, "all"],
    queryFn: () => adminApi.batchesList(token!, courseId!, { page: 1, limit: 100 }),
    enabled: Boolean(token && courseId),
  });
  return (
    <Select
      placeholder={courseId ? "Choose a batch" : "Choose a course first"}
      disabled={!courseId}
      loading={batches.isLoading}
      options={(batches.data?.items ?? []).map((b) => ({ value: b.id, label: b.code }))}
      {...props}
    />
  );
}

export function RankTable({
  rows,
  loading,
  empty,
  pagination = false,
}: {
  rows: Rank[];
  loading?: boolean;
  empty: string;
  pagination?: TablePaginationConfig | false;
}) {
  return (
    <Table
      size="middle"
      rowKey="userId"
      loading={loading}
      dataSource={rows}
      pagination={pagination}
      locale={{ emptyText: <EmptyState title={empty} /> }}
      columns={[
        {
          title: "Rank",
          dataIndex: "rank",
          width: 80,
          render: (r: number) => (r <= 3 ? <span className="text-lg">{["🥇", "🥈", "🥉"][r - 1]}</span> : `#${r}`),
        },
        { title: "Student", dataIndex: "name" },
        { title: "Right answers", dataIndex: "correct", width: 140, align: "right" },
        { title: "Polls answered", dataIndex: "attempted", width: 140, align: "right" },
      ]}
    />
  );
}

export const Muted = ({ children }: { children: ReactNode }) => <Typography.Text type="secondary">{children}</Typography.Text>;

/** Time a date picker starts from, so choosing only a date never means midnight. */
export const FIVE_PM = dayjs().startOf("day").hour(17);
