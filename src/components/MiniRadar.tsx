import {
  ARENA_OBSTACLES,
  ARENA_RADIUS,
  type HudSnapshot,
  type Obstacle,
  type RadarBlip,
  type RadarBlipKind,
} from "@/game/world";
import { getClass } from "@/lib/classes";
import { INK } from "@/lib/palette";

const deg = (rad: number) => (rad * 180) / Math.PI;

const RADAR_PAD = ARENA_RADIUS + 5;
const VIEW = RADAR_PAD * 2;
/** Stylistic sizes were authored for the old 38m yard; scale with the radar span. */
const S = RADAR_PAD / 42;
const f = (n: number) => +(n * S).toFixed(2);
const pts = (pairs: [number, number][]) => pairs.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");

const BLIP_FILL: Record<RadarBlipKind, string> = {
  scrapper: "#d93a26",
  gunner: "#6c5ce7",
  brute: "#ff8a3d",
  foreman: "#ff4b6e",
  health: "#2fbf71",
  shield: "#3b9dff",
  weapon: "#f5a524",
};

const ENEMY_R: Record<string, number> = {
  scrapper: 2.1,
  gunner: 2.4,
  brute: 3.0,
  foreman: 3.8,
};

const COVER_RECT: Record<string, [number, number]> = {
  container: [3.9, 1.76],
  wreck: [3.0, 1.7],
  barricade: [2.5, 0.86],
};

const AIM_WEDGE = pts([
  [0, 3],
  [-7.5, 16],
  [7.5, 16],
]);

const PLAYER_ARROW = pts([
  [0, 5.6],
  [-3.4, -4],
  [0, -2.2],
  [3.4, -4],
]);

const isDrop = (kind: RadarBlipKind) => kind === "health" || kind === "shield" || kind === "weapon";

const Diamond = ({ r, fill }: { r: number; fill: string }) => (
  <path
    d={`M 0 ${-r} L ${r} 0 L 0 ${r} L ${-r} 0 Z`}
    fill={fill}
    stroke={INK}
    strokeWidth={f(0.95)}
    strokeLinejoin="round"
  />
);

const CoverMark = ({ o }: { o: Obstacle }) => {
  if (o.kind === "rock") {
    return (
      <circle
        r={o.radius * 0.78}
        fill={INK}
        fillOpacity={0.28}
        stroke={INK}
        strokeOpacity={0.45}
        strokeWidth={f(0.7)}
        transform={`translate(${o.x} ${o.z})`}
      />
    );
  }
  const [w, h] = COVER_RECT[o.kind];
  return (
    <rect
      x={-w / 2}
      y={-h / 2}
      width={w}
      height={h}
      rx={0.55}
      fill={INK}
      fillOpacity={0.32}
      stroke={INK}
      strokeOpacity={0.5}
      strokeWidth={f(0.7)}
      transform={`translate(${o.x} ${o.z}) rotate(${-deg(o.rot)})`}
    />
  );
};

const MiniRadar = ({ hud }: { hud: HudSnapshot }) => {
  const cls = getClass(hud.classId);
  const cache = hud.cache;
  const drops = hud.blips.filter((b) => isDrop(b.kind));
  const enemies = hud.blips.filter((b) => !isDrop(b.kind));
  const { x: px, z: pz, angle } = hud.playerPos;
  const rot = -deg(angle);

  return (
    <div className="pointer-events-none absolute left-2 top-[5.45rem] z-30 flex flex-col items-center gap-1 sm:left-3 sm:top-[6.5rem]">
      <div className="w-[5.2rem] rounded-full ink-border bg-paper p-0.5 ink-shadow-sm sm:w-[7.6rem]">
        <svg
          viewBox={`${-RADAR_PAD} ${-RADAR_PAD} ${VIEW} ${VIEW}`}
          className="block h-auto w-full"
          aria-hidden="true"
        >
          <defs>
            <clipPath id="rustline-radar-clip">
              <circle r={ARENA_RADIUS - f(0.6)} />
            </clipPath>
          </defs>

          <circle r={ARENA_RADIUS} fill="#f3e6cc" stroke={INK} strokeWidth={f(2.4)} />
          <circle
            r={ARENA_RADIUS * (1 / 3)}
            fill="none"
            stroke={INK}
            strokeOpacity={0.2}
            strokeWidth={f(0.7)}
            strokeDasharray={`${f(2)} ${f(2.4)}`}
          />
          <circle
            r={ARENA_RADIUS * (2 / 3)}
            fill="none"
            stroke={INK}
            strokeOpacity={0.2}
            strokeWidth={f(0.7)}
            strokeDasharray={`${f(2)} ${f(2.4)}`}
          />

          {Array.from({ length: 12 }, (_, i) => (
            <line
              key={`tick-${i}`}
              x1={0}
              y1={-(ARENA_RADIUS - f(3.2))}
              x2={0}
              y2={-ARENA_RADIUS}
              stroke={INK}
              strokeOpacity={0.4}
              strokeWidth={f(0.9)}
              transform={`rotate(${i * 30})`}
            />
          ))}

          {ARENA_OBSTACLES.map((o) => (
            <CoverMark key={o.id} o={o} />
          ))}

          {/* Aim wedge */}
          <g clipPath="url(#rustline-radar-clip)">
            <polygon
              points={AIM_WEDGE}
              fill={cls.color}
              fillOpacity={0.18}
              transform={`translate(${px} ${pz}) rotate(${rot})`}
            />
          </g>

          {cache && (
            <g transform={`translate(${cache.x} ${cache.z})`}>
              <circle r={f(3.4)} fill="none" stroke="#f5a524" strokeWidth={f(1.4)}>
                <animate
                  attributeName="r"
                  values={`${f(3.4)};${f(9.5)};${f(9.5)}`}
                  dur="1.5s"
                  repeatCount="indefinite"
                />
                <animate attributeName="opacity" values="0.85;0;0" dur="1.5s" repeatCount="indefinite" />
              </circle>
              <Diamond r={f(3.6)} fill="#f5a524" />
            </g>
          )}

          {drops.map((b, i) => (
            <g key={`d-${i}`} transform={`translate(${b.x} ${b.z})`}>
              <Diamond r={f(b.kind === "weapon" ? 2.9 : 2.3)} fill={BLIP_FILL[b.kind]} />
            </g>
          ))}

          {enemies.map((b: RadarBlip, i) => (
            <circle
              key={`e-${i}`}
              cx={b.x}
              cy={b.z}
              r={f(ENEMY_R[b.kind] ?? 2.2)}
              fill={BLIP_FILL[b.kind]}
              stroke={INK}
              strokeWidth={f(0.95)}
            />
          ))}

          <g transform={`translate(${px} ${pz}) rotate(${rot})`}>
            <polygon
              points={PLAYER_ARROW}
              fill={cls.color}
              stroke={INK}
              strokeWidth={f(1.1)}
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      {cache && (
        <span className="rounded-full ink-border bg-amber px-2 py-0.5 font-display text-[9px] font-bold uppercase leading-none tracking-[0.12em] text-ink ink-shadow-sm">
          Cache {Math.ceil(cache.time)}s
        </span>
      )}
    </div>
  );
};

export default MiniRadar;
