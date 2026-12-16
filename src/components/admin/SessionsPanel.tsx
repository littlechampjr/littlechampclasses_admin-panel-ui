"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Card, DatePicker, Form, Input, InputNumber, Modal, Select, Space, Table } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { adminApi, type AdminSession } from "@/lib/api/adminApi";
import { FIVE_PM, PhaseTag, errorText } from "@/components/admin/shared";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

type FormValues = {
  title: string;
  subject: string;
  startsAt: Dayjs;
  durationMinutes: number;
  teacher?: string;
  meetUrl?: string;
};

/** Classes of one batch: plan them, and open a started one to see its chat, polls and attendance. */
export function SessionsPanel({ batchId }: { batchId: string }) {
  const { token } = useAdminAuth();
  const { modal, message } = App.useApp();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AdminSession | "new" | null>(null);

  const queryKey = ["admin", "sessions", batchId];
  const sessions = useQuery({
    queryKey,
    queryFn: () => adminApi.sessionsList(token!, batchId),
    enabled: Boolean(token),
    refetchInterval: 30_000,
  });
  const refresh = () => void qc.invalidateQueries({ queryKey });

  return (
    <Card
      className="mt-4"
      title="Sessions"
      loading={sessions.isLoading}
      extra={
        <Button type="primary" onClick={() => setEditing("new")}>
          New session
        </Button>
      }
    >
      <Table
        bordered
        rowKey="id"
        dataSource={sessions.data?.sessions ?? []}
        pagination={false}
        scroll={{ x: true }}
        columns={[
          { title: "Title", dataIndex: "title" },
          { title: "Subject", dataIndex: "subject" },
          { title: "Teacher", dataIndex: "teacherName", render: (v: string) => v || "Not assigned" },
          {
            title: "Starts",
            dataIndex: "startsAt",
            render: (v: string, row) => `${dayjs(v).format("ddd D MMM, h:mm A")} · ${row.durationMinutes} min`,
          },
          { title: "Status", dataIndex: "phase", render: (v: AdminSession["phase"]) => <PhaseTag phase={v} /> },
          {
            title: "Meet",
            dataIndex: "meetUrl",
            render: (v: string) =>
              v ? (
                <a href={v} target="_blank" rel="noreferrer">
                  Open
                </a>
              ) : null,
          },
          {
            title: "",
            render: (_, row) => (
              <Space size={0}>
                {row.heldInStudio ? (
                  <Link href={`/live/${row.id}`} className="px-4">
                    Open
                  </Link>
                ) : (
                  <Button type="link" onClick={() => setEditing(row)}>
                    Edit
                  </Button>
                )}
                <Button
                  type="link"
                  danger
                  disabled={row.phase === "live"}
                  onClick={() =>
                    modal.confirm({
                      title: `Delete "${row.title}"?`,
                      content: "Students will no longer see this class.",
                      okText: "Delete",
                      okButtonProps: { danger: true },
                      onOk: () => adminApi.sessionDelete(token!, row.id).then(refresh, (e: unknown) => void message.error(errorText(e))),
                    })
                  }
                >
                  Delete
                </Button>
              </Space>
            ),
          },
        ]}
      />
      {editing ? (
        <SessionModal
          batchId={batchId}
          session={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      ) : null}
    </Card>
  );
}

function SessionModal({
  batchId,
  session,
  onClose,
  onSaved,
}: {
  batchId: string;
  session: AdminSession | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { token } = useAdminAuth();
  const { message } = App.useApp();
  const teachers = useQuery({
    queryKey: ["admin", "teachers", "picker"],
    queryFn: () => adminApi.teachersList(token!, 1, undefined, 100),
    enabled: Boolean(token),
  });
  const save = useMutation<unknown, unknown, FormValues>({
    mutationFn: (v) => {
      const body = {
        title: v.title.trim(),
        subject: v.subject.trim(),
        startsAt: v.startsAt.toISOString(),
        durationMinutes: v.durationMinutes,
        meetUrl: v.meetUrl?.trim() ?? "",
        teacher: v.teacher ?? null,
        // The API fills the name in from the teacher; without one it must not keep the old name.
        ...(v.teacher ? {} : { teacherName: "", teacherImageUrl: "" }),
      };
      return session ? adminApi.sessionPatch(token!, session.id, body) : adminApi.sessionCreate(token!, batchId, body);
    },
    onSuccess: () => {
      message.success(session ? "Class updated" : "Class scheduled");
      onSaved();
    },
    onError: (e) => message.error(errorText(e)),
  });

  return (
    <Modal open title={session ? "Edit session" : "New session"} onCancel={onClose} footer={null}>
      <Form<FormValues>
        layout="vertical"
        initialValues={
          session
            ? { ...session, startsAt: dayjs(session.startsAt), teacher: session.teacher ?? undefined }
            : { durationMinutes: 60 }
        }
        onFinish={(v) => save.mutate(v)}
      >
        <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="subject" label="Subject" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={120} />
        </Form.Item>
        <Form.Item name="startsAt" label="Starts" rules={[{ required: true }]}>
          <DatePicker showTime={{ format: "h:mm A", minuteStep: 5, defaultOpenValue: FIVE_PM }} format="ddd D MMM YYYY, h:mm A" className="w-full" />
        </Form.Item>
        <Form.Item name="durationMinutes" label="Duration (minutes)" rules={[{ required: true }]}>
          <InputNumber min={10} max={240} className="w-full" />
        </Form.Item>
        <Form.Item
          name="teacher"
          label="Teacher"
          extra="Only this teacher can start the class in the studio. Leave empty to let any teacher take it."
        >
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            loading={teachers.isLoading}
            options={(teachers.data?.teachers ?? [])
              .filter((t) => t.isActive || t.id === session?.teacher)
              .map((t) => ({ value: t.id, label: t.phone ? t.name : `${t.name} (no mobile number, cannot sign in)` }))}
          />
        </Form.Item>
        <Form.Item
          name="meetUrl"
          label="Google Meet link (optional)"
          extra="Only for a class held on Meet. Leave empty for a live class inside the app."
          rules={[{ type: "url", message: "Enter a full link starting with https://" }]}
        >
          <Input />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={save.isPending} block>
          {session ? "Save" : "Create"}
        </Button>
      </Form>
    </Modal>
  );
}
