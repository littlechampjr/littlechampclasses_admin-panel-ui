"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Tooltip } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined, StarFilled } from "@ant-design/icons";
import { adminApi, type TestRow } from "@/lib/api/adminApi";
import { CourseSelect, EmptyState, LoadError, PageHeader, Panel, When, errorText, useServerList } from "@/components/admin/shared";
import { Badge, DataTable, ExportButtons, ListToolbar, RowActions, SearchBox, StatusTabs, TwoLine, actionColumn, useTabCounts } from "@/components/admin/erp";

const TABS = ["all", "on", "off"] as const;
type Tab = (typeof TABS)[number];
const activeOf = (t: Tab) => (t === "all" ? undefined : t === "on");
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
  const { message } = App.useApp();
  const qc = useQueryClient();
  const list = useServerList<TestRow, { kind: "test"; active?: boolean; courseId?: string }>(["admin", "tests"], (p) => adminApi.testsList(token!, p), {
    initialFilters: { kind: "test" },
  });
  const counts = useTabCounts(["admin", "tests"], TABS, (t) => adminApi.testsList(token!, { page: 1, limit: 1, kind: "test", active: activeOf(t) }));
  const tab: Tab = list.filters.active === undefined ? "all" : list.filters.active ? "on" : "off";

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
      <StatusTabs<Tab>
        value={tab}
        onChange={(t) => list.setFilter("active", activeOf(t))}
        tabs={[
          { value: "all", label: "All", count: counts.all },
          { value: "on", label: "Live", count: counts.on },
          { value: "off", label: "Hidden", count: counts.off },
        ]}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="tests"
              title="Tests"
              columns={[
                { title: "Title", value: (r) => r.title },
                { title: "Web address", value: (r) => r.slug },
                { title: "Subject", value: (r) => r.subject },
                { title: "Classes", value: (r) => (r.grades.length ? r.grades.join(", ") : "All") },
                { title: "Questions", value: (r) => r.questionCount },
                { title: "Minutes", value: (r) => r.durationMins },
                { title: "Attempts", value: (r) => r.submissions },
                { title: "Avg score %", value: (r) => (r.avgAccuracyPct == null ? "" : Math.round(r.avgAccuracyPct)) },
                { title: "Live", value: (r) => r.isActive },
              ]}
            />
          }
        >
          <SearchBox placeholder="Search title or web address…" value={list.search} onChange={list.setSearch} />
          <CourseSelect allowClear placeholder="All courses" className="!w-64" value={list.filters.courseId} onChange={(v) => list.setFilter("courseId", v as string | undefined)} />
        </ListToolbar>
        <DataTable<TestRow>
          rowKey="id"
          loading={list.loading}
          dataSource={list.items}
          pager={list.pagination}
          scroll={{ x: 1100 }}
          onRow={(r) => ({ onClick: () => router.push(`/tests/${r.id}`), className: "cursor-pointer" })}
          locale={{ emptyText: <EmptyState title="No tests" /> }}
          columns={[
            {
              title: "Test",
              dataIndex: "title",
              render: (t: string, row) => (
                <TwoLine
                  title={
                    <>
                      {t}
                      {row.recommended ? (
                        <Tooltip title="Recommended">
                          <StarFilled className="!ml-1.5 text-amber-400" />
                        </Tooltip>
                      ) : null}
                    </>
                  }
                  sub={<span className="font-mono text-[11.5px] text-orange-600">{row.slug}</span>}
                  href={`/tests/${row.id}`}
                />
              ),
            },
            { title: "Subject", dataIndex: "subject", width: 120, render: (v: string) => (v ? <Badge tone="blue">{v}</Badge> : "–") },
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
            { title: "Status", dataIndex: "isActive", width: 90, render: (v: boolean) => (v ? <Badge tone="green" dot>Live</Badge> : <Badge>Hidden</Badge>) },
            { title: "Edited", dataIndex: "updatedAt", width: 130, render: (v: string) => <When at={v} withTime={false} /> },
            actionColumn<TestRow>((row) => (
              <RowActions
                actions={[
                  { key: "edit", label: "Edit questions", icon: <EditOutlined />, href: `/tests/${row.id}` },
                  {
                    key: "delete",
                    label: "Delete",
                    icon: <DeleteOutlined />,
                    danger: true,
                    divider: true,
                    confirm: {
                      title: `Delete "${row.title}"?`,
                      content: row.submissions ? `${row.submissions} attempts will no longer show this test.` : undefined,
                      okText: "Delete",
                    },
                    onClick: () => del.mutateAsync(row.id),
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
