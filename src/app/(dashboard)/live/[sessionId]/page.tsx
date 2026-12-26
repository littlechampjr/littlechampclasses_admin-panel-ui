"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Form, Input, Popconfirm, Progress, Space, Spin, Switch, Tabs, Typography } from "antd";
import { DeleteOutlined, LoginOutlined, UserDeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { LoadError, PageHeader, Panel, PhaseTag, RankTable, useAction, useManageApi } from "@/components/admin/shared";
import { Badge, DataTable, InfoGrid, RowActions, TwoLine, actionColumn } from "@/components/admin/erp";
import type { LiveDetail, Materials } from "@/lib/api/manageApi";

const key = (id: string) => ["admin", "live", "detail", id];

export default function LiveClassPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const api = useManageApi();
  const action = useAction(["admin", "live"]);
  const detail = useQuery({
    queryKey: key(sessionId),
    queryFn: () => api.live(sessionId),
    // Fast while the class runs, so an admin can moderate it.
    refetchInterval: (q) => (q.state.data?.phase === "live" ? 4_000 : 30_000),
  });
  const c = detail.data;
  if (!c) return detail.isError ? <LoadError error={detail.error} /> : <Spin className="!block pt-20" />;
  const live = c.phase === "live";

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Live classes", href: "/live" }, { label: c.title }]}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {c.title}
            <PhaseTag phase={c.phase} />
          </span>
        }
        hint={`${c.subject} · ${dayjs(c.startsAt).format("ddd D MMM, h:mm A")}`}
      >
        {live ? (
          <Space>
            <label className="flex items-center gap-2">
              Students can chat
              <Switch
                checked={c.chatEnabled}
                loading={action.isPending}
                onChange={(on) => action.mutate({ run: () => api.liveChat(c.id, on), done: on ? "Chat is on" : "Chat is paused" })}
              />
            </label>
            <Popconfirm
              title="End this class for everyone?"
              description="The teacher and all students will be taken out."
              okText="End class"
              okButtonProps={{ danger: true }}
              onConfirm={() => action.mutate({ run: () => api.liveEnd(c.id), done: "Class ended" })}
            >
              <Button danger type="primary">
                End class
              </Button>
            </Popconfirm>
          </Space>
        ) : null}
      </PageHeader>
      <LoadError error={detail.error} />
      <InfoGrid
        items={[
          { label: "Subject", value: c.subject || "–" },
          { label: "Teacher", value: c.teacherName || <span className="text-amber-600">Not assigned</span> },
          { label: "Starts", value: dayjs(c.startsAt).format("ddd D MMM YYYY, h:mm A") },
          { label: "Duration", value: `${c.durationMinutes} min` },
          { label: "Students came", value: `${c.report.attended} of ${c.report.students.length}` },
          { label: "Average rating", value: c.report.averageRating ? `${c.report.averageRating} / 5` : "Not rated yet" },
          { label: "Chat", value: live ? (c.chatEnabled ? <Badge tone="green">On</Badge> : <Badge tone="amber">Paused</Badge>) : `${c.messages.length} messages` },
          { label: "Recording", value: c.recordingUrl ? <a href={c.recordingUrl} target="_blank" rel="noreferrer">Watch</a> : <span className="text-slate-400">Not added</span> },
        ]}
      />

      <Panel bodyClassName="px-5 pb-5 pt-1">
        <Tabs
          items={[
            { key: "chat", label: `Chat (${c.messages.length})`, children: <Chat c={c} action={action} /> },
            { key: "students", label: `Students (${c.report.attended})`, children: <Students c={c} action={action} /> },
            {
              key: "ranks",
              label: "Leaderboard",
              children: (
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <RankTable rows={c.leaderboard} empty="Ranks appear once students answer a poll" />
                </div>
              ),
            },
            { key: "polls", label: `Polls (${c.polls.length})`, children: <Polls c={c} /> },
            { key: "materials", label: "Recording & notes", children: <MaterialsForm c={c} action={action} /> },
          ]}
        />
      </Panel>
    </div>
  );
}

type Action = ReturnType<typeof useAction>;

function Chat({ c, action }: { c: LiveDetail; action: Action }) {
  const api = useManageApi();
  return (
    <DataTable
      size="small"
      className="overflow-hidden rounded-lg border border-slate-200"
      rowKey="id"
      pagination={{ pageSize: 50, hideOnSinglePage: true, className: "!px-4" }}
      dataSource={[...c.messages].reverse()}
      locale={{ emptyText: "No messages" }}
      columns={[
        { title: "Time", dataIndex: "at", width: 110, render: (v: string) => dayjs(v).format("h:mm:ss A") },
        {
          title: "From",
          dataIndex: "name",
          width: 200,
          render: (v: string, m) => (
            <span className="inline-flex items-center gap-2 font-medium">
              {v} {m.role === "teacher" ? <Badge tone="orange">Teacher</Badge> : null}
            </span>
          ),
        },
        {
          title: "Message",
          dataIndex: "text",
          render: (v: string, m) => (m.deleted ? <Typography.Text delete type="secondary">{v}</Typography.Text> : v),
        },
        actionColumn<LiveDetail["messages"][number]>((m) =>
          m.deleted ? (
            <Badge>Removed</Badge>
          ) : (
            <RowActions
              actions={[
                {
                  key: "remove",
                  label: "Remove message",
                  icon: <DeleteOutlined />,
                  danger: true,
                  onClick: () => action.mutate({ run: () => api.liveDeleteMessage(c.id, m.id), done: "Message removed" }),
                },
              ]}
            />
          ),
        ),
      ]}
    />
  );
}

function Students({ c, action }: { c: LiveDetail; action: Action }) {
  const api = useManageApi();
  const removed = new Set(c.removed.map((r) => r.userId));
  const hands = new Map(c.hands.map((h) => [h.userId, h.status]));
  const { report } = c;
  return (
    <>
      <Typography.Paragraph type="secondary">
        {report.attended} of {report.students.length} students came ·{" "}
        {report.averageRating ? `rated ${report.averageRating} out of 5` : "not rated yet"}
      </Typography.Paragraph>
      <DataTable
        size="small"
        className="overflow-hidden rounded-lg border border-slate-200"
        rowKey="userId"
        dataSource={report.students}
        scroll={{ x: true }}
        columns={[
          { title: "Student", dataIndex: "name", render: (v: string, s) => <TwoLine title={v} href={`/students/${s.userId}`} /> },
          {
            title: "Attendance",
            render: (_, s) =>
              removed.has(s.userId) ? (
                <Badge tone="red">Removed</Badge>
              ) : hands.has(s.userId) ? (
                <Badge tone="amber">{hands.get(s.userId) === "speaking" ? "Speaking" : "Hand raised"}</Badge>
              ) : s.attended ? (
                <Badge tone="green">Present</Badge>
              ) : (
                <Badge>Absent</Badge>
              ),
          },
          { title: "Minutes", render: (_, s) => (s.attended ? s.minutes : "–") },
          { title: "Polls right", render: (_, s) => (s.attended ? `${s.correct}/${report.polls}` : "–") },
          { title: "Rating", render: (_, s) => (s.rating ? `${s.rating}/5` : "–") },
          actionColumn<LiveDetail["report"]["students"][number]>((s) => (
            <RowActions
              actions={[
                {
                  key: "allow",
                  label: "Let back in",
                  icon: <LoginOutlined />,
                  hidden: !removed.has(s.userId),
                  onClick: () => action.mutate({ run: () => api.liveStudent(c.id, s.userId, "allow"), done: `${s.name} can join again` }),
                },
                {
                  key: "remove",
                  label: "Remove from class",
                  icon: <UserDeleteOutlined />,
                  danger: true,
                  hidden: removed.has(s.userId) || !(c.phase === "live" && s.attended),
                  confirm: { title: `Remove ${s.name} from this class?`, okText: "Remove" },
                  onClick: () => action.mutateAsync({ run: () => api.liveStudent(c.id, s.userId, "remove"), done: `${s.name} was removed` }),
                },
                { key: "open", label: "Open student", href: `/students/${s.userId}` },
              ]}
            />
          )),
        ]}
      />
    </>
  );
}

function Polls({ c }: { c: LiveDetail }) {
  if (c.polls.length === 0) return <Typography.Text type="secondary">No polls in this class.</Typography.Text>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {c.polls.map((p) => {
        const total = p.counts.reduce((a, b) => a + b, 0);
        return (
          <Card key={p.id} size="small" title={p.question} extra={`${total} answered`}>
            {p.options.map((o, i) => (
              <div key={i}>
                <div className="flex justify-between gap-3">
                  <span className={i === p.correctIndex ? "font-semibold" : ""}>
                    {o} {i === p.correctIndex ? <Badge tone="green">Right answer</Badge> : null}
                  </span>
                  <span>{p.counts[i]}</span>
                </div>
                <Progress
                  percent={total ? ((p.counts[i] ?? 0) / total) * 100 : 0}
                  showInfo={false}
                  size="small"
                  strokeColor={i === p.correctIndex ? "#16a34a" : "#94a3b8"}
                />
              </div>
            ))}
          </Card>
        );
      })}
    </div>
  );
}

const https = { pattern: /^https:\/\/\S+$/, message: "Use a full https:// link" };

function MaterialsForm({ c, action }: { c: LiveDetail; action: Action }) {
  const api = useManageApi();
  return (
    <Form<Materials>
      layout="vertical"
      className="max-w-2xl"
      initialValues={{ recordingUrl: c.recordingUrl, attachments: c.attachments }}
      onFinish={(v) =>
        action.mutate({
          run: () => api.liveMaterials(c.id, { recordingUrl: v.recordingUrl?.trim() ?? "", attachments: v.attachments ?? [] }),
          done: "Saved. Students can see it in the app.",
        })
      }
    >
      <Form.Item name="recordingUrl" label="Recording link" rules={[https]}>
        <Input placeholder="https://…" />
      </Form.Item>
      <Form.List name="attachments">
        {(fields, { add, remove }) => (
          <>
            <p className="mb-2">Notes and worksheets</p>
            {fields.map((f) => (
              <div key={f.key} className="flex gap-2">
                <Form.Item name={[f.name, "title"]} className="flex-1" rules={[{ required: true, message: "Name it" }]}>
                  <Input placeholder="Worksheet 1" maxLength={120} />
                </Form.Item>
                <Form.Item name={[f.name, "url"]} className="flex-[2]" rules={[{ required: true, message: "Add a link" }, https]}>
                  <Input placeholder="https://…" />
                </Form.Item>
                <Button onClick={() => remove(f.name)}>Remove</Button>
              </div>
            ))}
            <Space>
              {fields.length < 10 ? <Button onClick={() => add({ title: "", url: "" })}>Add a link</Button> : null}
              <Button type="primary" htmlType="submit" loading={action.isPending}>
                Save
              </Button>
            </Space>
          </>
        )}
      </Form.List>
    </Form>
  );
}
