"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge, Card, Col, Row, Statistic, Table, Typography } from "antd";
import dayjs from "dayjs";
import { adminApi } from "@/lib/api/adminApi";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export default function DashboardPage() {
  const { token } = useAdminAuth();
  const range = useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);

  const summary = useQuery({
    queryKey: ["admin", "metrics", "summary"],
    queryFn: () => adminApi.metricsSummary(token!),
    enabled: Boolean(token),
  });

  const enroll = useQuery({
    queryKey: ["admin", "metrics", "enroll", range.from, range.to],
    queryFn: () => adminApi.enrollSeries(token!, range.from, range.to),
    enabled: Boolean(token),
  });

  const revenue = useQuery({
    queryKey: ["admin", "metrics", "revenue", range.from, range.to],
    queryFn: () => adminApi.revenueSeries(token!, range.from, range.to),
    enabled: Boolean(token),
  });

  const recentEnroll = useQuery({
    queryKey: ["admin", "activity", "enroll"],
    queryFn: () => adminApi.recentEnrollments(token!),
    enabled: Boolean(token),
  });

  const recentPay = useQuery({
    queryKey: ["admin", "activity", "pay"],
    queryFn: () => adminApi.recentPayments(token!),
    enabled: Boolean(token),
  });

  const feedbackStats = useQuery({
    queryKey: ["admin", "feedback", "stats"],
    queryFn: () => adminApi.feedbackStats(token!),
    enabled: Boolean(token),
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Typography.Title level={2} className="!mb-1">
            Dashboard
          </Typography.Title>
          <Typography.Text type="secondary">
            Tables below cover the last 30 days (rolling window). Charts can be added later from the same
            endpoints.
          </Typography.Text>
        </div>
      </div>

      <Row gutter={[16, 16]}>
        {[
          { title: "Total users", value: summary.data?.totalUsers },
          { title: "Paid users", value: summary.data?.paidUsers },
          { title: "Unpaid users", value: summary.data?.unpaidUsers },
          { title: "Demo enrolled", value: summary.data?.demoEnrolledUsers },
          { title: "Active courses", value: summary.data?.activeCourses },
        ].map((c) => (
          <Col xs={24} sm={12} md={8} lg={6} key={c.title}>
            <Card bordered className="shadow-sm">
              <Statistic
                title={c.title}
                value={c.value ?? "—"}
                loading={summary.isLoading}
                valueStyle={{ fontWeight: 700, fontSize: 26 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12} lg={8}>
          <Link href="/feedback" className="block">
            <Card
              bordered
              hoverable
              className="shadow-sm"
              title={
                <span className="flex items-center gap-2">
                  New feedback received
                  {(feedbackStats.data?.unread ?? 0) > 0 ? (
                    <Badge count={feedbackStats.data!.unread} overflowCount={99} />
                  ) : null}
                </span>
              }
              loading={feedbackStats.isLoading}
            >
              <div className="flex items-baseline gap-6">
                <Statistic
                  title="Total"
                  value={feedbackStats.data?.total ?? 0}
                  valueStyle={{ fontWeight: 700 }}
                />
                <Statistic
                  title="Unread"
                  value={feedbackStats.data?.unread ?? 0}
                  valueStyle={{
                    fontWeight: 700,
                    color: (feedbackStats.data?.unread ?? 0) > 0 ? "#fa541c" : undefined,
                  }}
                />
              </div>
              {feedbackStats.data?.latest ? (
                <div className="mt-3 rounded-lg bg-[var(--card)] p-3 text-sm">
                  <div className="font-medium">
                    {feedbackStats.data.latest.name} · {"★".repeat(feedbackStats.data.latest.rating)}
                  </div>
                  <div className="mt-1 line-clamp-2 text-[var(--muted)]">
                    {feedbackStats.data.latest.preview || <em>(no text)</em>}
                  </div>
                  <div className="mt-1 text-xs text-[var(--muted)]">
                    {dayjs(feedbackStats.data.latest.createdAt).format("MMM D, YYYY h:mm A")}
                  </div>
                </div>
              ) : (
                <Typography.Text type="secondary">No feedback yet.</Typography.Text>
              )}
            </Card>
          </Link>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Enrollments (daily)" bordered className="shadow-sm">
            <Table
              bordered
              size="small"
              pagination={false}
              loading={enroll.isLoading}
              dataSource={enroll.data?.points ?? []}
              rowKey="date"
              scroll={{ x: "max-content" }}
              columns={[
                { title: "Date", dataIndex: "date", width: 120 },
                { title: "New enrollments", dataIndex: "count", align: "right" as const },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Revenue (daily)" bordered className="shadow-sm">
            <Table
              bordered
              size="small"
              pagination={false}
              loading={revenue.isLoading}
              dataSource={revenue.data?.points ?? []}
              rowKey="date"
              scroll={{ x: "max-content" }}
              columns={[
                { title: "Date", dataIndex: "date", width: 120 },
                {
                  title: "Paid (INR)",
                  dataIndex: "amountRupees",
                  align: "right" as const,
                  render: (v: number) => inr.format(Number(v) || 0),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Recent enrollments" bordered className="shadow-sm">
            <Table
              bordered
              size="small"
              loading={recentEnroll.isLoading}
              dataSource={recentEnroll.data?.items ?? []}
              rowKey="id"
              pagination={false}
              scroll={{ x: "max-content" }}
              columns={[
                {
                  title: "When",
                  dataIndex: "createdAt",
                  width: 168,
                  render: (v: string) => dayjs(v).format("MMM D, YYYY h:mm A"),
                },
                { title: "Phone", dataIndex: "userPhone", width: 140 },
                { title: "Course", dataIndex: "courseTitle", ellipsis: true },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Recent payments" bordered className="shadow-sm">
            <Table
              bordered
              size="small"
              loading={recentPay.isLoading}
              dataSource={recentPay.data?.items ?? []}
              rowKey="id"
              pagination={false}
              scroll={{ x: "max-content" }}
              columns={[
                {
                  title: "When",
                  dataIndex: "createdAt",
                  width: 168,
                  render: (v: string) => dayjs(v).format("MMM D, YYYY h:mm A"),
                },
                { title: "Phone", dataIndex: "userPhone", width: 140 },
                {
                  title: "Course",
                  dataIndex: "courseTitle",
                  ellipsis: true,
                  width: 220,
                },
                {
                  title: "Amount",
                  dataIndex: "amountRupees",
                  width: 120,
                  align: "right" as const,
                  render: (v: number) => inr.format(Number(v) || 0),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
