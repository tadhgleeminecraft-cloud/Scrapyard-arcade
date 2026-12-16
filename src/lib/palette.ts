/** RUSTLINE palette shared by 3D, HUD and pages. */
export const INK = "#1b1a2e";
export const PAPER = "#fff6e8";
export const CREAM = "#fbe6c4";
export const TEAL = "#0e9a9a";
export const TEAL_DEEP = "#0a6f74";
export const CORAL = "#f2543d";
export const AMBER = "#f7b32b";
export const VIOLET = "#7b5bd6";
export const MINT = "#3ec98a";
export const SKY = "#3aa8e0";
export const SAND = "#e8b56b";
export const RUST = "#c96a3a";
export const GREEN = "#54c26a";
export const RED = "#e03131";
export const SLATE = "#3c3a56";

export function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** mm:ss from seconds. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/** Coarse duration from seconds, e.g. "42s", "3m 10s". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r === 0 ? `${m}m` : `${m}m ${r}s`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
