import dayjs, { type Dayjs } from "dayjs";

/**
 * Daily challenges open by calendar day in the school's time zone (the API's SCHEDULE_TZ).
 * Days here are plain "YYYY-MM-DD" strings, so they never shift with the admin's own time zone.
 */
export const SCHEDULE_TZ = "Asia/Kolkata";

const ymdFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: SCHEDULE_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today in the school's time zone, as YYYY-MM-DD. */
export const todayYmd = () => ymdFormat.format(new Date());

/** A YYYY-MM-DD day as a local dayjs at midnight, for date pickers and labels. */
export const ymdToDay = (ymd: string): Dayjs => dayjs(ymd);

export const addDaysYmd = (ymd: string, n: number) => ymdToDay(ymd).add(n, "day").format("YYYY-MM-DD");
