/** Neon palette helpers shared by the UI layer. */
export const hv = (hue: number, s: number, l: number, a = 1) => `hsl(${hue} ${s}% ${l}% / ${a})`;

export const levelAccent = (hue: number) => ({
  solid: hv(hue, 100, 62),
  bright: hv(hue, 100, 74),
  soft: hv(hue, 100, 62, 0.14),
  line: hv(hue, 100, 62, 0.4),
  glow: `0 0 32px ${hv(hue, 100, 60, 0.4)}`,
});

export const formatMs = (ms: number | null) => {
  if (ms === null || ms === undefined) return "—";
  const total = Math.max(0, Math.round(ms / 100) / 10);
  return `${total.toFixed(1)}s`;
};

export const formatDuration = (ms: number) => {
  if (!ms) return "0m";
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
};
