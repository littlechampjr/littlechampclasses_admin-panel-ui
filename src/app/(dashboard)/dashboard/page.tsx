"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Skeleton, Tooltip } from "antd";
import {
  ArrowRightOutlined,
  CalendarOutlined,
  ScheduleOutlined,
  PhoneOutlined,
  RiseOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  UserAddOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { adminApi } from "@/lib/api/adminApi";
import { Ago, EmptyState, LoadError, Panel, PayStatusTag, PhaseTag, PhoneLink, StatCard, inr } from "@/components/admin/shared";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type Range = "today" | "last7" | "last30";

function greeting() {
  const h = dayjs().hour();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Daily bars for the last 30 days, drawn in plain SVG-free divs so they stay crisp and fast. */
function Bars({ points, format }: { points: { date: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  if (points.every((p) => p.value === 0)) return <EmptyState title="Nothing yet in the last 30 days" />;
  return (
    <div className="flex h-48 items-end gap-[3px] border-b border-l border-dashed border-slate-200 pl-1">
      {points.map((p) => (
        <Tooltip key={p.date} title={`${dayjs(p.date).format("ddd D MMM")}: ${format(p.value)}`}>
          <div className="flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t bg-gradient-to-t from-orange-500 to-amber-400 transition hover:from-orange-600"
              style={{ height: `${Math.max(p.value ? 4 : 1, (p.value / max) * 100)}%`, opacity: p.value ? 1 : 0.25 }}
            />
          </div>
        </Tooltip>
      ))}
    </div>
  );
}

function last30(points: { date: string; v: number }[]) {
  const by = new Map(points.map((p) => [p.date, p.v]));
  return Array.from({ length: 30 }, (_, i) => {
    const d = dayjs().subtract(29 - i, "day").format("YYYY-MM-DD");
    return { date: d, value: by.get(d) ?? 0 };
  });
}

export default function DashboardPage() {
  const { token, admin } = useAdminAuth();
  const [range, setRange] = useState<Range>("last7");
  const window30 = useMemo(() => ({ from: dayjs().subtract(29, "day").startOf("day").toISOString(), to: dayjs().endOf("day").toISOString() }), []);

  const overview = useQuery({
    queryKey: ["admin", "metrics", "overview"],
    queryFn: () => adminApi.overview(token!),
    refetchInterval: 30_000,
  });
  const revenue = useQuery({
    queryKey: ["admin", "metrics", "revenue", window30.from],
    queryFn: () => adminApi.revenueSeries(token!, window30.from, window30.to),
  });
  const enroll = useQuery({
    queryKey: ["admin", "metrics", "enroll", window30.from],
    queryFn: () => adminApi.enrollSeries(token!, window30.from, window30.to),
  });

  const o = overview.data;
  const sales = o?.sales[range];
  const rangeLabel = { today: "today", last7: "last 7 days", last30: "last 30 days" }[range];
  const live = o?.classesToday.filter((c) => c.phase === "live") ?? [];
  const noTeacher = o?.classesToday.filter((c) => !c.hasTeacher && c.phase !== "ended") ?? [];

  const name = admin?.email ? admin.email.split("@")[0]! : "";
  const ranges: { value: Range; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "last7", label: "7 days" },
    { value: "last30", label: "30 days" },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="m-0 text-[28px] font-bold leading-tight tracking-tight text-orange-500">
            Welcome {name ? name.charAt(0).toUpperCase() + name.slice(1) : "back"},
          </h1>
          <div className="mt-1 text-sm text-slate-500">
            {greeting()} — here is Little Champ Junior on {dayjs().format("dddd, D MMMM YYYY")}.
          </div>
        </div>
        <div role="tablist" aria-label="Period" className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {ranges.map((r) => (
            <button
              key={r.value}
              type="button"
              role="tab"
              aria-selected={range === r.value}
              onClick={() => setRange(r.value)}
              className={`rounded-md px-3.5 py-1.5 text-[13px] font-semibold transition ${
                range === r.value ? "bg-orange-500 text-white shadow-sm" : "text-slate-600 hover:bg-orange-50 hover:text-orange-600"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <LoadError error={overview.error} />

      {live.length ? (
        <Link href={`/live/${live[0]!.id}`} className="mb-5 flex items-center gap-3 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 px-5 py-3 text-white shadow-lg shadow-orange-500/20">
          <span className="relative flex size-3">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
            <span className="relative inline-flex size-3 rounded-full bg-white" />
          </span>
          <span className="font-semibold">
            {live.length === 1 ? `Live now: ${live[0]!.subject} · ${live[0]!.title}` : `${live.length} classes are live right now`}
          </span>
          <span className="ml-auto text-sm opacity-90">
            Watch <ArrowRightOutlined />
          </span>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        <StatCard
          label={`Revenue · ${rangeLabel}`}
          value={inr(sales?.revenueRupees ?? 0)}
          hint="Demo bookings and programs"
          icon={<RiseOutlined />}
          tone="green"
          loading={overview.isLoading}
        />
        <StatCard label={`Demo bookings · ${rangeLabel}`} value={sales?.demoBookings ?? 0} icon={<CalendarOutlined />} tone="orange" href="/leads?source=book_demo" loading={overview.isLoading} />
        <StatCard label={`Programs sold · ${rangeLabel}`} value={sales?.programSales ?? 0} icon={<ShoppingCartOutlined />} tone="blue" loading={overview.isLoading} />
        <StatCard
          label="Students"
          value={(o?.students.total ?? 0).toLocaleString("en-IN")}
          hint={`+${o?.students.newToday ?? 0} today · +${o?.students.new7 ?? 0} this week`}
          icon={<TeamOutlined />}
          tone="slate"
          href="/students"
          loading={overview.isLoading}
        />
        <StatCard label="Live now" value={o?.liveNow ?? 0} icon={<VideoCameraOutlined />} tone="red" href="/live" loading={overview.isLoading} />
        <StatCard
          label="Classes today"
          value={o?.classesToday.length ?? 0}
          hint={noTeacher.length ? `${noTeacher.length} without a teacher` : "All have a teacher"}
          icon={<ScheduleOutlined />}
          tone="sky"
          href="/live"
          loading={overview.isLoading}
        />
        <StatCard
          label="Calls due today"
          value={o?.leads.dueToday ?? 0}
          hint={o?.leads.overdue ? `${o.leads.overdue} overdue` : "Nothing overdue"}
          icon={<PhoneOutlined />}
          tone="amber"
          href="/leads?due=today"
          loading={overview.isLoading}
        />
        <StatCard
          label="New leads today"
          value={o?.leads.newToday ?? 0}
          hint={`${o?.leads.byCallStatus.new ?? 0} not called yet · ${o?.students.activeEnrollments ?? 0} active enrolments`}
          icon={<UserAddOutlined />}
          tone="violet"
          href="/leads"
          loading={overview.isLoading}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel
          title="Program revenue — last 30 days"
          extra={<span className="text-sm font-semibold text-slate-700">{inr(o?.sales.last30.revenueRupees ?? 0)}</span>}
        >
          {revenue.isLoading ? (
            <Skeleton active />
          ) : (
            <Bars points={last30((revenue.data?.points ?? []).map((p) => ({ date: p.date, v: p.amountRupees })))} format={inr} />
          )}
          <div className="mt-2 text-xs text-slate-500">Program purchases. Demo bookings are counted in the revenue card above.</div>
        </Panel>
        <Panel
          title="New program joins — last 30 days"
          extra={
            <span className="text-sm text-slate-600">
              <ShoppingCartOutlined /> {o?.students.activeEnrollments ?? 0} active enrolments
            </span>
          }
        >
          {enroll.isLoading ? (
            <Skeleton active />
          ) : (
            <Bars points={last30((enroll.data?.points ?? []).map((p) => ({ date: p.date, v: p.count })))} format={(n) => `${n} joined`} />
          )}
        </Panel>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-5">
        <Panel
          className="xl:col-span-3"
          title="Today's classes"
          extra={
            <Link href="/schedule">
              <Button size="small" type="link">
                Schedule <ArrowRightOutlined />
              </Button>
            </Link>
          }
          bodyClassName="p-2"
        >
          {overview.isLoading ? (
            <Skeleton active className="p-3" />
          ) : o?.classesToday.length ? (
            <ul className="divide-y divide-slate-100">
              {o.classesToday.map((c) => (
                <li key={c.id}>
                  <Link href={`/live/${c.id}`} className="flex items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-orange-50/60">
                    <div className="w-16 shrink-0 text-center">
                      <div className="text-sm font-bold tabular-nums text-slate-800">{dayjs(c.startsAt).format("h:mm")}</div>
                      <div className="text-[11px] uppercase text-slate-500">{dayjs(c.startsAt).format("A")}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-slate-800">
                        {c.subject} · {c.title}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {c.batch} · {c.durationMinutes} min ·{" "}
                        {c.teacherName ? c.teacherName : <span className="font-medium text-amber-600">No teacher assigned</span>}
                      </div>
                    </div>
                    <PhaseTag phase={c.phase} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No classes today"
              hint="Plan classes from a course's Schedule tab."
              action={
                <Link href="/courses">
                  <Button type="primary">Open courses</Button>
                </Link>
              }
            />
          )}
        </Panel>

        <Panel
          className="xl:col-span-2"
          title="Latest demo bookings"
          extra={
            <Link href="/leads">
              <Button size="small" type="link">
                All leads <ArrowRightOutlined />
              </Button>
            </Link>
          }
          bodyClassName="p-2"
        >
          {overview.isLoading ? (
            <Skeleton active className="p-3" />
          ) : o?.recentLeads.length ? (
            <ul className="divide-y divide-slate-100">
              {o.recentLeads.map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="grid size-9 shrink-0 place-items-center rounded-full bg-orange-100 font-bold text-orange-600">
                    {(l.childName || "?").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-800">
                      {l.childName || "New family"} <span className="font-normal text-slate-500">· Class {l.grade}</span>
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      <PhoneLink phone={l.phone} /> · {l.course}
                    </div>
                  </div>
                  <div className="text-right">
                    <PayStatusTag status={l.payStatus} />
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      <Ago at={l.createdAt} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No bookings yet" />
          )}
        </Panel>
      </div>

    </div>
  );
}
