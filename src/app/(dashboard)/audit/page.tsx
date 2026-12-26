"use client";

import { DatePicker, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { adminApi, type AuditRow } from "@/lib/api/adminApi";
import { EmptyState, LoadError, PageHeader, Panel, When, useServerList } from "@/components/admin/shared";
import { DataTable, ExportButtons, IdCode, ListToolbar, SearchBox, TwoLine } from "@/components/admin/erp";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Filters = { entityType?: string; from?: string; to?: string };

export default function AuditPage() {
  const { token } = useAdminAuth();
  const list = useServerList<AuditRow, Filters>(["admin", "audit"], (p) => adminApi.auditLogs(token!, p));
  const entityTypes = (list.query.data as { entityTypes?: string[] } | undefined)?.entityTypes ?? [];
  return (
    <div>
      <PageHeader
        title="Audit log"
        crumbs={[{ label: "Setup" }, { label: "Audit log" }]}
        hint="Every change made by an admin, newest first. Sub-admins need the audit:read permission to see this."
      />
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="audit-log"
              title="Audit log"
              columns={[
                { title: "When", value: (r) => dayjs(r.createdAt).format("D MMM YYYY, h:mm:ss A") },
                { title: "Admin", value: (r) => r.actorEmail },
                { title: "Action", value: (r) => r.action },
                { title: "On", value: (r) => r.entityType },
                { title: "Record", value: (r) => r.entityId },
                { title: "Details", value: (r) => r.summary },
                { title: "IP", value: (r) => r.ip },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search action, summary or admin email…" value={list.search} onChange={list.setSearch} />
          <Select
            allowClear
            placeholder="Everything"
            className="!w-48"
            value={list.filters.entityType}
            onChange={(v) => list.setFilter("entityType", v)}
            options={entityTypes.map((t) => ({ value: t, label: t }))}
          />
          <DatePicker.RangePicker
            format="D MMM YYYY"
            onChange={(r: [Dayjs | null, Dayjs | null] | null) =>
              list.setFilters({ from: r?.[0]?.format("YYYY-MM-DD"), to: r?.[1]?.format("YYYY-MM-DD") })
            }
          />
        </ListToolbar>
        <DataTable<AuditRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pager={list.pagination}
          scroll={{ x: 960 }}
          locale={{ emptyText: <EmptyState title="Nothing recorded" /> }}
          columns={[
            { title: "When", dataIndex: "createdAt", width: 170, render: (v: string) => <When at={v} /> },
            { title: "Admin", dataIndex: "actorEmail", width: 230, render: (v: string, r) => <TwoLine title={v || "–"} sub={r.ip || undefined} /> },
            { title: "Action", dataIndex: "action", width: 210, render: (v: string) => <IdCode>{v}</IdCode> },
            { title: "On", dataIndex: "entityType", width: 140 },
            { title: "Details", dataIndex: "summary", ellipsis: true, render: (v: string) => v || <span className="text-slate-400">–</span> },
          ]}
        />
      </Panel>
    </div>
  );
}
