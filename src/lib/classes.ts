import { AMBER, CORAL, TEAL, VIOLET } from "./palette";

export type ClassId = "bolt" | "vex" | "bram" | "sable";

export type AbilityId = "turret" | "dash" | "overdrive" | "aegis";

export interface HeroClass {
  id: ClassId;
  name: string;
  title: string;
  blurb: string;
  color: string;
  accent: string;
  hp: number;
  shield: number;
  moveSpeed: number;
  damageMult: number;
  fireRateMult: number;
  shieldRegen: number;
  shieldDelay: number;
  damageResist: number;
  critChance: number;
  ability: { id: AbilityId; name: string; desc: string; cooldown: number };
  passive: string;
  /** Display-only pentagon-ish stats, 1..5. */
  stats: { power: number; speed: number; defense: number; tech: number };
}

export const CLASS_LIST: HeroClass[] = [
  {
    id: "bolt",
    name: "Bolt",
    title: "Sentry Tinkerer",
    blurb: "Drops a chatty auto-turret and lets it do the loud part of the job.",
    color: TEAL,
    accent: "#5fe0d6",
    hp: 100,
    shield: 60,
    moveSpeed: 7.4,
    damageMult: 1,
    fireRateMult: 1.05,
    shieldRegen: 16,
    shieldDelay: 3.6,
    damageResist: 0,
    critChance: 0.12,
    ability: {
      id: "turret",
      name: "Sentry Pod",
      desc: "Deploys a turret that fires for 8s.",
      cooldown: 12,
    },
    passive: "Sentry Pod cooldown ticks 15% faster.",
    stats: { power: 3, speed: 3, defense: 3, tech: 5 },
  },
  {
    id: "vex",
    name: "Vex",
    title: "Slipstream Duelist",
    blurb: "Blink through danger and line up one guaranteed, very rude crit.",
    color: CORAL,
    accent: "#ff9478",
    hp: 90,
    shield: 70,
    moveSpeed: 8.6,
    damageMult: 1.08,
    fireRateMult: 1.12,
    shieldRegen: 18,
    shieldDelay: 3.2,
    damageResist: 0,
    critChance: 0.2,
    ability: {
      id: "dash",
      name: "Slip Dash",
      desc: "Dash through danger. Your next shot is a crit.",
      cooldown: 6,
    },
    passive: "Slip Dash cooldown ticks 15% faster while moving.",
    stats: { power: 4, speed: 5, defense: 2, tech: 3 },
  },
  {
    id: "bram",
    name: "Bram",
    title: "Yard-Market Bruiser",
    blurb: "Wide, loud and hard to dent. Overdrive turns him into a one-man wrecking crew.",
    color: AMBER,
    accent: "#ffd777",
    hp: 135,
    shield: 40,
    moveSpeed: 7.0,
    damageMult: 1,
    fireRateMult: 0.94,
    shieldRegen: 12,
    shieldDelay: 4.2,
    damageResist: 0.2,
    critChance: 0.1,
    ability: {
      id: "overdrive",
      name: "Overdrive",
      desc: "5s of +50% fire rate, +25% damage and 25% damage resist.",
      cooldown: 16,
    },
    passive: "Takes 20% less damage all the time.",
    stats: { power: 3, speed: 2, defense: 5, tech: 2 },
  },
  {
    id: "sable",
    name: "Sable",
    title: "Aegis Caster",
    blurb: "Slings long-range bolts and resets the fight with a shield shockwave.",
    color: VIOLET,
    accent: "#b9a2ff",
    hp: 85,
    shield: 95,
    moveSpeed: 7.8,
    damageMult: 1.05,
    fireRateMult: 1,
    shieldRegen: 24,
    shieldDelay: 2.8,
    damageResist: 0,
    critChance: 0.16,
    ability: {
      id: "aegis",
      name: "Aegis Pulse",
      desc: "Refill shields, go briefly invulnerable and blast nearby enemies away.",
      cooldown: 14,
    },
    passive: "Shields recharge 20% faster.",
    stats: { power: 4, speed: 3, defense: 4, tech: 4 },
  },
];

export const CLASSES: Record<ClassId, HeroClass> = CLASS_LIST.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<ClassId, HeroClass>,
);

export function isClassId(value: string | undefined): value is ClassId {
  return value === "bolt" || value === "vex" || value === "bram" || value === "sable";
}

export function getClass(id: ClassId): HeroClass {
  return CLASSES[id];
}
