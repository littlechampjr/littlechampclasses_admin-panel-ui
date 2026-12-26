"use client";

import { useState } from "react";
import { Segmented } from "antd";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, RankTable, Toolbar, useManageApi, useServerList } from "@/components/admin/shared";
import type { Rank } from "@/lib/api/manageApi";

export default function LeaderboardPage() {
  const api = useManageApi();
  const [batchId, setBatchId] = useState<string | null>(null);
  const list = useServerList<Rank, { days: 7 | 30 }>(["admin", "leaderboard", batchId], (p) => api.leaderboard(batchId!, p), {
    initialFilters: { days: 7 },
    enabled: Boolean(batchId),
  });
  const polls = (list.query.data as { totalPolls?: number } | undefined)?.totalPolls ?? 0;
  return (
    <div>
      <PageHeader
        title="Leaderboard"
        crumbs={[{ label: "Engagement" }, { label: "Leaderboard" }]}
        hint="The same ranks children see in the app, from poll answers in live classes."
      />
      <LoadError error={list.query.error} />
      <Panel bodyClassName="p-0">
        <Toolbar>
          <BatchSelect value={batchId} onChange={(v) => setBatchId(v as string)} className="!w-80" />
          <Segmented<7 | 30>
            value={list.filters.days}
            onChange={(v) => list.setFilter("days", v)}
            options={[
              { label: "Last 7 days", value: 7 },
              { label: "Last 30 days", value: 30 },
            ]}
          />
          {batchId ? <span className="ml-auto text-xs text-slate-500">{polls} polls in this period</span> : null}
        </Toolbar>
        {batchId ? (
          <RankTable
            rows={list.items}
            loading={list.loading}
            empty="No poll answers in this period"
            pagination={{ ...list.pagination, className: "!px-5" }}
          />
        ) : (
          <EmptyState title="Choose a batch to see its ranks" />
        )}
      </Panel>
    </div>
  );
}
