import type { FunVideoKind } from "./api/learnApi";

export const KIND_INFO: Record<FunVideoKind, { label: string; one: string; hint: string; folder: string }> = {
  bite: {
    label: "Quick Bites",
    one: "Quick Bite",
    hint: "1–3 minute vertical clips kids swipe through. Every live clip for their class shows, newest first.",
    folder: "fun-zone/bites",
  },
  wonder: {
    label: "Wonder of the Day",
    one: "Wonder",
    hint: "A short animated explainer. The newest live one is today's Wonder; older ones move to “More wonders”.",
    folder: "fun-zone/wonders",
  },
};

/** Quick Bites are meant to be this short. */
export const BITE_MAX_SEC = 3 * 60;

export const formatDuration = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/** "2:30" → 150. Returns null for anything that isn't m:ss. */
export function parseDuration(text: string): number | null {
  const m = /^\s*(\d{1,3}):([0-5]\d)\s*$/.exec(text);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
