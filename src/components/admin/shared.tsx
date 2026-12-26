"use client";

import { useMemo, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Select, Table, Tag, Typography, type SelectProps } from "antd";
import dayjs from "dayjs";
import type { AdminSession } from "@/lib/api/adminApi";
import { ApiError } from "@/lib/api/http";
import { learnApi } from "@/lib/api/learnApi";
import { manageApi, type Rank } from "@/lib/api/manageApi";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");

const PHASES: Record<AdminSession["phase"], { label: string; color?: string }> = {
  upcoming: { label: "Upcoming", color: "blue" },
  lobby: { label: "Waiting room open", color: "gold" },
  live: { label: "Live now", color: "red" },
  ended: { label: "Ended" },
};

export const PhaseTag = ({ phase }: { phase: AdminSession["phase"] }) => (
  <Tag color={PHASES[phase].color}>{PHASES[phase].label}</Tag>
);

/** The dashboard layout only renders signed in, so the token is always there. */
export function useManageApi() {
  const { token } = useAdminAuth();
  return useMemo(() => manageApi(token ?? ""), [token]);
}

/** Fun Zone, Daily Challenge and report cards. */
export function useLearnApi() {
  const { token } = useAdminAuth();
  return useMemo(() => learnApi(token ?? ""), [token]);
}

/** Runs a change, says how it went, and reloads the lists under `queryKey`. */
export function useAction(queryKey: string[]) {
  const qc = useQueryClient();
  const { message } = App.useApp();
  return useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; done: string }) => run(),
    onSuccess: (_, { done }) => {
      void message.success(done);
      return qc.invalidateQueries({ queryKey });
    },
    onError: (e) => void message.error(errorText(e)),
  });
}

export function PageHeader({ title, hint, children }: { title: ReactNode; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <Typography.Title level={2} className="!mb-1">
          {title}
        </Typography.Title>
        {hint ? <Typography.Text type="secondary">{hint}</Typography.Text> : null}
      </div>
      {children}
    </div>
  );
}

export const LoadError = ({ error }: { error: unknown }) =>
  error ? <Alert type="error" showIcon title={errorText(error)} /> : null;

export function BatchSelect(props: SelectProps) {
  const api = useManageApi();
  const batches = useQuery({ queryKey: ["admin", "batches", "picker"], queryFn: () => api.batches() });
  return (
    <Select
      showSearch
      optionFilterProp="label"
      placeholder="Choose a batch"
      loading={batches.isLoading}
      options={(batches.data?.batches ?? []).map((b) => ({ value: b.id, label: b.label }))}
      {...props}
    />
  );
}

export function RankTable({ rows, loading, empty }: { rows: Rank[]; loading?: boolean; empty: string }) {
  return (
    <Table
      bordered
      size="small"
      rowKey="userId"
      loading={loading}
      dataSource={rows}
      pagination={false}
      locale={{ emptyText: empty }}
      columns={[
        { title: "Rank", dataIndex: "rank", width: 80 },
        { title: "Student", dataIndex: "name" },
        { title: "Right answers", dataIndex: "correct", width: 140 },
        { title: "Polls answered", dataIndex: "attempted", width: 140 },
      ]}
    />
  );
}

/** Time a date picker starts from, so choosing only a date never means midnight. */
export const FIVE_PM = dayjs().startOf("day").hour(17);
