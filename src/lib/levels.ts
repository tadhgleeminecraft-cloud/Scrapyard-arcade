import { mulberry32 } from "@/lib/rng";

export type ObstacleKind = "spike" | "double" | "block" | "wide" | "flyer";

/** Per-level synthwave track parameters, rendered live by `@/game/music`. */
export interface MusicSpec {
  title: string;
  bpm: number;
  /** MIDI note of the tonic used by the bass voice. */
  root: number;
  /** Semitone offsets of the scale from the tonic. */
  scale: number[];
  /** Chord roots expressed as scale degrees, one chord per bar. */
  progression: number[];
  arpWave: OscillatorType;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  /** 0..1 — controls hat/arp/syncopation busyness. */
  density: number;
  seed: number;
}

export type Prim =
  | { type: "pyramid"; z: number; hx: number; hz: number; h: number }
  | { type: "box"; z: number; y: number; hx: number; hy: number; hz: number };

export interface Bounds {
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface Obstacle {
  kind: ObstacleKind;
  z: number;
  parts: Prim[];
  bounds: Bounds;
}

export interface Pylon {
  z: number;
  x: number;
  h: number;
}

export interface Level {
  id: string;
  name: string;
  difficulty: string;
  blurb: string;
  speed: number;
  hue: number;
  length: number;
  obstacles: Obstacle[];
  checkpoints: number[];
  pylons: Pylon[];
  music: MusicSpec;
}

const SPIKE_H = 0.96;
const BLOCK_H = 0.94;

const spikePrim = (z: number): Prim => ({ type: "pyramid", z, hx: 0.55, hz: 0.55, h: SPIKE_H });

function makeObstacle(kind: ObstacleKind, z: number): Obstacle {
  switch (kind) {
    case "double":
      return {
        kind,
        z,
        parts: [spikePrim(z - 0.56), spikePrim(z + 0.56)],
        bounds: { minY: 0, maxY: SPIKE_H - 0.02, minZ: z - 0.98, maxZ: z + 0.98 },
      };
    case "block":
      return {
        kind,
        z,
        parts: [{ type: "box", z, y: BLOCK_H / 2, hx: 0.55, hy: BLOCK_H / 2, hz: 0.55 }],
        bounds: { minY: 0, maxY: BLOCK_H - 0.02, minZ: z - 0.5, maxZ: z + 0.5 },
      };
    case "wide":
      return {
        kind,
        z,
        parts: [{ type: "box", z, y: BLOCK_H / 2, hx: 0.55, hy: BLOCK_H / 2, hz: 1 }],
        bounds: { minY: 0, maxY: BLOCK_H - 0.02, minZ: z - 0.95, maxZ: z + 0.95 },
      };
    case "flyer":
      return {
        kind,
        z,
        parts: [{ type: "box", z, y: 2.02, hx: 0.82, hy: 0.62, hz: 0.82 }],
        bounds: { minY: 1.36, maxY: 2.68, minZ: z - 0.72, maxZ: z + 0.72 },
      };
    case "spike":
    default:
      return {
        kind: "spike",
        z,
        parts: [spikePrim(z)],
        bounds: { minY: 0, maxY: SPIKE_H - 0.02, minZ: z - 0.42, maxZ: z + 0.42 },
      };
  }
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];

interface LevelSpec {
  id: string;
  name: string;
  difficulty: string;
  blurb: string;
  speed: number;
  hue: number;
  seed: number;
  count: number;
  kinds: ObstacleKind[];
  music: MusicSpec;
}

const SPECS: LevelSpec[] = [
  {
    id: "neon-dawn",
    name: "Neon Dawn",
    difficulty: "Easy",
    blurb: "First contact with the grid. Learn the rhythm.",
    speed: 11,
    hue: 188,
    seed: 90210,
    count: 15,
    kinds: ["spike", "spike", "block", "double", "flyer"],
    music: {
      title: "Sunrise Circuit",
      bpm: 112,
      root: 33,
      scale: MINOR,
      progression: [0, 5, 2, 6],
      arpWave: "square",
      leadWave: "square",
      bassWave: "sawtooth",
      density: 0.48,
      seed: 4411,
    },
  },
  {
    id: "grid-runner",
    name: "Grid Runner",
    difficulty: "Normal",
    blurb: "Faster pulse, tighter gaps. Stay light.",
    speed: 12.8,
    hue: 268,
    seed: 5127,
    count: 18,
    kinds: ["spike", "double", "block", "wide", "flyer", "spike"],
    music: {
      title: "Violet Transit",
      bpm: 124,
      root: 30,
      scale: DORIAN,
      progression: [0, 3, 5, 6],
      arpWave: "sawtooth",
      leadWave: "square",
      bassWave: "sawtooth",
      density: 0.55,
      seed: 8823,
    },
  },
  {
    id: "vaporlock",
    name: "Vaporlock",
    difficulty: "Hard",
    blurb: "The corridor closes in. Trust your timing.",
    speed: 14.6,
    hue: 316,
    seed: 31337,
    count: 21,
    kinds: ["spike", "double", "wide", "flyer", "block", "double"],
    music: {
      title: "Magenta Vapor",
      bpm: 132,
      root: 37,
      scale: MINOR,
      progression: [0, 5, 6, 4],
      arpWave: "square",
      leadWave: "sawtooth",
      bassWave: "sawtooth",
      density: 0.7,
      seed: 19937,
    },
  },
  {
    id: "hyper-prism",
    name: "Hyper Prism",
    difficulty: "Harder",
    blurb: "Refraction at full tilt. No hesitation.",
    speed: 16.5,
    hue: 162,
    seed: 777001,
    count: 24,
    kinds: ["double", "spike", "wide", "flyer", "double", "block", "flyer"],
    music: {
      title: "Prism Overdrive",
      bpm: 144,
      root: 38,
      scale: PHRYGIAN,
      progression: [0, 1, 5, 6],
      arpWave: "sawtooth",
      leadWave: "sawtooth",
      bassWave: "square",
      density: 0.85,
      seed: 65521,
    },
  },
  {
    id: "singularity",
    name: "Singularity",
    difficulty: "Insane",
    blurb: "The event horizon of the grid. Good luck.",
    speed: 18.6,
    hue: 344,
    seed: 1000003,
    count: 27,
    kinds: ["double", "wide", "flyer", "double", "spike", "wide", "flyer"],
    music: {
      title: "Event Horizon",
      bpm: 156,
      root: 31,
      scale: HARMONIC_MINOR,
      progression: [0, 5, 3, 4],
      arpWave: "square",
      leadWave: "sawtooth",
      bassWave: "sawtooth",
      density: 1,
      seed: 104729,
    },
  },
];

function buildPylons(seed: number, length: number): Pylon[] {
  const rnd = mulberry32(seed + 99);
  const out: Pylon[] = [];
  for (let z = 4; z < length + 60; z += 13) {
    out.push({ z, x: -(9.2 + rnd() * 2.4), h: 5.5 + rnd() * 12 });
    out.push({ z: z + 6.5, x: 9.2 + rnd() * 2.4, h: 5.5 + rnd() * 12 });
  }
  return out;
}

function buildLevel(spec: LevelSpec): Level {
  const rnd = mulberry32(spec.seed);
  const obstacles: Obstacle[] = [];
  const checkpoints: number[] = [0];

  let z = 17;
  const minGap = spec.speed * 0.78 + 3;

  for (let i = 0; i < spec.count; i += 1) {
    const kind = spec.kinds[Math.floor(rnd() * spec.kinds.length)];
    obstacles.push(makeObstacle(kind, z));
    const gap = minGap * (0.92 + rnd() * 0.5);
    checkpoints.push(z + gap * 0.5);
    z += gap;
  }

  const length = z + 12;

  return {
    id: spec.id,
    name: spec.name,
    difficulty: spec.difficulty,
    blurb: spec.blurb,
    speed: spec.speed,
    hue: spec.hue,
    length,
    obstacles,
    checkpoints,
    pylons: buildPylons(spec.seed, length),
    music: spec.music,
  };
}

export const LEVELS: Level[] = SPECS.map(buildLevel);

export const getLevel = (id: string | undefined): Level | undefined =>
  LEVELS.find((l) => l.id === id);
