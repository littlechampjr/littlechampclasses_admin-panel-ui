"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Badge, Drawer, Dropdown, Popover, Tooltip } from "antd";
import {
  AuditOutlined,
  BellOutlined,
  BookOutlined,
  CalendarOutlined,
  CloseOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  DownOutlined,
  FileDoneOutlined,
  FormOutlined,
  FundProjectionScreenOutlined,
  LogoutOutlined,
  MenuOutlined,
  MessageOutlined,
  PhoneOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RightOutlined,
  SearchOutlined,
  ShoppingOutlined,
  SmileOutlined,
  SolutionOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
  UnorderedListOutlined,
  UserAddOutlined,
  UserOutlined,
  VideoCameraAddOutlined,
  VideoCameraOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { adminApi } from "@/lib/api/adminApi";
import { useManageApi } from "@/components/admin/shared";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

/* ───────────────────────── Menu ───────────────────────── */

type NavLeaf = { href: string; label: string; icon: ReactNode; perm?: string; badge?: "leads" };
type NavEntry = { label: string; icon: ReactNode; section: "main" | "setup"; perm?: string; href?: string; children?: NavLeaf[] };

const NAV: NavEntry[] = [
  { label: "Dashboard", icon: <DashboardOutlined />, href: "/dashboard", section: "main", perm: "metrics:read" },
  {
    label: "Sales & CRM",
    icon: <ShoppingOutlined />,
    section: "main",
    perm: "leads:read",
    children: [
      { href: "/leads", label: "Leads & bookings", icon: <UnorderedListOutlined />, badge: "leads" },
      { href: "/leads?source=book_demo", label: "Demo bookings", icon: <CalendarOutlined /> },
      { href: "/leads?source=interest", label: "Call-me requests", icon: <PhoneOutlined /> },
      { href: "/leads?due=today", label: "Calls due today", icon: <WarningOutlined /> },
    ],
  },
  {
    label: "Students",
    icon: <UserOutlined />,
    section: "main",
    perm: "students:read",
    children: [
      { href: "/students", label: "All students", icon: <TeamOutlined /> },
      { href: "/students?add=1", label: "Enroll student", icon: <UserAddOutlined />, perm: "students:write" },
    ],
  },
  {
    label: "Academics",
    icon: <BookOutlined />,
    section: "main",
    perm: "courses:read",
    children: [
      { href: "/courses", label: "Courses", icon: <BookOutlined /> },
      { href: "/schedule", label: "Batches & schedule", icon: <CalendarOutlined /> },
      { href: "/live", label: "Live classes", icon: <VideoCameraOutlined /> },
      { href: "/teachers", label: "Teachers", icon: <SolutionOutlined /> },
      { href: "/tests", label: "Tests", icon: <FileDoneOutlined /> },
      { href: "/daily-challenge", label: "Daily challenge", icon: <ThunderboltOutlined /> },
      { href: "/homework", label: "Homework", icon: <FormOutlined /> },
    ],
  },
  {
    label: "Engagement",
    icon: <TrophyOutlined />,
    section: "main",
    children: [
      { href: "/fun-zone", label: "Fun Zone", icon: <PlayCircleOutlined />, perm: "courses:read" },
      { href: "/leaderboard", label: "Leaderboard", icon: <TrophyOutlined />, perm: "courses:read" },
      { href: "/notices", label: "Notices", icon: <BellOutlined />, perm: "support:read" },
    ],
  },
  {
    label: "Support",
    icon: <CustomerServiceOutlined />,
    section: "main",
    children: [
      { href: "/doubts", label: "Doubts", icon: <MessageOutlined />, perm: "support:read" },
      { href: "/meetings", label: "Parent meetings", icon: <VideoCameraAddOutlined />, perm: "support:read" },
      { href: "/feedback", label: "Feedback", icon: <SmileOutlined />, perm: "feedback:read" },
      { href: "/faqs", label: "FAQs", icon: <QuestionCircleOutlined />, perm: "faqs:read" },
    ],
  },
  { label: "Audit log", icon: <AuditOutlined />, href: "/audit", section: "setup", perm: "audit:read" },
];

/** Role `admin` sees everything; a sub-admin sees what its permissions allow (same rule as the API). */
function useCan() {
  const { admin } = useAdminAuth();
  return useMemo(() => {
    const perms = admin?.permissions ?? [];
    const all = admin?.role === "admin" || perms.includes("*");
    return (perm?: string) => !perm || all || perms.includes(perm);
  }, [admin]);
}

function useVisibleNav(): NavEntry[] {
  const can = useCan();
  return useMemo(
    () =>
      NAV.map((e) => {
        if (!can(e.perm)) return null;
        if (!e.children) return e;
        const children = e.children.filter((c) => can(c.perm));
        return children.length ? { ...e, children } : null;
      }).filter((e): e is NavEntry => e !== null),
    [can],
  );
}

/** The one most specific menu link for this URL; a link with `?x=y` only matches when the URL has it. */
function useActiveHref(): string | null {
  const pathname = usePathname();
  const search = useSearchParams();
  return useMemo(() => {
    let best: string | null = null;
    let bestScore = -1;
    for (const e of NAV) {
      for (const to of e.children ? e.children.map((c) => c.href) : e.href ? [e.href] : []) {
        const [path, query] = to.split("?");
        if (!(pathname === path || pathname.startsWith(`${path}/`))) continue;
        const pairs = query ? [...new URLSearchParams(query)] : [];
        if (pairs.some(([k, v]) => search.get(k) !== v)) continue;
        const score = path!.length * 10 + pairs.length;
        if (score > bestScore) {
          best = to;
          bestScore = score;
        }
      }
    }
    return best;
  }, [pathname, search]);
}

function filterNav(nav: NavEntry[], q: string): NavEntry[] {
  const s = q.trim().toLowerCase();
  if (!s) return nav;
  return nav
    .map((e) => {
      const self = e.label.toLowerCase().includes(s);
      if (!e.children) return self ? e : null;
      const children = self ? e.children : e.children.filter((c) => c.label.toLowerCase().includes(s));
      return children.length ? { ...e, children } : null;
    })
    .filter((e): e is NavEntry => e !== null);
}

const itemBase = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors";
const itemIdle = "text-slate-600 hover:bg-orange-500/5 hover:text-slate-900";
const itemActive = "bg-orange-500/10 text-orange-600";

function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/dashboard" className="flex h-16 shrink-0 items-center gap-2.5 border-b border-slate-200/80 px-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand-mark.png" alt="" className="size-9 shrink-0 rounded-lg" />
      {collapsed ? null : (
        <span className="leading-none">
          <span className="block text-[16px] font-bold tracking-tight text-[#070b1a]">
            Little Champ <span className="text-orange-500">Junior</span>
          </span>
          <span className="mt-1 block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-400">Admin console</span>
        </span>
      )}
    </Link>
  );
}

function Sidebar({ collapsed, dueLeads, onNavigate }: { collapsed?: boolean; dueLeads: number; onNavigate?: () => void }) {
  const nav = useVisibleNav();
  const active = useActiveHref();
  const [query, setQuery] = useState("");
  const searching = !collapsed && query.trim().length > 0;
  const activeGroup = nav.find((e) => e.children?.some((c) => c.href === active))?.label;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (label: string) => searching || (open[label] ?? label === activeGroup);
  const shown = searching ? filterNav(nav, query) : nav;
  const main = shown.filter((e) => e.section === "main");
  const setup = shown.filter((e) => e.section === "setup");

  const leafBadge = (c: NavLeaf) =>
    c.badge === "leads" && dueLeads > 0 ? (
      <span className="ml-auto rounded-full bg-orange-500 px-1.5 py-px text-[11px] font-bold leading-4 text-white">{dueLeads}</span>
    ) : null;

  const renderEntry = (e: NavEntry) => {
    if (!e.children) {
      const on = e.href === active;
      const link = (
        <Link key={e.label} href={e.href!} onClick={onNavigate} className={`${itemBase} ${on ? itemActive : itemIdle} ${collapsed ? "justify-center !px-0" : ""}`}>
          <span className={`text-[17px] ${on ? "text-orange-500" : "text-slate-400"}`}>{e.icon}</span>
          {collapsed ? null : <span className="truncate">{e.label}</span>}
        </Link>
      );
      return collapsed ? (
        <Tooltip key={e.label} title={e.label} placement="right">
          {link}
        </Tooltip>
      ) : (
        link
      );
    }
    const groupOn = e.children.some((c) => c.href === active);
    const leaves = (
      <div className={collapsed ? "w-56 space-y-0.5 p-1" : "mb-1 ml-[22px] mt-0.5 space-y-0.5 border-l border-slate-200 pl-3"}>
        {collapsed ? <div className="px-3 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{e.label}</div> : null}
        {e.children.map((c) => {
          const on = c.href === active;
          return (
            <Link
              key={c.href}
              href={c.href}
              onClick={onNavigate}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] transition-colors ${
                on ? "bg-orange-500/10 font-medium text-orange-600" : "text-slate-500 hover:bg-orange-500/5 hover:text-slate-900"
              }`}
            >
              <span className="text-[14px]">{c.icon}</span>
              <span className="truncate">{c.label}</span>
              {leafBadge(c)}
            </Link>
          );
        })}
      </div>
    );
    if (collapsed)
      return (
        <Popover key={e.label} placement="rightTop" content={leaves} arrow={false} styles={{ container: { padding: 6 } }}>
          <button type="button" className={`${itemBase} justify-center !px-0 ${groupOn ? itemActive : itemIdle}`} aria-label={e.label}>
            <span className={`text-[17px] ${groupOn ? "text-orange-500" : "text-slate-400"}`}>{e.icon}</span>
          </button>
        </Popover>
      );
    const expanded = isOpen(e.label);
    const due = e.children.some((c) => c.badge === "leads") && dueLeads > 0 && !expanded;
    return (
      <div key={e.label}>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setOpen((o) => ({ ...o, [e.label]: !expanded }))}
          className={`${itemBase} justify-between ${groupOn ? itemActive : itemIdle}`}
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className={`text-[17px] ${groupOn ? "text-orange-500" : "text-slate-400"}`}>{e.icon}</span>
            <span className="truncate">{e.label}</span>
          </span>
          <span className="flex items-center gap-2">
            {due ? <span className="size-2 rounded-full bg-orange-500" /> : null}
            <DownOutlined className={`text-[10px] text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </span>
        </button>
        {expanded ? leaves : null}
      </div>
    );
  };

  const sectionLabel = (t: string, first?: boolean) =>
    collapsed ? (
      <div className={`mx-3 h-px bg-slate-200 ${first ? "mb-2" : "my-3"}`} />
    ) : (
      <p className={`m-0 px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 ${first ? "" : "pt-5"}`}>{t}</p>
    );

  return (
    <div className="flex h-full flex-col border-r border-slate-200/80 bg-white">
      <Logo collapsed={collapsed} />
      {collapsed ? null : (
        <div className="shrink-0 px-3 pt-3">
          <div className="relative">
            <SearchOutlined className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              placeholder="Search menu…"
              aria-label="Search menu"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-8 pr-8 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-300 focus:bg-white focus:ring-2 focus:ring-orange-500/20"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-slate-100"
              >
                <CloseOutlined className="text-[11px]" />
              </button>
            ) : null}
          </div>
        </div>
      )}
      <nav className="scroll-light flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {searching && !main.length && !setup.length ? (
          <p className="px-3 py-6 text-center text-sm text-slate-400">No menu items match “{query.trim()}”.</p>
        ) : (
          <>
            {main.length ? sectionLabel("Main menu", true) : null}
            {main.map(renderEntry)}
            {setup.length ? sectionLabel("Setup") : null}
            {setup.map(renderEntry)}
          </>
        )}
      </nav>
    </div>
  );
}

/* ───────────────────────── Top bar ───────────────────────── */

function Clock() {
  const [now, setNow] = useState(() => dayjs());
  useEffect(() => {
    const t = setInterval(() => setNow(dayjs()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="hidden whitespace-nowrap text-[13px] font-medium tabular-nums text-slate-600 xl:inline">{now.format("DD/MM/YYYY hh:mm:ss A")}</span>;
}

function QuickAction({ href, title, icon, count, tone = "orange" }: { href: string; title: string; icon: ReactNode; count?: number; tone?: "orange" | "navy" | "red" }) {
  const tones = {
    orange: "bg-orange-500 text-white hover:bg-orange-600",
    navy: "bg-[#070b1a] text-white hover:bg-[#151b33]",
    red: "bg-rose-500 text-white hover:bg-rose-600",
  };
  return (
    <Tooltip title={title}>
      <Link href={href} aria-label={title}>
        <Badge count={count} size="small" offset={[-3, 3]}>
          <span className={`grid size-9 place-items-center rounded-lg text-[15px] shadow-sm transition ${tones[tone]}`}>{icon}</span>
        </Badge>
      </Link>
    </Tooltip>
  );
}

type Alert = { key: string; icon: ReactNode; tone: string; title: string; detail: string; href: string };

function Notifications({ alerts }: { alerts: Alert[] }) {
  const content = (
    <div className="w-80">
      <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">Notifications</div>
      {alerts.length ? (
        <ul className="m-0 max-h-96 list-none divide-y divide-slate-100 overflow-y-auto p-0">
          {alerts.map((a) => (
            <li key={a.key}>
              <Link href={a.href} className="flex items-start gap-3 px-4 py-3 hover:bg-orange-50/60">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-white ${a.tone}`}>{a.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-slate-800">{a.title}</span>
                  <span className="block text-xs text-slate-500">{a.detail}</span>
                </span>
                <RightOutlined className="mt-2 text-[10px] text-slate-300" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-4 py-8 text-center text-sm text-slate-400">You are all caught up.</div>
      )}
    </div>
  );
  return (
    <Popover content={content} trigger="click" placement="bottomRight" arrow={false} styles={{ container: { padding: 0 } }}>
      <button type="button" aria-label="Notifications" className="grid size-9 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100">
        <Badge dot={alerts.length > 0} offset={[-2, 2]}>
          <BellOutlined className="text-[18px] text-slate-600" />
        </Badge>
      </button>
    </Popover>
  );
}

const ROLE_LABEL: Record<string, string> = { admin: "Super Admin", sub_admin: "Sub-admin" };

function ShellFrame({ children }: { children: ReactNode }) {
  const { admin, token, logout } = useAdminAuth();
  const api = useManageApi();
  const can = useCan();
  // Remembered per browser. The shell only renders in the browser (after sign-in is read), so this is safe.
  const [collapsed, setCollapsed] = useState(() => typeof window !== "undefined" && localStorage.getItem("lcc_admin_sidebar") === "collapsed");
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleRail = () =>
    setCollapsed((c) => {
      localStorage.setItem("lcc_admin_sidebar", c ? "open" : "collapsed");
      return !c;
    });

  const leads = useQuery({
    queryKey: ["admin", "leads", "summary"],
    queryFn: () => api.leadSummary(),
    refetchInterval: 120_000,
    enabled: can("leads:read"),
  });
  const overview = useQuery({
    queryKey: ["admin", "metrics", "overview"],
    queryFn: () => adminApi.overview(token!),
    refetchInterval: 120_000,
    enabled: can("metrics:read"),
  });
  const doubts = useQuery({
    queryKey: ["admin", "doubts", "count", "0"],
    queryFn: () => api.doubts({ page: 1, limit: 1, q: "", answered: "0" }),
    refetchInterval: 120_000,
    enabled: can("support:read"),
  });
  const due = leads.data?.dueToday ?? 0;
  const liveNow = overview.data?.liveNow ?? 0;
  const noTeacher = (overview.data?.classesToday ?? []).filter((c) => !c.hasTeacher && c.phase !== "ended").length;
  const waitingDoubts = doubts.data?.total ?? 0;

  const alerts: Alert[] = [
    ...(liveNow
      ? [{ key: "live", icon: <VideoCameraOutlined />, tone: "bg-rose-500", title: `${liveNow} class${liveNow === 1 ? " is" : "es are"} live now`, detail: "Open to watch the chat and polls", href: "/live" }]
      : []),
    ...(due
      ? [{ key: "due", icon: <PhoneOutlined />, tone: "bg-orange-500", title: `${due} follow-up call${due === 1 ? "" : "s"} due today`, detail: leads.data?.overdue ? `${leads.data.overdue} overdue` : "Nothing overdue", href: "/leads?due=today" }]
      : []),
    ...(noTeacher
      ? [{ key: "teacher", icon: <WarningOutlined />, tone: "bg-amber-500", title: `${noTeacher} class${noTeacher === 1 ? "" : "es"} today without a teacher`, detail: "Assign a teacher before it starts", href: "/live" }]
      : []),
    ...(waitingDoubts
      ? [{ key: "doubts", icon: <MessageOutlined />, tone: "bg-sky-500", title: `${waitingDoubts} doubt${waitingDoubts === 1 ? "" : "s"} waiting`, detail: "Children are waiting for an answer", href: "/doubts" }]
      : []),
  ];

  const name = admin?.email?.split("@")[0] ?? "Admin";
  const displayName = name.charAt(0).toUpperCase() + name.slice(1);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f6f7fb]">
      <aside className={`hidden shrink-0 transition-[width] duration-200 lg:block ${collapsed ? "w-[76px]" : "w-64"}`}>
        <Sidebar collapsed={collapsed} dueLeads={due} />
      </aside>

      <Drawer
        placement="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        size={280}
        closable={false}
        styles={{ body: { padding: 0 } }}
      >
        <Sidebar dueLeads={due} onNavigate={() => setMobileOpen(false)} />
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-3 sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => (window.matchMedia("(min-width: 1024px)").matches ? toggleRail() : setMobileOpen(true))}
              aria-label="Toggle navigation"
              className="grid size-9 place-items-center rounded-lg text-slate-700 transition hover:bg-slate-100"
            >
              <MenuOutlined className="text-[17px]" />
            </button>
            <span className="flex min-w-0 items-center gap-2">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-500 text-sm font-bold text-white shadow-sm">L</span>
              <span className="hidden truncate text-sm font-semibold text-slate-800 sm:inline">Little Champ Junior</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center gap-1.5 md:flex">
              {can("courses:read") ? <QuickAction href="/schedule" title="Add a class" icon={<PlusOutlined />} /> : null}
              {can("students:write") ? <QuickAction href="/students?add=1" title="Enroll a student" icon={<UserAddOutlined />} /> : null}
              {can("leads:read") ? <QuickAction href="/leads?due=today" title={due ? `${due} calls due today` : "Leads & calls"} icon={<PhoneOutlined />} count={due} /> : null}
              {can("courses:read") ? (
                <Tooltip title={liveNow ? `${liveNow} live now` : "Live classes"}>
                  <Link
                    href="/live"
                    className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold transition ${
                      liveNow ? "border-rose-200 bg-rose-50 text-rose-600" : "border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:text-orange-600"
                    }`}
                  >
                    {liveNow ? <span className="size-2 animate-pulse rounded-full bg-rose-500" /> : <FundProjectionScreenOutlined />}
                    Live{liveNow ? ` · ${liveNow}` : ""}
                  </Link>
                </Tooltip>
              ) : null}
            </div>
            <span className="mx-1 hidden h-6 w-px bg-slate-200 md:block" />
            <Clock />
            <Notifications alerts={alerts} />
            <Dropdown
              trigger={["click"]}
              placement="bottomRight"
              menu={{
                items: [
                  {
                    key: "who",
                    disabled: true,
                    label: (
                      <div className="py-1">
                        <div className="text-sm font-semibold text-slate-800">{displayName}</div>
                        <div className="text-xs text-slate-500">{admin?.email}</div>
                      </div>
                    ),
                  },
                  { type: "divider" },
                  { key: "logout", icon: <LogoutOutlined />, label: "Log out", onClick: () => logout() },
                ],
              }}
            >
              <button type="button" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition hover:bg-slate-100">
                <Avatar size={34} className="!bg-orange-500/10 !font-semibold !text-orange-600">
                  {displayName.slice(0, 1)}
                </Avatar>
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block max-w-[160px] truncate text-[13px] font-semibold text-slate-800">{displayName}</span>
                  <span className="block text-[11px] text-slate-500">{ROLE_LABEL[admin?.role ?? ""] ?? admin?.role}</span>
                </span>
                <DownOutlined className="hidden text-[10px] text-slate-400 sm:block" />
              </button>
            </Dropdown>
          </div>
        </header>

        <main className="scroll-light flex flex-1 flex-col overflow-y-auto">
          <div className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-6">{children}</div>
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white/70 px-4 py-3 text-xs text-slate-500 lg:px-6">
            <span>Copyright © {new Date().getFullYear()} Little Champ Junior. All rights reserved.</span>
            <span className="hidden sm:inline">Admin console</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  // The menu reads the URL's query (e.g. ?source=book_demo) to light up the right item.
  return (
    <Suspense>
      <ShellFrame>{children}</ShellFrame>
    </Suspense>
  );
}
