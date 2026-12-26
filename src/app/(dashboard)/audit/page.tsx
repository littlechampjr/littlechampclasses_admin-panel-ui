"use client";

import { DatePicker, Input, Select, Table, Tag } from "antd";
import type { Dayjs } from "dayjs";
import { adminApi, type AuditRow } from "@/lib/api/adminApi";
import { EmptyState, LoadError, PageHeader, Panel, Toolbar, When, useServerList } from "@/components/admin/shared";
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
        crumbs={[{ label: "System" }, { label: "Audit log" }]}
        hint="Every change made by an admin, newest first. Sub-admins need the audit:read permission to see this."
      />
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <Toolbar>
          <Input.Search allowClear placeholder="Action, summary or admin email" className="!w-72" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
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
        </Toolbar>
        <Table<AuditRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pagination={{ ...list.pagination, className: "!px-5" }}
          scroll={{ x: 900 }}
          locale={{ emptyText: <EmptyState title="Nothing recorded" /> }}
          columns={[
            { title: "When", dataIndex: "createdAt", width: 180, render: (v: string) => <When at={v} /> },
            { title: "Admin", dataIndex: "actorEmail", width: 220, render: (v: string) => v || "–" },
            { title: "Action", dataIndex: "action", width: 200, render: (v: string) => <Tag className="!font-mono">{v}</Tag> },
            { title: "On", dataIndex: "entityType", width: 140 },
            { title: "Details", dataIndex: "summary", ellipsis: true, render: (v: string) => v || <span className="text-slate-400">–</span> },
          ]}
        />
      </Panel>
    </div>
  );
}
