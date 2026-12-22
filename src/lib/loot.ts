/** Procedural weapon generator: archetypes, rarities and modifiers. */

export type RarityId = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface RarityInfo {
  id: RarityId;
  label: string;
  color: string;
  /** Base stat multiplier. */
  mult: number;
  /** Base drop weight at wave 1. */
  weight: number;
}

export const RARITY: Record<RarityId, RarityInfo> = {
  common: { id: "common", label: "Common", color: "#8f9aab", mult: 1, weight: 46 },
  uncommon: { id: "uncommon", label: "Uncommon", color: "#2fbf71", mult: 1.18, weight: 28 },
  rare: { id: "rare", label: "Rare", color: "#3b9dff", mult: 1.38, weight: 16 },
  epic: { id: "epic", label: "Epic", color: "#8b5cf6", mult: 1.64, weight: 8 },
  legendary: { id: "legendary", label: "Legendary", color: "#f5a524", mult: 1.98, weight: 2.4 },
};

export const RARITY_ORDER: RarityId[] = ["common", "uncommon", "rare", "epic", "legendary"];

export type ElementId = "kinetic" | "incendiary" | "shock" | "cryo" | "corrosive";
export type ElementalId = Exclude<ElementId, "kinetic">;

export interface ElementInfo {
  id: ElementId;
  label: string;
  /** Compact tag shown on weapon cards and drops. */
  short: string;
  color: string;
  desc: string;
}

export const ELEMENTS: Record<ElementId, ElementInfo> = {
  kinetic: {
    id: "kinetic",
    label: "Kinetic",
    short: "KINETIC",
    color: "#b9c3d3",
    desc: "Plain lead. No status effect.",
  },
  incendiary: {
    id: "incendiary",
    label: "Incendiary",
    short: "FIRE",
    color: "#ff7a33",
    desc: "Ignites targets for burning damage over time.",
  },
  shock: {
    id: "shock",
    label: "Voltaic",
    short: "SHOCK",
    color: "#9d8cff",
    desc: "Arcs to nearby enemies and briefly stuns.",
  },
  cryo: {
    id: "cryo",
    label: "Cryo",
    short: "CRYO",
    color: "#7bdcf5",
    desc: "Chills targets: slows them and makes them brittle (+15% damage taken).",
  },
  corrosive: {
    id: "corrosive",
    label: "Corrosive",
    short: "ACID",
    color: "#86e04a",
    desc: "Stacks acid on targets for melting damage over time.",
  },
};

export const ELEMENT_IDS: ElementId[] = ["kinetic", "incendiary", "shock", "cryo", "corrosive"];
export const ELEMENTAL_IDS: ElementalId[] = ["incendiary", "shock", "cryo", "corrosive"];

/** Chance a rolled weapon of each rarity comes out elemental. */
export const ELEMENT_CHANCE: Record<RarityId, number> = {
  common: 0.18,
  uncommon: 0.28,
  rare: 0.45,
  epic: 0.65,
  legendary: 0.9,
};

/** Element-flavoured name prefixes, picked instead of the rarity prefix. */
export const ELEMENT_WORDS: Record<ElementalId, string[]> = {
  incendiary: ["Cinder", "Blaze", "Ember", "Scorch"],
  shock: ["Volt", "Arc", "Spark", "Thunder"],
  cryo: ["Frost", "Rime", "Glacier", "Hail"],
  corrosive: ["Acid", "Slag", "Venom", "Bile"],
};

export type ArchetypeId = "sidearm" | "repeater" | "scattergun" | "longrifle" | "thumper";

export interface Archetype {
  id: ArchetypeId;
  label: string;
  damage: number;
  fireRate: number;
  pellets: number;
  spread: number;
  magSize: number;
  reloadTime: number;
  range: number;
  pierce: number;
  aoe: number;
  critChance: number;
  desc: string;
}

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  sidearm: {
    id: "sidearm",
    label: "Sidearm",
    damage: 15,
    fireRate: 3.6,
    pellets: 1,
    spread: 0.035,
    magSize: 12,
    reloadTime: 1.05,
    range: 26,
    pierce: 0,
    aoe: 0,
    critChance: 0.12,
    desc: "Quick, accurate, always dependable.",
  },
  repeater: {
    id: "repeater",
    label: "Repeater",
    damage: 8,
    fireRate: 8.8,
    pellets: 1,
    spread: 0.075,
    magSize: 36,
    reloadTime: 1.55,
    range: 24,
    pierce: 0,
    aoe: 0,
    critChance: 0.08,
    desc: "A steady hose of lead. Hold the trigger.",
  },
  scattergun: {
    id: "scattergun",
    label: "Scattergun",
    damage: 7,
    fireRate: 1.5,
    pellets: 7,
    spread: 0.24,
    magSize: 6,
    reloadTime: 1.45,
    range: 14,
    pierce: 0,
    aoe: 0,
    critChance: 0.08,
    desc: "Close-range crowd eraser.",
  },
  longrifle: {
    id: "longrifle",
    label: "Longrifle",
    damage: 62,
    fireRate: 1.15,
    pellets: 1,
    spread: 0.008,
    magSize: 4,
    reloadTime: 1.5,
    range: 42,
    pierce: 1,
    aoe: 0,
    critChance: 0.24,
    desc: "One shot, one scrap heap.",
  },
  thumper: {
    id: "thumper",
    label: "Thumper",
    damage: 36,
    fireRate: 1.25,
    pellets: 1,
    spread: 0.03,
    magSize: 4,
    reloadTime: 1.7,
    range: 30,
    pierce: 0,
    aoe: 3.2,
    critChance: 0.06,
    desc: "Lobbed boom with splash damage.",
  },
};

export const ARCHETYPE_IDS = Object.keys(ARCHETYPES) as ArchetypeId[];

export type ModId = "twin" | "rapid" | "heavy" | "piercing" | "blast" | "overclocked";

export interface ModInfo {
  id: ModId;
  label: string;
  short: string;
  desc: string;
}

export const MODS: Record<ModId, ModInfo> = {
  twin: { id: "twin", label: "Twin", short: "TWIN", desc: "+1 projectile per shot" },
  rapid: { id: "rapid", label: "Rapid", short: "RAPID", desc: "+20% fire rate, -8% damage" },
  heavy: { id: "heavy", label: "Heavy", short: "HEAVY", desc: "+28% damage, -14% fire rate" },
  piercing: { id: "piercing", label: "Piercing", short: "PIERCE", desc: "Shots punch through one more target" },
  blast: { id: "blast", label: "Blast", short: "BLAST", desc: "Shots detonate in a small area" },
  overclocked: { id: "overclocked", label: "Overclocked", short: "OVERCLOCK", desc: "+10% crit chance, +8% damage" },
};

export const MOD_IDS = Object.keys(MODS) as ModId[];

export interface Weapon {
  id: string;
  name: string;
  archetype: ArchetypeId;
  rarity: RarityId;
  element: ElementId;
  level: number;
  damage: number;
  fireRate: number;
  pellets: number;
  spread: number;
  magSize: number;
  reloadTime: number;
  range: number;
  pierce: number;
  aoe: number;
  critChance: number;
  mods: ModId[];
  dps: number;
}

export function weaponDps(w: {
  damage: number;
  fireRate: number;
  pellets: number;
  magSize: number;
  reloadTime: number;
}): number {
  const burst = w.damage * w.pellets * w.fireRate;
  const cycle = w.magSize / w.fireRate + w.reloadTime;
  return Math.round(((w.magSize * w.damage * w.pellets) / cycle) * 10) / 10;
}

let weaponSeq = 0;

const PREFIXES: Record<RarityId, string[]> = {
  common: ["Scrap", "Rusty", "Patchwork", "Rattletrap"],
  uncommon: ["Tuned", "Braked", "Salvaged", "Oiled"],
  rare: ["Calibrated", "Overbored", "Hardened", "Jury-Rigged"],
  epic: ["Prototype", "Arc-Welded", "Warlord's", "Radiant"],
  legendary: ["Foreman's Bane", "Mythic", "Sunforge", "Zero-Day"],
};

const BASE_NAMES: Record<ArchetypeId, string[]> = {
  sidearm: ["Rook", "Tick", "Deputy", "Pocket"],
  repeater: ["Chatterbox", "Hailer", "Stitcher", "Buzzsaw"],
  scattergun: ["Bouncer", "Wideboy", "Doorbell", "Pelleter"],
  longrifle: ["Needle", "Lullaby", "Daybreak", "Quiet"],
  thumper: ["Ka-Boom", "Potshot", "Fistful", "Bell Ringer"],
};

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function weightedRarity(level: number, rng: () => number, minRarity?: RarityId): RarityId {
  const minIdx = minRarity ? RARITY_ORDER.indexOf(minRarity) : 0;
  const luck = Math.min(level - 1, 24);
  const boosted = RARITY_ORDER.map((id, idx) => {
    const base = RARITY[id].weight;
    const weight = idx === 0 ? Math.max(base - luck * 1.2, 18) : base * (1 + luck * 0.11 * idx);
    return idx < minIdx ? 0 : weight;
  });
  const total = boosted.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < RARITY_ORDER.length; i++) {
    roll -= boosted[i];
    if (roll <= 0) return RARITY_ORDER[i];
  }
  return RARITY_ORDER[Math.min(minIdx, RARITY_ORDER.length - 1)];
}

export function rollWeapon(
  level: number,
  rng: () => number = Math.random,
  opts: { minRarity?: RarityId; archetype?: ArchetypeId; element?: ElementId | "random" } = {},
): Weapon {
  const rarity = weightedRarity(level, rng, opts.minRarity);
  const info = RARITY[rarity];
  const archetypeId = opts.archetype ?? pick(ARCHETYPE_IDS, rng);
  const base = ARCHETYPES[archetypeId];

  let element: ElementId = "kinetic";
  if (opts.element === "random") {
    element = pick(ELEMENTAL_IDS, rng);
  } else if (opts.element) {
    element = opts.element;
  } else if (rng() < ELEMENT_CHANCE[rarity]) {
    element = pick(ELEMENTAL_IDS, rng);
  }

  const levelScale = 1 + 0.13 * (level - 1);
  const variance = 0.94 + rng() * 0.14;
  const prefix = element === "kinetic" ? pick(PREFIXES[rarity], rng) : pick(ELEMENT_WORDS[element], rng);
  const w: Weapon = {
    id: `w${++weaponSeq}`,
    name: `${prefix} ${pick(BASE_NAMES[archetypeId], rng)}`,
    archetype: archetypeId,
    rarity,
    element,
    level,
    damage: Math.round(base.damage * info.mult * levelScale * variance * 10) / 10,
    fireRate: base.fireRate,
    pellets: base.pellets,
    spread: base.spread,
    magSize: base.magSize,
    reloadTime: base.reloadTime,
    range: base.range,
    pierce: base.pierce,
    aoe: base.aoe,
    critChance: base.critChance,
    mods: [],
    dps: 0,
  };

  const modCount = rarity === "legendary" ? 2 : rarity === "epic" ? 2 : rarity === "rare" ? 1 : rarity === "uncommon" ? (rng() < 0.45 ? 1 : 0) : 0;
  const pool = [...MOD_IDS];
  for (let i = 0; i < modCount; i++) {
    const idx = Math.floor(rng() * pool.length);
    const mod = pool.splice(idx, 1)[0];
    if (!mod) break;
    applyMod(w, mod);
    w.mods.push(mod);
  }

  if (rarity === "epic" || rarity === "legendary") {
    w.magSize = Math.round(w.magSize * 1.15);
  }
  w.damage = Math.round(w.damage * 10) / 10;
  w.fireRate = Math.round(w.fireRate * 100) / 100;
  w.dps = weaponDps(w);
  return w;
}

function applyMod(w: Weapon, mod: ModId): void {
  switch (mod) {
    case "twin":
      w.pellets += 1;
      break;
    case "rapid":
      w.fireRate *= 1.2;
      w.damage *= 0.92;
      break;
    case "heavy":
      w.damage *= 1.28;
      w.fireRate *= 0.86;
      break;
    case "piercing":
      w.pierce += 1;
      break;
    case "blast":
      w.aoe = Math.max(w.aoe, 0) + 1.8;
      break;
    case "overclocked":
      w.critChance += 0.1;
      w.damage *= 1.08;
      break;
  }
}

export function starterWeapon(): Weapon {
  const base = ARCHETYPES.sidearm;
  const w: Weapon = {
    id: `starter-${++weaponSeq}`,
    name: "Scrap Rook",
    archetype: "sidearm",
    rarity: "common",
    element: "kinetic",
    level: 1,
    damage: 16,
    fireRate: 3.8,
    pellets: 1,
    spread: base.spread,
    magSize: 14,
    reloadTime: 1.0,
    range: base.range,
    pierce: 0,
    aoe: 0,
    critChance: 0.12,
    mods: [],
    dps: 0,
  };
  w.dps = weaponDps(w);
  return w;
}

/** A second starting gun so the swap mechanic is usable immediately. */
export function backupWeapon(): Weapon {
  const base = ARCHETYPES.repeater;
  const w: Weapon = {
    id: `backup-${++weaponSeq}`,
    name: "Volt Chatterbox",
    archetype: "repeater",
    rarity: "common",
    element: "shock",
    level: 1,
    damage: 7,
    fireRate: 8.2,
    pellets: 1,
    spread: base.spread,
    magSize: 30,
    reloadTime: 1.55,
    range: base.range,
    pierce: 0,
    aoe: 0,
    critChance: 0.08,
    mods: [],
    dps: 0,
  };
  w.dps = weaponDps(w);
  return w;
}
