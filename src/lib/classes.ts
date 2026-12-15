export type ClassId = "bolt" | "vex" | "bram" | "sable";

export interface HeroClass {
  id: ClassId;
  name: string;
  role: string;
  tagline: string;
  blurb: string;
  color: string;
  deep: string;
  accent: string;
  abilityName: string;
  abilityDesc: string;
  abilityCooldown: number;
  abilityKey: string;
  passiveName: string;
  passiveDesc: string;
  hp: number;
  shield: number;
  speed: number;
  damageMult: number;
  reloadMult: number;
  critChance: number;
  shieldDelay: number;
  shieldRegen: number;
}

export const CLASSES: HeroClass[] = [
  {
    id: "bolt",
    name: "BOLT",
    role: "Field Tinkerer",
    tagline: "Why fight alone when you can build a friend?",
    blurb:
      "A scrapyard engineer in a welding mask. Bolt drops an auto-targeting arc turret that zaps anything that wanders close, and reloads faster than anyone else on the roster.",
    color: "#f6a02c",
    deep: "#a8540c",
    accent: "#27d6e8",
    abilityName: "Arc Turret",
    abilityDesc: "Deploys a shock turret for 10s that auto-fires at nearby enemies.",
    abilityCooldown: 15,
    abilityKey: "SPACE",
    passiveName: "Quickhands",
    passiveDesc: "Reloads 28% faster.",
    hp: 105,
    shield: 60,
    speed: 7.3,
    damageMult: 1,
    reloadMult: 0.72,
    critChance: 0.07,
    shieldDelay: 3.2,
    shieldRegen: 22,
  },
  {
    id: "vex",
    name: "VEX",
    role: "Phase Skirmisher",
    tagline: "Blink first. Ask questions never.",
    blurb:
      "A neon courier with a prototype phase rig. Vex dashes straight through danger, becomes untouchable mid-dash, and charges the next shot for a guaranteed critical hit.",
    color: "#e34bb4",
    deep: "#7c1a63",
    accent: "#2de2e6",
    abilityName: "Phase Dash",
    abilityDesc: "Blinks forward with i-frames. Your next shot is a guaranteed critical hit.",
    abilityCooldown: 5,
    abilityKey: "SPACE",
    passiveName: "Lightfoot",
    passiveDesc: "+15% move speed and double crit chance.",
    hp: 95,
    shield: 70,
    speed: 8.3,
    damageMult: 1,
    reloadMult: 1,
    critChance: 0.14,
    shieldDelay: 3.0,
    shieldRegen: 24,
  },
  {
    id: "bram",
    name: "BRAM",
    role: "Scrap-Breaker",
    tagline: "The best defense is a very large offense.",
    blurb:
      "A furnace-stoked brawler in welded plate. Bram shrugs off half of all incoming damage, hits harder, and heals every time something falls while Rampage is burning.",
    color: "#e2543a",
    deep: "#862117",
    accent: "#ffcf4a",
    abilityName: "Rampage",
    abilityDesc: "For 6s: +50% damage dealt, −50% damage taken, kills restore health.",
    abilityCooldown: 17,
    abilityKey: "SPACE",
    passiveName: "Ironhide",
    passiveDesc: "+45 max health.",
    hp: 150,
    shield: 40,
    speed: 6.9,
    damageMult: 1.05,
    reloadMult: 1.08,
    critChance: 0.07,
    shieldDelay: 3.5,
    shieldRegen: 18,
  },
  {
    id: "sable",
    name: "SABLE",
    role: "Aegis Warden",
    tagline: "Stand still. It's safer that way.",
    blurb:
      "A hooded relic-hunter wrapped in a humming energy mantle. Sable's shield recharges almost instantly, and her Aegis Pulse makes her untouchable while snapping her shield back to full.",
    color: "#7b61ff",
    deep: "#3a2a8f",
    accent: "#4ef2c0",
    abilityName: "Aegis Pulse",
    abilityDesc: "3s of invulnerability, fully restores shield, and heals 25 health.",
    abilityCooldown: 18,
    abilityKey: "SPACE",
    passiveName: "Fast Charge",
    passiveDesc: "Shield recharges 2× sooner and 40% faster.",
    hp: 100,
    shield: 100,
    speed: 7.4,
    damageMult: 1,
    reloadMult: 1,
    critChance: 0.07,
    shieldDelay: 1.4,
    shieldRegen: 32,
  },
];

export const getClass = (id?: string): HeroClass | undefined => CLASSES.find((c) => c.id === id);

export const isClassId = (id?: string): id is ClassId => CLASSES.some((c) => c.id === id);
