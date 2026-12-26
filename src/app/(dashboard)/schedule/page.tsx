"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Select } from "antd";
import { RightOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { adminApi } from "@/lib/api/adminApi";
import { SessionsPanel } from "@/components/admin/SessionsPanel";
import { isPastBatch } from "@/components/admin/courseBits";
import { EmptyState, PageHeader, Panel } from "@/components/admin/shared";
import { useAdminAuth } from "@/providers/AdminAuthProvider";

/** Quick access to one batch's timetable without opening the whole course. */
export default function SchedulePage() {
  const { token } = useAdminAuth();
  const [courseId, setCourseId] = useState<string | undefined>();
  const [batchId, setBatchId] = useState<string | undefined>();

  const courses = useQuery({
    queryKey: ["admin", "courses", "picker"],
    queryFn: () => adminApi.coursesList(token!, { page: 1, limit: 100, sort: "title" }),
    enabled: Boolean(token),
  });
  const batches = useQuery({
    queryKey: ["admin", "batches", courseId, "all"],
    queryFn: () => adminApi.batchesList(token!, courseId!, { page: 1, limit: 100 }),
    enabled: Boolean(token && courseId),
  });
  const faculty = useQuery({
    queryKey: ["admin", "courseTeachers", courseId],
    queryFn: () => adminApi.teachersOnCourse(token!, courseId!),
    enabled: Boolean(token && courseId),
  });
  const links = useMemo(
    () =>
      (faculty.data?.links ?? []).map((l) => ({
        teacherId: l.teacherId,
        subjectLabel: l.subjectLabel,
        teacherName: (l.teacher as { name?: string } | undefined)?.name ?? "",
      })),
    [faculty.data],
  );

  return (
    <div>
      <PageHeader
        title="Batches & schedule"
        crumbs={[{ label: "Academics" }, { label: "Batches & schedule" }]}
        hint="Choose a course and batch to add classes or plan a whole timetable. Children in the batch see these classes in the app and on the website at the set time."
      />
      <Panel
        title={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              showSearch
              placeholder="Choose a course"
              className="!w-80"
              optionFilterProp="label"
              loading={courses.isLoading}
              value={courseId}
              onChange={(v) => {
                setCourseId(v);
                setBatchId(undefined);
              }}
              options={(courses.data?.items ?? []).map((c) => ({ value: c.id, label: `${c.title}${c.bookDemoEnabled ? " · demo" : ""}` }))}
            />
            <Select
              placeholder="Choose a batch"
              className="!w-72"
              disabled={!courseId}
              loading={batches.isLoading}
              value={batchId}
              onChange={setBatchId}
              options={(batches.data?.items ?? []).map((b) => ({
                value: b.id,
                label: `${b.code} · ${dayjs(b.startsAt).format("D MMM")} – ${dayjs(b.endsAt).format("D MMM YYYY")}${isPastBatch(b.endsAt) ? " (past)" : ""}`,
              }))}
            />
          </div>
        }
        extra={
          courseId ? (
            <Link href={`/courses/${courseId}`}>
              <Button>
                Open course <RightOutlined />
              </Button>
            </Link>
          ) : null
        }
        bodyClassName="p-0"
      >
        {courseId && batchId ? (
          <SessionsPanel key={batchId} batchId={batchId} faculty={links} />
        ) : (
          <EmptyState
            title={courseId ? "Choose a batch" : "Choose a course"}
            hint={courseId && batches.data && !batches.data.items.length ? "This course has no batches yet. Create one in the course's Batches tab." : undefined}
          />
        )}
      </Panel>
    </div>
  );
}
