export const GRADES = [1, 2, 3, 4, 5, 6, 7, 8].map((g) => ({ value: g, label: `Class ${g}` }));

/** "All classes", "Class 3", "Classes 3–5" or "Classes 1, 4, 6". Empty means every class. */
export function classesLabel(grades: number[] | undefined | null): string {
  const g = [...new Set(grades ?? [])].sort((a, b) => a - b);
  if (g.length === 0) return "All classes";
  if (g.length === 1) return `Class ${g[0]}`;
  const runs = g.every((n, i) => i === 0 || n === g[i - 1]! + 1);
  return runs ? `Classes ${g[0]}–${g[g.length - 1]}` : `Classes ${g.join(", ")}`;
}

/** True when two class lists reach at least one class in common (empty reaches all). */
export function classesOverlap(a: number[], b: number[]): boolean {
  return a.length === 0 || b.length === 0 || a.some((g) => b.includes(g));
}
