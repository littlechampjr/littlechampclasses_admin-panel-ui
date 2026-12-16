"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Segmented, Space } from "antd";
import { BatchSelect, LoadError, PageHeader, RankTable, useManageApi } from "@/components/admin/shared";

export default function LeaderboardPage() {
  const api = useManageApi();
  const [batchId, setBatchId] = useState<string | null>(null);
  const [days, setDays] = useState<7 | 30>(7);
  const board = useQuery({
    queryKey: ["admin", "leaderboard", batchId, days],
    queryFn: () => api.leaderboard(batchId!, days),
    enabled: Boolean(batchId),
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Leaderboard" hint="The same ranks students see in the app, from poll answers in live classes.">
        <Space wrap>
          <BatchSelect value={batchId} onChange={setBatchId} style={{ width: 340 }} />
          <Segmented<7 | 30>
            value={days}
            onChange={setDays}
            options={[
              { label: "Last 7 days", value: 7 },
              { label: "Last 30 days", value: 30 },
            ]}
          />
        </Space>
      </PageHeader>
      <LoadError error={board.error} />
      <RankTable
        rows={board.data?.top ?? []}
        loading={board.isLoading}
        empty={batchId ? "No poll answers in this period" : "Choose a batch to see its ranks"}
      />
    </div>
  );
}
