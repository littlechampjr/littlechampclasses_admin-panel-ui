"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button, Layout, Menu, Typography } from "antd";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

const groups = [
  { label: "Overview", items: [{ href: "/dashboard", label: "Dashboard" }] },
  {
    label: "Classes",
    items: [
      { href: "/live", label: "Live classes" },
      { href: "/leaderboard", label: "Leaderboard" },
      { href: "/schedule", label: "Schedule" },
      { href: "/teachers", label: "Teachers" },
    ],
  },
  {
    label: "Students & parents",
    items: [
      { href: "/students", label: "Students" },
      { href: "/doubts", label: "Doubts" },
      { href: "/notices", label: "Notices" },
      { href: "/meetings", label: "Parent meetings" },
      { href: "/feedback", label: "Feedback" },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/courses", label: "Courses" },
      { href: "/homework", label: "Homework" },
      { href: "/tests", label: "Tests" },
      { href: "/fun-zone", label: "Fun Zone" },
      { href: "/daily-challenge", label: "Daily Challenge" },
      { href: "/faqs", label: "FAQs" },
    ],
  },
  { label: "System", items: [{ href: "/audit", label: "Audit log" }] },
];
const nav = groups.flatMap((g) => g.items);

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { admin, logout } = useAdminAuth();

  const selected =
    nav.find((n) => pathname === n.href || (n.href !== "/dashboard" && pathname.startsWith(n.href + "/")))?.href ??
    pathname;

  return (
    <Layout className="min-h-screen">
      <Layout.Header className="flex items-center justify-between border-b border-white/10 shadow-md">
        <Typography.Title level={4} className="!mb-0 !text-white">
          Little Champ Admin
        </Typography.Title>
        <div className="flex items-center gap-3">
          <Typography.Text className="text-slate-300">{admin?.email}</Typography.Text>
          <Typography.Text className="hidden text-slate-400 sm:inline">{admin?.role}</Typography.Text>
          <Button type="primary" ghost size="small" onClick={() => logout()}>
            Log out
          </Button>
        </div>
      </Layout.Header>
      <Layout hasSider>
        <Layout.Sider
          width={232}
          theme="light"
          className="border-r border-[var(--border-soft)] !bg-[var(--card)] shadow-sm"
        >
          <div className="pt-4">
            <Menu
              mode="inline"
              selectedKeys={[selected]}
              items={groups.map((g) => ({
                key: g.label,
                type: "group",
                label: g.label,
                children: g.items.map((n) => ({ key: n.href, label: <Link href={n.href}>{n.label}</Link> })),
              }))}
            />
          </div>
        </Layout.Sider>
        <Layout.Content className="min-h-[calc(100vh-64px)] bg-transparent px-4 pb-10 pt-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1680px]">{children}</div>
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
