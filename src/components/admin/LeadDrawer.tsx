"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, DatePicker, Descriptions, Divider, Drawer, Input, Radio, Skeleton, Space, Tag, Timeline } from "antd";
import { MessageOutlined, PhoneOutlined, UserOutlined, WhatsAppOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import type { CallStatus, LeadKind } from "@/lib/api/manageApi";
import {
  Ago,
  CALL_STATUS,
  CALL_STATUS_OPTIONS,
  CallStatusTag,
  EmptyState,
  PayStatusTag,
  When,
  errorText,
  formatPhone,
  inr,
  useManageApi,
} from "@/components/admin/shared";

const FOLLOW_UPS: { label: string; at: () => Dayjs }[] = [
  { label: "In 1 hour", at: () => dayjs().add(1, "hour").startOf("minute") },
  { label: "This evening", at: () => dayjs().hour(18).minute(0).second(0) },
  { label: "Tomorrow 11 AM", at: () => dayjs().add(1, "day").hour(11).minute(0).second(0) },
  { label: "In 3 days", at: () => dayjs().add(3, "day").hour(11).minute(0).second(0) },
];

/** One lead: who they are, what they booked, every call so far, and a form to log the next one. */
export function LeadDrawer({ lead, onClose }: { lead: { kind: LeadKind; id: string } | null; onClose: () => void }) {
  const api = useManageApi();
  const qc = useQueryClient();
  const { message } = App.useApp();
  const [status, setStatus] = useState<CallStatus | undefined>();
  const [note, setNote] = useState("");
  const [followUp, setFollowUp] = useState<Dayjs | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const detail = useQuery({
    queryKey: ["admin", "leads", "detail", lead?.kind, lead?.id],
    queryFn: () => api.lead(lead!.kind, lead!.id),
    enabled: Boolean(lead),
  });
  const d = detail.data;
  const l = d?.lead;
  const ten = l ? l.phone.replace(/\D/g, "").slice(-10) : "";

  const reset = () => {
    setStatus(undefined);
    setNote("");
    setFollowUp(undefined);
  };

  async function save() {
    if (!lead) return;
    if (!status && !note.trim() && followUp === undefined) {
      void message.warning("Choose a call result, write a note or set a follow-up");
      return;
    }
    setSaving(true);
    try {
      await api.leadLog(lead.kind, lead.id, {
        ...(status ? { callStatus: status } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(followUp !== undefined ? { nextFollowUpAt: followUp ? followUp.toISOString() : null } : {}),
      });
      void message.success("Saved to the lead's history");
      reset();
      await qc.invalidateQueries({ queryKey: ["admin", "leads"] });
    } catch (e) {
      void message.error(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open={Boolean(lead)}
      onClose={() => {
        reset();
        onClose();
      }}
      size={560}
      title={
        l ? (
          <div className="flex items-center gap-2">
            <span>{l.childName || "New family"}</span>
            <CallStatusTag status={l.callStatus} />
          </div>
        ) : (
          "Lead"
        )
      }
      extra={
        l?.userId ? (
          <Link href={`/students/${l.userId}`}>
            <Button icon={<UserOutlined />}>Student profile</Button>
          </Link>
        ) : null
      }
    >
      {!l ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl bg-gradient-to-br from-[#0b1020] to-[#1b2340] p-4 text-white">
            <div className="text-xs uppercase tracking-wider text-slate-400">Parent’s mobile</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{formatPhone(l.phone)}</div>
            <Space className="mt-3" wrap>
              <a href={`tel:${l.phone}`}>
                <Button type="primary" icon={<PhoneOutlined />}>
                  Call now
                </Button>
              </a>
              <a href={`https://wa.me/91${ten}`} target="_blank" rel="noreferrer">
                <Button icon={<WhatsAppOutlined />}>WhatsApp</Button>
              </a>
              <a href={`sms:${l.phone}`}>
                <Button icon={<MessageOutlined />}>SMS</Button>
              </a>
            </Space>
          </div>

          <Descriptions
            size="small"
            column={2}
            items={[
              { key: "c", label: "Course", children: l.course, span: 2 },
              { key: "b", label: "Batch", children: l.batchCode || "–" },
              { key: "g", label: "Class", children: l.grade ? `Class ${l.grade}` : "–" },
              { key: "p", label: "Payment", children: <PayStatusTag status={l.payStatus} /> },
              { key: "a", label: "Amount", children: l.amountRupees ? inr(l.amountRupees) : "–" },
              { key: "s", label: "Source", children: l.kind === "book_demo" ? "Demo booking" : "Interest form" },
              { key: "t", label: "Created", children: <When at={l.createdAt} /> },
              { key: "calls", label: "Calls logged", children: l.attempts },
              { key: "last", label: "Last contacted", children: <Ago at={l.lastContactedAt} /> },
              ...(l.razorpayPaymentId ? [{ key: "rp", label: "Razorpay payment", children: <code className="text-xs">{l.razorpayPaymentId}</code>, span: 2 }] : []),
              ...(d.programs.length
                ? [{ key: "pr", label: "Already in", children: d.programs.map((p) => <Tag key={p} color="green">{p}</Tag>), span: 2 }]
                : []),
            ]}
          />

          <div className="rounded-2xl border border-orange-200 bg-orange-50/50 p-4">
            <div className="mb-2 font-semibold text-slate-800">Log this call</div>
            <Radio.Group
              value={status}
              onChange={(e) => setStatus(e.target.value as CallStatus)}
              optionType="button"
              buttonStyle="solid"
              size="small"
              className="!flex flex-wrap gap-y-2"
              options={CALL_STATUS_OPTIONS.filter((o) => o.value !== "new")}
            />
            <Input.TextArea
              className="!mt-3"
              rows={3}
              maxLength={2000}
              showCount
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What did the parent say? e.g. Wants Maths for Class 4, call after 6 PM"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-600">Next follow-up:</span>
              <DatePicker
                showTime={{ format: "h:mm A", minuteStep: 15 }}
                format="ddd D MMM, h:mm A"
                value={followUp ?? null}
                onChange={(v) => setFollowUp(v ?? null)}
                disabledDate={(day) => day.isBefore(dayjs().startOf("day"))}
                placeholder="Pick a time"
              />
              {FOLLOW_UPS.map((f) => (
                <Button key={f.label} size="small" onClick={() => setFollowUp(f.at())}>
                  {f.label}
                </Button>
              ))}
              {l.nextFollowUpAt ? (
                <Button size="small" type="link" danger onClick={() => setFollowUp(null)}>
                  Clear follow-up
                </Button>
              ) : null}
            </div>
            {status === "converted" || status === "not_interested" ? (
              <div className="mt-2 text-xs text-slate-500">This closes the lead, so any follow-up reminder is removed.</div>
            ) : null}
            <Button type="primary" className="!mt-3" block loading={saving} onClick={save}>
              Save
            </Button>
          </div>

          <div>
            <Divider titlePlacement="start" className="!my-2">
              History
            </Divider>
            {d.history.length === 0 ? (
              <EmptyState title="No calls yet" hint="Log the first call above." />
            ) : (
              <Timeline
                items={d.history.map((h) => ({
                  color: h.callStatus ? (CALL_STATUS[h.callStatus].color === "default" ? "gray" : CALL_STATUS[h.callStatus].color) : "gray",
                  content: (
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        {h.callStatus ? <CallStatusTag status={h.callStatus} /> : <Tag>Note</Tag>}
                        <span className="text-slate-500">
                          <When at={h.at} /> · {h.adminEmail}
                        </span>
                      </div>
                      {h.note ? <div className="whitespace-pre-wrap text-slate-700">{h.note}</div> : null}
                      {h.nextFollowUpAt ? (
                        <div className="text-xs text-slate-500">
                          Follow up <When at={h.nextFollowUpAt} />
                        </div>
                      ) : null}
                    </div>
                  ),
                }))}
              />
            )}
          </div>

          {d.otherLeads.length ? (
            <div>
              <Divider titlePlacement="start" className="!my-2">
                Other bookings from this number
              </Divider>
              <div className="space-y-2">
                {d.otherLeads.map((o) => (
                  <div key={o.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <div>
                      <div className="font-medium">{o.course}</div>
                      <div className="text-xs text-slate-500">
                        <When at={o.createdAt} /> · {o.kind === "book_demo" ? "Demo booking" : "Interest form"}
                      </div>
                    </div>
                    <PayStatusTag status={o.payStatus} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}
