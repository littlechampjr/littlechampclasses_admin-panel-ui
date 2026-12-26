"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, Button, Input, Popconfirm, Skeleton, Space, Typography } from "antd";
import dayjs from "dayjs";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, When, useAction, useManageApi, useServerList } from "@/components/admin/shared";
import { Badge, ExportButtons, IdCode, ListToolbar, SearchBox, StatusTabs, TableFooter, useTabCounts } from "@/components/admin/erp";

const STATES = ["0", "1"] as const;
import type { DoubtRow } from "@/lib/api/manageApi";

type Filters = { answered: "0" | "1"; batchId?: string };

export default function DoubtsPage() {
  const api = useManageApi();
  const list = useServerList<DoubtRow, Filters>(["admin", "doubts"], (p) => api.doubts(p), {
    initialFilters: { answered: "0" },
    refetchInterval: 30_000,
  });
  const waiting = list.filters.answered === "0";
  const counts = useTabCounts(["admin", "doubts"], STATES, (answered) => api.doubts({ page: 1, limit: 1, answered }));
  return (
    <div>
      <PageHeader
        title="Doubts"
        crumbs={[{ label: "Support" }, { label: "Doubts" }]}
        hint="Questions children ask from the app outside class. Teachers can also answer them in the studio."
      />
      <LoadError error={list.query.error} />
      <StatusTabs<"0" | "1">
        value={list.filters.answered}
        onChange={(v) => list.setFilter("answered", v)}
        tabs={[
          { value: "0", label: "Waiting", count: counts["0"] },
          { value: "1", label: "Answered", count: counts["1"] },
        ]}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="doubts"
              title={waiting ? "Doubts waiting" : "Doubts answered"}
              columns={[
                { title: "Asked", value: (d) => dayjs(d.askedAt).format("D MMM YYYY, h:mm A") },
                { title: "Child", value: (d) => d.student },
                { title: "Class", value: (d) => d.grade },
                { title: "Subject", value: (d) => d.subject },
                { title: "Batch", value: (d) => d.batch },
                { title: "Question", value: (d) => d.text },
                { title: "Answer", value: (d) => d.answer },
                { title: "Answered by", value: (d) => d.answeredBy },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search question, subject or child…" value={list.search} onChange={list.setSearch} />
          <BatchSelect allowClear placeholder="All batches" className="!w-56" value={list.filters.batchId} onChange={(v) => list.setFilter("batchId", v as string | undefined)} />
        </ListToolbar>
        <div className="divide-y divide-slate-100">
          {list.loading ? <Skeleton active className="p-5" /> : null}
          {!list.loading && !list.items.length ? (
            <div className="py-10">
              <EmptyState title={waiting ? "No questions are waiting" : "Nothing answered yet"} />
            </div>
          ) : null}
          {list.items.map((d) => (
            <Doubt key={d.id} d={d} />
          ))}
        </div>
        <TableFooter pager={list.pagination} />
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
        <Badge tone="orange">{d.subject}</Badge>
        {d.batch ? <IdCode>{d.batch}</IdCode> : null}
        {d.answer ? <Badge tone="green">Answered</Badge> : <Badge tone="amber">Waiting</Badge>}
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
