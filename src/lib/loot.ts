export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type WeaponKind = "sidearm" | "repeater" | "scattergun" | "longrifle" | "thumper";
export type ModId = "twin" | "rapid" | "heavy" | "piercing" | "blast" | "overclocked";

export const RARITY_ORDER: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];

export const RARITY_META: Record<Rarity, { label: string; color: string; mult: number }> = {
  common: { label: "Common", color: "#a8a293", mult: 1 },
  uncommon: { label: "Uncommon", color: "#3fc46e", mult: 1.13 },
  rare: { label: "Rare", color: "#3f9bff", mult: 1.3 },
  epic: { label: "Epic", color: "#b065ff", mult: 1.5 },
  legendary: { label: "Legendary", color: "#ff8a1f", mult: 1.78 },
};

export const KIND_META: Record<WeaponKind, { label: string; blurb: string }> = {
  sidearm: { label: "Sidearm", blurb: "Steady all-round pistol" },
  repeater: { label: "Repeater", blurb: "Fast, spray-friendly SMG" },
  scattergun: { label: "Scattergun", blurb: "Close-range pellet burst" },
  longrifle: { label: "Longrifle", blurb: "Slow, heavy single shots" },
  thumper: { label: "Thumper", blurb: "Explosive area damage" },
};

export const MOD_META: Record<ModId, { label: string; desc: string }> = {
  twin: { label: "Twin", desc: "Fires an extra projectile" },
  rapid: { label: "Rapid", desc: "+35% fire rate, −13% damage" },
  heavy: { label: "Heavy", desc: "+40% damage, −18% fire rate" },
  piercing: { label: "Piercing", desc: "Shots pass through 1 extra enemy" },
  blast: { label: "Blast", desc: "Impacts burst for 35% area damage" },
  overclocked: { label: "Overclocked", desc: "+20% damage, +15% fire rate" },
};

export interface Weapon {
  id: number;
  name: string;
  kind: WeaponKind;
  rarity: Rarity;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  pellets: number;
  spread: number;
  aoe: number;
  pierce: number;
  mods: ModId[];
  ammo: number;
  dps: number;
}

interface KindBase {
  damage: [number, number];
  fireRate: [number, number];
  mag: [number, number];
  reload: [number, number];
  pellets: number;
  spread: number;
  aoe: number;
  pierce: number;
}

const KIND_BASE: Record<WeaponKind, KindBase> = {
  sidearm: { damage: [15, 21], fireRate: [3.2, 4.2], mag: [8, 12], reload: [0.9, 1.2], pellets: 1, spread: 0.022, aoe: 0, pierce: 0 },
  repeater: { damage: [7, 10], fireRate: [8.2, 11], mag: [24, 36], reload: [1.2, 1.5], pellets: 1, spread: 0.06, aoe: 0, pierce: 0 },
  scattergun: { damage: [6, 9], fireRate: [1.1, 1.5], mag: [4, 6], reload: [1.4, 1.8], pellets: 6, spread: 0.13, aoe: 0, pierce: 0 },
  longrifle: { damage: [34, 48], fireRate: [1.1, 1.5], mag: [5, 8], reload: [1.5, 1.9], pellets: 1, spread: 0.005, aoe: 0, pierce: 0 },
  thumper: { damage: [48, 66], fireRate: [0.75, 1.0], mag: [2, 3], reload: [2.0, 2.4], pellets: 1, spread: 0.015, aoe: 3.2, pierce: 0 },
};

const BRANDS = [
  "Rustfang",
  "Tinwhistle",
  "Dustdevil",
  "Junkpile",
  "Sundog",
  "Bonecog",
  "Mudlark",
  "Scrapdog",
  "Gritspitter",
  "Rattlebox",
  "Sawtooth",
  "Backfire",
  "Hollowpoint",
  "Tumbleweed",
];

const LEGENDARY_NAMES = [
  "Big Payday",
  "Widow's Whisper",
  "Scrapyard Sermon",
  "Sunburn Special",
  "Last Word",
  "Tin Star",
  "Dust & Thunder",
  "Rust Never Sleeps",
];

let nextWeaponId = 1;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.round(rand(min, max));
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function pickWeighted<T>(entries: [T, number][]): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

export function rarityIndex(rarity: Rarity): number {
  return RARITY_ORDER.indexOf(rarity);
}

export function rarityAtLeast(rarity: Rarity, min: Rarity): Rarity {
  return rarityIndex(rarity) >= rarityIndex(min) ? rarity : min;
}

export function weaponDps(w: Weapon): number {
  return Math.round(w.damage * w.pellets * w.fireRate);
}

function recomputeDps(w: Weapon) {
  w.dps = weaponDps(w);
}

function rollRarity(wave: number, luck: number, minRarity?: Rarity): Rarity {
  const weights: Record<Rarity, number> = {
    common: Math.max(6, 52 - wave * 3.2),
    uncommon: 30,
    rare: 11 + wave * 1.5,
    epic: 3.5 + wave * 1.05 + luck * 25,
    legendary: 0.9 + wave * 0.5 + luck * 18,
  };
  const floor = minRarity ? rarityIndex(minRarity) : 0;
  const entries = RARITY_ORDER.slice(floor).map((r) => [r, weights[r]] as [Rarity, number]);
  return pickWeighted(entries);
}

function rollMods(rarity: Rarity, kind: WeaponKind): ModId[] {
  const countTable: Record<Rarity, [number, number]> = {
    common: [0, 0],
    uncommon: [0, 1],
    rare: [1, 1],
    epic: [1, 2],
    legendary: [2, 2],
  };
  const [min, max] = countTable[rarity];
  const count = randInt(min, max);
  const pool = (Object.keys(MOD_META) as ModId[]).filter((mod) => {
    if (kind === "thumper" && (mod === "piercing" || mod === "blast")) return false;
    return true;
  });
  const chosen: ModId[] = [];
  while (chosen.length < count && pool.length) {
    const idx = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

export function rollWeapon(wave: number, opts: { minRarity?: Rarity; luck?: number } = {}): Weapon {
  const luck = opts.luck ?? 0;
  const rarity = rollRarity(wave, luck, opts.minRarity);
  const kind = pickWeighted<WeaponKind>([
    ["sidearm", 30],
    ["repeater", 25],
    ["scattergun", 18],
    ["longrifle", 16],
    ["thumper", 11],
  ]);
  const base = KIND_BASE[kind];
  const mods = rollMods(rarity, kind);
  const rMeta = RARITY_META[rarity];

  const weapon: Weapon = {
    id: nextWeaponId++,
    name: rarity === "legendary" ? pick(LEGENDARY_NAMES) : `${pick(BRANDS)} ${KIND_META[kind].label}`,
    kind,
    rarity,
    damage: rand(base.damage[0], base.damage[1]) * rMeta.mult,
    fireRate: rand(base.fireRate[0], base.fireRate[1]) * (1 + rarityIndex(rarity) * 0.025),
    magSize: randInt(base.mag[0], base.mag[1]) + Math.floor(rarityIndex(rarity) / 2),
    reloadTime: rand(base.reload[0], base.reload[1]) * (1 - rarityIndex(rarity) * 0.02),
    pellets: base.pellets,
    spread: base.spread,
    aoe: base.aoe,
    pierce: base.pierce,
    mods,
    ammo: 0,
    dps: 0,
  };

  for (const mod of mods) {
    switch (mod) {
      case "twin":
        weapon.pellets += kind === "scattergun" ? 2 : 1;
        break;
      case "rapid":
        weapon.fireRate *= 1.35;
        weapon.damage *= 0.87;
        break;
      case "heavy":
        weapon.damage *= 1.4;
        weapon.fireRate *= 0.82;
        break;
      case "piercing":
        weapon.pierce += 1;
        break;
      case "blast":
        // handled in combat: non-explosive impacts burst for area damage
        break;
      case "overclocked":
        weapon.damage *= 1.2;
        weapon.fireRate *= 1.15;
        break;
    }
  }

  weapon.damage = Math.round(weapon.damage * 10) / 10;
  weapon.ammo = weapon.magSize;
  recomputeDps(weapon);
  return weapon;
}

export function starterWeapon(): Weapon {
  const weapon: Weapon = {
    id: nextWeaponId++,
    name: "Scrapdog Sidearm",
    kind: "sidearm",
    rarity: "common",
    damage: 16,
    fireRate: 3.6,
    magSize: 10,
    reloadTime: 1.0,
    pellets: 1,
    spread: 0.02,
    aoe: 0,
    pierce: 0,
    mods: [],
    ammo: 10,
    dps: 0,
  };
  recomputeDps(weapon);
  return weapon;
}
