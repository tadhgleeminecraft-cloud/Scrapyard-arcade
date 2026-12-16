import type { ClassId } from "./classes";
import { AMBER, MINT, SKY, VIOLET } from "./palette";

export type RarityId = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface RarityDef {
  id: RarityId;
  name: string;
  color: string;
  mult: number;
  mods: [number, number];
}

export const RARITY_ORDER: RarityId[] = ["common", "uncommon", "rare", "epic", "legendary"];

export const RARITY: Record<RarityId, RarityDef> = {
  common: { id: "common", name: "Scrap", color: "#b8b3a6", mult: 1, mods: [0, 0] },
  uncommon: { id: "uncommon", name: "Tuned", color: MINT, mult: 1.22, mods: [1, 1] },
  rare: { id: "rare", name: "Hot-Rod", color: SKY, mult: 1.48, mods: [1, 2] },
  epic: { id: "epic", name: "Prototype", color: VIOLET, mult: 1.82, mods: [2, 3] },
  legendary: { id: "legendary", name: "Yard Legend", color: AMBER, mult: 2.5, mods: [3, 4] },
};

export type ArchetypeId = "sidearm" | "repeater" | "scattergun" | "longrifle" | "thumper";

export interface ArchetypeDef {
  id: ArchetypeId;
  name: string;
  blurb: string;
  damage: number;
  pellets: number;
  spread: number;
  fireRate: number;
  mag: number;
  reload: number;
  range: number;
  critMult: number;
  critChance: number;
  pierce: number;
  blastRadius: number;
}

export const ARCHETYPES: Record<ArchetypeId, ArchetypeDef> = {
  sidearm: {
    id: "sidearm",
    name: "Sidearm",
    blurb: "Snappy all-rounder",
    damage: 26,
    pellets: 1,
    spread: 0.014,
    fireRate: 4.6,
    mag: 12,
    reload: 1.0,
    range: 34,
    critMult: 1.6,
    critChance: 0.04,
    pierce: 0,
    blastRadius: 0,
  },
  repeater: {
    id: "repeater",
    name: "Repeater",
    blurb: "Spray and stay moving",
    damage: 11,
    pellets: 1,
    spread: 0.038,
    fireRate: 10.5,
    mag: 36,
    reload: 1.35,
    range: 30,
    critMult: 1.5,
    critChance: 0,
    pierce: 0,
    blastRadius: 0,
  },
  scattergun: {
    id: "scattergun",
    name: "Scattergun",
    blurb: "Shreds up close",
    damage: 9.5,
    pellets: 7,
    spread: 0.16,
    fireRate: 1.65,
    mag: 6,
    reload: 1.45,
    range: 17,
    critMult: 1.35,
    critChance: 0,
    pierce: 0,
    blastRadius: 0,
  },
  longrifle: {
    id: "longrifle",
    name: "Longrifle",
    blurb: "Big crits at range",
    damage: 82,
    pellets: 1,
    spread: 0.004,
    fireRate: 1.15,
    mag: 5,
    reload: 1.55,
    range: 46,
    critMult: 2.2,
    critChance: 0.12,
    pierce: 2,
    blastRadius: 0,
  },
  thumper: {
    id: "thumper",
    name: "Thumper",
    blurb: "Lobbed blast rounds",
    damage: 48,
    pellets: 1,
    spread: 0.022,
    fireRate: 1.9,
    mag: 6,
    reload: 1.55,
    range: 32,
    critMult: 1.3,
    critChance: 0,
    pierce: 0,
    blastRadius: 3.2,
  },
};

export const ARCHETYPE_IDS: ArchetypeId[] = ["sidearm", "repeater", "scattergun", "longrifle", "thumper"];

export type ModId = "twin" | "rapid" | "heavy" | "piercing" | "blast" | "overclocked";

export interface ModDef {
  id: ModId;
  name: string;
  desc: string;
}

export const MOD_IDS: ModId[] = ["twin", "rapid", "heavy", "piercing", "blast", "overclocked"];

export const MODS: Record<ModId, ModDef> = {
  twin: { id: "twin", name: "Twin", desc: "Fires an extra shot, slightly weaker each" },
  rapid: { id: "rapid", name: "Rapid", desc: "+28% fire rate" },
  heavy: { id: "heavy", name: "Heavy", desc: "+36% damage, -12% fire rate" },
  piercing: { id: "piercing", name: "Piercing", desc: "Shots punch through +1 target" },
  blast: { id: "blast", name: "Blast", desc: "Shots explode on impact" },
  overclocked: { id: "overclocked", name: "Overclocked", desc: "+24% damage and +12% fire rate, slower reload" },
};

export interface Weapon {
  id: string;
  archetype: ArchetypeId;
  rarity: RarityId;
  level: number;
  mods: ModId[];
  name: string;
}

export interface WeaponStats {
  damage: number;
  pellets: number;
  spread: number;
  fireRate: number;
  mag: number;
  reload: number;
  range: number;
  critMult: number;
  critChance: number;
  pierce: number;
  blastRadius: number;
  dps: number;
}

const PREFIX: Record<RarityId, string[]> = {
  common: ["Scrap", "Rusty", "Plain", "Yard"],
  uncommon: ["Tuned", "Greased", "Lucky", "Loud"],
  rare: ["Hot-Rod", "Chrome", "Razor", "Turbo"],
  epic: ["Prototype", "Warlord", "Voltaic", "Riptide"],
  legendary: ["Foreman's", "Mythic", "Scrapgod", "Big Bang"],
};

const NOUN: Record<ArchetypeId, string[]> = {
  sidearm: ["Sidearm", "Peashooter", "Hand Cannon", "Slinger"],
  repeater: ["Repeater", "Buzzsaw", "Chatterbox", "Stitcher"],
  scattergun: ["Scattergun", "Boomstick", "Shredder", "Scrap Sprayer"],
  longrifle: ["Longrifle", "Needle", "Skysplitter", "Linecook"],
  thumper: ["Thumper", "Pounder", "Boomtube", "Dustmaker"],
};

export function weaponStats(w: Weapon): WeaponStats {
  const a = ARCHETYPES[w.archetype];
  const rarity = RARITY[w.rarity];
  let damage = a.damage * rarity.mult * (1 + 0.1 * (w.level - 1));
  let pellets = a.pellets;
  let spread = a.spread;
  let fireRate = a.fireRate * (1 + 0.03 * (w.level - 1));
  let mag = a.mag;
  let reload = a.reload;
  let range = a.range;
  let critMult = a.critMult;
  let critChance = a.critChance;
  let pierce = a.pierce;
  let blastRadius = a.blastRadius;

  for (const mod of w.mods) {
    if (mod === "twin") {
      pellets += 1;
      damage *= 0.82;
      spread *= 1.1;
    } else if (mod === "rapid") {
      fireRate *= 1.28;
      damage *= 0.94;
    } else if (mod === "heavy") {
      damage *= 1.36;
      fireRate *= 0.88;
      spread *= 0.85;
    } else if (mod === "piercing") {
      pierce += 1;
    } else if (mod === "blast") {
      blastRadius = Math.max(blastRadius, 0) + 1.7;
      damage *= 0.9;
    } else if (mod === "overclocked") {
      damage *= 1.24;
      fireRate *= 1.12;
      reload *= 1.18;
    }
  }

  const dps = damage * pellets * fireRate;
  return { damage, pellets, spread, fireRate, mag, reload, range, critMult, critChance, pierce, blastRadius, dps };
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}

function rollRarity(wave: number, rng: () => number, minRarity?: RarityId): RarityId {
  const floor = minRarity ? RARITY_ORDER.indexOf(minRarity) : 0;
  const weights = RARITY_ORDER.map((_, i) => {
    const w = [46, 30, 16, 6.5, 1.5][i] * (i === 0 ? Math.max(0.25, 1 - wave * 0.06) : 1 + wave * 0.07 * i);
    return i < floor ? 0 : w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return RARITY_ORDER[i];
  }
  return RARITY_ORDER[floor];
}

function rollMods(count: number, rng: () => number): ModId[] {
  const pool = [...MOD_IDS];
  const out: ModId[] = [];
  while (out.length < count && pool.length > 0) {
    const i = Math.floor(rng() * pool.length);
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

function nameFor(archetype: ArchetypeId, rarity: RarityId, rng: () => number): string {
  return `${pick(PREFIX[rarity], rng)} ${pick(NOUN[archetype], rng)}`;
}

export function rollWeapon(
  wave: number,
  id: string,
  rng: () => number,
  opts?: { archetype?: ArchetypeId; minRarity?: RarityId; rarity?: RarityId },
): Weapon {
  const rarity = opts?.rarity ?? rollRarity(wave, rng, opts?.minRarity);
  const archetype = opts?.archetype ?? pick(ARCHETYPE_IDS, rng);
  const def = RARITY[rarity];
  const [minMods, maxMods] = def.mods;
  const modCount = minMods + Math.floor(rng() * (maxMods - minMods + 1));
  const level = 1 + Math.floor(wave * 0.5) + Math.floor(RARITY_ORDER.indexOf(rarity) * 0.8);
  return {
    id,
    archetype,
    rarity,
    level: Math.max(1, level),
    mods: rollMods(modCount, rng),
    name: nameFor(archetype, rarity, rng),
  };
}

const STARTER: Record<ClassId, ArchetypeId> = {
  bolt: "sidearm",
  vex: "repeater",
  bram: "scattergun",
  sable: "longrifle",
};

export function starterWeapon(classId: ClassId, id: string): Weapon {
  const archetype = STARTER[classId];
  return {
    id,
    archetype,
    rarity: "uncommon",
    level: 1,
    mods: ["rapid"],
    name: `Yard-Tuned ${NOUN[archetype][0]}`,
  };
}

export function backupWeapon(id: string): Weapon {
  return {
    id,
    archetype: "repeater",
    rarity: "common",
    level: 1,
    mods: [],
    name: "Scrap Repeater",
  };
}

/** Short mod list for compact HUD chips. */
export function modChips(mods: ModId[]): string[] {
  return mods.map((m) => MODS[m].name);
}
