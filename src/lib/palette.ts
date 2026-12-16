/** Shared comic palette + small formatters used by both UI and the 3D layer. */
export const INK = "#1b1a2e";
export const PAPER = "#fbf3e2";
export const CREAM = "#f3e6cc";
export const TEAL = "#14b8a6";
export const CORAL = "#f2543d";
export const AMBER = "#f5a524";
export const VIOLET = "#6c5ce7";
export const GREEN = "#2fbf71";
export const BLUE = "#3b9dff";
export const SKY = "#86d7d6";
export const SAND = "#e9c88f";

export function hexA(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** 83 -> "1:23" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function formatDuration(ms: number): string {
  if (!ms) return "0m";
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}
