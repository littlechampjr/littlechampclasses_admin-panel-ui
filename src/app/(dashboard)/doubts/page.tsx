"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, Button, Input, Pagination, Popconfirm, Segmented, Skeleton, Space, Tag, Typography } from "antd";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, Toolbar, When, useAction, useManageApi, useServerList } from "@/components/admin/shared";
import type { DoubtRow } from "@/lib/api/manageApi";

type Filters = { answered: "0" | "1"; batchId?: string };

export default function DoubtsPage() {
  const api = useManageApi();
  const list = useServerList<DoubtRow, Filters>(["admin", "doubts"], (p) => api.doubts(p), {
    initialFilters: { answered: "0" },
    refetchInterval: 30_000,
  });
  const waiting = list.filters.answered === "0";
  return (
    <div>
      <PageHeader
        title="Doubts"
        crumbs={[{ label: "Support" }, { label: "Doubts" }]}
        hint="Questions children ask from the app outside class. Teachers can also answer them in the studio."
      />
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <Toolbar>
          <Segmented
            value={list.filters.answered}
            onChange={(v) => list.setFilter("answered", v as "0" | "1")}
            options={[
              { value: "0", label: "Waiting" },
              { value: "1", label: "Answered" },
            ]}
          />
          <Input.Search allowClear placeholder="Question, subject or child" className="!w-64" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
          <BatchSelect allowClear placeholder="All batches" className="!w-56" value={list.filters.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
          <span className="ml-auto text-xs text-slate-500">{list.total.toLocaleString("en-IN")} {waiting ? "waiting" : "answered"}</span>
        </Toolbar>
        <div className="divide-y divide-slate-100">
          {list.loading ? <Skeleton active className="p-5" /> : null}
          {!list.loading && !list.items.length ? <EmptyState title={waiting ? "No questions are waiting" : "Nothing answered yet"} /> : null}
          {list.items.map((d) => (
            <Doubt key={d.id} d={d} />
          ))}
        </div>
        {list.total > list.pagination.pageSize! ? (
          <div className="flex justify-end border-t border-slate-100 px-5 py-3">
            <Pagination {...list.pagination} />
          </div>
        ) : null}
      </Panel>
    </div>
  );
}

function Doubt({ d }: { d: DoubtRow }) {
  const api = useManageApi();
  const action = useAction(["admin", "doubts"]);
  const [text, setText] = useState(d.answer);
  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Avatar size="small" className="!bg-orange-500">
          {(d.student || "?").slice(0, 1).toUpperCase()}
        </Avatar>
        {d.studentId ? (
          <Link href={`/students/${d.studentId}`} className="font-semibold">
            {d.student}
          </Link>
        ) : (
          <strong>{d.student}</strong>
        )}
        {d.grade ? <span className="text-slate-500">Class {d.grade}</span> : null}
        <Tag color="orange">{d.subject}</Tag>
        {d.batch ? <Tag>{d.batch}</Tag> : null}
        <span className="text-xs text-slate-500">
          <When at={d.askedAt} />
        </span>
      </div>
      <p className="my-3 whitespace-pre-wrap text-[15px] text-slate-800">{d.text}</p>
      <Input.TextArea
        aria-label="Answer"
        placeholder="Type the answer"
        autoSize={{ minRows: 2, maxRows: 8 }}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Space className="!mt-3" wrap>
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
    </div>
  );
}
