"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { DatePicker, Table } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { LoadError, PageHeader, PhaseTag, useManageApi } from "@/components/admin/shared";
import type { LiveRow } from "@/lib/api/manageApi";

export default function LiveClassesPage() {
  const api = useManageApi();
  const router = useRouter();
  const [[from, to], setRange] = useState<[Dayjs, Dayjs]>(() => [dayjs().startOf("day"), dayjs().startOf("day")]);
  const query = [from.toISOString(), to.add(1, "day").toISOString()] as const;
  const list = useQuery({
    queryKey: ["admin", "live", "list", ...query],
    queryFn: () => api.liveList(...query),
    refetchInterval: 15_000,
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Live classes" hint="Open a class to manage its chat, polls, students, recording and notes.">
        <DatePicker.RangePicker
          allowClear={false}
          value={[from, to]}
          onChange={(v) => v?.[0] && v[1] && setRange([v[0].startOf("day"), v[1].startOf("day")])}
          presets={[
            { label: "Today", value: [dayjs(), dayjs()] },
            { label: "Last 7 days", value: [dayjs().subtract(6, "day"), dayjs()] },
            { label: "Next 7 days", value: [dayjs(), dayjs().add(6, "day")] },
          ]}
        />
      </PageHeader>
      <LoadError error={list.error} />
      <Table<LiveRow>
        bordered
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data?.sessions ?? []}
        pagination={{ pageSize: 50, hideOnSinglePage: true }}
        scroll={{ x: true }}
        locale={{ emptyText: "No classes on these dates" }}
        onRow={(row) => ({ onClick: () => router.push(`/live/${row.id}`), style: { cursor: "pointer" } })}
        columns={[
          { title: "Status", dataIndex: "phase", render: (_, r) => <PhaseTag phase={r.phase} /> },
          { title: "Class", dataIndex: "title", render: (v: string, r) => <a href={`/live/${r.id}`} onClick={(e) => e.preventDefault()}>{v}</a> },
          { title: "Subject", dataIndex: "subject" },
          { title: "Batch", dataIndex: "batch" },
          { title: "Teacher", dataIndex: "teacherName", render: (v: string) => v || "Not assigned" },
          { title: "Starts", dataIndex: "startsAt", render: (v: string) => dayjs(v).format("ddd D MMM, h:mm A") },
          { title: "Joined", dataIndex: "joined", align: "right" },
          { title: "Messages", dataIndex: "messages", align: "right" },
          { title: "Polls", dataIndex: "polls", align: "right" },
          { title: "Recording", dataIndex: "hasRecording", render: (v: boolean) => (v ? "Added" : "–") },
        ]}
      />
    </div>
  );
}
