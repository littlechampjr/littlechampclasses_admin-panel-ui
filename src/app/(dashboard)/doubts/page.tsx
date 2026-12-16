"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Empty, Input, Popconfirm, Segmented, Skeleton, Space, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { LoadError, PageHeader, useAction, useManageApi } from "@/components/admin/shared";
import type { DoubtRow } from "@/lib/api/manageApi";

export default function DoubtsPage() {
  const api = useManageApi();
  const [answered, setAnswered] = useState(false);
  const list = useQuery({
    queryKey: ["admin", "doubts", answered],
    queryFn: () => api.doubts(answered),
    refetchInterval: 30_000,
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Doubts" hint="Questions students ask outside class. Teachers can also answer them in the studio.">
        <Segmented
          value={answered ? "Answered" : "Waiting"}
          options={["Waiting", "Answered"]}
          onChange={(v) => setAnswered(v === "Answered")}
        />
      </PageHeader>
      <LoadError error={list.error} />
      {list.isLoading ? <Skeleton active /> : null}
      {list.data?.doubts.length === 0 ? (
        <Empty description={answered ? "Nothing answered yet" : "No questions are waiting"} />
      ) : null}
      {list.data?.doubts.map((d) => <Doubt key={d.id} d={d} />)}
    </div>
  );
}

function Doubt({ d }: { d: DoubtRow }) {
  const api = useManageApi();
  const action = useAction(["admin", "doubts"]);
  const [text, setText] = useState(d.answer);
  return (
    <Card size="small">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{d.student}</strong>
        {d.grade ? <span>Class {d.grade}</span> : null}
        <Tag>{d.subject}</Tag>
        <Typography.Text type="secondary">{dayjs(d.askedAt).format("D MMM, h:mm A")}</Typography.Text>
      </div>
      <p className="my-3 whitespace-pre-wrap text-base">{d.text}</p>
      <Input.TextArea
        aria-label="Answer"
        placeholder="Type the answer"
        autoSize={{ minRows: 2, maxRows: 8 }}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Space className="mt-3">
        <Button
          type="primary"
          loading={action.isPending}
          disabled={!text.trim() || text === d.answer}
          onClick={() => action.mutate({ run: () => api.doubtAnswer(d.id, text), done: "Answer sent" })}
        >
          {d.answer ? "Update answer" : "Send answer"}
        </Button>
        <Popconfirm
          title="Delete this question?"
          okText="Delete"
          okButtonProps={{ danger: true }}
          onConfirm={() => action.mutate({ run: () => api.supportDelete("doubts", d.id), done: "Question deleted" })}
        >
          <Button danger>Delete</Button>
        </Popconfirm>
        {d.answeredBy ? <Typography.Text type="secondary">Answered by {d.answeredBy}</Typography.Text> : null}
      </Space>
    </Card>
  );
}
