"use client";

/**
 * The building blocks every admin screen is made of, modelled on a standard ERP:
 * status pill tabs, a search + filters + export toolbar, a clean bordered table with a
 * "Showing 1–10 of 27" footer, a "⋯" row menu, and label-above-value info cards.
 */

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueries } from "@tanstack/react-query";
import { App, Button, Dropdown, Input, Pagination, Select, Table, Tooltip, type MenuProps, type TableProps, type TablePaginationConfig } from "antd";
import type { ColumnType } from "antd/es/table";
import {
  CopyOutlined,
  EllipsisOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  LoadingOutlined,
  PrinterOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

/* ───────────────────────── Status pill tabs ───────────────────────── */

export type StatusTab<V extends string> = { value: V; label: ReactNode; count?: number };

/** "All · Active 1 · Expiring 0 …" pills above a list. */
export function StatusTabs<V extends string>({
  value,
  onChange,
  tabs,
  extra,
}: {
  value: V;
  onChange: (v: V) => void;
  tabs: StatusTab<V>[];
  extra?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div role="tablist" className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => {
          const on = t.value === value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(t.value)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition ${
                on
                  ? "border-orange-500 bg-orange-50 text-orange-600 shadow-[0_0_0_3px_rgba(249,115,22,0.10)]"
                  : "border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:text-orange-600"
              }`}
            >
              {t.label}
              {t.count !== undefined ? (
                <span className={`tabular-nums ${on ? "text-orange-500" : "text-slate-400"}`}>{t.count.toLocaleString("en-IN")}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      {extra ? <div className="ml-auto text-[13px] text-slate-500">{extra}</div> : null}
    </div>
  );
}

/**
 * Totals for each status tab, from one tiny (limit 1) request per tab. They share the list's
 * query key prefix, so saving anything that refreshes the list refreshes the counts too.
 */
export function useTabCounts<K extends string>(
  key: unknown[],
  tabs: readonly K[],
  fetchTotal: (tab: K) => Promise<{ total: number }>,
  enabled = true,
): Partial<Record<K, number>> {
  const results = useQueries({
    queries: tabs.map((t) => ({
      queryKey: [...key, "count", t],
      queryFn: () => fetchTotal(t),
      enabled,
      // The API rate-limits per IP, so counts are cached for a while and not refetched on focus.
      staleTime: 120_000,
      refetchOnWindowFocus: false,
    })),
  });
  const out: Partial<Record<K, number>> = {};
  tabs.forEach((t, i) => {
    const total = results[i]?.data?.total;
    if (total !== undefined) out[t] = total;
  });
  return out;
}

/* ───────────────────────── Toolbar ───────────────────────── */

/** Search, filters and export buttons above a table. */
export function ListToolbar({ children, right }: { children?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200/80 px-4 py-3">
      {children}
      {right ? <div className="ml-auto flex flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <Input
      allowClear
      prefix={<SearchOutlined className="text-slate-400" />}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`!h-10 !w-full !rounded-full !px-4 sm:!w-80 ${className}`}
      aria-label={placeholder}
    />
  );
}

/* ───────────────────────── Export ───────────────────────── */

export type ExportColumn<T> = { title: string; value: (row: T) => string | number | boolean | null | undefined };

const cell = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v));
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function table<T>(columns: ExportColumn<T>[], rows: T[]) {
  return [columns.map((c) => c.title), ...rows.map((r) => columns.map((c) => cell(c.value(r))))];
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function toCsv(grid: string[][]) {
  return grid.map((r) => r.map((v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(",")).join("\r\n");
}

/** Excel 2003 XML: opens in Excel, Numbers and Google Sheets without a library. */
function toSpreadsheetXml(grid: string[][], sheet: string) {
  const rows = grid
    .map(
      (r, i) =>
        `<Row>${r
          .map((v) => {
            const num = i > 0 && v !== "" && /^-?\d+(\.\d+)?$/.test(v) && v.length < 15;
            return `<Cell${i === 0 ? ' ss:StyleID="h"' : ""}><Data ss:Type="${num ? "Number" : "String"}">${escapeHtml(v)}</Data></Cell>`;
          })
          .join("")}</Row>`,
    )
    .join("");
  return `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/></Style></Styles><Worksheet ss:Name="${escapeHtml(sheet.slice(0, 30))}"><Table>${rows}</Table></Worksheet></Workbook>`;
}

function printGrid(grid: string[][], title: string) {
  const w = window.open("", "_blank", "width=1100,height=800");
  if (!w) throw new Error("Allow pop-ups to print");
  const [head, ...body] = grid;
  w.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title><style>
    body{font-family:"Reddit Sans",system-ui,sans-serif;color:#0f172a;margin:24px}
    h1{font-size:18px;margin:0 0 4px} p{color:#64748b;font-size:12px;margin:0 0 16px}
    table{border-collapse:collapse;width:100%;font-size:12px} th,td{border:1px solid #e2e8f0;padding:6px 8px;text-align:left;vertical-align:top}
    th{background:#f8fafc;font-weight:600}
  </style></head><body><h1>${escapeHtml(title)}</h1><p>Little Champ Junior · ${escapeHtml(dayjs().format("D MMM YYYY, h:mm A"))} · ${body.length} rows</p>
  <table><thead><tr>${head!.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${body
    .map((r) => `<tr>${r.map((v) => `<td>${escapeHtml(v)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table></body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}

/**
 * Copy · CSV · Excel · PDF · Print of the rows on screen. Pass `serverExcel` where the API has a real
 * export of every matching row (leads, feedback); the Excel button then uses it.
 */
export function ExportButtons<T>({
  rows,
  columns,
  fileName,
  title,
  serverExcel,
}: {
  rows: T[];
  columns: ExportColumn<T>[];
  fileName: string;
  title: string;
  serverExcel?: () => Promise<void>;
}) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const stem = `${fileName}-${dayjs().format("YYYY-MM-DD")}`;
  const run = async (key: string, fn: () => Promise<void> | void) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      void message.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };
  const actions: { key: string; label: string; icon: ReactNode; hint: string; fn: () => Promise<void> | void; needsRows: boolean }[] = [
    {
      key: "copy",
      label: "Copy",
      icon: <CopyOutlined />,
      hint: "Copy this page to paste into a sheet",
      needsRows: true,
      fn: async () => {
        await navigator.clipboard.writeText(table(columns, rows).map((r) => r.join("\t")).join("\n"));
        void message.success(`Copied ${rows.length} row${rows.length === 1 ? "" : "s"}`);
      },
    },
    {
      key: "csv",
      label: "CSV",
      icon: <FileTextOutlined />,
      hint: "Download this page as CSV",
      needsRows: true,
      fn: () => save(new Blob(["\ufeff" + toCsv(table(columns, rows))], { type: "text/csv;charset=utf-8" }), `${stem}.csv`),
    },
    {
      key: "excel",
      label: "Excel",
      icon: <FileExcelOutlined />,
      hint: serverExcel ? "Download every matching row as Excel" : "Download this page as Excel",
      needsRows: !serverExcel,
      fn: serverExcel ?? (() => save(new Blob([toSpreadsheetXml(table(columns, rows), title)], { type: "application/vnd.ms-excel" }), `${stem}.xls`)),
    },
    {
      key: "pdf",
      label: "PDF",
      icon: <FilePdfOutlined />,
      hint: "Opens the print dialog — choose “Save as PDF”",
      needsRows: true,
      fn: () => printGrid(table(columns, rows), `${title} — ${dayjs().format("D MMM YYYY")}`),
    },
    { key: "print", label: "Print", icon: <PrinterOutlined />, hint: "Print this page", needsRows: true, fn: () => printGrid(table(columns, rows), title) },
  ];
  return (
    <div role="group" aria-label="Export" className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {actions.map((a, i) => (
        <Tooltip key={a.key} title={a.hint}>
          <button
            type="button"
            disabled={(a.needsRows && rows.length === 0) || busy !== null}
            onClick={() => void run(a.key, a.fn)}
            className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium text-slate-600 transition hover:bg-orange-50 hover:text-orange-600 disabled:pointer-events-none disabled:opacity-45 ${
              i ? "border-l border-slate-200" : ""
            }`}
          >
            {busy === a.key ? <LoadingOutlined /> : a.icon}
            <span className="hidden md:inline">{a.label}</span>
          </button>
        </Tooltip>
      ))}
    </div>
  );
}

/* ───────────────────────── Table ───────────────────────── */

function compare(a: unknown, b: unknown) {
  if (a === b) return 0;
  if (a === null || a === undefined || a === "") return 1;
  if (b === null || b === undefined || b === "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
  return 0;
}

/** Sort-on-click for every titled column with a plain `dataIndex` (sorts the rows on screen). */
function withSorters<T>(columns: TableProps<T>["columns"]): TableProps<T>["columns"] {
  return columns?.map((c) => {
    const col = c as ColumnType<T>;
    if ("sorter" in col || !col.title || typeof col.dataIndex !== "string") return c;
    const k = col.dataIndex as keyof T;
    return { ...col, sorter: (a: T, b: T) => compare(a[k], b[k]) };
  });
}

/** "Showing 1–10 of 27" · pager · "10 / page". */
export function TableFooter({ pager }: { pager: TablePaginationConfig }) {
  const current = pager.current ?? 1;
  const pageSize = pager.pageSize ?? 10;
  const total = pager.total ?? 0;
  const from = total ? (current - 1) * pageSize + 1 : 0;
  const to = Math.min(current * pageSize, total);
  const sizes = (pager.pageSizeOptions ?? [10, 20, 50, 100]).map(Number);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-4 py-3 text-[13px] text-slate-500">
      <span>
        Showing <b className="font-semibold text-slate-700">{from.toLocaleString("en-IN")}</b>–
        <b className="font-semibold text-slate-700">{to.toLocaleString("en-IN")}</b> of{" "}
        <b className="font-semibold text-slate-700">{total.toLocaleString("en-IN")}</b>
      </span>
      <div className="flex items-center gap-2">
        <Pagination
          size="small"
          current={current}
          pageSize={pageSize}
          total={total}
          showSizeChanger={false}
          showLessItems
          onChange={(p) => pager.onChange?.(p, pageSize)}
        />
        <Select
          size="small"
          className="!w-[104px]"
          value={pageSize}
          onChange={(n) => pager.onChange?.(1, n)}
          options={sizes.map((n) => ({ value: n, label: `${n} / page` }))}
          aria-label="Rows per page"
        />
      </div>
    </div>
  );
}

/**
 * A bordered ERP table. Pass `pager` (e.g. `list.pagination`) for a server-paged list; it renders the
 * standard footer. Without `pager`, any `pagination` prop works as in antd.
 */
export function DataTable<T extends object>({
  pager,
  autoSort = true,
  columns,
  className = "",
  pagination,
  ...props
}: TableProps<T> & { pager?: TablePaginationConfig; autoSort?: boolean }) {
  return (
    <div className={`erp-table ${className}`}>
      <Table<T>
        size="middle"
        {...props}
        columns={autoSort ? withSorters(columns) : columns}
        pagination={pager ? false : (pagination ?? false)}
        showSorterTooltip={false}
      />
      {pager ? <TableFooter pager={pager} /> : null}
    </div>
  );
}

/* ───────────────────────── Row actions ───────────────────────── */

export type RowAction = {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  onClick?: () => unknown;
  href?: string;
  danger?: boolean;
  /** Ask first; `onClick` runs on OK (a returned promise keeps the dialog busy). */
  confirm?: { title: ReactNode; content?: ReactNode; okText?: string };
  hidden?: boolean;
  disabled?: boolean;
  /** Draw a line above this item. */
  divider?: boolean;
};

/** The "⋯" menu at the end of a row. Clicks inside never reach the row's own click handler. */
export function RowActions({ actions, label = "Actions" }: { actions: RowAction[]; label?: string }) {
  const { modal } = App.useApp();
  const router = useRouter();
  const visible = actions.filter((a) => !a.hidden);
  if (!visible.length) return null;
  const items: MenuProps["items"] = [];
  for (const a of visible) {
    if (a.divider && items.length) items.push({ type: "divider" });
    items.push({ key: a.key, label: a.label, icon: a.icon, danger: a.danger, disabled: a.disabled });
  }
  const onClick: MenuProps["onClick"] = ({ key, domEvent }) => {
    domEvent.stopPropagation();
    const a = visible.find((x) => x.key === key);
    if (!a) return;
    if (a.href) {
      router.push(a.href);
      return;
    }
    if (a.confirm) {
      modal.confirm({
        title: a.confirm.title,
        content: a.confirm.content,
        okText: a.confirm.okText ?? "Yes",
        okButtonProps: { danger: a.danger },
        onOk: () => a.onClick?.() as Promise<unknown> | void,
      });
      return;
    }
    a.onClick?.();
  };
  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex">
      <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items, onClick }}>
        <Button size="small" className="!h-8 !w-8 !rounded-lg" icon={<EllipsisOutlined className="text-base" />} aria-label={label} />
      </Dropdown>
    </span>
  );
}

/** Standard last column holding the "⋯" menu. */
export function actionColumn<T>(render: (row: T) => ReactNode): ColumnType<T> {
  return { title: "Action", key: "__actions", width: 84, align: "center", fixed: "right", render: (_, r) => render(r) };
}

/* ───────────────────────── Cells ───────────────────────── */

/** A record number such as a batch code or payment id, in monospace orange. */
export const IdCode = ({ children, href }: { children: ReactNode; href?: string }) => {
  const body = <span className="font-mono text-[12.5px] font-medium tracking-tight text-orange-600">{children}</span>;
  return href ? (
    <Link href={href} onClick={(e) => e.stopPropagation()}>
      {body}
    </Link>
  ) : (
    body
  );
};

/** Name on top, a muted detail (phone, slug…) under it. */
export function TwoLine({ title, sub, href, leading }: { title: ReactNode; sub?: ReactNode; href?: string; leading?: ReactNode }) {
  const head = href ? (
    <Link href={href} onClick={(e) => e.stopPropagation()} className="font-semibold !text-slate-800 hover:!text-orange-600">
      {title}
    </Link>
  ) : (
    <span className="font-semibold text-slate-800">{title}</span>
  );
  return (
    <div className="flex items-center gap-3">
      {leading}
      <div className="min-w-[9rem] leading-snug">
        <div className="line-clamp-2">{head}</div>
        {sub ? <div className="line-clamp-1 text-xs text-slate-500">{sub}</div> : null}
      </div>
    </div>
  );
}

const BADGE_TONES = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  orange: "bg-orange-50 text-orange-700 ring-orange-600/15",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/20",
  red: "bg-rose-50 text-rose-700 ring-rose-600/15",
  blue: "bg-blue-50 text-blue-700 ring-blue-600/15",
  sky: "bg-sky-50 text-sky-700 ring-sky-600/15",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/15",
  navy: "bg-[#070b1a] text-white ring-[#070b1a]",
} as const;
export type BadgeTone = keyof typeof BADGE_TONES;

/** A soft coloured status chip, e.g. Active / Draft / Overdue. */
export const Badge = ({ tone = "slate", children, dot, pulse }: { tone?: BadgeTone; children: ReactNode; dot?: boolean; pulse?: boolean }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_TONES[tone]}`}>
    {dot ? <span className={`size-1.5 rounded-full bg-current ${pulse ? "animate-pulse" : ""}`} /> : null}
    {children}
  </span>
);

/* ───────────────────────── Detail pages ───────────────────────── */

export type InfoItem = { label: ReactNode; value: ReactNode; span?: 2 | 3 | 4 };

/** A white card of label-above-value facts, four to a row on a computer. */
export function InfoGrid({ items, className = "", aside }: { items: InfoItem[]; className?: string; aside?: ReactNode }) {
  const span = { 2: "sm:col-span-2", 3: "sm:col-span-2 lg:col-span-3", 4: "sm:col-span-2 lg:col-span-4" } as const;
  return (
    <section className={`mb-5 rounded-xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}>
      <div className="flex flex-col gap-5 lg:flex-row">
        {aside ? <div className="shrink-0">{aside}</div> : null}
        <dl className="m-0 grid flex-1 grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
          {items.map((it, i) => (
            <div key={i} className={`min-w-0 ${it.span ? span[it.span] : ""}`}>
              <dt className="text-xs font-medium text-slate-500">{it.label}</dt>
              <dd className="m-0 mt-1 text-[15px] font-semibold text-slate-900">{it.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
