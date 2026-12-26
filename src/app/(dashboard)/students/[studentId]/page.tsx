"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Form, Input, Modal, Popconfirm, Select, Space, Spin, Statistic, Table, Tag } from "antd";
import dayjs from "dayjs";
import { StudentReportCard } from "@/components/admin/StudentReportCard";
import { BatchSelect, LoadError, PageHeader, useAction, useManageApi } from "@/components/admin/shared";
import { GRADES } from "@/lib/grades";
import type { StudentDetail } from "@/lib/api/manageApi";

export default function StudentPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const api = useManageApi();
  const router = useRouter();
  const action = useAction(["admin", "students"]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const detail = useQuery({ queryKey: ["admin", "students", "detail", studentId], queryFn: () => api.student(studentId) });
  const s = detail.data;
  if (!s) return detail.isError ? <LoadError error={detail.error} /> : <Spin className="!block pt-20" />;
  const { stats } = s;

  return (
    <div className="space-y-4">
      <Link href="/students">← Students</Link>
      <PageHeader title={s.name || "Profile not filled"} hint={`${s.phone}${s.grade ? ` · Class ${s.grade}` : ""}`}>
        <Space>
          <Button onClick={() => setEditing(true)}>Edit</Button>
          <Popconfirm
            title="Delete this student?"
            description="Their profile, attendance, chat, tests and program access are erased. Payment records stay."
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() =>
              action.mutate({
                run: async () => {
                  await api.studentDelete(s.id);
                  router.replace("/students");
                },
                done: "Student deleted",
              })
            }
          >
            <Button danger>Delete</Button>
          </Popconfirm>
        </Space>
      </PageHeader>

      <Card>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Statistic title="Classes attended" value={stats.classesAttended} />
          <Statistic title="Minutes in class" value={stats.minutes} />
          <Statistic title="Polls right" value={`${stats.pollsCorrect}/${stats.pollsAnswered}`} />
          <Statistic
            title="Test accuracy"
            value={stats.testAccuracyPct === null ? "No tests" : `${stats.testAccuracyPct}%`}
          />
        </div>
      </Card>

      <StudentReportCard studentId={s.id} />

      <Card
        title="Programs"
        extra={
          <Space.Compact>
            <BatchSelect value={batchId} onChange={setBatchId} style={{ width: 300 }} />
            <Button
              type="primary"
              disabled={!batchId}
              loading={action.isPending}
              onClick={() =>
                action.mutate({
                  run: () => api.studentAccess(s.id, batchId!, true).then(() => setBatchId(null)),
                  done: "Access given",
                })
              }
            >
              Give access
            </Button>
          </Space.Compact>
        }
      >
        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={s.enrollments}
          locale={{ emptyText: "Not in any program" }}
          columns={[
            { title: "Program", dataIndex: "label" },
            { title: "Since", dataIndex: "since", render: (v: string) => dayjs(v).format("D MMM YYYY") },
            { title: "Added by", dataIndex: "source", render: (v: string) => (v === "admin" ? "Admin" : "Payment") },
            {
              title: "Access",
              dataIndex: "status",
              render: (v: string) => (v === "active" ? <Tag color="green">Active</Tag> : <Tag>Stopped</Tag>),
            },
            {
              title: "",
              render: (_, e) => {
                const active = e.status === "active";
                return e.batchId ? (
                  <Popconfirm
                    title={active ? "Stop access to this program?" : "Give access again?"}
                    onConfirm={() =>
                      action.mutate({
                        run: () => api.studentAccess(s.id, e.batchId, !active),
                        done: active ? "Access stopped" : "Access given",
                      })
                    }
                  >
                    <Button type="link" danger={active}>
                      {active ? "Stop access" : "Give back"}
                    </Button>
                  </Popconfirm>
                ) : null;
              },
            },
          ]}
        />
      </Card>

      <Card title="Payments">
        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={s.payments}
          locale={{ emptyText: "No payments" }}
          columns={[
            { title: "Date", dataIndex: "at", render: (v: string) => dayjs(v).format("D MMM YYYY, h:mm A") },
            { title: "Course", dataIndex: "course" },
            { title: "Amount", dataIndex: "amountRupees", render: (v: number) => `₹${v.toLocaleString("en-IN")}` },
            { title: "Coupon", dataIndex: "coupon", render: (v: string) => v || "–" },
            { title: "Razorpay ID", dataIndex: "paymentId" },
          ]}
        />
      </Card>
      {editing ? <EditStudent student={s} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}

function EditStudent({ student, onClose }: { student: StudentDetail; onClose: () => void }) {
  const api = useManageApi();
  const action = useAction(["admin", "students"]);
  const [form] = Form.useForm<{ name: string; grade: number }>();
  return (
    <Modal open title="Edit student" okText="Save" confirmLoading={action.isPending} onOk={form.submit} onCancel={onClose}>
      <Form
        form={form}
        layout="vertical"
        initialValues={{ name: student.name, grade: student.grade ?? undefined }}
        onFinish={(v) => action.mutate({ run: () => api.studentUpdate(student.id, v).then(onClose), done: "Saved" })}
      >
        <Form.Item name="name" label="Child's name" rules={[{ required: true, whitespace: true, message: "Enter a name" }]}>
          <Input maxLength={120} />
        </Form.Item>
        <Form.Item name="grade" label="Class" rules={[{ required: true, message: "Choose a class" }]}>
          <Select options={GRADES} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
