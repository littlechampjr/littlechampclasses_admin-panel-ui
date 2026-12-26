"use client";

import { Tag, Tooltip } from "antd";
import type { CourseRow } from "@/lib/api/adminApi";
import { inr } from "@/components/admin/shared";

export const TRACKS = [
  { value: "after-school", label: "After school" },
  { value: "english", label: "English" },
  { value: "maths", label: "Maths" },
  { value: "activity", label: "Activity" },
];

/** "Demo class · ₹1" or "Paid program · ₹4,999". */
export function CourseKind({ c }: { c: Pick<CourseRow, "bookDemoEnabled" | "pricePaise" | "purchaseFlowEnabled"> }) {
  return c.bookDemoEnabled ? (
    <Tooltip title="Families book this from the website and app as a demo class">
      <Tag color="orange" variant="filled">
        Demo class · {inr(c.pricePaise / 100)}
      </Tag>
    </Tooltip>
  ) : (
    <Tooltip title={c.purchaseFlowEnabled ? "Bought through the program checkout" : "Checkout not set up yet"}>
      <Tag color="green" variant="filled">
        Paid program · {inr(c.pricePaise / 100)}
      </Tag>
    </Tooltip>
  );
}


/** Where families see a course. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.littlechampjunior.com").replace(/\/$/, "");

/** A batch whose last day is before today can no longer be booked or bought. */
export const isPastBatch = (endsAt: string) => new Date(endsAt).getTime() < new Date(new Date().toDateString()).getTime();
