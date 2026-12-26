/** Every admin list is paged on the server and answers in this shape. */
export type Paged<T> = { items: T[]; total: number; page: number; limit: number };

export const DEFAULT_PAGE_SIZE = 10;

export type ListParams = { page: number; limit: number; q?: string } & Record<string, string | number | boolean | undefined | null>;

/** `?page=…&limit=…&q=…` plus any filters that are set. Empty strings, null and undefined are left out. */
export function listQuery(params: ListParams): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    q.set(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  return q.toString();
}
