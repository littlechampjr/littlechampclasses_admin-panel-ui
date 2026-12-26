"use client";

import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App as AntApp, ConfigProvider, theme } from "antd";
import type { ReactNode } from "react";
import { AdminAuthProvider } from "./AdminAuthProvider";
import { QueryProvider } from "./QueryProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AntdRegistry layer hashPriority="high">
      <ConfigProvider
        theme={{
          algorithm: theme.defaultAlgorithm,
          token: {
            colorPrimary: "#f97316",
            borderRadius: 8,
            borderRadiusLG: 14,
            colorBgLayout: "#f6f7fb",
            colorLink: "#ea580c",
            colorLinkHover: "#f97316",
            colorText: "#0f172a",
            colorTextSecondary: "#64748b",
            controlHeight: 36,
            colorBgContainer: "#ffffff",
            colorBorderSecondary: "#e2e8f0",
            fontFamily:
              "var(--font-reddit), ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
            fontSize: 14,
          },
          components: {
            Layout: {
              headerBg: "#0f172a",
              headerHeight: 64,
              headerPadding: "0 24px",
              siderBg: "#ffffff",
              bodyBg: "#f1f5f9",
            },
            Menu: {
              itemBg: "transparent",
              itemSelectedBg: "rgba(249, 115, 22, 0.12)",
              itemSelectedColor: "#ea580c",
              activeBarBorderWidth: 0,
              iconSize: 16,
              itemMarginInline: 8,
              itemBorderRadius: 8,
            },
            Card: {
              headerBg: "#ffffff",
              paddingLG: 20,
            },
            Table: {
              headerBg: "#f8fafc",
              headerColor: "#334155",
              headerSplitColor: "#e2e8f0",
              headerSortActiveBg: "#f1f5f9",
              headerSortHoverBg: "#f1f5f9",
              bodySortBg: "transparent",
              rowHoverBg: "#fff7ed",
              borderColor: "#eef2f6",
              cellPaddingBlock: 12,
              cellPaddingInline: 14,
            },
            Tag: { borderRadiusSM: 999 },
            Breadcrumb: { linkColor: "#64748b", lastItemColor: "#334155", separatorColor: "#94a3b8" },
            Pagination: { itemActiveBg: "#f97316", itemActiveColor: "#ffffff", itemActiveColorHover: "#ffffff" },
            Tabs: { itemSelectedColor: "#ea580c", inkBarColor: "#f97316", itemHoverColor: "#f97316", itemColor: "#475569", titleFontSize: 14, horizontalItemPadding: "12px 4px" },
            Segmented: { itemSelectedColor: "#0f172a" },
            Button: {
              primaryShadow: "0 2px 0 rgba(249, 115, 22, 0.08)",
            },
          },
        }}
      >
        <AntApp message={{ top: 72 }}>
          <QueryProvider>
            <AdminAuthProvider>{children}</AdminAuthProvider>
          </QueryProvider>
        </AntApp>
      </ConfigProvider>
    </AntdRegistry>
  );
}
