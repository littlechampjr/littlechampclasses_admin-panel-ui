"use client";

import { useRouter } from "next/navigation";
import { DatePicker } from "antd";
import { EyeOutlined, MessageOutlined, VideoCameraOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, PhaseTag, useManageApi, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn } from "@/components/admin/erp";
import type { LiveRow } from "@/lib/api/manageApi";

type Filters = { from: string; to: string; batchId?: string };

const range = (a: Dayjs, b: Dayjs): Filters => ({ from: a.startOf("day").toISOString(), to: b.startOf("day").add(1, "day").toISOString() });

const PRESETS = {
  today: () => [dayjs(), dayjs()] as const,
  tomorrow: () => [dayjs().add(1, "day"), dayjs().add(1, "day")] as const,
  next7: () => [dayjs(), dayjs().add(6, "day")] as const,
  last7: () => [dayjs().subtract(6, "day"), dayjs()] as const,
};
type Preset = keyof typeof PRESETS | "custom";

export default function LiveClassesPage() {
  const api = useManageApi();
  const router = useRouter();
  const list = useServerList<LiveRow, Filters>(["admin", "live", "list"], (p) => api.liveList(p), {
    initialFilters: range(dayjs(), dayjs()),
    refetchInterval: 15_000,
  });
  const from = dayjs(list.filters.from);
  const to = dayjs(list.filters.to).subtract(1, "day");
  const preset: Preset =
    (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find((k) => {
      const [a, b] = PRESETS[k]();
      return a.isSame(from, "day") && b.isSame(to, "day");
    }) ?? "custom";
  const liveNow = list.items.filter((r) => r.phase === "live").length;

  return (
    <div>
      <PageHeader
        title="Live classes"
        crumbs={[{ label: "Academics" }, { label: "Live classes" }]}
        hint="Every class across all courses. Open one to manage its chat, polls, students, recording and files. Plan new classes from Batches & schedule."
      />
      <LoadError error={list.query.error} />
      <StatusTabs<Preset>
        value={preset}
        onChange={(k) => k !== "custom" && list.setFilters(range(...PRESETS[k]()))}
        tabs={[
          { value: "today", label: "Today" },
          { value: "tomorrow", label: "Tomorrow" },
          { value: "next7", label: "Next 7 days" },
          { value: "last7", label: "Last 7 days" },
          ...(preset === "custom" ? [{ value: "custom" as const, label: "Custom dates" }] : []),
        ]}
        extra={
          liveNow ? (
            <Badge tone="red" dot pulse>
              {liveNow} live now
            </Badge>
          ) : (
            `${list.total} class${list.total === 1 ? "" : "es"}`
          )
        }
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="live-classes"
              title="Live classes"
              columns={[
                { title: "Starts", value: (r) => dayjs(r.startsAt).format("D MMM YYYY, h:mm A") },
                { title: "Minutes", value: (r) => r.durationMinutes },
                { title: "Subject", value: (r) => r.subject },
                { title: "Class", value: (r) => r.title },
                { title: "Batch", value: (r) => r.batch },
                { title: "Teacher", value: (r) => r.teacherName },
                { title: "Status", value: (r) => r.phase },
                { title: "Joined", value: (r) => r.joined },
                { title: "Chat", value: (r) => r.messages },
                { title: "Polls", value: (r) => r.polls },
                { title: "Recording", value: (r) => r.hasRecording },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search topic, subject or teacher…" value={list.search} onChange={list.setSearch} />
          <DatePicker.RangePicker
            allowClear={false}
            format="D MMM YYYY"
            value={[from, to]}
            onChange={(v) => v?.[0] && v[1] && list.setFilters(range(v[0], v[1]))}
          />
          <BatchSelect allowClear placeholder="All batches" className="!w-56" value={list.filters.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
        </ListToolbar>
        <DataTable<LiveRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pager={list.pagination}
          scroll={{ x: 1150 }}
          locale={{ emptyText: <EmptyState title="No classes on these dates" hint="Plan classes from Batches & schedule, or a course's Schedule tab." /> }}
          onRow={(row) => ({ onClick: () => router.push(`/live/${row.id}`), className: "cursor-pointer" })}
          rowClassName={(r) => (r.phase === "live" ? "row-live" : "")}
          columns={[
            {
              title: "Starts",
              dataIndex: "startsAt",
              width: 170,
              render: (v: string, r) => <TwoLine title={dayjs(v).format("ddd D MMM, h:mm A")} sub={`${r.durationMinutes} min`} />,
            },
            {
              title: "Class",
              dataIndex: "title",
              render: (v: string, r) => <TwoLine title={v} sub={`${r.subject} · ${r.batch}`} href={`/live/${r.id}`} />,
            },
            {
              title: "Teacher",
              dataIndex: "teacherName",
              width: 170,
              render: (v: string, r) => (r.hasTeacher || v ? v || "Assigned" : <Badge tone="amber">Not assigned</Badge>),
            },
            { title: "Status", dataIndex: "phase", width: 170, render: (_, r) => <PhaseTag phase={r.phase} /> },
            { title: "Joined", dataIndex: "joined", align: "right", width: 90 },
            { title: "Chat", dataIndex: "messages", align: "right", width: 80 },
            { title: "Polls", dataIndex: "polls", align: "right", width: 80 },
            {
              title: "Recording",
              dataIndex: "hasRecording",
              width: 110,
              render: (v: boolean) => (v ? <Badge tone="green">Added</Badge> : <span className="text-slate-400">–</span>),
            },
            actionColumn<LiveRow>((r) => (
              <RowActions
                actions={[
                  { key: "open", label: r.phase === "live" ? "Watch live" : "Open class", icon: r.phase === "live" ? <VideoCameraOutlined /> : <EyeOutlined />, href: `/live/${r.id}` },
                  { key: "chat", label: "Chat & polls", icon: <MessageOutlined />, href: `/live/${r.id}` },
                ]}
              />
            )),
          ]}
        />
      </Panel>
    </div>
  );
}
