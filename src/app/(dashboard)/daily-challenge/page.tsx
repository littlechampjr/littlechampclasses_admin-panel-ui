"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Skeleton, Switch, Tooltip } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined, WarningOutlined } from "@ant-design/icons";
import { DailyChallengeForm } from "@/components/admin/DailyChallengeForm";
import { EmptyState, LoadError, PageHeader, Panel, useAction, useLearnApi, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, actionColumn, useTabCounts } from "@/components/admin/erp";
import type { DailyRow } from "@/lib/api/learnApi";
import { docToUpsert } from "@/lib/dailyChallenge";
import { GRADES, classesLabel } from "@/lib/grades";
import { addDaysYmd, todayYmd, ymdToDay } from "@/lib/scheduleDay";

type View = "upcoming" | "past" | "all";
const VIEWS = ["upcoming", "past", "all"] as const;
/** Days ahead that must have a challenge; empty ones are flagged. */
const MUST_COVER = 7;
const STRIP_DAYS = 14;

const dayLabel = (ymd: string, today: string) =>
  ymd === today ? "Today" : ymd === addDaysYmd(today, 1) ? "Tomorrow" : ymd === addDaysYmd(today, -1) ? "Yesterday" : null;

/** Classes with no live challenge on a day. Empty means every class is covered. */
function missingClasses(rows: DailyRow[]) {
  const live = rows.filter((r) => r.isActive);
  if (live.some((r) => r.grades.length === 0)) return [];
  return GRADES.map((g) => g.value).filter((g) => !live.some((r) => r.grades.includes(g)));
}

export default function DailyChallengePage() {
  const api = useLearnApi();
  const action = useAction(["admin", "daily"]);
  const [editing, setEditing] = useState<{ id: string | null; day?: string } | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const today = todayYmd();
  const strip = Array.from({ length: STRIP_DAYS }, (_, i) => addDaysYmd(today, i));
  // The two-week strip loads its own days so it is complete whatever page the table is on.
  const stripQ = useQuery({
    queryKey: ["admin", "daily", "strip", today],
    queryFn: () => api.dailyChallenges({ page: 1, limit: 100, dailyFrom: today, dailyTo: strip[strip.length - 1] }),
  });
  const list = useServerList<DailyRow, { when: View }>(["admin", "daily", "list"], (p) => api.dailyChallenges(p), {
    initialFilters: { when: "upcoming" },
  });
  const view = list.filters.when;
  const counts = useTabCounts(["admin", "daily"], VIEWS, (when) => api.dailyChallenges({ page: 1, limit: 1, when }));

  const byDay = useMemo(() => {
    const m = new Map<string, DailyRow[]>();
    for (const r of stripQ.data?.items ?? []) if (r.dailyOn) m.set(r.dailyOn, [...(m.get(r.dailyOn) ?? []), r]);
    return m;
  }, [stripQ.data]);

  const gaps = strip.slice(0, MUST_COVER).filter((d) => missingClasses(byDay.get(d) ?? []).length === GRADES.length);
  const rows = list.items;

  async function setActive(r: DailyRow, isActive: boolean) {
    const { test } = await api.test(r.id);
    await api.testReplace(r.id, docToUpsert(test, { isActive }));
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Daily challenge"
        crumbs={[{ label: "Engagement" }, { label: "Daily challenge" }]}
        hint="A quick 5-question quiz in the Fun Zone. A new one opens every day; kids can also play the last two weeks."
      >
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ id: null })}>
          New challenge
        </Button>
      </PageHeader>
      <LoadError error={list.query.error ?? stripQ.error} />

      {stripQ.isSuccess && gaps.length ? (
        <Alert
          type="warning"
          showIcon
          title={
            gaps.length === 1
              ? `${ymdToDay(gaps[0]!).format("ddd D MMM")} has no challenge yet`
              : `${gaps.length} of the next ${MUST_COVER} days have no challenge yet`
          }
          description={
            gaps.length > 1 ? gaps.map((d) => ymdToDay(d).format("ddd D MMM")).join(" · ") : "Kids will see nothing new that day."
          }
          action={
            <Button size="small" onClick={() => setEditing({ id: null, day: gaps[0] })}>
              Add for {ymdToDay(gaps[0]!).format("ddd D MMM")}
            </Button>
          }
        />
      ) : null}

      <Panel title="Next two weeks">
        {stripQ.isLoading ? <Skeleton active /> : null}
        <div className={`grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7 ${stripQ.isLoading ? "hidden" : ""}`}>
          {strip.map((d, i) => (
            <DayTile
              key={d}
              ymd={d}
              today={today}
              rows={byDay.get(d) ?? []}
              mustCover={i < MUST_COVER}
              onOpen={(id) => setEditing({ id })}
              onAdd={() => setEditing({ id: null, day: d })}
            />
          ))}
        </div>
      </Panel>

      <div>
      <StatusTabs<View>
        value={view}
        onChange={(v) => list.setFilter("when", v)}
        tabs={[
          { value: "upcoming", label: "Today & upcoming", count: counts.upcoming },
          { value: "past", label: "Past", count: counts.past },
          { value: "all", label: "All", count: counts.all },
        ]}
      />
      <Panel bodyClassName="p-0">
      <ListToolbar
        right={
          <ExportButtons
            rows={rows}
            fileName="daily-challenges"
            title="Daily challenges"
            columns={[
              { title: "Day", value: (r) => (r.dailyOn ? ymdToDay(r.dailyOn).format("D MMM YYYY") : "") },
              { title: "Title", value: (r) => r.title },
              { title: "Subject", value: (r) => r.subject },
              { title: "Classes", value: (r) => classesLabel(r.grades) },
              { title: "Minutes", value: (r) => r.durationMins },
              { title: "Open to kids", value: (r) => r.isActive },
            ]}
          />
        }
      >
        <SearchBox placeholder="Search title or subject…" value={list.search} onChange={list.setSearch} />
      </ListToolbar>
      <DataTable<DailyRow>
        rowKey="id"
        loading={list.loading}
        dataSource={rows}
        pager={list.pagination}
        scroll={{ x: 1100 }}
        locale={{
          emptyText: (
            <EmptyState
              title={view === "past" ? "No past challenges" : "Nothing planned yet"}
              hint={view === "past" ? undefined : "Add tomorrow's challenge with “New challenge”."}
            />
          ),
        }}
        columns={[
          {
            title: "Day",
            dataIndex: "dailyOn",
            width: 230,
            render: (d: string | null) =>
              d ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="whitespace-nowrap">{ymdToDay(d).format("ddd D MMM YYYY")}</span>
                  {dayLabel(d, today) ? <Badge tone={d === today ? "orange" : "slate"}>{dayLabel(d, today)}</Badge> : null}
                </span>
              ) : (
                <Badge tone="red">No day set</Badge>
              ),
          },
          {
            title: "Title",
            dataIndex: "title",
            render: (t: string, r) => (
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setEditing({ id: r.id });
                }}
              >
                {t}
              </a>
            ),
          },
          { title: "Subject", dataIndex: "subject", width: 140, render: (s: string) => s || "–" },
          { title: "Classes", dataIndex: "grades", width: 140, render: (g: number[]) => classesLabel(g) },
          { title: "Time limit", dataIndex: "durationMins", width: 110, render: (m: number) => `${m} min` },
          {
            title: "Open to kids",
            dataIndex: "isActive",
            width: 120,
            render: (on: boolean, r) => (
              <Switch
                checked={on}
                loading={toggling === r.id}
                aria-label={`Open “${r.title}” to kids`}
                onChange={(next) => {
                  setToggling(r.id);
                  action.mutate(
                    { run: () => setActive(r, next), done: next ? "Challenge is on" : "Challenge switched off" },
                    { onSettled: () => setToggling(null) },
                  );
                }}
              />
            ),
          },
          actionColumn<DailyRow>((r) => (
            <RowActions
              actions={[
                { key: "edit", label: "Edit", icon: <EditOutlined />, onClick: () => setEditing({ id: r.id }) },
                {
                  key: "delete",
                  label: "Delete",
                  icon: <DeleteOutlined />,
                  danger: true,
                  divider: true,
                  confirm: {
                    title: "Delete this challenge?",
                    content: "It disappears from the Fun Zone, including for kids who already played it. To hide it instead, switch it off.",
                    okText: "Delete",
                  },
                  onClick: () => action.mutateAsync({ run: () => api.testDelete(r.id), done: "Challenge deleted" }),
                },
              ]}
            />
          )),
        ]}
      />
      </Panel>
      </div>

      {editing ? (
        <DailyChallengeForm id={editing.id} day={editing.day} onClose={() => setEditing(null)} />
      ) : null}
    </div>
  );
}

function DayTile({
  ymd,
  today,
  rows,
  mustCover,
  onOpen,
  onAdd,
}: {
  ymd: string;
  today: string;
  rows: DailyRow[];
  mustCover: boolean;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const missing = missingClasses(rows);
  const empty = missing.length === GRADES.length;
  const flagged = empty && mustCover;
  const day = ymdToDay(ymd);
  const tone = flagged
    ? "border-dashed border-amber-400 bg-amber-50"
    : empty
      ? "border-dashed border-slate-200"
      : "border-slate-200 bg-white";

  return (
    <div className={`flex min-h-[132px] flex-col rounded-lg border p-2 ${tone} ${ymd === today ? "ring-2 ring-orange-300" : ""}`}>
      <div className="leading-tight">
        <div className="text-[11px] font-medium uppercase text-slate-500">{ymd === today ? "Today" : day.format("ddd")}</div>
        <div className="text-sm font-semibold">{day.format("D MMM")}</div>
      </div>
      <div className="mt-1 flex-1 space-y-1">
        {rows.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onOpen(r.id)}
            className={`block w-full cursor-pointer line-clamp-2 rounded px-1.5 py-0.5 text-left text-xs hover:bg-orange-100 ${
              r.isActive ? "bg-orange-50 text-slate-800" : "bg-slate-100 text-slate-400 line-through"
            }`}
            title={`${r.title} · ${r.subject || "No subject"} · ${classesLabel(r.grades)}${r.isActive ? "" : " · Off"}`}
          >
            {r.title}
            <span className="text-slate-500"> · {r.subject || "–"}</span>
          </button>
        ))}
        {flagged ? (
          <div className="flex items-center gap-1 text-xs text-amber-700">
            <WarningOutlined /> No challenge
          </div>
        ) : null}
        {!empty && missing.length ? (
          <Tooltip title={`No challenge this day for ${classesLabel(missing).toLowerCase()}`}>
            <div className="text-xs text-amber-700">
              Only for {classesLabel(GRADES.map((g) => g.value).filter((g) => !missing.includes(g))).toLowerCase()}
            </div>
          </Tooltip>
        ) : null}
      </div>
      <Button size="small" type="link" icon={<PlusOutlined />} className="!self-start !px-0" onClick={onAdd}>
        Add
      </Button>
    </div>
  );
}
