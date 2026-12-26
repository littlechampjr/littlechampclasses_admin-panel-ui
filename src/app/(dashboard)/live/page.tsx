"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DatePicker, Input, Table, Tag } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, PhaseTag, Toolbar, useManageApi, useServerList } from "@/components/admin/shared";
import type { LiveRow } from "@/lib/api/manageApi";

type Filters = { from: string; to: string; batchId?: string };

const range = (a: Dayjs, b: Dayjs): Filters => ({ from: a.startOf("day").toISOString(), to: b.startOf("day").add(1, "day").toISOString() });

export default function LiveClassesPage() {
  const api = useManageApi();
  const router = useRouter();
  const list = useServerList<LiveRow, Filters>(["admin", "live", "list"], (p) => api.liveList(p), {
    initialFilters: range(dayjs(), dayjs()),
    refetchInterval: 15_000,
  });
  const from = dayjs(list.filters.from);
  const to = dayjs(list.filters.to).subtract(1, "day");
  return (
    <div>
      <PageHeader
        title="Live classes"
        crumbs={[{ label: "Academics" }, { label: "Live classes" }]}
        hint="Every class across all courses. Open one to manage its chat, polls, students, recording and files."
      />
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <Toolbar>
          <DatePicker.RangePicker
            allowClear={false}
            format="D MMM YYYY"
            value={[from, to]}
            onChange={(v) => v?.[0] && v[1] && list.setFilters(range(v[0], v[1]))}
            presets={[
              { label: "Today", value: [dayjs(), dayjs()] },
              { label: "Tomorrow", value: [dayjs().add(1, "day"), dayjs().add(1, "day")] },
              { label: "Next 7 days", value: [dayjs(), dayjs().add(6, "day")] },
              { label: "Last 7 days", value: [dayjs().subtract(6, "day"), dayjs()] },
            ]}
          />
          <BatchSelect allowClear placeholder="All batches" className="!w-56" value={list.filters.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
          <Input.Search allowClear placeholder="Topic, subject or teacher" className="!w-64" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        </Toolbar>
        <Table<LiveRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pagination={{ ...list.pagination, className: "!px-5" }}
          scroll={{ x: 1100 }}
          locale={{ emptyText: <EmptyState title="No classes on these dates" hint="Plan classes from a course's Schedule tab." /> }}
          onRow={(row) => ({ onClick: () => router.push(`/live/${row.id}`), className: "cursor-pointer" })}
          rowClassName={(r) => (r.phase === "live" ? "bg-rose-50/60" : "")}
          columns={[
            { title: "Status", dataIndex: "phase", width: 170, render: (_, r) => <PhaseTag phase={r.phase} /> },
            {
              title: "Starts",
              dataIndex: "startsAt",
              width: 170,
              render: (v: string, r) => (
                <div>
                  <div className="font-medium">{dayjs(v).format("ddd D MMM, h:mm A")}</div>
                  <div className="text-xs text-slate-500">{r.durationMinutes} min</div>
                </div>
              ),
            },
            {
              title: "Class",
              dataIndex: "title",
              render: (v: string, r) => (
                <div>
                  <Link href={`/live/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-medium">
                    {v}
                  </Link>
                  <div className="text-xs text-slate-500">
                    <Tag className="!mr-1">{r.subject}</Tag>
                    {r.batch}
                  </div>
                </div>
              ),
            },
            {
              title: "Teacher",
              dataIndex: "teacherName",
              width: 170,
              render: (v: string, r) => (r.hasTeacher || v ? v || "Assigned" : <span className="font-medium text-amber-600">Not assigned</span>),
            },
            { title: "Joined", dataIndex: "joined", align: "right", width: 80 },
            { title: "Chat", dataIndex: "messages", align: "right", width: 80 },
            { title: "Polls", dataIndex: "polls", align: "right", width: 80 },
            { title: "Recording", dataIndex: "hasRecording", width: 110, render: (v: boolean) => (v ? <Tag color="green">Added</Tag> : <span className="text-slate-400">–</span>) },
          ]}
        />
      </Panel>
    </div>
  );
}
