"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Form, Input, Popconfirm, Progress, Space, Spin, Switch, Table, Tabs, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { LoadError, PageHeader, PhaseTag, RankTable, useAction, useManageApi } from "@/components/admin/shared";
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
    <div className="space-y-4">
      <Link href="/live">← Live classes</Link>
      <PageHeader
        title={
          <Space>
            {c.title}
            <PhaseTag phase={c.phase} />
          </Space>
        }
        hint={`${c.subject} · ${c.teacherName || "No teacher yet"} · ${dayjs(c.startsAt).format("ddd D MMM, h:mm A")} · ${c.durationMinutes} min`}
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

      <Card>
        <Tabs
          items={[
            { key: "chat", label: `Chat (${c.messages.length})`, children: <Chat c={c} action={action} /> },
            { key: "students", label: `Students (${c.report.attended})`, children: <Students c={c} action={action} /> },
            {
              key: "ranks",
              label: "Leaderboard",
              children: <RankTable rows={c.leaderboard} empty="Ranks appear once students answer a poll" />,
            },
            { key: "polls", label: `Polls (${c.polls.length})`, children: <Polls c={c} /> },
            { key: "materials", label: "Recording & notes", children: <MaterialsForm c={c} action={action} /> },
          ]}
        />
      </Card>
    </div>
  );
}

type Action = ReturnType<typeof useAction>;

function Chat({ c, action }: { c: LiveDetail; action: Action }) {
  const api = useManageApi();
  return (
    <Table
      size="small"
      rowKey="id"
      pagination={{ pageSize: 50, hideOnSinglePage: true }}
      dataSource={[...c.messages].reverse()}
      locale={{ emptyText: "No messages" }}
      columns={[
        { title: "Time", dataIndex: "at", width: 110, render: (v: string) => dayjs(v).format("h:mm:ss A") },
        {
          title: "From",
          dataIndex: "name",
          width: 200,
          render: (v: string, m) => (
            <>
              {v} {m.role === "teacher" ? <Tag color="orange">Teacher</Tag> : null}
            </>
          ),
        },
        {
          title: "Message",
          dataIndex: "text",
          render: (v: string, m) => (m.deleted ? <Typography.Text delete type="secondary">{v}</Typography.Text> : v),
        },
        {
          title: "",
          width: 110,
          render: (_, m) =>
            m.deleted ? (
              <Typography.Text type="secondary">Removed</Typography.Text>
            ) : (
              <Button
                type="link"
                danger
                onClick={() => action.mutate({ run: () => api.liveDeleteMessage(c.id, m.id), done: "Message removed" })}
              >
                Remove
              </Button>
            ),
        },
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
      <Table
        size="small"
        rowKey="userId"
        pagination={false}
        dataSource={report.students}
        scroll={{ x: true }}
        columns={[
          { title: "Student", dataIndex: "name", render: (v: string, s) => <Link href={`/students/${s.userId}`}>{v}</Link> },
          {
            title: "Attendance",
            render: (_, s) =>
              removed.has(s.userId) ? (
                <Tag color="red">Removed</Tag>
              ) : hands.has(s.userId) ? (
                <Tag color="gold">{hands.get(s.userId) === "speaking" ? "Speaking" : "Hand raised"}</Tag>
              ) : s.attended ? (
                <Tag color="green">Present</Tag>
              ) : (
                <Tag>Absent</Tag>
              ),
          },
          { title: "Minutes", render: (_, s) => (s.attended ? s.minutes : "–") },
          { title: "Polls right", render: (_, s) => (s.attended ? `${s.correct}/${report.polls}` : "–") },
          { title: "Rating", render: (_, s) => (s.rating ? `${s.rating}/5` : "–") },
          {
            title: "",
            render: (_, s) =>
              removed.has(s.userId) ? (
                <Button
                  type="link"
                  onClick={() => action.mutate({ run: () => api.liveStudent(c.id, s.userId, "allow"), done: `${s.name} can join again` })}
                >
                  Let back in
                </Button>
              ) : c.phase === "live" && s.attended ? (
                <Popconfirm
                  title={`Remove ${s.name} from this class?`}
                  okText="Remove"
                  onConfirm={() => action.mutate({ run: () => api.liveStudent(c.id, s.userId, "remove"), done: `${s.name} was removed` })}
                >
                  <Button type="link" danger>
                    Remove
                  </Button>
                </Popconfirm>
              ) : null,
          },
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
                    {o} {i === p.correctIndex ? <Tag color="green">Right answer</Tag> : null}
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
