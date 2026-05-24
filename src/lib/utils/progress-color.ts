export function progressBarColor(pct: number): string {
  if (pct >= 70) return "bg-green-500";
  if (pct >= 40) return "bg-amber-500";
  return "bg-red-500";
}

export function progressTextColor(pct: number): string {
  if (pct >= 70) return "text-green-600";
  if (pct >= 40) return "text-amber-600";
  return "text-red-500";
}

export const PRIORITY_BORDER: Record<string, string> = {
  urgent: "border-l-4 border-l-red-500",
  high:   "border-l-4 border-l-amber-500",
  normal: "border-l-4 border-l-blue-400",
  low:    "border-l-4 border-l-slate-300",
};
