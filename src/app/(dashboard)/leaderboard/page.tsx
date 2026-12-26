"use client";

import { useState } from "react";
import { BatchSelect, EmptyState, LoadError, PageHeader, Panel, RankTable, useManageApi, useServerList } from "@/components/admin/shared";
import { ExportButtons, ListToolbar, StatusTabs } from "@/components/admin/erp";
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
      <StatusTabs<"7" | "30">
        value={String(list.filters.days) as "7" | "30"}
        onChange={(v) => list.setFilter("days", Number(v) as 7 | 30)}
        tabs={[
          { value: "7", label: "Last 7 days" },
          { value: "30", label: "Last 30 days" },
        ]}
        extra={batchId ? `${polls} polls in this period` : undefined}
      />
      <Panel bodyClassName="p-0">
        <ListToolbar
          right={
            <ExportButtons
              rows={list.items}
              fileName="leaderboard"
              title="Leaderboard"
              columns={[
                { title: "Rank", value: (r) => r.rank },
                { title: "Student", value: (r) => r.name },
                { title: "Right answers", value: (r) => r.correct },
                { title: "Polls answered", value: (r) => r.attempted },
              ]}
            />
          }
        >
          <BatchSelect value={batchId} onChange={(v) => setBatchId(v as string)} className="!w-80" />
        </ListToolbar>
        {batchId ? (
          <RankTable rows={list.items} loading={list.loading} empty="No poll answers in this period" pager={list.pagination} />
        ) : (
          <div className="py-10">
            <EmptyState title="Choose a batch to see its ranks" />
          </div>
        )}
      </Panel>
    </div>
  );
}
