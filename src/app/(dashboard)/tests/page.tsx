"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Input, Segmented, Space, Table, Tag, Tooltip } from "antd";
import { PlusOutlined, StarFilled } from "@ant-design/icons";
import { adminApi, type TestRow } from "@/lib/api/adminApi";
import { CourseSelect, EmptyState, LoadError, PageHeader, Panel, Toolbar, When, errorText, useServerList } from "@/components/admin/shared";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

function defaultTestPayload() {
  const slug = `draft-test-${Date.now()}`;
  return {
    slug,
    title: "Untitled test",
    courseIds: [] as string[],
    durationMins: 30,
    totalMarks: 10,
    sections: [{ id: "sec_a", title: "Section A", order: 0 }],
    questions: [
      {
        publicId: "q1",
        sectionId: "sec_a",
        type: "single" as const,
        text: "Sample question?",
        options: [
          { id: "opt_a", text: "Option A" },
          { id: "opt_b", text: "Option B" },
        ],
        correctOptionId: "opt_a",
        marks: 10,
        negativeMarks: 0,
        explanation: "",
      },
    ],
    generalInstructions: "",
    testInstructions: "",
    isActive: true,
    recommended: false,
    attemptsCount: 0,
  };
}

export default function TestsAdminPage() {
  const router = useRouter();
  const { token } = useAdminAuth();
  const { message, modal } = App.useApp();
  const qc = useQueryClient();
  const list = useServerList<TestRow, { kind: "test"; active?: boolean; courseId?: string }>(["admin", "tests"], (p) => adminApi.testsList(token!, p), {
    initialFilters: { kind: "test" },
  });

  const create = useMutation({
    mutationFn: () => adminApi.testCreate(token!, defaultTestPayload()),
    onSuccess: (res) => {
      void message.success("Draft test created");
      void qc.invalidateQueries({ queryKey: ["admin", "tests"] });
      router.push(`/tests/${res.id}`);
    },
    onError: (e) => void message.error(errorText(e)),
  });

  const del = useMutation({
    mutationFn: (id: string) => adminApi.testDelete(token!, id),
    onSuccess: () => {
      void message.success("Test deleted");
      void qc.invalidateQueries({ queryKey: ["admin", "tests"] });
    },
    onError: (e) => void message.error(errorText(e)),
  });

  return (
    <div>
      <PageHeader
        title="Tests"
        crumbs={[{ label: "Academics" }, { label: "Tests" }]}
        hint={
          <>
            Multiple-choice tests children take in the app and on the website. The daily quiz lives on the <Link href="/daily-challenge">Daily challenge</Link> page.
          </>
        }
      >
        <Button type="primary" icon={<PlusOutlined />} loading={create.isPending} onClick={() => create.mutate()}>
          New test
        </Button>
      </PageHeader>
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <Toolbar>
          <Input.Search allowClear placeholder="Title or web address" className="!w-64" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
          <Segmented
            value={list.filters.active === undefined ? "all" : list.filters.active ? "on" : "off"}
            onChange={(v) => list.setFilter("active", v === "all" ? undefined : v === "on")}
            options={[
              { value: "all", label: "All" },
              { value: "on", label: "Live" },
              { value: "off", label: "Hidden" },
            ]}
          />
          <CourseSelect allowClear placeholder="All courses" className="!w-64" value={list.filters.courseId} onChange={(v) => list.setFilter("courseId", v as string | undefined)} />
        </Toolbar>
        <Table<TestRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pagination={{ ...list.pagination, className: "!px-5" }}
          scroll={{ x: 1000 }}
          locale={{ emptyText: <EmptyState title="No tests" /> }}
          columns={[
            {
              title: "Test",
              dataIndex: "title",
              render: (t: string, row) => (
                <div>
                  <Link href={`/tests/${row.id}`} className="font-medium">
                    {t}
                  </Link>
                  {row.recommended ? (
                    <Tooltip title="Recommended">
                      <StarFilled className="!ml-1.5 text-amber-400" />
                    </Tooltip>
                  ) : null}
                  <div className="text-xs text-slate-500">{row.slug}</div>
                </div>
              ),
            },
            { title: "Subject", dataIndex: "subject", width: 120, render: (v: string) => (v ? <Tag>{v}</Tag> : "–") },
            { title: "Classes", dataIndex: "grades", width: 110, render: (v: number[]) => (v.length ? v.join(", ") : "All") },
            { title: "Questions", dataIndex: "questionCount", width: 100, align: "right" },
            { title: "Minutes", dataIndex: "durationMins", width: 90, align: "right" },
            { title: "Attempts", dataIndex: "submissions", width: 100, align: "right" },
            {
              title: "Avg score",
              dataIndex: "avgAccuracyPct",
              width: 100,
              align: "right",
              render: (v: number | null) => (v == null ? "–" : `${Math.round(v)}%`),
            },
            { title: "Status", dataIndex: "isActive", width: 90, render: (v: boolean) => (v ? <Tag color="green">Live</Tag> : <Tag>Hidden</Tag>) },
            { title: "Edited", dataIndex: "updatedAt", width: 130, render: (v: string) => <When at={v} withTime={false} /> },
            {
              title: "",
              key: "a",
              width: 130,
              render: (_, row) => (
                <Space size={0}>
                  <Link href={`/tests/${row.id}`} className="px-2">
                    Edit
                  </Link>
                  <Button
                    type="link"
                    size="small"
                    danger
                    onClick={() =>
                      modal.confirm({
                        title: `Delete "${row.title}"?`,
                        content: row.submissions ? `${row.submissions} attempts will no longer show this test.` : undefined,
                        okText: "Delete",
                        okButtonProps: { danger: true },
                        onOk: () => del.mutateAsync(row.id),
                      })
                    }
                  >
                    Delete
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </Panel>
    </div>
  );
}
