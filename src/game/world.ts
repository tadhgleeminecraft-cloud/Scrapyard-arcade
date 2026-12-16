/**
 * RUSTLINE simulation. Pure logic on the arena plane (x, z), fixed 60Hz steps.
 * No rendering or React in here — the renderer, HUD and audio read from this.
 */
import { getClass, type ClassId } from "@/lib/classes";
import {
  backupWeapon,
  rollWeapon,
  starterWeapon,
  type ArchetypeId,
  type ModId,
  type RarityId,
  type Weapon,
} from "@/lib/loot";

export const ARENA_RADIUS = 38;
export const PLAYER_RADIUS = 0.55;
export const STEP = 1 / 60;
export const BOSS_EVERY = 5;
export const BOSS_NAME = "FOREMAN";
export const CACHE_TIME = 26;

export type EnemyKind = "scrapper" | "gunner" | "brute" | "foreman";
export type DropKind = "health" | "shield" | "weapon";
export type Tone = "info" | "good" | "bad" | "boss";
export type WaveState = "prep" | "combat";
export type ObstacleKind = "wreck" | "container" | "rock" | "barricade";

export interface Obstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  z: number;
  radius: number;
  rot: number;
}

/** Solid cover scattered across the yard. Shared by the sim, the renderer and the radar. */
export const ARENA_OBSTACLES: Obstacle[] = [
  { id: "barricade-a", kind: "barricade", x: -8.5, z: 8.0, radius: 1.4, rot: 0.55 },
  { id: "barricade-b", kind: "barricade", x: 9.0, z: 5.0, radius: 1.4, rot: -0.65 },
  { id: "barricade-c", kind: "barricade", x: 0.0, z: -15.5, radius: 1.4, rot: 1.57 },
  { id: "barricade-d", kind: "barricade", x: 17.0, z: -3.0, radius: 1.4, rot: 0.15 },
  { id: "wreck-a", kind: "wreck", x: -14.0, z: -9.5, radius: 1.8, rot: 0.8 },
  { id: "wreck-b", kind: "wreck", x: 15.5, z: 11.0, radius: 1.8, rot: 2.3 },
  { id: "wreck-c", kind: "wreck", x: -7.0, z: 22.5, radius: 1.8, rot: 4.0 },
  { id: "wreck-d", kind: "wreck", x: 22.0, z: -16.5, radius: 1.8, rot: 5.2 },
  { id: "container-a", kind: "container", x: 11.5, z: -15.5, radius: 2.3, rot: 0.42 },
  { id: "container-b", kind: "container", x: -20.5, z: 9.0, radius: 2.3, rot: -0.55 },
  { id: "container-c", kind: "container", x: 16.0, z: 24.0, radius: 2.3, rot: 1.1 },
  { id: "rock-a", kind: "rock", x: -24.0, z: -16.5, radius: 2.1, rot: 0.3 },
  { id: "rock-b", kind: "rock", x: 25.0, z: -5.5, radius: 2.1, rot: 1.7 },
  { id: "rock-c", kind: "rock", x: -2.5, z: 27.0, radius: 2.0, rot: 2.5 },
  { id: "rock-d", kind: "rock", x: -4.5, z: -25.0, radius: 2.0, rot: 0.9 },
  { id: "rock-e", kind: "rock", x: -27.0, z: 13.0, radius: 2.0, rot: 1.3 },
];

export type RadarBlipKind = EnemyKind | DropKind;

export interface RadarBlip {
  x: number;
  z: number;
  kind: RadarBlipKind;
}

export interface ScrapCache {
  x: number;
  z: number;
  time: number;
  maxTime: number;
}

function pushOutOfObstacles(x: number, z: number, radius: number): { x: number; z: number } {
  for (let pass = 0; pass < 2; pass++) {
    for (const o of ARENA_OBSTACLES) {
      const dx = x - o.x;
      const dz = z - o.z;
      const min = o.radius + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.0001;
      x = o.x + (dx / d) * min;
      z = o.z + (dz / d) * min;
    }
  }
  return { x, z };
}

function isObstacleFree(x: number, z: number, pad: number): boolean {
  for (const o of ARENA_OBSTACLES) {
    const dx = x - o.x;
    const dz = z - o.z;
    const min = o.radius + pad;
    if (dx * dx + dz * dz < min * min) return false;
  }
  return true;
}

function segmentBlocked(x1: number, z1: number, x2: number, z2: number): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return false;
  for (const o of ARENA_OBSTACLES) {
    const t = clamp(((o.x - x1) * dx + (o.z - z1) * dz) / len2, 0, 1);
    const cx = x1 + dx * t - o.x;
    const cz = z1 + dz * t - o.z;
    if (cx * cx + cz * cz < o.radius * o.radius) return true;
  }
  return false;
}

export interface Banner {
  id: number;
  title: string;
  sub: string;
  tone: Tone;
}

export interface Telegraph {
  timer: number;
  duration: number;
  radius: number;
  x: number;
  z: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  kx: number;
  kz: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  damage: number;
  xp: number;
  score: number;
  angle: number;
  spawnTimer: number;
  spawnMax: number;
  attackTimer: number;
  fireTimer: number;
  strafe: number;
  strafeTimer: number;
  hitFlash: number;
  lunge: number;
  telegraph: Telegraph | null;
  patternTimer: number;
  patternIndex: number;
  enraged: boolean;
  dead: boolean;
}

export interface EnemyShot {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  kind: EnemyKind;
  dead?: boolean;
}

export interface Drop {
  id: number;
  kind: DropKind;
  x: number;
  z: number;
  age: number;
  life: number;
  maxLife: number;
  taken: boolean;
  weapon?: Weapon;
}

export interface Turret {
  x: number;
  z: number;
  angle: number;
  time: number;
  maxTime: number;
  fireTimer: number;
  recoil: number;
}

export interface PlayerState {
  classId: ClassId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  knockX: number;
  knockZ: number;
  angle: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldDelay: number;
  level: number;
  xp: number;
  xpNext: number;
  damageMult: number;
  weapons: [Weapon, Weapon];
  slot: number;
  ammo: [number, number];
  reloadSlot: number;
  reloadTimer: number;
  reloadDuration: number;
  fireTimer: number;
  abilityCooldown: number;
  abilityTimer: number;
  dashTimer: number;
  dashX: number;
  dashZ: number;
  invuln: number;
  guaranteedCrit: number;
  rampageTimer: number;
  alive: boolean;
  hitFlash: number;
  walkPhase: number;
  moving: boolean;
}

export interface InputState {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  firing: boolean;
  autoAim: boolean;
}

export type GameEvent =
  | {
      type: "shot";
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      crit: boolean;
      rarity: RarityId;
      archetype: ArchetypeId;
      turret?: boolean;
    }
  | { type: "explosion"; x: number; z: number; radius: number; color: string }
  | { type: "hit"; x: number; z: number; crit: boolean; damage: number; kind: EnemyKind }
  | { type: "kill"; x: number; z: number; kind: EnemyKind; boss: boolean }
  | { type: "hurt"; amount: number; shield: boolean; x: number; z: number }
  | { type: "shieldBreak"; x: number; z: number }
  | { type: "pickup"; kind: DropKind; x: number; z: number; rarity?: RarityId }
  | { type: "ability"; classId: ClassId; x: number; z: number }
  | { type: "enemyShot"; x: number; z: number; kind: EnemyKind }
  | { type: "slam"; x: number; z: number; radius: number }
  | { type: "spawn"; x: number; z: number; kind: EnemyKind }
  | { type: "wave"; wave: number; boss: boolean }
  | { type: "waveClear"; wave: number }
  | { type: "levelUp"; level: number; x: number; z: number }
  | { type: "death"; x: number; z: number }
  | { type: "swap"; slot: number }
  | { type: "reload"; slot: number }
  | { type: "reloaded"; slot: number }
  | { type: "empty" }
  | { type: "bossEnrage"; x: number; z: number }
  | { type: "cacheSpawn"; x: number; z: number }
  | { type: "cache"; x: number; z: number; bonus: number }
  | { type: "impact"; x: number; z: number };

export interface HudWeapon {
  name: string;
  rarity: RarityId;
  archetype: ArchetypeId;
  dps: number;
  mods: ModId[];
  level: number;
  ammo: number;
  magSize: number;
  reloading: boolean;
  reloadProgress: number;
}

export interface HudDrop {
  name: string;
  rarity: RarityId;
  archetype: ArchetypeId;
  dps: number;
  mods: ModId[];
  level: number;
  compareDps: number;
  better: boolean;
}

export interface HudAbility {
  name: string;
  cooldown: number;
  cooldownMax: number;
  active: boolean;
  timer: number;
  duration: number;
}

export interface HudSnapshot {
  classId: ClassId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  xp: number;
  xpNext: number;
  wave: number;
  waveState: WaveState;
  intermission: number;
  enemiesLeft: number;
  boss: { name: string; hp: number; maxHp: number; enraged: boolean } | null;
  weapons: [HudWeapon, HudWeapon];
  slot: number;
  ability: HudAbility;
  guaranteedCrit: boolean;
  rampageTimer: number;
  turretTime: number;
  banner: Banner | null;
  nearDrop: HudDrop | null;
  score: number;
  kills: number;
  time: number;
  alive: boolean;
  playerPos: { x: number; z: number; angle: number };
  blips: RadarBlip[];
  cache: ScrapCache | null;
}

const ENEMY_STATS: Record<EnemyKind, { hp: number; speed: number; radius: number; damage: number; xp: number; score: number }> = {
  scrapper: { hp: 34, speed: 5.2, radius: 0.62, damage: 9, xp: 8, score: 45 },
  gunner: { hp: 48, speed: 3.5, radius: 0.72, damage: 8, xp: 13, score: 80 },
  brute: { hp: 155, speed: 2.5, radius: 1.15, damage: 20, xp: 28, score: 180 },
  foreman: { hp: 780, speed: 2.4, radius: 1.8, damage: 24, xp: 180, score: 1500 },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class Game {
  readonly classId: ClassId;
  player!: PlayerState;
  enemies: Enemy[] = [];
  shots: EnemyShot[] = [];
  drops: Drop[] = [];
  turret: Turret | null = null;
  events: GameEvent[] = [];
  input: InputState = { moveX: 0, moveZ: 0, aimX: 0, aimZ: 8, firing: false, autoAim: false };
  wave = 0;
  waveState: WaveState = "prep";
  intermission = 1.0;
  time = 0;
  kills = 0;
  score = 0;
  banner: Banner | null = null;
  bannerTimer = 0;
  private spawnQueue: { kind: EnemyKind; delay: number }[] = [];
  private nextId = 1;
  private bannerSeq = 1;
  private rng: () => number;

  constructor(classId: ClassId, rng: () => number = Math.random) {
    this.classId = classId;
    this.rng = rng;
    this.reset();
  }

  reset(): void {
    const cls = getClass(this.classId);
    const main = starterWeapon();
    const backup = backupWeapon();
    this.enemies = [];
    this.shots = [];
    this.drops = [];
    this.turret = null;
    this.events = [];
    this.wave = 0;
    this.waveState = "prep";
    this.intermission = 1.1;
    this.time = 0;
    this.kills = 0;
    this.score = 0;
    this.banner = null;
    this.bannerTimer = 0;
    this.spawnQueue = [];
    this.nextId = 1;
    this.player = {
      classId: this.classId,
      x: 0,
      z: 2,
      vx: 0,
      vz: 0,
      knockX: 0,
      knockZ: 0,
      angle: Math.PI,
      hp: cls.maxHp,
      maxHp: cls.maxHp,
      shield: cls.maxShield,
      maxShield: cls.maxShield,
      shieldDelay: 0,
      level: 1,
      xp: 0,
      xpNext: 55,
      damageMult: 1,
      weapons: [main, backup],
      slot: 0,
      ammo: [main.magSize, backup.magSize],
      reloadSlot: -1,
      reloadTimer: 0,
      reloadDuration: 1,
      fireTimer: 0,
      abilityCooldown: 0,
      abilityTimer: 0,
      dashTimer: 0,
      dashX: 0,
      dashZ: 0,
      invuln: 0,
      guaranteedCrit: 0,
      rampageTimer: 0,
      alive: true,
      hitFlash: 0,
      walkPhase: 0,
      moving: false,
    };
    this.input.firing = false;
  }

  setInput(next: Partial<InputState>): void {
    Object.assign(this.input, next);
  }

  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  step(dt: number): void {
    if (!this.player.alive) return;
    this.time += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }

    this.updatePlayer(dt);
    this.updateTurret(dt);
    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updateDrops(dt);
    if (this.player.alive) this.updateWaves(dt);

    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  // ---------------------------------------------------------------- player

  private updatePlayer(dt: number): void {
    const p = this.player;
    const cls = getClass(this.classId);

    if (p.abilityCooldown > 0) p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
    if (p.abilityTimer > 0) p.abilityTimer = Math.max(0, p.abilityTimer - dt);
    if (p.guaranteedCrit > 0) p.guaranteedCrit = Math.max(0, p.guaranteedCrit - dt);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.fireTimer > 0) p.fireTimer = Math.max(0, p.fireTimer - dt);
    if (p.rampageTimer > 0) {
      p.rampageTimer = Math.max(0, p.rampageTimer - dt);
      p.hp = Math.min(p.maxHp, p.hp + 4 * dt);
    }

    if (p.shieldDelay > 0) p.shieldDelay = Math.max(0, p.shieldDelay - dt);
    else if (p.shield < p.maxShield) p.shield = Math.min(p.maxShield, p.shield + cls.shieldRegen * dt);

    if (p.reloadSlot >= 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        const slot = p.reloadSlot;
        p.ammo[slot] = p.weapons[slot].magSize;
        p.reloadSlot = -1;
        p.reloadTimer = 0;
        this.events.push({ type: "reloaded", slot });
      }
    }

    // Aim
    if (this.input.autoAim) {
      const target = this.nearestEnemy(p.x, p.z, 40);
      if (target) {
        this.input.aimX = target.x;
        this.input.aimZ = target.z;
      } else {
        this.input.aimX = p.x + Math.sin(p.angle) * 8;
        this.input.aimZ = p.z + Math.cos(p.angle) * 8;
      }
    }
    const adx = this.input.aimX - p.x;
    const adz = this.input.aimZ - p.z;
    if (Number.isFinite(adx) && Number.isFinite(adz) && Math.hypot(adx, adz) > 0.05) {
      p.angle = Math.atan2(adx, adz);
    }

    // Movement
    let mx = this.input.moveX;
    let mz = this.input.moveZ;
    const mlen = Math.hypot(mx, mz);
    if (mlen > 1) {
      mx /= mlen;
      mz /= mlen;
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.x += p.dashX * 27 * dt;
      p.z += p.dashZ * 27 * dt;
      p.vx = p.dashX * 27;
      p.vz = p.dashZ * 27;
      p.moving = true;
      p.walkPhase += 20 * dt;
      if (p.dashTimer === 0) {
        p.vx *= 0.35;
        p.vz *= 0.35;
      }
    } else {
      const k = 1 - Math.exp(-14 * dt);
      p.vx += (mx * cls.moveSpeed - p.vx) * k;
      p.vz += (mz * cls.moveSpeed - p.vz) * k;
      p.x += (p.vx + p.knockX) * dt;
      p.z += (p.vz + p.knockZ) * dt;
      const sp = Math.hypot(p.vx, p.vz);
      p.moving = sp > 0.6;
      if (p.moving) p.walkPhase += sp * dt * 1.35;
    }
    p.knockX *= Math.exp(-8 * dt);
    p.knockZ *= Math.exp(-8 * dt);

    const d = Math.hypot(p.x, p.z);
    const maxR = ARENA_RADIUS - PLAYER_RADIUS;
    if (d > maxR) {
      p.x *= maxR / d;
      p.z *= maxR / d;
    }

    if (this.input.firing) this.tryFire();
  }

  private startReload(): void {
    const p = this.player;
    if (p.reloadSlot >= 0) return;
    const slot = p.slot;
    const w = p.weapons[slot];
    if (p.ammo[slot] >= w.magSize) return;
    p.reloadSlot = slot;
    p.reloadDuration = w.reloadTime * (this.classId === "bolt" ? 0.85 : 1);
    p.reloadTimer = p.reloadDuration;
    this.events.push({ type: "reload", slot });
  }

  reload(): void {
    if (this.player.alive) this.startReload();
  }

  private tryFire(): void {
    const p = this.player;
    if (!p.alive || p.fireTimer > 0) return;
    if (p.reloadSlot >= 0) return;
    const slot = p.slot;
    const w = p.weapons[slot];
    if (p.ammo[slot] <= 0) {
      this.events.push({ type: "empty" });
      this.startReload();
      return;
    }

    p.ammo[slot] -= 1;
    const rampage = p.rampageTimer > 0;
    const fireRate = w.fireRate * (rampage ? 1.35 : 1);
    p.fireTimer = 1 / fireRate;

    const guaranteed = p.guaranteedCrit > 0;
    const critMult = this.classId === "vex" ? 2.1 : 2;
    const dirX = Math.sin(p.angle);
    const dirZ = Math.cos(p.angle);
    const muzzleX = p.x + dirX * 0.95;
    const muzzleZ = p.z + dirZ * 0.95;
    const baseDmg = w.damage * p.damageMult * (rampage ? 1.15 : 1);
    let firstCrit = false;

    for (let i = 0; i < w.pellets; i++) {
      const spread = w.pellets > 1 ? (this.rng() - 0.5) * 2 * w.spread : (this.rng() + this.rng() - 1) * w.spread;
      const a = p.angle + spread;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const rayWall = this.rayToWall(p.x, p.z, dx, dz);
      const range = Math.min(w.range, rayWall);

      const hits: { enemy: Enemy; t: number }[] = [];
      for (const e of this.enemies) {
        if (e.dead || e.spawnTimer > 0) continue;
        const rx = e.x - p.x;
        const rz = e.z - p.z;
        const t = rx * dx + rz * dz;
        if (t < -e.radius || t > range + e.radius) continue;
        const tc = clamp(t, 0, range);
        const cx = rx - dx * tc;
        const cz = rz - dz * tc;
        const perp = Math.hypot(cx, cz);
        if (perp > e.radius + 0.18) continue;
        const entry = Math.max(0, t - Math.sqrt(Math.max(0, e.radius * e.radius - perp * perp)));
        hits.push({ enemy: e, t: entry });
      }
      hits.sort((a2, b2) => a2.t - b2.t);
      const maxHits = 1 + w.pierce;
      const chosen = hits.slice(0, maxHits);

      let endT = range;
      if (hits.length > 0) endT = Math.min(range, hits[0].t + 0.35);
      let impactX = p.x + dx * endT;
      let impactZ = p.z + dz * endT;

      for (let h = 0; h < chosen.length; h++) {
        const { enemy, t } = chosen[h];
        const crit = guaranteed || this.rng() < w.critChance;
        if (h === 0) firstCrit = crit;
        const dmg = baseDmg * (crit ? critMult : 1);
        this.damageEnemy(enemy, dmg, crit, dx, dz, 0.55);
        if (h === chosen.length - 1) {
          impactX = p.x + dx * Math.min(range, t);
          impactZ = p.z + dz * Math.min(range, t);
        }
      }

      this.events.push({
        type: "shot",
        fromX: muzzleX,
        fromZ: muzzleZ,
        toX: impactX,
        toZ: impactZ,
        crit: firstCrit,
        rarity: w.rarity,
        archetype: w.archetype,
      });
      firstCrit = false;

      if (w.aoe > 0) {
        const bx = p.x + dx * endT;
        const bz = p.z + dz * endT;
        const blastDmg = baseDmg * 0.65;
        for (const e of this.enemies) {
          if (e.dead || e.spawnTimer > 0) continue;
          if (chosen.some((c) => c.enemy === e)) continue;
          const dd = Math.hypot(e.x - bx, e.z - bz);
          if (dd <= w.aoe + e.radius) {
            this.damageEnemy(e, blastDmg, false, (e.x - bx) / (dd || 1), (e.z - bz) / (dd || 1), 0.8);
          }
        }
        this.events.push({ type: "explosion", x: bx, z: bz, radius: w.aoe, color: "#f5a524" });
      }
    }

    if (p.ammo[slot] <= 0) this.startReload();
  }

  private rayToWall(ox: number, oz: number, dx: number, dz: number): number {
    const b = ox * dx + oz * dz;
    const c = ox * ox + oz * oz - ARENA_RADIUS * ARENA_RADIUS;
    const disc = b * b - c;
    if (disc < 0) return 0;
    return Math.max(0, -b + Math.sqrt(disc));
  }

  private damageEnemy(e: Enemy, amount: number, crit: boolean, dirX: number, dirZ: number, knock: number): void {
    if (e.dead) return;
    e.hp -= amount;
    e.hitFlash = 0.16;
    e.kx += dirX * knock * (e.kind === "brute" ? 5 : e.kind === "foreman" ? 0 : 11);
    e.kz += dirZ * knock * (e.kind === "brute" ? 5 : e.kind === "foreman" ? 0 : 11);
    this.events.push({ type: "hit", x: e.x, z: e.z, crit, damage: amount, kind: e.kind });
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    if (e.dead) return;
    e.dead = true;
    this.kills += 1;
    this.score += Math.round(e.score * (1 + (this.wave - 1) * 0.08));
    this.addXp(Math.round(e.xp * (1 + this.wave * 0.05)));
    this.events.push({ type: "kill", x: e.x, z: e.z, kind: e.kind, boss: e.kind === "foreman" });
    this.rollDrops(e);
    if (e.kind === "foreman") {
      const bonus = 300 * this.wave;
      this.score += bonus;
      this.showBanner("FOREMAN DOWN", `+${bonus} scrap points`, "good", 2.6);
    }
  }

  private addXp(amount: number): void {
    const p = this.player;
    p.xp += amount;
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level += 1;
      p.xpNext = Math.round(p.xpNext * 1.32 + 14);
      p.damageMult += 0.07;
      p.maxHp += 6;
      p.hp = Math.min(p.maxHp, p.hp + 14);
      p.shield = Math.min(p.maxShield, p.shield + 20);
      this.events.push({ type: "levelUp", level: p.level, x: p.x, z: p.z });
    }
  }

  private hurtPlayer(amount: number, fromX: number, fromZ: number, knock = 8): void {
    const p = this.player;
    if (!p.alive || p.invuln > 0 || amount <= 0) return;
    const cls = getClass(this.classId);
    let dmg = amount * (p.rampageTimer > 0 ? 0.65 : 1);
    p.shieldDelay = cls.shieldDelay;
    p.hitFlash = 0.24;
    p.invuln = Math.max(p.invuln, 0.3);

    const hadShield = p.shield > 0;
    let shieldOnly = false;
    if (hadShield) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      dmg -= absorbed;
      if (p.shield <= 0.001) {
        p.shield = 0;
        this.events.push({ type: "shieldBreak", x: p.x, z: p.z });
      } else {
        shieldOnly = dmg <= 0.001;
      }
    }
    if (dmg > 0.01) p.hp -= dmg;

    const dx = p.x - fromX;
    const dz = p.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    p.knockX += (dx / len) * knock;
    p.knockZ += (dz / len) * knock;

    this.events.push({ type: "hurt", amount: amount, shield: shieldOnly, x: p.x, z: p.z });
    if (p.hp <= 0) this.die();
  }

  private die(): void {
    const p = this.player;
    p.hp = 0;
    p.alive = false;
    p.shield = 0;
    this.turret = null;
    this.input.firing = false;
    this.events.push({ type: "death", x: p.x, z: p.z });
  }

  // --------------------------------------------------------------- ability

  useAbility(): void {
    const p = this.player;
    if (!p.alive || p.abilityCooldown > 0) return;
    const cls = getClass(this.classId);
    p.abilityCooldown = cls.ability.cooldown;
    this.events.push({ type: "ability", classId: this.classId, x: p.x, z: p.z });

    switch (cls.ability.id) {
      case "turret": {
        const tx = clamp(p.x + Math.sin(p.angle) * 1.5, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
        const tz = clamp(p.z + Math.cos(p.angle) * 1.5, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
        this.turret = { x: tx, z: tz, angle: p.angle, time: cls.ability.duration, maxTime: cls.ability.duration, fireTimer: 0.2, recoil: 0 };
        p.abilityTimer = cls.ability.duration;
        break;
      }
      case "dash": {
        let dx = this.input.moveX;
        let dz = this.input.moveZ;
        if (Math.hypot(dx, dz) < 0.2) {
          dx = Math.sin(p.angle);
          dz = Math.cos(p.angle);
        }
        const len = Math.hypot(dx, dz) || 1;
        p.dashX = dx / len;
        p.dashZ = dz / len;
        p.dashTimer = cls.ability.duration;
        p.invuln = Math.max(p.invuln, 0.36);
        p.guaranteedCrit = 2.2;
        p.abilityTimer = cls.ability.duration;
        break;
      }
      case "rampage": {
        p.rampageTimer = cls.ability.duration;
        p.abilityTimer = cls.ability.duration;
        break;
      }
      case "aegis": {
        p.shield = p.maxShield;
        p.shieldDelay = 0.25;
        const radius = 7;
        const dmg = 45 + p.level * 12;
        const x = p.x;
        const z = p.z;
        for (const e of this.enemies) {
          if (e.dead || e.spawnTimer > 0) continue;
          const dd = Math.hypot(e.x - x, e.z - z);
          if (dd <= radius + e.radius) {
            const nx = (e.x - x) / (dd || 1);
            const nz = (e.z - z) / (dd || 1);
            e.kx += nx * (e.kind === "foreman" ? 6 : 20);
            e.kz += nz * (e.kind === "foreman" ? 6 : 20);
            this.damageEnemy(e, dmg, true, nx, nz, 0);
          }
        }
        p.abilityTimer = 0;
        this.events.push({ type: "explosion", x, z, radius, color: "#6c5ce7" });
        break;
      }
    }

    if (cls.ability.id === "rampage") {
      this.events.push({ type: "explosion", x: p.x, z: p.z, radius: 2.2, color: "#f5a524" });
    }
  }

  private updateTurret(dt: number): void {
    const t = this.turret;
    if (!t) return;
    t.time -= dt;
    t.fireTimer -= dt;
    if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 8);
    const target = this.nearestEnemy(t.x, t.z, 18);
    if (target) {
      t.angle = Math.atan2(target.x - t.x, target.z - t.z);
      if (t.fireTimer <= 0) {
        t.fireTimer = 0.26;
        t.recoil = 1;
        const dmg = 20 + this.player.level * 4;
        const dx = target.x - t.x;
        const dz = target.z - t.z;
        const len = Math.hypot(dx, dz) || 1;
        this.damageEnemy(target, dmg, false, dx / len, dz / len, 0.15);
        this.events.push({
          type: "shot",
          fromX: t.x,
          fromZ: t.z,
          toX: target.x,
          toZ: target.z,
          crit: false,
          rarity: "uncommon",
          archetype: "repeater",
          turret: true,
        });
      }
    }
    if (t.time <= 0) this.turret = null;
  }

  // --------------------------------------------------------------- enemies

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.lunge > 0) e.lunge = Math.max(0, e.lunge - dt);
      if (e.spawnTimer > 0) {
        e.spawnTimer = Math.max(0, e.spawnTimer - dt);
        continue;
      }

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;
      e.angle = Math.atan2(dx, dz);
      if (e.attackTimer > 0) e.attackTimer -= dt;
      if (e.fireTimer > 0) e.fireTimer -= dt;

      let tvx = 0;
      let tvz = 0;
      const speed = e.speed * (e.kind === "foreman" && e.enraged ? 1.3 : 1);

      if (e.telegraph) {
        e.telegraph.timer -= dt;
        if (e.telegraph.timer <= 0) {
          this.fireSlam(e);
          e.telegraph = null;
        }
      } else {
        switch (e.kind) {
          case "scrapper": {
            if (dist > e.radius + PLAYER_RADIUS + 0.4) {
              tvx = nx * speed;
              tvz = nz * speed;
            } else if (e.attackTimer <= 0) {
              this.hurtPlayer(e.damage, e.x, e.z, 7);
              e.attackTimer = 0.85;
              e.lunge = 0.2;
            }
            break;
          }
          case "gunner": {
            const desired = 8.5;
            if (dist > desired + 1.2) {
              tvx = nx * speed;
              tvz = nz * speed;
            } else if (dist < desired - 1.8) {
              tvx = -nx * speed;
              tvz = -nz * speed;
            }
            e.strafeTimer -= dt;
            if (e.strafeTimer <= 0) {
              e.strafe = this.rng() < 0.5 ? -1 : 1;
              e.strafeTimer = 1.4 + this.rng() * 1.6;
            }
            tvx += -nz * e.strafe * speed * 0.65;
            tvz += nx * e.strafe * speed * 0.65;
            if (dist < 18 && e.fireTimer <= 0) {
              this.spawnShot(e.x, e.z, nx, nz, 10.5, e.damage, "gunner");
              e.fireTimer = Math.max(1.05, 1.9 - this.wave * 0.035);
            }
            break;
          }
          case "brute": {
            if (dist > 3.2) {
              tvx = nx * speed;
              tvz = nz * speed;
            } else if (e.attackTimer <= 0) {
              e.telegraph = { timer: 1.0, duration: 1.0, radius: 3.0, x: e.x, z: e.z };
              e.attackTimer = 1.5;
            }
            break;
          }
          case "foreman": {
            if (!e.enraged && e.hp < e.maxHp * 0.5) {
              e.enraged = true;
              this.showBanner("FOREMAN ENRAGED", "Keep moving!", "boss", 2.0);
              this.events.push({ type: "bossEnrage", x: e.x, z: e.z });
            }
            if (dist > 3.4) {
              tvx = nx * speed;
              tvz = nz * speed;
            }
            e.patternTimer -= dt;
            if (e.patternTimer <= 0) {
              this.bossPattern(e);
              e.patternTimer = e.enraged ? 1.55 : 2.25;
            }
            break;
          }
        }
      }

      const k = 1 - Math.exp(-10 * dt);
      e.vx += (tvx - e.vx) * k;
      e.vz += (tvz - e.vz) * k;
      e.x += (e.vx + e.kx) * dt;
      e.z += (e.vz + e.kz) * dt;
      e.kx *= Math.exp(-9 * dt);
      e.kz *= Math.exp(-9 * dt);

      const d = Math.hypot(e.x, e.z);
      const maxR = ARENA_RADIUS - e.radius - 0.2;
      if (d > maxR) {
        e.x *= maxR / d;
        e.z *= maxR / d;
      }
    }

    // Soft separation so the crowd does not stack into one blob.
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.dead || a.spawnTimer > 0) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.dead || b.spawnTimer > 0) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const min = a.radius + b.radius + 0.15;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.0001 && dist < min) {
          const push = (min - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          const aw = a.kind === "foreman" ? 0 : b.kind === "foreman" ? 1 : 0.5;
          const bw = b.kind === "foreman" ? 0 : a.kind === "foreman" ? 1 : 0.5;
          a.x -= nx * push * aw * 2;
          a.z -= nz * push * aw * 2;
          b.x += nx * push * bw * 2;
          b.z += nz * push * bw * 2;
        }
      }
    }
  }

  private bossPattern(e: Enemy): void {
    const pat = e.patternIndex % 4;
    e.patternIndex += 1;
    if (pat === 0 || pat === 3) {
      const n = e.enraged ? 16 : 12;
      const offset = this.rng() * Math.PI * 2;
      const speed = e.enraged ? 11.5 : 9.5;
      for (let i = 0; i < n; i++) {
        const a = offset + (i / n) * Math.PI * 2;
        this.spawnShot(e.x, e.z, Math.sin(a), Math.cos(a), speed, 8 + this.wave * 0.6, "foreman");
      }
      this.events.push({ type: "slam", x: e.x, z: e.z, radius: 2.4 });
    } else if (pat === 1) {
      const adds = this.enemies.filter((x) => !x.dead && x.kind !== "foreman").length;
      if (adds < 8) {
        const kinds: EnemyKind[] = e.enraged ? ["scrapper", "scrapper", "gunner"] : ["scrapper", "scrapper", "scrapper"];
        kinds.forEach((kind, i) => {
          const a = e.angle + Math.PI + (i - 1) * 0.7;
          const x = e.x + Math.sin(a) * 3.2;
          const z = e.z + Math.cos(a) * 3.2;
          this.spawnEnemy(kind, x, z, 0.7);
        });
      }
    } else {
      const p = this.player;
      e.telegraph = { timer: 1.1, duration: 1.1, radius: 5.0, x: p.x, z: p.z };
      e.patternTimer = 0.35;
    }
  }

  private fireSlam(e: Enemy): void {
    const tg = e.telegraph;
    if (!tg) return;
    const p = this.player;
    const d = Math.hypot(p.x - tg.x, p.z - tg.z);
    if (d <= tg.radius + PLAYER_RADIUS) {
      this.hurtPlayer(e.damage, tg.x, tg.z, e.kind === "foreman" ? 14 : 11);
    }
    this.events.push({ type: "slam", x: tg.x, z: tg.z, radius: tg.radius });
  }

  private spawnShot(x: number, z: number, nx: number, nz: number, speed: number, damage: number, kind: EnemyKind): void {
    this.shots.push({
      id: this.nextId++,
      x,
      z,
      vx: nx * speed,
      vz: nz * speed,
      radius: 0.24,
      damage,
      life: 4.5,
      kind,
    });
    this.events.push({ type: "enemyShot", x, z, kind });
  }

  private updateShots(dt: number): void {
    const p = this.player;
    for (const s of this.shots) {
      if (s.dead) continue;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.life -= dt;
      if (s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_RADIUS + 1) {
        s.dead = true;
        continue;
      }
      if (p.alive && Math.hypot(s.x - p.x, s.z - p.z) < s.radius + PLAYER_RADIUS) {
        this.hurtPlayer(s.damage, s.x, s.z, 4);
        s.dead = true;
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }

  nearestEnemy(x: number, z: number, maxDist: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      if (e.dead || e.spawnTimer > 0) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  // ------------------------------------------------------------- waves/loot

  private updateWaves(dt: number): void {
    if (this.waveState === "prep") {
      this.intermission -= dt;
      if (this.intermission <= 0) this.startWave();
      return;
    }

    if (this.spawnQueue.length > 0) {
      const head = this.spawnQueue[0];
      head.delay -= dt;
      const alive = this.enemies.filter((e) => !e.dead).length;
      const bossWave = this.wave % BOSS_EVERY === 0;
      const cap = bossWave ? 9 : Math.min(14, 7 + Math.floor(this.wave / 2));
      if (head.delay <= 0 && alive < cap) {
        this.spawnQueue.shift();
        const pos = this.pickSpawnPoint(head.kind === "foreman" ? 15 : 7);
        this.spawnEnemy(head.kind, pos.x, pos.z);
      }
    }

    if (this.spawnQueue.length === 0 && !this.enemies.some((e) => !e.dead)) {
      this.completeWave();
    }
  }

  private startWave(): void {
    this.wave += 1;
    const boss = this.wave % BOSS_EVERY === 0;
    this.spawnQueue = this.buildQueue(boss);
    this.waveState = "combat";
    this.intermission = 0;
    if (boss) {
      this.showBanner(`WAVE ${this.wave}`, `${BOSS_NAME} is stomping in`, "boss", 2.6);
    } else {
      this.showBanner(`WAVE ${this.wave}`, `${this.spawnQueue.length} hostiles inbound`, "info", 2.0);
    }
    this.events.push({ type: "wave", wave: this.wave, boss });
  }

  private completeWave(): void {
    const p = this.player;
    const bonus = 120 * this.wave;
    this.score += bonus;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12);
    this.events.push({ type: "waveClear", wave: this.wave });
    this.showBanner(`WAVE ${this.wave} CLEAR`, `+${bonus} scrap points · patch-up +12% HP`, "good", 2.0);

    // Reward drops: a patch-up kit and a freshly rolled weapon.
    const hx = clamp(p.x + (this.rng() - 0.5) * 4, -ARENA_RADIUS + 2, ARENA_RADIUS - 2);
    const hz = clamp(p.z + (this.rng() - 0.5) * 4, -ARENA_RADIUS + 2, ARENA_RADIUS - 2);
    this.spawnDrop("health", hx, hz);
    const wa = this.rng() * Math.PI * 2;
    const wr = 5 + this.rng() * 7;
    const weapon = rollWeapon(Math.max(1, this.wave), this.rng, {
      minRarity: this.wave >= 9 ? "uncommon" : undefined,
    });
    this.spawnWeaponDrop(weapon, Math.sin(wa) * wr, Math.cos(wa) * wr);

    this.waveState = "prep";
    this.intermission = 3.2;
  }

  private buildQueue(boss: boolean): { kind: EnemyKind; delay: number }[] {
    if (boss) return [{ kind: "foreman", delay: 1.1 }];
    let budget = 5 + this.wave * 2.2;
    const queue: { kind: EnemyKind; delay: number }[] = [];
    const choices: { kind: EnemyKind; cost: number; weight: number }[] = [
      { kind: "scrapper", cost: 1, weight: 3 },
    ];
    if (this.wave >= 2) choices.push({ kind: "gunner", cost: 1.7, weight: 1.7 });
    if (this.wave >= 3) choices.push({ kind: "brute", cost: 3.3, weight: 1.0 });
    if (this.wave >= 5) choices[0].weight = 2.2;

    while (budget > 0.6 && queue.length < 26) {
      const total = choices.reduce((a, c) => a + c.weight, 0);
      let r = this.rng() * total;
      let pick = choices[0];
      for (const c of choices) {
        r -= c.weight;
        if (r <= 0) {
          pick = c;
          break;
        }
      }
      if (pick.cost > budget + 0.4) {
        pick = choices[0];
      }
      budget -= pick.cost;
      queue.push({ kind: pick.kind, delay: queue.length === 0 ? 0.55 : 0.4 + this.rng() * 0.35 });
    }
    return queue;
  }

  private pickSpawnPoint(minDistFromPlayer: number): { x: number; z: number } {
    const p = this.player;
    const radius = ARENA_RADIUS - 1.8;
    for (let i = 0; i < 14; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = radius * (0.86 + this.rng() * 0.14);
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (Math.hypot(x - p.x, z - p.z) >= minDistFromPlayer) return { x, z };
    }
    const a = Math.atan2(p.z, p.x) + Math.PI + (this.rng() - 0.5) * 0.8;
    return { x: Math.sin(a) * radius, z: Math.cos(a) * radius };
  }

  private spawnEnemy(kind: EnemyKind, x: number, z: number, spawnDelay = 0.9): Enemy {
    const def = ENEMY_STATS[kind];
    const isBoss = kind === "foreman";
    const hpBase = isBoss
      ? def.hp * (1 + Math.max(0, this.wave - BOSS_EVERY) * 0.24)
      : def.hp * (1 + Math.max(0, this.wave - 1) * 0.15);
    const dmgScale = 1 + Math.max(0, this.wave - 1) * 0.07;
    const r = ARENA_RADIUS - 2.5;
    const d = Math.hypot(x, z);
    if (d > r) {
      x *= r / d;
      z *= r / d;
    }
    const e: Enemy = {
      id: this.nextId++,
      kind,
      x,
      z,
      vx: 0,
      vz: 0,
      kx: 0,
      kz: 0,
      hp: Math.round(hpBase),
      maxHp: Math.round(hpBase),
      radius: def.radius,
      speed: def.speed * (isBoss ? 1 + Math.max(0, this.wave - BOSS_EVERY) * 0.015 : 1),
      damage: def.damage * dmgScale,
      xp: def.xp,
      score: def.score,
      angle: Math.atan2(this.player.x - x, this.player.z - z),
      spawnTimer: spawnDelay,
      spawnMax: spawnDelay,
      attackTimer: 0.4,
      fireTimer: 0.8 + this.rng() * 0.9,
      strafe: this.rng() < 0.5 ? -1 : 1,
      strafeTimer: 1.5,
      hitFlash: 0,
      lunge: 0,
      telegraph: null,
      patternTimer: isBoss ? 1.4 : 0,
      patternIndex: 0,
      enraged: false,
      dead: false,
    };
    this.enemies.push(e);
    this.events.push({ type: "spawn", x, z, kind });
    return e;
  }

  private rollDrops(e: Enemy): void {
    const boss = e.kind === "foreman";
    const healthChance = boss ? 1 : e.kind === "brute" ? 0.34 : 0.06;
    const shieldChance = boss ? 1 : e.kind === "brute" ? 0.2 : 0.05;
    const weaponChance = boss ? 1 : e.kind === "brute" ? 0.09 : e.kind === "gunner" ? 0.03 : 0.012;

    if (this.rng() < healthChance) this.spawnDrop("health", e.x + (this.rng() - 0.5) * 0.8, e.z + (this.rng() - 0.5) * 0.8);
    if (this.rng() < shieldChance) this.spawnDrop("shield", e.x + (this.rng() - 0.5) * 0.8, e.z + (this.rng() - 0.5) * 0.8);
    if (this.rng() < weaponChance) {
      const weapon = rollWeapon(Math.max(1, this.wave), this.rng, {
        minRarity: boss ? "rare" : this.wave >= 12 ? "uncommon" : undefined,
      });
      this.spawnWeaponDrop(weapon, e.x, e.z);
    }
  }

  private spawnDrop(kind: DropKind, x: number, z: number): Drop {
    const max = ARENA_RADIUS - 1.4;
    const d = Math.hypot(x, z);
    if (d > max) {
      x *= max / d;
      z *= max / d;
    }
    const life = kind === "weapon" ? 45 : 30;
    const drop: Drop = {
      id: this.nextId++,
      kind,
      x,
      z,
      age: 0,
      life,
      maxLife: life,
      taken: false,
    };
    this.drops.push(drop);
    if (this.drops.length > 12) {
      const idx = this.drops.findIndex((item) => item.kind !== "weapon");
      if (idx >= 0) {
        this.drops[idx].taken = true;
        this.drops = this.drops.filter((item) => !item.taken);
      }
    }
    return drop;
  }

  private spawnWeaponDrop(weapon: Weapon, x: number, z: number): Drop {
    const drop = this.spawnDrop("weapon", x, z);
    drop.weapon = weapon;
    return drop;
  }

  private updateDrops(dt: number): void {
    const p = this.player;
    for (const d of this.drops) {
      if (d.taken) continue;
      d.age += dt;
      d.life -= dt;
      if (d.life <= 0) {
        d.taken = true;
        continue;
      }
      if (d.kind === "weapon") continue;
      const dist = Math.hypot(p.x - d.x, p.z - d.z);
      if (dist < PLAYER_RADIUS + 0.95) {
        if (d.kind === "health") {
          p.hp = Math.min(p.maxHp, p.hp + 28);
        } else {
          p.shield = Math.min(p.maxShield, p.shield + 40);
          p.shieldDelay = Math.min(p.shieldDelay, 0.4);
        }
        d.taken = true;
        this.events.push({ type: "pickup", kind: d.kind, x: d.x, z: d.z });
      }
    }
    this.drops = this.drops.filter((d) => !d.taken);
  }

  getNearbyDrop(): Drop | null {
    const p = this.player;
    let best: Drop | null = null;
    let bestD = 2.9;
    for (const d of this.drops) {
      if (d.kind !== "weapon" || !d.weapon || d.taken) continue;
      const dist = Math.hypot(p.x - d.x, p.z - d.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  interact(): boolean {
    const p = this.player;
    if (!p.alive) return false;
    const drop = this.getNearbyDrop();
    if (!drop || !drop.weapon) return false;
    const slot = p.slot;
    const old = p.weapons[slot];
    p.weapons[slot] = drop.weapon;
    p.ammo[slot] = drop.weapon.magSize;
    if (p.reloadSlot === slot) {
      p.reloadSlot = -1;
      p.reloadTimer = 0;
    }
    drop.weapon = old;
    drop.age = 0;
    drop.life = Math.max(drop.life, 30);
    p.fireTimer = Math.max(p.fireTimer, 0.22);
    this.events.push({ type: "pickup", kind: "weapon", x: drop.x, z: drop.z, rarity: drop.weapon.rarity });
    return true;
  }

  swapWeapon(): void {
    const p = this.player;
    if (!p.alive) return;
    this.selectSlot(p.slot === 0 ? 1 : 0);
  }

  selectSlot(slot: number): void {
    const p = this.player;
    if (!p.alive || (slot !== 0 && slot !== 1) || slot === p.slot) return;
    p.slot = slot;
    if (p.reloadSlot >= 0) {
      p.reloadSlot = -1;
      p.reloadTimer = 0;
    }
    p.fireTimer = Math.max(p.fireTimer, 0.2);
    this.events.push({ type: "swap", slot });
  }

  private showBanner(title: string, sub: string, tone: Tone, duration: number): void {
    this.banner = { id: this.bannerSeq++, title, sub, tone };
    this.bannerTimer = duration;
  }

  // ------------------------------------------------------------------- hud

  private hudWeapon(slot: number): HudWeapon {
    const p = this.player;
    const w = p.weapons[slot];
    const reloading = p.reloadSlot === slot;
    return {
      name: w.name,
      rarity: w.rarity,
      archetype: w.archetype,
      dps: w.dps,
      mods: w.mods,
      level: w.level,
      ammo: p.ammo[slot],
      magSize: w.magSize,
      reloading,
      reloadProgress: reloading ? clamp(1 - p.reloadTimer / Math.max(0.01, p.reloadDuration), 0, 1) : 0,
    };
  }

  getHud(): HudSnapshot {
    const p = this.player;
    const cls = getClass(this.classId);
    const boss = this.enemies.find((e) => !e.dead && e.kind === "foreman") || null;
    const alive = this.enemies.filter((e) => !e.dead).length;
    const near = this.getNearbyDrop();
    let nearDrop: HudDrop | null = null;
    if (near && near.weapon) {
      const current = p.weapons[p.slot];
      const diff = Math.round((near.weapon.dps - current.dps) * 10) / 10;
      nearDrop = {
        name: near.weapon.name,
        rarity: near.weapon.rarity,
        archetype: near.weapon.archetype,
        dps: near.weapon.dps,
        mods: near.weapon.mods,
        level: near.weapon.level,
        compareDps: diff,
        better: diff > 0,
      };
    }

    const ab = cls.ability;
    const active = p.abilityTimer > 0 && ab.duration > 0;
    return {
      classId: this.classId,
      hp: Math.max(0, Math.round(p.hp)),
      maxHp: Math.round(p.maxHp),
      shield: Math.max(0, Math.round(p.shield)),
      maxShield: Math.round(p.maxShield),
      level: p.level,
      xp: Math.round(p.xp),
      xpNext: p.xpNext,
      wave: this.wave,
      waveState: this.waveState,
      intermission: Math.max(0, this.intermission),
      enemiesLeft: alive + this.spawnQueue.length,
      boss: boss ? { name: BOSS_NAME, hp: Math.max(0, boss.hp), maxHp: boss.maxHp, enraged: boss.enraged } : null,
      weapons: [this.hudWeapon(0), this.hudWeapon(1)],
      slot: p.slot,
      ability: {
        name: ab.name,
        cooldown: p.abilityCooldown,
        cooldownMax: ab.cooldown,
        active,
        timer: p.abilityTimer,
        duration: ab.duration,
      },
      guaranteedCrit: p.guaranteedCrit > 0,
      rampageTimer: p.rampageTimer,
      turretTime: this.turret ? Math.max(0, this.turret.time) : 0,
      banner: this.banner,
      nearDrop,
      score: this.score,
      kills: this.kills,
      time: this.time,
      alive: p.alive,
    };
  }
}
