"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Modal, Switch, Tabs, Tooltip, Typography } from "antd";
import { DeleteOutlined, EditOutlined, PlayCircleOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { FunVideoForm } from "@/components/admin/FunVideoForm";
import { EmptyState, LoadError, PageHeader, Panel, useAction, useLearnApi, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn, useTabCounts, type BadgeTone } from "@/components/admin/erp";
import type { FunVideo, FunVideoKind } from "@/lib/api/learnApi";
import { KIND_INFO, formatDuration } from "@/lib/funZone";
import { GRADES, classesLabel } from "@/lib/grades";

type Status = "hidden" | "scheduled" | "today" | "live";
const STATUS: Record<Status, { label: string; tone: BadgeTone }> = {
  hidden: { label: "Hidden", tone: "slate" },
  scheduled: { label: "Scheduled", tone: "blue" },
  today: { label: "Today's wonder", tone: "orange" },
  live: { label: "Live", tone: "green" },
};
type Filter = "all" | "live" | "scheduled" | "hidden";
const FILTERS = ["all", "live", "scheduled", "hidden"] as const;

/** For each class, the newest live wonder is the one kids see as today's Wonder of the Day. */
function todaysWonders(videos: FunVideo[], now: Dayjs) {
  const live = videos
    .filter((v) => v.isActive && !dayjs(v.publishAt).isAfter(now))
    .sort((a, b) => dayjs(b.publishAt).valueOf() - dayjs(a.publishAt).valueOf() || a.sortOrder - b.sortOrder);
  const ids = new Set<string>();
  for (const { value: g } of GRADES) {
    const top = live.find((v) => v.grades.length === 0 || v.grades.includes(g));
    if (top) ids.add(top.id);
  }
  return ids;
}

export default function FunZonePage() {
  const [kind, setKind] = useState<FunVideoKind>("bite");
  const [editing, setEditing] = useState<{ video: FunVideo | null; kind: FunVideoKind; publishAt?: Dayjs } | null>(null);
  const [preview, setPreview] = useState<FunVideo | null>(null);

  return (
    <div className="space-y-4">
      <PageHeader title="Fun Zone" crumbs={[{ label: "Engagement" }, { label: "Fun Zone" }]} hint="Short videos kids watch in the Fun Zone on the app and website.">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ video: null, kind })}>
          Add {KIND_INFO[kind].one}
        </Button>
      </PageHeader>
      <Tabs
        activeKey={kind}
        onChange={(k) => setKind(k as FunVideoKind)}
        items={(["bite", "wonder"] as const).map((k) => ({
          key: k,
          label: <TabLabel kind={k} />,
          children: (
            <VideoList
              kind={k}
              onEdit={(video) => setEditing({ video, kind: k })}
              onSchedule={(publishAt) => setEditing({ video: null, kind: k, publishAt })}
              onPreview={setPreview}
            />
          ),
        }))}
      />
      {editing ? (
        <FunVideoForm
          video={editing.video}
          kind={editing.kind}
          publishAt={editing.publishAt}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <Modal
        open={Boolean(preview)}
        title={preview?.title}
        footer={null}
        destroyOnHidden
        width={preview?.kind === "bite" ? 420 : 760}
        onCancel={() => setPreview(null)}
      >
        {preview ? (
          <video
            key={preview.id}
            src={preview.videoUrl}
            poster={preview.thumbnailUrl || undefined}
            controls
            autoPlay
            playsInline
            className={`w-full rounded-lg bg-black ${preview.kind === "bite" ? "aspect-[9/16]" : "aspect-video"}`}
          />
        ) : null}
      </Modal>
    </div>
  );
}

function TabLabel({ kind }: { kind: FunVideoKind }) {
  const api = useLearnApi();
  const list = useQuery({ queryKey: ["admin", "fun-videos", kind, "count"], queryFn: () => api.funVideos({ page: 1, limit: 1, kind }) });
  const n = list.data?.total;
  return (
    <span>
      {KIND_INFO[kind].label}
      {n !== undefined ? <Typography.Text type="secondary"> · {n}</Typography.Text> : null}
    </span>
  );
}

function VideoList({
  kind,
  onEdit,
  onSchedule,
  onPreview,
}: {
  kind: FunVideoKind;
  onEdit: (v: FunVideo) => void;
  onSchedule: (at: Dayjs) => void;
  onPreview: (v: FunVideo) => void;
}) {
  const api = useLearnApi();
  const action = useAction(["admin", "fun-videos"]);
  const [toggling, setToggling] = useState<string | null>(null);
  const list = useServerList<FunVideo, { kind: FunVideoKind; state?: "live" | "scheduled" | "hidden" }>(
    ["admin", "fun-videos", kind, "list"],
    (p) => api.funVideos(p),
    { initialFilters: { kind } },
  );
  // Today's wonder per class is the newest live one, so it is worked out from the newest live videos, not the page shown.
  const liveNewest = useQuery({
    queryKey: ["admin", "fun-videos", kind, "live-newest"],
    queryFn: () => api.funVideos({ page: 1, limit: 100, kind, state: "live" }),
    enabled: kind === "wonder",
  });
  const scheduled = useQuery({
    queryKey: ["admin", "fun-videos", kind, "scheduled"],
    queryFn: () => api.funVideos({ page: 1, limit: 100, kind, state: "scheduled" }),
  });
  // One clock per list refresh keeps every row's status consistent with the others.
  const updatedAt = list.query.dataUpdatedAt;
  const now = useMemo(() => (updatedAt ? dayjs(updatedAt) : dayjs()), [updatedAt]);
  const today = useMemo(() => todaysWonders(liveNewest.data?.items ?? [], now), [liveNewest.data, now]);
  const rows = list.items;

  const statusOf = (v: FunVideo): Status =>
    !v.isActive ? "hidden" : dayjs(v.publishAt).isAfter(now) ? "scheduled" : today.has(v.id) ? "today" : "live";

  const tomorrow = now.add(1, "day");
  const tomorrowLinedUp = (scheduled.data?.items ?? []).some((v) => dayjs(v.publishAt).isSame(tomorrow, "day"));
  const scheduledCount = scheduled.data?.total ?? 0;
  const filter: Filter = list.filters.state ?? "all";
  const counts = useTabCounts(["admin", "fun-videos", kind], FILTERS, (t) => api.funVideos({ page: 1, limit: 1, kind, state: t === "all" ? undefined : t }));

  return (
    <div className="space-y-3">
      <Typography.Paragraph type="secondary" className="!mb-0">
        {KIND_INFO[kind].hint}
      </Typography.Paragraph>
      {kind === "wonder" && scheduled.isSuccess && !tomorrowLinedUp ? (
        <Alert
          type="warning"
          showIcon
          title="Nothing is lined up for tomorrow"
          description="Kids keep seeing the current Wonder of the Day until a new one goes live."
          action={
            <Button size="small" onClick={() => onSchedule(tomorrow.startOf("day").hour(7))}>
              Schedule for tomorrow
            </Button>
          }
        />
      ) : null}
      <LoadError error={list.query.error} />
      <StatusTabs<Filter>
        value={filter}
        onChange={(v) => list.setFilter("state", v === "all" ? undefined : v)}
        tabs={[
          { value: "all", label: "All", count: counts.all },
          { value: "live", label: "Live", count: counts.live },
          { value: "scheduled", label: "Scheduled", count: counts.scheduled ?? (scheduledCount || undefined) },
          { value: "hidden", label: "Hidden", count: counts.hidden },
        ]}
      />
      <Panel bodyClassName="p-0">
      <ListToolbar
        right={
          <ExportButtons
            rows={rows}
            fileName={`fun-zone-${kind}`}
            title={`Fun Zone · ${KIND_INFO[kind].label}`}
            columns={[
              { title: "Title", value: (v) => v.title },
              { title: "Subject", value: (v) => v.subject },
              { title: "Classes", value: (v) => classesLabel(v.grades) },
              { title: "Goes live", value: (v) => dayjs(v.publishAt).format("D MMM YYYY, h:mm A") },
              { title: "Status", value: (v) => STATUS[statusOf(v)].label },
              { title: "Views", value: (v) => v.views },
              { title: "Video link", value: (v) => v.videoUrl },
            ]}
          />
        }
      >
        <SearchBox placeholder="Search title or subject…" value={list.search} onChange={list.setSearch} />
      </ListToolbar>
      <DataTable<FunVideo>
        rowKey="id"
        loading={list.loading}
        dataSource={rows}
        pager={list.pagination}
        scroll={{ x: 1040 }}
        locale={{
          emptyText: (
            <EmptyState
              title={list.search || filter !== "all" ? "No videos match" : `No ${KIND_INFO[kind].label} yet`}
              hint={list.search || filter !== "all" ? undefined : "Add the first one with the button above."}
            />
          ),
        }}
        columns={[
          {
            title: "Video",
            dataIndex: "title",
            render: (_, v) => (
              <div className="flex items-center gap-3">
                <Thumb video={v} onClick={() => onPreview(v)} />
                <TwoLine title={v.title} sub={v.durationSec ? formatDuration(v.durationSec) : "Length not set"} />
              </div>
            ),
          },
          { title: "Subject", dataIndex: "subject", width: 120, render: (s: string) => s || "–" },
          { title: "Classes", dataIndex: "grades", width: 120, render: (g: number[]) => classesLabel(g) },
          {
            title: "Goes live",
            dataIndex: "publishAt",
            width: 210,
            render: (at: string, v) => {
              const s = STATUS[statusOf(v)];
              return (
                <div className="flex flex-col items-start gap-1">
                  <span>{dayjs(at).format("ddd D MMM, h:mm A")}</span>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </div>
              );
            },
          },
          {
            title: "Show to kids",
            dataIndex: "isActive",
            width: 120,
            render: (on: boolean, v) => (
              <Switch
                checked={on}
                loading={toggling === v.id}
                aria-label={`Show “${v.title}” to kids`}
                onChange={(next) => {
                  setToggling(v.id);
                  action.mutate(
                    {
                      run: () => api.funVideoUpdate(v.id, { isActive: next }),
                      done: next ? "Video is on" : "Video hidden from kids",
                    },
                    { onSettled: () => setToggling(null) },
                  );
                }}
              />
            ),
          },
          {
            title: "Views",
            dataIndex: "views",
            width: 90,
            align: "right",
            render: (n: number) => n.toLocaleString("en-IN"),
          },
          actionColumn<FunVideo>((v) => (
            <RowActions
              actions={[
                { key: "play", label: "Play", icon: <PlayCircleOutlined />, onClick: () => onPreview(v) },
                { key: "edit", label: "Edit", icon: <EditOutlined />, onClick: () => onEdit(v) },
                {
                  key: "delete",
                  label: "Delete",
                  icon: <DeleteOutlined />,
                  danger: true,
                  divider: true,
                  confirm: {
                    title: "Delete this video?",
                    content: "It disappears from the Fun Zone straight away. To pause it instead, switch it off.",
                    okText: "Delete",
                  },
                  onClick: () => action.mutateAsync({ run: () => api.funVideoDelete(v.id), done: "Video deleted" }),
                },
              ]}
            />
          )),
        ]}
      />
      </Panel>
    </div>
  );
}

function Thumb({ video, onClick }: { video: FunVideo; onClick: () => void }) {
  const tall = video.kind === "bite";
  return (
    <Tooltip title="Play">
      <button
        type="button"
        onClick={onClick}
        aria-label={`Play ${video.title}`}
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-100 ${
          tall ? "h-16 w-9" : "h-12 w-20"
        }`}
        style={
          video.thumbnailUrl
            ? { backgroundImage: `url("${video.thumbnailUrl}")`, backgroundSize: "cover", backgroundPosition: "center" }
            : undefined
        }
      >
        <PlayCircleOutlined
          className={`text-lg ${video.thumbnailUrl ? "text-white drop-shadow" : "text-slate-400"}`}
        />
      </button>
    </Tooltip>
  );
}
