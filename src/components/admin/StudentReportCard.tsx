"use client";

import { useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button, Card, Empty, Progress, Select, Space, Spin, Tooltip, Typography } from "antd";
import { CheckCircleFilled, FireFilled, LeftOutlined, RightOutlined } from "@ant-design/icons";
import { ApiError } from "@/lib/api/http";
import type { ReportCard } from "@/lib/api/learnApi";
import { todayYmd } from "@/lib/scheduleDay";
import { LoadError, useLearnApi } from "./shared";

const pctText = (n: number, has: boolean) => (has ? `${n}%` : "–");

/** The weekly report card the family sees in the app, for support calls. */
export function StudentReportCard({ studentId }: { studentId: string }) {
  const api = useLearnApi();
  const [batchId, setBatchId] = useState<string | undefined>(undefined);
  const [weekOffset, setWeekOffset] = useState(0);
  const card = useQuery({
    queryKey: ["admin", "students", "report-card", studentId, batchId ?? "", weekOffset],
    queryFn: () => api.reportCard(studentId, batchId, weekOffset),
    placeholderData: keepPreviousData,
    retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2,
  });
  const r = card.data;
  const notEnrolled = card.error instanceof ApiError && card.error.status === 404 && !r;

  return (
    <Card
      title="Report card"
      extra={
        r ? (
          <Space wrap>
            <Select
              aria-label="Program"
              value={r.batch.batchId}
              options={r.batches.map((b) => ({ value: b.batchId, label: b.label }))}
              onChange={(v) => {
                setBatchId(v);
                setWeekOffset(0);
              }}
              style={{ width: 260 }}
              disabled={r.batches.length < 2}
            />
            <Space.Compact>
              <Button
                icon={<LeftOutlined />}
                aria-label="Previous week"
                disabled={!r.canGoBack || card.isFetching}
                onClick={() => setWeekOffset((w) => w - 1)}
              />
              <Button className="!min-w-[148px] !cursor-default" tabIndex={-1}>
                {r.weekOffset === 0 ? "This week" : r.weekOffset === -1 ? "Last week" : r.weekLabel}
              </Button>
              <Button
                icon={<RightOutlined />}
                aria-label="Next week"
                disabled={r.weekOffset >= 0 || card.isFetching}
                onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
              />
            </Space.Compact>
            {weekOffset !== 0 ? <Button onClick={() => setWeekOffset(0)}>Back to this week</Button> : null}
          </Space>
        ) : null
      }
    >
      {notEnrolled ? (
        <Empty description="Not in a program yet, so there's no report card. Give access to a program above." />
      ) : !r ? (
        card.isError ? (
          <LoadError error={card.error} />
        ) : (
          <Spin className="!block py-10" />
        )
      ) : (
        <Spin spinning={card.isFetching && card.isPlaceholderData}>
          {card.isError ? <LoadError error={card.error} /> : null}
          <div className="space-y-4">
            <Typography.Text type="secondary">
              {r.weekLabel} · {r.batch.label}. The family sees the same report in the app.
            </Typography.Text>
            <StreakRow streak={r.streak} />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Quizzes q={r.quizzes} />
              <LearningTime t={r.learningTime} />
              <Attendance a={r.attendance} />
              <TakingPart e={r.engagement} testsTaken={r.testsTaken} />
            </div>
          </div>
        </Spin>
      )}
    </Card>
  );
}

function Area({ title, headline, sub, children }: { title: string; headline: ReactNode; sub: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col rounded-lg border border-slate-200 p-4">
      <Typography.Text type="secondary" className="text-xs font-medium uppercase tracking-wide">
        {title}
      </Typography.Text>
      <div className="mt-1 text-3xl font-semibold leading-tight text-slate-900">{headline}</div>
      <div className="mb-3 text-sm text-slate-500">{sub}</div>
      {children}
    </div>
  );
}

function SubjectRows({ rows }: { rows: { subject: string; pct: number; text: string }[] }) {
  if (!rows.length) return null;
  return (
    <div className="mt-auto space-y-2 border-t border-slate-100 pt-3">
      {rows.map((s) => (
        <div key={s.subject}>
          <div className="flex justify-between text-xs">
            <span className="text-slate-700">{s.subject}</span>
            <span className="text-slate-500">{s.text}</span>
          </div>
          <Progress percent={s.pct} showInfo={false} size="small" strokeColor="#f97316" />
        </div>
      ))}
    </div>
  );
}

function Quizzes({ q }: { q: ReportCard["quizzes"] }) {
  return (
    <Area
      title="Class quizzes"
      headline={pctText(q.accuracyPct, q.answered > 0)}
      sub={
        q.asked === 0
          ? "No quizzes in class this week"
          : `${q.correct} right of ${q.answered} answered · ${q.asked} asked · class average ${pctText(q.classAccuracyPct, true)}`
      }
    >
      <SubjectRows
        rows={q.bySubject.filter((s) => s.asked > 0).map((s) => ({
          subject: s.subject,
          pct: s.accuracyPct,
          text: s.answered ? `${s.correct}/${s.answered} right` : `${s.asked} asked, none answered`,
        }))}
      />
    </Area>
  );
}

function Attendance({ a }: { a: ReportCard["attendance"] }) {
  return (
    <Area
      title="Attendance"
      headline={pctText(a.presentPct, a.held > 0)}
      sub={
        a.held === 0
          ? "No classes were held this week"
          : `Came to ${a.attended} of ${a.held} classes · class average ${a.classPresentPct}%`
      }
    >
      <SubjectRows
        rows={a.bySubject.map((s) => ({ subject: s.subject, pct: s.presentPct, text: `${s.attended}/${s.held} classes` }))}
      />
    </Area>
  );
}

function LearningTime({ t }: { t: ReportCard["learningTime"] }) {
  const today = todayYmd();
  const top = Math.max(t.goalMinutes * 1.25, ...t.byDay.map((d) => d.minutes));
  const goalAt = (t.goalMinutes / top) * 100;
  return (
    <Area
      title="Learning time"
      headline={`${t.totalMinutes} min`}
      sub={`About ${t.avgMinutesPerDay} min a day · ${t.goalMinutes}-min goal met on ${t.goalDays} ${t.goalDays === 1 ? "day" : "days"}`}
    >
      <div className="mt-auto">
        <div className="relative h-28" role="list" aria-label="Minutes of learning each day">
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-300"
            style={{ bottom: `${goalAt}%` }}
          >
            <span className="absolute -top-4 right-0 bg-white pl-1 text-[10px] text-slate-400">{t.goalMinutes} min goal</span>
          </div>
          <div className="absolute inset-0 flex items-end gap-1.5 border-b border-slate-200">
            {t.byDay.map((d) => {
              const future = d.ymd > today;
              const met = d.minutes >= t.goalMinutes;
              return (
                <Tooltip key={d.ymd} title={future ? `${d.weekdayShort} ${d.dateLabel}: still to come` : `${d.weekdayShort} ${d.dateLabel}: ${d.minutes} min`}>
                  <div role="listitem" aria-label={`${d.dateLabel}: ${future ? "still to come" : `${d.minutes} minutes`}`} className="flex h-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t ${future ? "bg-slate-100" : d.minutes === 0 ? "bg-slate-200" : met ? "bg-orange-500" : "bg-orange-300"}`}
                      style={{ height: future ? "4px" : `max(2px, ${(d.minutes / top) * 100}%)` }}
                    />
                  </div>
                </Tooltip>
              );
            })}
          </div>
        </div>
        <div className="mt-1 flex gap-1.5">
          {t.byDay.map((d) => (
            <span key={d.ymd} className={`flex-1 text-center text-[11px] ${d.ymd === today ? "font-semibold text-slate-800" : "text-slate-500"}`}>
              {d.weekdayShort.slice(0, 2)}
            </span>
          ))}
        </div>
        <div className="mt-2 flex gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-orange-500" /> Goal met
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-orange-300" /> Below goal
          </span>
        </div>
      </div>
    </Area>
  );
}

function TakingPart({ e, testsTaken }: { e: ReportCard["engagement"]; testsTaken: number }) {
  const items = [
    { label: "Chat messages", value: e.chatMessages },
    { label: "Hands raised", value: e.handsRaised },
    { label: "Came on stage", value: e.cameOnStage },
    { label: "Tests finished", value: testsTaken },
  ];
  const total = e.chatMessages + e.handsRaised + e.cameOnStage;
  return (
    <Area title="Taking part" headline={total} sub={total ? "Times they spoke up in class" : "Didn't speak up in class this week"}>
      <div className="mt-auto grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
        {items.map((i) => (
          <div key={i.label}>
            <div className="text-lg font-semibold text-slate-900">{i.value}</div>
            <div className="text-xs text-slate-500">{i.label}</div>
          </div>
        ))}
      </div>
    </Area>
  );
}

function StreakRow({ streak }: { streak: ReportCard["streak"] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg bg-orange-50 px-4 py-3">
      <div className="flex items-center gap-3">
        <FireFilled className={`text-2xl ${streak.current ? "text-orange-500" : "text-slate-300"}`} />
        <div>
          <div className="text-lg font-semibold text-slate-900">
            {streak.current} {streak.current === 1 ? "day" : "days"} in a row
          </div>
          <div className="text-xs text-slate-500">
            Best {streak.best} {streak.best === 1 ? "day" : "days"} ·{" "}
            {streak.activeToday
              ? "learned today"
              : `${streak.minutesToday} of ${streak.minutesNeeded} min today`}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2" role="list" aria-label="Days learned this week">
        <span className="mr-1 text-xs text-slate-500">This week</span>
        {streak.week.map((d) => (
          <div key={d.ymd} role="listitem" aria-label={`${d.weekdayShort}: ${d.active ? "learned" : "no learning"}`} className="flex flex-col items-center gap-1">
            {d.active ? (
              <CheckCircleFilled className="text-xl text-orange-500" />
            ) : (
              <span className={`block h-5 w-5 rounded-full border-2 ${d.isToday ? "border-orange-400" : "border-slate-300"} bg-white`} />
            )}
            <span className={`text-[11px] ${d.isToday ? "font-semibold text-slate-800" : "text-slate-500"}`}>{d.weekdayShort.slice(0, 2)}</span>
          </div>
        ))}
      </div>
      <Typography.Text type="secondary" className="text-xs">
        A day counts at {streak.minutesNeeded}+ minutes of classes, tests or Fun Zone videos.
      </Typography.Text>
    </div>
  );
}
