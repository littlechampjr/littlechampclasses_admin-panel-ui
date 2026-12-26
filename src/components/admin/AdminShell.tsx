"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Badge, Button, Drawer, Dropdown, Tooltip } from "antd";
import {
  AuditOutlined,
  BellOutlined,
  BookOutlined,
  CalendarOutlined,
  CommentOutlined,
  DashboardOutlined,
  FileDoneOutlined,
  FormOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  PhoneOutlined,
  PlayCircleOutlined,
  QuestionCircleOutlined,
  SmileOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
  UserOutlined,
  VideoCameraOutlined,
  VideoCameraAddOutlined,
  MessageOutlined,
} from "@ant-design/icons";
import { useManageApi } from "@/components/admin/shared";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type NavItem = { href: string; label: string; icon: ReactNode; badge?: "leads" };
type NavGroup = { label: string; items: NavItem[] };

const groups: NavGroup[] = [
  { label: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: <DashboardOutlined /> }] },
  { label: "Sales", items: [{ href: "/leads", label: "Leads & bookings", icon: <PhoneOutlined />, badge: "leads" }] },
  { label: "Learners", items: [{ href: "/students", label: "Students", icon: <UserOutlined /> }] },
  {
    label: "Academics",
    items: [
      { href: "/courses", label: "Courses", icon: <BookOutlined /> },
      { href: "/schedule", label: "Schedule", icon: <CalendarOutlined /> },
      { href: "/live", label: "Live classes", icon: <VideoCameraOutlined /> },
      { href: "/teachers", label: "Teachers", icon: <TeamOutlined /> },
      { href: "/tests", label: "Tests", icon: <FileDoneOutlined /> },
      { href: "/homework", label: "Homework", icon: <FormOutlined /> },
    ],
  },
  {
    label: "Engagement",
    items: [
      { href: "/fun-zone", label: "Fun Zone", icon: <PlayCircleOutlined /> },
      { href: "/daily-challenge", label: "Daily Challenge", icon: <ThunderboltOutlined /> },
      { href: "/leaderboard", label: "Leaderboard", icon: <TrophyOutlined /> },
      { href: "/notices", label: "Notices", icon: <BellOutlined /> },
    ],
  },
  {
    label: "Support",
    items: [
      { href: "/doubts", label: "Doubts", icon: <MessageOutlined /> },
      { href: "/feedback", label: "Feedback", icon: <SmileOutlined /> },
      { href: "/meetings", label: "Parent meetings", icon: <VideoCameraAddOutlined /> },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/faqs", label: "FAQs", icon: <QuestionCircleOutlined /> },
      { href: "/audit", label: "Audit log", icon: <AuditOutlined /> },
    ],
  },
];
const nav = groups.flatMap((g) => g.items);

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-4 py-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand-mark.png" alt="" className="size-9 shrink-0 rounded-xl bg-white/95 p-0.5" />
      {collapsed ? null : (
        <div className="leading-tight">
          <div className="text-[15px] font-extrabold tracking-tight text-white">
            Little Champ <span className="text-orange-400">Jr</span>
          </div>
          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">Admin console</div>
        </div>
      )}
    </Link>
  );
}

function NavList({ pathname, collapsed, dueLeads, onNavigate }: { pathname: string; collapsed?: boolean; dueLeads: number; onNavigate?: () => void }) {
  return (
    <nav className="flex-1 overflow-y-auto px-2.5 pb-6">
      {groups.map((g) => (
        <div key={g.label} className="mt-4 first:mt-1">
          {collapsed ? (
            <div className="mx-3 mb-1 h-px bg-white/10" />
          ) : (
            <div className="mb-1 px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-500">{g.label}</div>
          )}
          {g.items.map((n) => {
            const active = isActive(pathname, n.href);
            const link = (
              <Link
                key={n.href}
                href={n.href}
                onClick={onNavigate}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
                  active ? "bg-orange-500/15 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
                } ${collapsed ? "justify-center" : ""}`}
              >
                {active ? <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-orange-500" /> : null}
                <span className={`text-base ${active ? "text-orange-400" : "text-slate-400 group-hover:text-orange-300"}`}>{n.icon}</span>
                {collapsed ? null : <span className="flex-1 truncate">{n.label}</span>}
                {!collapsed && n.badge === "leads" && dueLeads > 0 ? (
                  <span className="rounded-full bg-orange-500 px-1.5 py-px text-[11px] font-bold text-white">{dueLeads}</span>
                ) : null}
              </Link>
            );
            return collapsed ? (
              <Tooltip key={n.href} title={n.label} placement="right">
                {link}
              </Tooltip>
            ) : (
              link
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { admin, logout } = useAdminAuth();
  const api = useManageApi();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Follow-ups due today, shown on the Leads link so calls are not missed.
  const leads = useQuery({ queryKey: ["admin", "leads", "summary"], queryFn: () => api.leadSummary(), refetchInterval: 120_000 });
  const due = leads.data?.dueToday ?? 0;
  const current = nav.find((n) => isActive(pathname, n.href));

  return (
    <div className="min-h-screen bg-[#f4f6fb]">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col bg-[#0b1020] bg-[radial-gradient(120%_60%_at_0%_0%,rgba(249,115,22,0.14),transparent_60%)] transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[76px]" : "w-[252px]"
        }`}
      >
        <Brand collapsed={collapsed} />
        <NavList pathname={pathname} collapsed={collapsed} dueLeads={due} />
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex w-full items-center justify-center gap-2 rounded-lg py-1.5 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
          >
            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            {collapsed ? null : "Collapse"}
          </button>
        </div>
      </aside>

      <Drawer
        placement="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        size={272}
        closable={false}
        styles={{ body: { padding: 0, background: "#0b1020", display: "flex", flexDirection: "column" } }}
      >
        <Brand />
        <NavList pathname={pathname} dueLeads={due} onNavigate={() => setMobileOpen(false)} />
      </Drawer>

      <div className={`transition-[padding] duration-200 ${collapsed ? "lg:pl-[76px]" : "lg:pl-[252px]"}`}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <Button type="text" className="lg:!hidden" icon={<MenuOutlined />} onClick={() => setMobileOpen(true)} aria-label="Open menu" />
          <div className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">{current?.label ?? "Admin"}</div>
          <Link href="/leads?due=today">
            <Tooltip title={due ? `${due} follow-up call${due === 1 ? "" : "s"} due today` : "No calls due today"}>
              <Badge count={due} size="small" offset={[-2, 2]}>
                <Button shape="circle" icon={<PhoneOutlined />} aria-label="Calls due" />
              </Badge>
            </Tooltip>
          </Link>
          <Link href="/live" className="hidden sm:block">
            <Button icon={<CommentOutlined />}>Live classes</Button>
          </Link>
          <Dropdown
            trigger={["click"]}
            menu={{
              items: [
                { key: "who", label: <div className="text-xs text-slate-500">Signed in as<br /><b className="text-slate-800">{admin?.email}</b></div>, disabled: true },
                { type: "divider" },
                { key: "logout", icon: <LogoutOutlined />, label: "Log out", danger: true, onClick: () => logout() },
              ],
            }}
          >
            <button type="button" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-slate-100">
              <Avatar size={32} className="!bg-orange-500 !font-bold">
                {(admin?.email ?? "A").slice(0, 1).toUpperCase()}
              </Avatar>
              <span className="hidden text-left leading-tight md:block">
                <span className="block max-w-[180px] truncate text-[13px] font-semibold text-slate-800">{admin?.email}</span>
                <span className="block text-[11px] capitalize text-slate-500">{admin?.role?.replace("_", " ")}</span>
              </span>
            </button>
          </Dropdown>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 pb-12 pt-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
