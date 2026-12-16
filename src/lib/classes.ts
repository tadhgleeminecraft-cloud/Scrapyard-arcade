import { AMBER, CORAL, TEAL, VIOLET } from "@/lib/palette";

export type ClassId = "bolt" | "vex" | "bram" | "sable";
export type AbilityId = "turret" | "dash" | "rampage" | "aegis";

export interface HeroClass {
  id: ClassId;
  name: string;
  role: string;
  tagline: string;
  blurb: string;
  /** Primary body color used by models, rings, and UI accents. */
  color: string;
  /** Secondary / trim color. */
  trim: string;
  /** Skin / armor accent color. */
  accent: string;
  maxHp: number;
  maxShield: number;
  shieldRegen: number;
  shieldDelay: number;
  moveSpeed: number;
  ability: {
    id: AbilityId;
    name: string;
    cooldown: number;
    duration: number;
    desc: string;
  };
  passive: { name: string; desc: string };
  stats: { power: number; speed: number; armor: number };
}

export const CLASSES: Record<ClassId, HeroClass> = {
  bolt: {
    id: "bolt",
    name: "BOLT",
    role: "Field Engineer",
    tagline: "Deploy the turret. Hold the line.",
    blurb:
      "A wiry scrapyard mechanic who never fights alone. Bolt drops an auto-targeting arc turret that keeps chewing through scrap while he repositions.",
    color: TEAL,
    trim: "#0c6e66",
    accent: AMBER,
    maxHp: 100,
    maxShield: 55,
    shieldRegen: 16,
    shieldDelay: 4.0,
    moveSpeed: 7.4,
    ability: {
      id: "turret",
      name: "Arc Turret",
      cooldown: 15,
      duration: 12,
      desc: "Deploy a turret for 12s. It auto-fires at the nearest hostile for heavy arc damage.",
    },
    passive: { name: "Quick Hands", desc: "Reloads 15% faster than the rest of the crew." },
    stats: { power: 3, speed: 4, armor: 2 },
  },
  vex: {
    id: "vex",
    name: "VEX",
    role: "Phase Runner",
    tagline: "Blink through danger. Make the next shot hurt.",
    blurb:
      "A coral-hooded cutpurse with a stolen phase rig. Vex dashes through anything unharmed and turns her next few seconds of fire into guaranteed criticals.",
    color: CORAL,
    trim: "#8f2a1b",
    accent: "#ffd166",
    maxHp: 90,
    maxShield: 60,
    shieldRegen: 16,
    shieldDelay: 3.6,
    moveSpeed: 8.1,
    ability: {
      id: "dash",
      name: "Phase Dash",
      cooldown: 4.5,
      duration: 0.18,
      desc: "Dash a short distance, ignoring all damage. For 2.2s after, every shot you fire is a guaranteed critical hit.",
    },
    passive: { name: "Glass Edge", desc: "Critical hits deal 2.1x damage instead of 2x, and she moves fastest of the crew." },
    stats: { power: 4, speed: 5, armor: 1 },
  },
  bram: {
    id: "bram",
    name: "BRAM",
    role: "Breaker",
    tagline: "Get angry. Get even. Get paid.",
    blurb:
      "A walking demolition crew in amber plate. Bram carries extra health and can fly into a Rampage: faster trigger, tougher hide, and constant regeneration.",
    color: AMBER,
    trim: "#8a5410",
    accent: "#2fbf71",
    maxHp: 145,
    maxShield: 45,
    shieldRegen: 14,
    shieldDelay: 4.2,
    moveSpeed: 7.0,
    ability: {
      id: "rampage",
      name: "Rampage",
      cooldown: 19,
      duration: 9,
      desc: "For 9s: +35% fire rate, +15% damage, 35% less damage taken, and regenerate 4 HP per second.",
    },
    passive: { name: "Thick Plate", desc: "Big health pool and 26% slower shield recharge delay." },
    stats: { power: 4, speed: 2, armor: 5 },
  },
  sable: {
    id: "sable",
    name: "SABLE",
    role: "Aegis Warden",
    tagline: "The shield is the weapon.",
    blurb:
      "A violet sentinel with a fast-recharging barrier. Sable can pulse her shield back to full and blast everything nearby off its feet in one move.",
    color: VIOLET,
    trim: "#3b2f9e",
    accent: "#3ee0c0",
    maxHp: 100,
    maxShield: 80,
    shieldRegen: 26,
    shieldDelay: 2.4,
    moveSpeed: 7.3,
    ability: {
      id: "aegis",
      name: "Aegis Pulse",
      cooldown: 13,
      duration: 0,
      desc: "Instantly refill your shield and detonate a shockwave, damaging and knocking back everything within 7m.",
    },
    passive: { name: "Fast Barrier", desc: "Shield starts recharging after only 2.4s and refills much faster." },
    stats: { power: 3, speed: 3, armor: 4 },
  },
};

export const CLASS_LIST: HeroClass[] = [CLASSES.bolt, CLASSES.vex, CLASSES.bram, CLASSES.sable];

export function isClassId(value: string | undefined): value is ClassId {
  return value === "bolt" || value === "vex" || value === "bram" || value === "sable";
}

export function getClass(id: ClassId): HeroClass {
  return CLASSES[id];
}
