"use client";

import { useRef, useState } from "react";
import { App, Button, Input, Progress, Space, Typography } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { UPLOADS_OFF, uploadFile } from "@/lib/api/learnApi";
import { useLearnApi } from "./shared";

type Props = {
  value?: string;
  onChange?: (v: string) => void;
  /** File types the picker offers, e.g. "video/*". */
  accept: string;
  /** Storage folder, e.g. "fun-zone/bites". */
  folder: string;
  maxMb: number;
  placeholder?: string;
  id?: string;
};

/**
 * A link field with an Upload button beside it, for Form.Item.
 * Pasting a link always works; uploading needs file storage set up on the server.
 */
export function UrlUploadInput({ value, onChange, accept, folder, maxMb, placeholder, id }: Props) {
  const api = useLearnApi();
  const { message } = App.useApp();
  const picker = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [off, setOff] = useState(false);

  async function upload(file: File) {
    const kind = accept.split("/")[0];
    if (kind && kind !== "*" && !file.type.startsWith(`${kind}/`)) {
      void message.error(`Choose a ${kind} file`);
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      void message.error(`That file is over ${maxMb} MB. Compress it or paste a link instead.`);
      return;
    }
    setProgress(0);
    try {
      const url = await uploadFile(api, folder, file, setProgress);
      onChange?.(url);
      void message.success("Uploaded");
    } catch (e) {
      const text = e instanceof Error ? e.message : "Upload failed";
      if (text === UPLOADS_OFF) setOff(true);
      void message.error(text);
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="space-y-1">
      <Space.Compact className="w-full">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder ?? "https://…"}
          allowClear
          inputMode="url"
        />
        <Button
          icon={<UploadOutlined />}
          loading={progress !== null}
          disabled={off}
          title={off ? UPLOADS_OFF : undefined}
          onClick={() => picker.current?.click()}
        >
          {progress !== null ? `${progress}%` : "Upload"}
        </Button>
      </Space.Compact>
      <input
        ref={picker}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      {progress !== null ? <Progress percent={progress} size="small" /> : null}
      {off ? (
        <Typography.Text type="secondary" className="block text-xs">
          {UPLOADS_OFF}
        </Typography.Text>
      ) : null}
    </div>
  );
}
