"use client";

import { useState } from "react";
import {
  Alert,
  AutoComplete,
  Button,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Segmented,
  Select,
  Space,
  Switch,
  Typography,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import type { FunVideo, FunVideoInput, FunVideoKind } from "@/lib/api/learnApi";
import { BITE_MAX_SEC, KIND_INFO, formatDuration, parseDuration } from "@/lib/funZone";
import { GRADES } from "@/lib/grades";
import { SUBJECT_SUGGESTIONS } from "@/lib/subjects";
import { useAction, useLearnApi } from "./shared";
import { UrlUploadInput } from "./UrlUploadInput";

type Values = {
  kind: FunVideoKind;
  title: string;
  subject?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  duration: string;
  grades?: number[];
  publishAt: Dayjs;
  isActive: boolean;
  sortOrder?: number;
};

const HTTPS = /^https:\/\/\S+$/i;
const httpsRule = { pattern: /^\s*https:\/\/\S+\s*$/i, message: "Use a full https:// link" };

type Meta = { width: number; height: number; seconds: number };

/** Add or edit one Fun Zone video, with a live preview of the clip. */
export function FunVideoForm({
  video,
  kind,
  publishAt,
  onClose,
}: {
  video: FunVideo | null;
  kind: FunVideoKind;
  publishAt?: Dayjs;
  onClose: () => void;
}) {
  const api = useLearnApi();
  const action = useAction(["admin", "fun-videos"]);
  const [form] = Form.useForm<Values>();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [playError, setPlayError] = useState(false);

  const currentKind = Form.useWatch("kind", form) ?? kind;
  const videoUrl = (Form.useWatch("videoUrl", form) ?? "").trim();
  const thumbnailUrl = (Form.useWatch("thumbnailUrl", form) ?? "").trim();
  const durationText = Form.useWatch("duration", form) ?? "";
  const publishValue = Form.useWatch("publishAt", form) as Dayjs | undefined;
  const isActive = Form.useWatch("isActive", form) ?? true;
  const durationSec = parseDuration(durationText);
  const playable = HTTPS.test(videoUrl);
  const info = KIND_INFO[currentKind];

  const initial: Partial<Values> = video
    ? {
        kind: video.kind,
        title: video.title,
        subject: video.subject,
        videoUrl: video.videoUrl,
        thumbnailUrl: video.thumbnailUrl,
        duration: video.durationSec ? formatDuration(video.durationSec) : "",
        grades: video.grades,
        publishAt: dayjs(video.publishAt),
        isActive: video.isActive,
        sortOrder: video.sortOrder,
      }
    : { kind, grades: [], publishAt: publishAt ?? dayjs().second(0), isActive: true, sortOrder: 0, duration: "" };

  function save(v: Values) {
    const body: FunVideoInput = {
      kind: v.kind,
      title: v.title.trim(),
      subject: (v.subject ?? "").trim(),
      videoUrl: v.videoUrl.trim(),
      thumbnailUrl: (v.thumbnailUrl ?? "").trim(),
      durationSec: parseDuration(v.duration) ?? 0,
      grades: v.grades ?? [],
      isActive: v.isActive,
      publishAt: v.publishAt.toISOString(),
      sortOrder: v.sortOrder ?? 0,
    };
    const later = v.publishAt.isAfter(dayjs());
    const done = !v.isActive
      ? "Saved. It stays hidden until you switch it on."
      : later
        ? `Saved. It goes live ${v.publishAt.format("ddd D MMM, h:mm A")}.`
        : "Saved. Kids can watch it now.";
    action.mutate({
      run: () => (video ? api.funVideoUpdate(video.id, body) : api.funVideoCreate(body)).then(onClose),
      done,
    });
  }

  const landscapeBite = currentKind === "bite" && meta && meta.width > meta.height;
  const longBite = currentKind === "bite" && durationSec !== null && durationSec > BITE_MAX_SEC;

  return (
    <Drawer
      open
      size={600}
      title={video ? `Edit ${info.one}` : `Add ${info.one}`}
      onClose={onClose}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={action.isPending} onClick={form.submit}>
            {video ? "Save changes" : "Add video"}
          </Button>
        </div>
      }
    >
      <Form<Values> form={form} layout="vertical" initialValues={initial} onFinish={save}>
        <Form.Item name="kind" label="Where it shows">
          <Segmented
            block
            options={[
              { value: "bite", label: KIND_INFO.bite.label },
              { value: "wonder", label: KIND_INFO.wonder.label },
            ]}
          />
        </Form.Item>
        <Typography.Paragraph type="secondary" className="!-mt-3 text-xs">
          {info.hint}
        </Typography.Paragraph>

        <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true, message: "Give it a title" }]}>
          <Input maxLength={200} showCount placeholder="Why is the sky blue?" />
        </Form.Item>
        <Form.Item name="subject" label="Subject">
          <AutoComplete
            options={SUBJECT_SUGGESTIONS}
            placeholder="Science"
            maxLength={80}
            filterOption={(input, o) => String(o?.value ?? "").toLowerCase().includes(input.toLowerCase())}
          />
        </Form.Item>

        <Form.Item
          name="videoUrl"
          label="Video"
          extra="A direct link to an .mp4 file (not a YouTube page), or upload one."
          rules={[{ required: true, whitespace: true, message: "Add the video link" }, httpsRule]}
        >
          <UrlUploadInput accept="video/*" folder={info.folder} maxMb={500} placeholder="https://…/clip.mp4" />
        </Form.Item>
        {playable ? (
          <div className="mb-6 space-y-2">
            <div
              className={`mx-auto overflow-hidden rounded-lg bg-black ${
                currentKind === "bite" ? "aspect-[9/16] max-h-[420px]" : "aspect-video w-full"
              }`}
            >
              <video
                key={videoUrl}
                src={videoUrl}
                poster={HTTPS.test(thumbnailUrl) ? thumbnailUrl : undefined}
                controls
                playsInline
                preload="metadata"
                className="h-full w-full"
                onLoadedMetadata={(e) => {
                  const el = e.currentTarget;
                  setPlayError(false);
                  const seconds = Number.isFinite(el.duration) ? Math.round(el.duration) : 0;
                  setMeta({ width: el.videoWidth, height: el.videoHeight, seconds });
                  if (seconds && !parseDuration(form.getFieldValue("duration") ?? "")) {
                    form.setFieldValue("duration", formatDuration(seconds));
                    void form.validateFields(["duration"]);
                  }
                }}
                onError={() => {
                  setMeta(null);
                  setPlayError(true);
                }}
              />
            </div>
            {playError ? (
              <Alert
                type="error"
                showIcon
                title="This link doesn't play"
                description="Check that it opens the video file itself and that the file is public."
              />
            ) : null}
            {landscapeBite ? (
              <Alert
                type="warning"
                showIcon
                title="This clip is landscape"
                description="Quick Bites play full screen in portrait (9:16). A vertical clip looks much better."
              />
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-4">
          <Form.Item
            name="duration"
            label="Length (m:ss)"
            extra={meta?.seconds ? `The file is ${formatDuration(meta.seconds)} long.` : "Filled in from the video when it loads."}
            rules={[
              { required: true, message: "Enter how long it is, like 2:30" },
              {
                validator: (_, v: string) =>
                  !v || parseDuration(v) !== null ? Promise.resolve() : Promise.reject(new Error("Use minutes:seconds, like 2:30")),
              },
              {
                warningOnly: true,
                validator: (_, v: string) => {
                  const s = parseDuration(v ?? "");
                  return form.getFieldValue("kind") === "bite" && s !== null && s > BITE_MAX_SEC
                    ? Promise.reject(new Error("Quick Bites work best at 1–3 minutes"))
                    : Promise.resolve();
                },
              },
            ]}
          >
            <Input placeholder="2:30" inputMode="numeric" status={longBite ? "warning" : undefined} />
          </Form.Item>
          <Form.Item name="grades" label="Classes" extra="Leave empty for every class.">
            <Select mode="multiple" allowClear options={GRADES} placeholder="All classes" maxTagCount="responsive" />
          </Form.Item>
        </div>

        <Form.Item
          name="thumbnailUrl"
          label="Cover picture"
          extra="Shown on the card before the video plays. Optional."
          rules={[{ ...httpsRule, pattern: /^\s*$|^\s*https:\/\/\S+\s*$/i }]}
        >
          <UrlUploadInput accept="image/*" folder={`${info.folder}/covers`} maxMb={5} placeholder="https://…/cover.jpg" />
        </Form.Item>
        {HTTPS.test(thumbnailUrl) ? (
          <div
            role="img"
            aria-label="Cover preview"
            className={`-mt-3 mb-6 rounded-md border border-slate-200 bg-slate-100 bg-cover bg-center ${
              currentKind === "bite" ? "h-32 w-[72px]" : "h-[90px] w-40"
            }`}
            style={{ backgroundImage: `url("${thumbnailUrl}")` }}
          />
        ) : null}

        <Form.Item
          name="publishAt"
          label="Goes live"
          extra={
            publishValue && publishValue.isAfter(dayjs())
              ? `Scheduled. Kids see it from ${publishValue.format("ddd D MMM, h:mm A")}.`
              : "Pick a later date and time to schedule it ahead."
          }
          rules={[{ required: true, message: "Choose when it goes live" }]}
        >
          <DatePicker
            showTime={{ format: "h:mm A", minuteStep: 5 }}
            format="ddd D MMM YYYY, h:mm A"
            className="w-full"
            allowClear={false}
            presets={[
              { label: "Now", value: dayjs() },
              { label: "Tomorrow 7 AM", value: dayjs().add(1, "day").startOf("day").hour(7) },
              { label: "Next Monday 7 AM", value: dayjs().add(1, "week").startOf("week").add(1, "day").hour(7) },
            ]}
          />
        </Form.Item>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item name="isActive" label="Show to kids" valuePropName="checked" extra={isActive ? "On" : "Hidden until you switch it on"}>
            <Switch />
          </Form.Item>
          <Form.Item name="sortOrder" label="Order" extra="Lower shows first when two go live at the same time.">
            <InputNumber className="!w-full" step={1} precision={0} />
          </Form.Item>
        </div>
        {video ? (
          <Space className="text-xs text-slate-500">
            <span>{video.views.toLocaleString("en-IN")} views so far</span>
          </Space>
        ) : null}
      </Form>
    </Drawer>
  );
}
