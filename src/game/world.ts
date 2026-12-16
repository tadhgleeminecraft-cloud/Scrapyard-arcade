import { CLASSES, type ClassId } from "@/lib/classes";
import {
  backupWeapon,
  rollWeapon,
  starterWeapon,
  weaponStats,
  weaponDps,
  type ArchetypeId,
  type ModId,
  type RarityId,
  type Weapon,
} from "@/lib/loot";

export const ARENA_RADIUS = 21;
export const PLAYER_RADIUS = 0.55;
export const STEP = 1 / 60;
export const BOSS_EVERY = 5;
export const BOSS_NAME = "FOREMAN";
export const INTERACT_RANGE = 3.2;

const MAX_ALIVE = 16;
const MAX_DROPS = 12;
const MAX_SHOTS = 140;

export type Phase = "prep" | "combat" | "intermission" | "dead";
export type EnemyKind = "scrapper" | "gunner" | "brute" | "foreman";
export type DropKind = "weapon" | "health" | "shield";

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  angle: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  damage: number;
  xp: number;
  score: number;
  hitFlash: number;
  attackCd: number;
  lunge: number;
  kx: number;
  kz: number;
  spawnTimer: number;
  spawnMax: number;
  walkPhase: number;
  moving: boolean;
  enraged: boolean;
  strafeDir: number;
  slamTimer: number;
  slamMax: number;
  slamCd: number;
  slamX: number;
  slamZ: number;
  slamRadius: number;
  burstAngle: number;
}

export interface EnemyShot {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  damage: number;
  radius: number;
  kind: EnemyKind;
}

export interface Drop {
  id: number;
  kind: DropKind;
  x: number;
  z: number;
  age: number;
  amount: number;
  /** Present for weapon drops; mutates when swapped back onto the ground. */
  weapon?: Weapon;
}

export interface Turret {
  x: number;
  z: number;
  life: number;
  maxLife: number;
  cd: number;
  angle: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldTimer: number;
  invuln: number;
  xp: number;
  level: number;
  xpNext: number;
  slots: [Weapon, Weapon];
  slotAmmo: [number, number];
  active: number;
  ammo: number;
  reloadTimer: number;
  reloadTotal: number;
  fireCd: number;
  abilityCd: number;
  abilityMax: number;
  dashTimer: number;
  dashMax: number;
  dashDirX: number;
  dashDirZ: number;
  dashInvuln: number;
  rampage: number;
  critReady: boolean;
  walkPhase: number;
  moving: boolean;
  speedNow: number;
}

export interface InputState {
  /** World-space movement direction, each axis roughly -1..1. */
  moveX: number;
  moveZ: number;
  firing: boolean;
  autoAim: boolean;
  /** World-space point the player is aiming at. */
  aimX: number;
  aimZ: number;
}

export interface Banner {
  id: number;
  title: string;
  sub: string;
  tone: "info" | "good" | "warn" | "boss";
}

export type GameEvent =
  | {
      type: "shot";
      x: number;
      z: number;
      angle: number;
      archetype: ArchetypeId;
      rarity: RarityId;
      crit: boolean;
      pellets: number;
      spread: number;
      range: number;
      turret: boolean;
    }
  | { type: "kill"; x: number; z: number; kind: EnemyKind; score: number }
  | { type: "hurt"; amount: number; x: number; z: number; fatal: boolean }
  | { type: "shieldBreak"; x: number; z: number }
  | { type: "death"; x: number; z: number }
  | { type: "pickup"; x: number; z: number; kind: DropKind; rarity?: RarityId }
  | { type: "reload" }
  | { type: "reloaded" }
  | { type: "swap" }
  | { type: "ability"; classId: ClassId; name: string }
  | { type: "explosion"; x: number; z: number; radius: number; color?: string }
  | { type: "slam"; x: number; z: number; radius: number }
  | { type: "spawn"; x: number; z: number; kind: EnemyKind }
  | { type: "levelUp"; level: number }
  | { type: "wave"; wave: number; boss: boolean }
  | { type: "waveClear"; wave: number; bonus: number }
  | { type: "bossEnrage"; x: number; z: number }
  | { type: "enemyShot"; x: number; z: number; kind: EnemyKind };

export interface HudWeapon {
  name: string;
  rarity: RarityId;
  archetype: ArchetypeId;
  level: number;
  mods: ModId[];
  dps: number;
  mag: number;
  auto: boolean;
}

export interface HudNearDrop {
  id: number;
  kind: DropKind;
  name: string;
  rarity: RarityId;
  dps: number;
  diff: number;
  archetype: ArchetypeId;
  weaponLevel: number;
  mods: ModId[];
  mag: number;
}

export interface HudBoss {
  name: string;
  hp: number;
  maxHp: number;
  enraged: boolean;
}

export interface HudSnapshot {
  phase: Phase;
  classId: ClassId;
  wave: number;
  score: number;
  kills: number;
  time: number;
  enemies: number;
  enemiesLeft: number;
  boss: HudBoss | null;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  xp: number;
  xpNext: number;
  level: number;
  active: number;
  slots: [HudWeapon, HudWeapon];
  ammo: number;
  mag: number;
  reloading: boolean;
  reload: number;
  reloadLeft: number;
  ability: { name: string; desc: string; cd: number; max: number };
  rampage: number;
  critReady: boolean;
  turretLife: number;
  nearDrop: HudNearDrop | null;
  banner: Banner | null;
  intermission: number;
  nextBoss: boolean;
  dashActive: boolean;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function approachAngle(cur: number, target: number, t: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * clamp(t, 0, 1);
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const ENEMY_BASE: Record<EnemyKind, { hp: number; speed: number; radius: number; damage: number; xp: number; score: number; spawn: number }> = {
  scrapper: { hp: 36, speed: 4.6, radius: 0.72, damage: 9, xp: 10, score: 10, spawn: 0.55 },
  gunner: { hp: 30, speed: 3.0, radius: 0.68, damage: 8, xp: 14, score: 15, spawn: 0.6 },
  brute: { hp: 130, speed: 2.5, radius: 1.2, damage: 14, xp: 28, score: 30, spawn: 0.9 },
  foreman: { hp: 520, speed: 2.7, radius: 1.9, damage: 18, xp: 130, score: 250, spawn: 1.4 },
};

export class Game {
  readonly classId: ClassId;
  phase: Phase = "prep";
  wave = 0;
  score = 0;
  kills = 0;
  time = 0;
  player!: PlayerState;
  enemies: Enemy[] = [];
  enemyShots: EnemyShot[] = [];
  drops: Drop[] = [];
  turrets: Turret[] = [];
  input: InputState = { moveX: 0, moveZ: 0, firing: false, autoAim: false, aimX: 0, aimZ: 1 };
  banner: Banner | null = null;

  private bannerT = 0;
  private intermission = 0;
  private queue: EnemyKind[] = [];
  private spawnTimer = 0;
  private spawnInterval = 1;
  private events: GameEvent[] = [];
  private nextId = 1;
  private bannerSeq = 1;
  private rng: () => number;

  constructor(classId: ClassId) {
    this.classId = classId;
    this.rng = mulberry32((Date.now() & 0xffffffff) ^ (Math.random() * 0xffffffff));
    this.reset();
  }

  reset(): void {
    const cls = CLASSES[this.classId];
    const starter = starterWeapon(this.classId, `w${this.nextId++}`);
    const backup = backupWeapon(`w${this.nextId++}`);
    this.phase = "prep";
    this.wave = 0;
    this.score = 0;
    this.kills = 0;
    this.time = 0;
    this.enemies = [];
    this.enemyShots = [];
    this.drops = [];
    this.turrets = [];
    this.queue = [];
    this.spawnTimer = 0;
    this.intermission = 0;
    this.events = [];
    this.input = { moveX: 0, moveZ: 0, firing: false, autoAim: false, aimX: 0, aimZ: 1 };
    this.player = {
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      angle: 0,
      aimAngle: 0,
      hp: cls.hp,
      maxHp: cls.hp,
      shield: cls.shield,
      maxShield: cls.shield,
      shieldTimer: 0,
      invuln: 0,
      xp: 0,
      level: 1,
      xpNext: 40,
      slots: [starter, backup],
      slotAmmo: [weaponStats(starter).mag, weaponStats(backup).mag],
      active: 0,
      ammo: 0,
      reloadTimer: 0,
      reloadTotal: 0,
      fireCd: 0,
      abilityCd: 0,
      abilityMax: cls.ability.cooldown,
      dashTimer: 0,
      dashMax: 0.18,
      dashDirX: 0,
      dashDirZ: 1,
      dashInvuln: 0,
      rampage: 0,
      critReady: false,
      walkPhase: 0,
      moving: false,
      speedNow: 0,
    };
    this.player.ammo = this.player.slotAmmo[0];
    this.setBanner("GET READY", "Scrap-bots inbound — hold the yard", "info", 2.2);
  }

  start(): void {
    if (this.phase !== "prep") return;
    this.phase = "combat";
    this.beginWave(1);
  }

  setInput(patch: Partial<InputState>): void {
    this.input = { ...this.input, ...patch };
  }

  drainEvents(): GameEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  private emit(e: GameEvent): void {
    this.events.push(e);
  }

  private setBanner(title: string, sub: string, tone: Banner["tone"], dur: number): void {
    this.banner = { id: this.bannerSeq++, title, sub, tone };
    this.bannerT = dur;
  }

  private activeWeapon(): Weapon {
    return this.player.slots[this.player.active];
  }

  private activeStats() {
    return weaponStats(this.activeWeapon());
  }

  private beginWave(w: number): void {
    this.wave = w;
    const boss = w % BOSS_EVERY === 0;
    this.intermission = 0;
    const q: EnemyKind[] = [];
    if (boss) {
      q.push("foreman");
      const adds = 2 + Math.floor(w / BOSS_EVERY);
      for (let i = 0; i < adds; i++) q.push("scrapper");
      q.push("gunner");
      if (w >= 10) q.push("brute");
    } else {
      const scrappers = 4 + w;
      const gunners = w >= 2 ? Math.min(6, 1 + Math.floor(w / 2)) : 0;
      const brutes = w >= 3 ? Math.min(5, Math.floor(w / 3)) : 0;
      for (let i = 0; i < scrappers; i++) q.push("scrapper");
      for (let i = 0; i < gunners; i++) q.push("gunner");
      for (let i = 0; i < brutes; i++) q.push("brute");
      shuffle(q, this.rng);
    }
    this.queue = q;
    this.spawnInterval = Math.max(0.34, 1.05 - w * 0.045);
    this.spawnTimer = 0.3;
    if (boss) {
      this.setBanner(`${BOSS_NAME} INCOMING`, `Wave ${w} — big boss energy`, "boss", 2.8);
    } else {
      this.setBanner(`WAVE ${w}`, `${q.length} scrap-bots rolling in`, "info", 1.8);
    }
    this.emit({ type: "wave", wave: w, boss });
  }

  private spawnEnemy(kind: EnemyKind): void {
    const base = ENEMY_BASE[kind];
    const w = this.wave;
    const hpScale = kind === "foreman" ? 1 + 0.34 * (w - 1) : 1 + 0.16 * (w - 1);
    const dmgScale = 1 + 0.08 * (w - 1);
    let x = 0;
    let z = 0;
    for (let i = 0; i < 10; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = kind === "foreman" ? 13 + this.rng() * 4 : 14 + this.rng() * (ARENA_RADIUS - 15.5);
      x = Math.sin(a) * r;
      z = Math.cos(a) * r;
      const dx = x - this.player.x;
      const dz = z - this.player.z;
      if (dx * dx + dz * dz > 8 * 8) break;
    }
    const e: Enemy = {
      id: this.nextId++,
      kind,
      x,
      z,
      angle: Math.atan2(this.player.x - x, this.player.z - z),
      hp: base.hp * hpScale,
      maxHp: base.hp * hpScale,
      radius: base.radius,
      speed: base.speed * (1 + Math.min(0.25, w * 0.012)),
      damage: base.damage * dmgScale,
      xp: base.xp,
      score: base.score,
      hitFlash: 0,
      attackCd: kind === "gunner" ? 1.0 + this.rng() * 1.2 : kind === "foreman" ? 1.6 : 0.4,
      lunge: 0,
      kx: 0,
      kz: 0,
      spawnTimer: base.spawn,
      spawnMax: base.spawn,
      walkPhase: this.rng() * 6,
      moving: false,
      enraged: false,
      strafeDir: this.rng() < 0.5 ? -1 : 1,
      slamTimer: 0,
      slamMax: 0.95,
      slamCd: 1.4 + this.rng() * 1.2,
      slamX: 0,
      slamZ: 0,
      slamRadius: kind === "foreman" ? 4.3 : 2.9,
      burstAngle: this.rng() * Math.PI * 2,
    };
    this.enemies.push(e);
    this.emit({ type: "spawn", x, z, kind });
  }

  step(dt: number): void {
    if (this.phase === "dead") return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const p = this.player;

    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.banner = null;
    }

    // Timers
    p.invuln = Math.max(0, p.invuln - dt);
    p.dashInvuln = Math.max(0, p.dashInvuln - dt);
    p.rampage = Math.max(0, p.rampage - dt);
    p.invuln = Math.max(p.invuln, 0);
    if (p.shieldTimer > 0) p.shieldTimer -= dt;

    this.updatePlayer(dt);
    if (this.phase === "dead") return;

    this.updateShooting(dt);
    this.updateTurrets(dt);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateEnemyShots(dt);
    this.updateDrops(dt);
    this.updateWaves(dt);
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const cls = CLASSES[this.classId];
    const input = this.input;

    // Aim target
    let aimX = input.aimX;
    let aimZ = input.aimZ;
    if (input.autoAim) {
      const t = this.nearestEnemy(p.x, p.z, 30);
      if (t) {
        aimX = t.x;
        aimZ = t.z;
      } else {
        aimX = p.x + Math.sin(p.angle) * 12;
        aimZ = p.z + Math.cos(p.angle) * 12;
      }
    }
    const adx = aimX - p.x;
    const adz = aimZ - p.z;
    if (adx * adx + adz * adz > 0.04) {
      p.aimAngle = Math.atan2(adx, adz);
    }
    p.angle = approachAngle(p.angle, p.aimAngle, 1 - Math.exp(-dt * 16));

    // Ability cooldown (class passive tick boosts)
    const tickBoost = cls.ability.id === "turret" ? 1.15 : cls.ability.id === "dash" && p.speedNow > 1.5 ? 1.15 : 1;
    p.abilityCd = Math.max(0, p.abilityCd - dt * tickBoost);

    // Dash movement
    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      const dashSpeed = 5.6 / p.dashMax;
      p.x += p.dashDirX * dashSpeed * dt;
      p.z += p.dashDirZ * dashSpeed * dt;
      p.vx = p.dashDirX * cls.moveSpeed;
      p.vz = p.dashDirZ * cls.moveSpeed;
    } else {
      let mx = input.moveX;
      let mz = input.moveZ;
      const mag = Math.hypot(mx, mz);
      if (mag > 1) {
        mx /= mag;
        mz /= mag;
      }
      const speed = cls.moveSpeed * (p.rampage > 0 ? 1.08 : 1);
      const accel = 1 - Math.exp(-dt * 15);
      p.vx += (mx * speed - p.vx) * accel;
      p.vz += (mz * speed - p.vz) * accel;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
    }

    // Shrink if firing slows? no — keep full speed while firing.
    const limit = ARENA_RADIUS - PLAYER_RADIUS;
    const rad = Math.hypot(p.x, p.z);
    if (rad > limit) {
      p.x = (p.x / rad) * limit;
      p.z = (p.z / rad) * limit;
    }

    p.speedNow = Math.hypot(p.vx, p.vz);
    p.moving = p.speedNow > 0.6;
    if (p.moving) p.walkPhase += dt * (5.5 + p.speedNow * 1.05);

    // Shield regen
    if (p.shieldTimer <= 0 && p.shield < p.maxShield) {
      const regen = cls.shieldRegen * (cls.ability.id === "aegis" ? 1.2 : 1);
      p.shield = Math.min(p.maxShield, p.shield + regen * dt);
    }
  }

  private updateShooting(dt: number): void {
    const p = this.player;
    const input = this.input;
    p.fireCd = Math.max(0, p.fireCd - dt);
    const st = this.activeStats();

    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        p.reloadTotal = 0;
        p.ammo = st.mag;
        p.slotAmmo[p.active] = p.ammo;
        this.emit({ type: "reloaded" });
      }
      return;
    }

    const wantsFire = input.firing && (!input.autoAim || this.hasAutoTargetNow());
    if (!wantsFire || p.fireCd > 0) return;
    if (p.ammo <= 0) {
      this.reload();
      return;
    }
    this.fireWeapon();
  }

  private hasAutoTargetNow(): boolean {
    if (!this.input.autoAim) return true;
    return this.nearestEnemy(this.player.x, this.player.z, 30) !== null;
  }

  private fireWeapon(): void {
    const p = this.player;
    const cls = CLASSES[this.classId];
    const w = this.activeWeapon();
    const st = this.activeStats();
    const over = p.rampage > 0;
    const fireRate = st.fireRate * cls.fireRateMult * (over ? 1.5 : 1);
    p.fireCd = 1 / fireRate;
    p.ammo -= 1;
    p.slotAmmo[p.active] = p.ammo;

    const guaranteed = p.critReady;
    p.critReady = false;
    const critChance = st.critChance + cls.critChance + (this.input.autoAim ? 0.1 : 0);
    let anyCrit = false;

    for (let i = 0; i < st.pellets; i++) {
      const ang = p.aimAngle + (this.rng() - 0.5) * 2 * st.spread;
      const crit = guaranteed || this.rng() < critChance;
      if (crit) anyCrit = true;
      this.resolveHitscan(p.x, p.z, ang, st.range, st.damage, crit, st.critMult, st.pierce, st.blastRadius, w.archetype, true);
    }

    this.emit({
      type: "shot",
      x: p.x,
      z: p.z,
      angle: p.aimAngle,
      archetype: w.archetype,
      rarity: w.rarity,
      crit: anyCrit,
      pellets: st.pellets,
      spread: st.spread,
      range: st.range,
      turret: false,
    });

    if (p.ammo <= 0) this.reload();
  }

  private resolveHitscan(
    ox: number,
    oz: number,
    angle: number,
    range: number,
    baseDamage: number,
    crit: boolean,
    critMult: number,
    pierce: number,
    blastRadius: number,
    archetype: ArchetypeId,
    fromPlayer: boolean,
  ): void {
    const p = this.player;
    const cls = CLASSES[this.classId];
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    const hits: { e: Enemy; t: number }[] = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x - ox;
      const ez = e.z - oz;
      const t = ex * dx + ez * dz;
      if (t < 0 || t > range) continue;
      const perp = Math.abs(ex * dz - ez * dx);
      if (perp <= e.radius + 0.35) hits.push({ e, t });
    }
    hits.sort((a, b) => a.t - b.t);

    const over = fromPlayer && p.rampage > 0;
    let dmg = baseDamage;
    if (fromPlayer) dmg *= cls.damageMult * (1 + 0.04 * (p.level - 1)) * (over ? 1.25 : 1);
    if (crit) dmg *= critMult;

    const knock = archetype === "scattergun" ? 5 : archetype === "thumper" ? 4 : archetype === "longrifle" ? 3.2 : 1.4;
    const maxHits = 1 + pierce;
    let blastX = ox + dx * range;
    let blastZ = oz + dz * range;
    let landed = false;

    for (let i = 0; i < hits.length && i < maxHits; i++) {
      const { e } = hits[i];
      if (!landed) {
        blastX = e.x;
        blastZ = e.z;
        landed = true;
      }
      this.damageEnemy(e, dmg, dx, dz, knock);
    }

    if (blastRadius > 0) {
      const center = landed ? { x: blastX, z: blastZ } : { x: ox + dx * range * 0.72, z: oz + dz * range * 0.72 };
      const blastBase = fromPlayer ? baseDamage * cls.damageMult * (1 + 0.04 * (p.level - 1)) * (over ? 1.2 : 1) : baseDamage;
      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        const ddx = e.x - center.x;
        const ddz = e.z - center.z;
        const dist = Math.hypot(ddx, ddz);
        if (dist <= blastRadius + e.radius * 0.5) {
          const falloff = clamp(1 - dist / (blastRadius + 2.5), 0.45, 1);
          const inv = dist > 0.01 ? 1 / dist : 0;
          this.damageEnemy(e, blastBase * 0.7 * falloff, ddx * inv, ddz * inv, 4);
        }
      }
      this.emit({ type: "explosion", x: center.x, z: center.z, radius: blastRadius });
    }
  }

  private damageEnemy(e: Enemy, dmg: number, dirX: number, dirZ: number, knock: number): void {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    e.hitFlash = 1;
    const mass = e.kind === "foreman" ? 6 : e.kind === "brute" ? 3 : 1;
    e.kx += (dirX * knock) / mass;
    e.kz += (dirZ * knock) / mass;
    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: Enemy): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    const gain = Math.round(e.score * (1 + 0.1 * (this.wave - 1)));
    this.score += gain;
    this.kills += 1;
    this.emit({ type: "kill", x: e.x, z: e.z, kind: e.kind, score: gain });

    // XP / levels
    const p = this.player;
    p.xp += e.xp;
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level += 1;
      p.xpNext = 40 + (p.level - 1) * 40;
      p.maxHp += 12;
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.15);
      this.emit({ type: "levelUp", level: p.level });
    }

    // Drops
    const r = this.rng();
    if (e.kind === "foreman") {
      this.addDrop("weapon", e.x + 1.2, e.z, { minRarity: "epic" });
      this.addDrop("weapon", e.x - 1.4, e.z + 0.8);
      this.addDrop("health", e.x, e.z - 1.3);
      this.addDrop("shield", e.x + 0.3, e.z + 1.6);
    } else if (e.kind === "brute") {
      if (r < 0.34) this.addDrop("weapon", e.x, e.z);
      else if (r < 0.52) this.addDrop("health", e.x, e.z);
      else if (r < 0.62) this.addDrop("shield", e.x, e.z);
    } else {
      if (r < 0.13) this.addDrop("weapon", e.x, e.z, { minRarity: this.wave >= 4 ? "uncommon" : undefined });
      else if (r < 0.24) this.addDrop("health", e.x, e.z);
      else if (r < 0.31) this.addDrop("shield", e.x, e.z);
    }
  }

  private addDrop(kind: DropKind, x: number, z: number, opts?: { minRarity?: RarityId }): void {
    const lim = ARENA_RADIUS - 1.6;
    const rad = Math.hypot(x, z);
    if (rad > lim) {
      x = (x / rad) * lim;
      z = (z / rad) * lim;
    }
    if (this.drops.length >= MAX_DROPS) {
      // Prefer clearing the oldest non-weapon drop first
      const i = this.drops.findIndex((d) => d.kind !== "weapon");
      this.drops.splice(i === -1 ? 0 : i, 1);
    }
    const drop: Drop = {
      id: this.nextId++,
      kind,
      x,
      z,
      age: 0,
      amount: kind === "health" ? 28 : kind === "shield" ? 35 : 0,
    };
    if (kind === "weapon") {
      drop.weapon = rollWeapon(this.wave, `w${this.nextId++}`, this.rng, {
        minRarity: opts?.minRarity,
        rarity: opts?.minRarity && this.rng() < 0.22 ? "legendary" : undefined,
      });
    }
    this.drops.push(drop);
  }

  private updateSpawning(dt: number): void {
    if (this.phase !== "combat") return;
    if (this.queue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    if (this.enemies.length >= MAX_ALIVE) {
      this.spawnTimer = 0.25;
      return;
    }
    const kind = this.queue.shift()!;
    this.spawnEnemy(kind);
    this.spawnTimer = kind === "foreman" ? 1.2 : this.spawnInterval;
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 4);
      if (e.spawnTimer > 0) {
        e.spawnTimer = Math.max(0, e.spawnTimer - dt);
        continue;
      }
      e.attackCd = Math.max(0, e.attackCd - dt);
      e.lunge = Math.max(0, e.lunge - dt);
      e.slamCd = Math.max(0, e.slamCd - dt);

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.0001;
      const nx = dx / dist;
      const nz = dz / dist;
      let vx = 0;
      let vz = 0;
      let faceX = nx;
      let faceZ = nz;

      // Knockback
      e.x += e.kx * dt;
      e.z += e.kz * dt;
      const decay = Math.exp(-dt * 9);
      e.kx *= decay;
      e.kz *= decay;

      if (e.slamTimer > 0) {
        e.slamTimer -= dt;
        if (e.slamTimer <= 0) {
          e.slamTimer = 0;
          this.resolveSlam(e);
          if (this.phase === "dead") return;
        }
      } else if (e.kind === "scrapper") {
        const move = e.lunge > 0 ? e.speed * 1.85 : e.speed;
        if (dist > e.radius + PLAYER_RADIUS + 0.15) {
          vx = nx * move;
          vz = nz * move;
        }
        if (dist <= e.radius + PLAYER_RADIUS + 0.35 && e.attackCd <= 0) {
          e.attackCd = 0.9;
          e.lunge = 0.22;
          this.hitPlayer(e.damage, e.x, e.z, 2.2);
          if (this.phase === "dead") return;
        }
      } else if (e.kind === "gunner") {
        if (dist < 8.5) {
          vx = -nx * e.speed;
          vz = -nz * e.speed;
        } else if (dist > 13) {
          vx = nx * e.speed;
          vz = nz * e.speed;
        } else {
          vx = -nz * e.speed * 0.55 * e.strafeDir;
          vz = nx * e.speed * 0.55 * e.strafeDir;
        }
        if (e.attackCd <= 0 && dist < 24) {
          e.attackCd = Math.max(1.25, 2.5 - this.wave * 0.07) + this.rng() * 0.3;
          this.fireEnemyShot(e, nx, nz, 0);
          if (this.wave >= 6) {
            this.fireEnemyShot(e, nx, nz, 0.2);
            this.fireEnemyShot(e, nx, nz, -0.2);
          }
        }
      } else if (e.kind === "brute") {
        if (e.slamCd <= 0 && dist < 5.4) {
          e.slamTimer = e.slamMax;
          e.slamCd = 3.1;
          e.slamX = p.x;
          e.slamZ = p.z;
        } else if (dist > e.radius + PLAYER_RADIUS + 0.3) {
          vx = nx * e.speed;
          vz = nz * e.speed;
        }
        if (dist <= e.radius + PLAYER_RADIUS + 0.35 && e.attackCd <= 0) {
          e.attackCd = 1.0;
          this.hitPlayer(e.damage, e.x, e.z, 3.2);
          if (this.phase === "dead") return;
        }
      } else {
        // Foreman boss
        if (!e.enraged && e.hp / e.maxHp <= 0.35) {
          e.enraged = true;
          e.speed *= 1.32;
          e.attackCd = Math.min(e.attackCd, 0.8);
          this.emit({ type: "bossEnrage", x: e.x, z: e.z });
          this.setBanner(`${BOSS_NAME} ENRAGED`, "He is NOT happy", "boss", 2.2);
        }
        const burstEvery = e.enraged ? 2.2 : 3.0;
        if (e.slamCd <= 0 && dist < 7.5) {
          e.slamTimer = e.slamMax;
          e.slamCd = e.enraged ? 3.4 : 4.6;
          e.slamX = p.x;
          e.slamZ = p.z;
        } else if (dist > e.radius + PLAYER_RADIUS + 0.4) {
          vx = nx * e.speed;
          vz = nz * e.speed;
        }
        if (e.attackCd <= 0) {
          e.attackCd = burstEvery;
          e.burstAngle += 0.37;
          const n = e.enraged ? 16 : 12;
          for (let i = 0; i < n; i++) {
            const a = e.burstAngle + (i / n) * Math.PI * 2;
            this.fireEnemyShot(e, Math.sin(a), Math.cos(a), 0, 9.5, 0.8);
          }
        }
        if (dist <= e.radius + PLAYER_RADIUS + 0.3 && e.lunge <= 0) {
          e.lunge = 0.7;
          this.hitPlayer(e.damage, e.x, e.z, 4.5);
          if (this.phase === "dead") return;
        }
      }

      // Move
      const slow = e.slamTimer > 0 ? 0.12 : 1;
      e.x += vx * dt * slow;
      e.z += vz * dt * slow;
      e.moving = Math.hypot(vx, vz) > 0.4;
      if (e.moving) e.walkPhase += dt * (4 + e.speed * 1.1);
      e.angle = approachAngle(e.angle, Math.atan2(faceX, faceZ), 1 - Math.exp(-dt * 8));

      // Keep inside arena
      const er = Math.hypot(e.x, e.z);
      const elim = ARENA_RADIUS - e.radius - 0.2;
      if (er > elim) {
        e.x = (e.x / er) * elim;
        e.z = (e.z / er) * elim;
      }
    }

    // Soft separation between enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * 0.5;
          const am = a.kind === "foreman" ? 0.15 : 1;
          const bm = b.kind === "foreman" ? 0.15 : 1;
          a.x -= dx * push * am;
          a.z -= dz * push * am;
          b.x += dx * push * bm;
          b.z += dz * push * bm;
        }
      }
    }

    // Separation from player keeps melee readable
    for (const e of this.enemies) {
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const min = e.radius + PLAYER_RADIUS;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = min - d;
        e.x += (dx / d) * push;
        e.z += (dz / d) * push;
      }
    }
  }

  private fireEnemyShot(
    e: Enemy,
    nx: number,
    nz: number,
    angleJitter: number,
    speed = 11,
    dmgMult = 1,
  ): void {
    if (this.enemyShots.length >= MAX_SHOTS) return;
    const p = this.player;
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    let ax = dx / d;
    let az = dz / d;
    if (angleJitter !== 0) {
      const a = Math.atan2(ax, az) + angleJitter;
      ax = Math.sin(a);
      az = Math.cos(a);
    } else {
      // slight inaccuracy
      const a = Math.atan2(ax, az) + (this.rng() - 0.5) * 0.1;
      ax = Math.sin(a);
      az = Math.cos(a);
    }
    const sx = e.x + ax * (e.radius + 0.3);
    const sz = e.z + az * (e.radius + 0.3);
    this.enemyShots.push({
      id: this.nextId++,
      x: sx,
      z: sz,
      vx: ax * speed,
      vz: az * speed,
      life: 3.2,
      damage: e.damage * 0.7 * dmgMult,
      radius: e.kind === "foreman" ? 0.42 : 0.32,
      kind: e.kind,
    });
    this.emit({ type: "enemyShot", x: sx, z: sz, kind: e.kind });
  }

  private resolveSlam(e: Enemy): void {
    const p = this.player;
    const d = Math.hypot(p.x - e.slamX, p.z - e.slamZ);
    this.emit({ type: "slam", x: e.slamX, z: e.slamZ, radius: e.slamRadius });
    if (d <= e.slamRadius + PLAYER_RADIUS * 0.4) {
      this.hitPlayer(e.damage * 1.45, e.slamX, e.slamZ, 7.5);
    }
  }

  private updateEnemyShots(dt: number): void {
    const p = this.player;
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.life -= dt;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d <= PLAYER_RADIUS + s.radius) {
        this.enemyShots.splice(i, 1);
        this.hitPlayer(s.damage, s.x - s.vx * 0.1, s.z - s.vz * 0.1, 1.8);
        if (this.phase === "dead") return;
        continue;
      }
      if (s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_RADIUS + 1.5) {
        this.enemyShots.splice(i, 1);
      }
    }
  }

  private hitPlayer(amount: number, fromX: number, fromZ: number, knock: number): void {
    const p = this.player;
    if (this.phase === "dead") return;
    if (p.invuln > 0 || p.dashInvuln > 0) return;
    const cls = CLASSES[this.classId];
    const resist = clamp(cls.damageResist + (p.rampage > 0 ? 0.25 : 0), 0, 0.75);
    let dmg = amount * (1 - resist);
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      dmg -= absorbed;
      if (p.shield <= 0.001) {
        p.shield = 0;
        this.emit({ type: "shieldBreak", x: p.x, z: p.z });
      }
    }
    p.shieldTimer = cls.shieldDelay;
    p.invuln = 0.22;

    // Knockback away from source
    const dx = p.x - fromX;
    const dz = p.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    p.vx += (dx / d) * knock * 4;
    p.vz += (dz / d) * knock * 4;

    if (dmg > 0.5) {
      p.hp -= dmg;
      if (p.hp <= 0) {
        p.hp = 0;
        this.phase = "dead";
        this.emit({ type: "hurt", amount: dmg, x: p.x, z: p.z, fatal: true });
        this.emit({ type: "death", x: p.x, z: p.z });
        return;
      }
    }
    this.emit({ type: "hurt", amount: amount * (1 - resist), x: p.x, z: p.z, fatal: false });
  }

  private updateDrops(dt: number): void {
    const p = this.player;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.age > 45) {
        this.drops.splice(i, 1);
        continue;
      }
      if (d.kind === "weapon" || d.age < 0.3) continue;
      const dist = Math.hypot(p.x - d.x, p.z - d.z);
      if (dist > 1.7) continue;
      if (d.kind === "health") {
        if (p.hp >= p.maxHp) continue;
        p.hp = Math.min(p.maxHp, p.hp + d.amount);
        this.drops.splice(i, 1);
        this.emit({ type: "pickup", x: d.x, z: d.z, kind: "health" });
      } else if (d.kind === "shield") {
        if (p.shield >= p.maxShield) continue;
        p.shield = Math.min(p.maxShield, p.shield + d.amount);
        this.drops.splice(i, 1);
        this.emit({ type: "pickup", x: d.x, z: d.z, kind: "shield" });
      }
    }
  }

  private updateTurrets(dt: number): void {
    const p = this.player;
    const cls = CLASSES[this.classId];
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.turrets.splice(i, 1);
        continue;
      }
      t.cd -= dt;
      const target = this.nearestEnemy(t.x, t.z, 22);
      if (target) {
        const want = Math.atan2(target.x - t.x, target.z - t.z);
        t.angle = approachAngle(t.angle, want, 1 - Math.exp(-dt * 14));
        if (t.cd <= 0) {
          t.cd = 0.24;
          const base = 15;
          const crit = this.rng() < 0.12;
          this.resolveHitscan(t.x, t.z, t.angle, 24, base, crit, 1.8, 0, 0.9, "sidearm", true);
          this.emit({
            type: "shot",
            x: t.x,
            z: t.z,
            angle: t.angle,
            archetype: "sidearm",
            rarity: "rare",
            crit,
            pellets: 1,
            spread: 0.02,
            range: 24,
            turret: true,
          });
        }
      } else {
        t.angle += dt * 0.8;
      }
    }
  }

  private updateWaves(dt: number): void {
    if (this.phase === "intermission") {
      this.intermission -= dt;
      if (this.intermission <= 0) {
        this.intermission = 0;
        this.phase = "combat";
        this.beginWave(this.wave + 1);
      }
      return;
    }
    if (this.phase === "combat" && this.queue.length === 0 && this.enemies.length === 0) {
      const bonus = 40 + this.wave * 15;
      this.score += bonus;
      this.phase = "intermission";
      this.intermission = 3.1;
      this.emit({ type: "waveClear", wave: this.wave, bonus });
      this.setBanner(`WAVE ${this.wave} CLEAR`, `+${bonus} scrap bonus`, "good", 2.0);
    }
  }

  // ---- Player actions ----

  reload(): void {
    const p = this.player;
    if (this.phase === "dead") return;
    const st = this.activeStats();
    if (p.reloadTimer > 0 || p.ammo >= st.mag) return;
    p.reloadTimer = st.reload;
    p.reloadTotal = st.reload;
    this.emit({ type: "reload" });
  }

  swapWeapon(): void {
    this.selectSlot(this.player.active === 0 ? 1 : 0);
  }

  selectSlot(i: number): void {
    const p = this.player;
    if (this.phase === "dead" || (i !== 0 && i !== 1) || i === p.active) return;
    p.slotAmmo[p.active] = p.ammo;
    p.active = i;
    p.ammo = p.slotAmmo[i];
    p.reloadTimer = 0;
    p.reloadTotal = 0;
    p.fireCd = Math.max(p.fireCd, 0.22);
    this.emit({ type: "swap" });
  }

  useAbility(): void {
    const p = this.player;
    if (this.phase === "dead" || p.abilityCd > 0) return;
    const cls = CLASSES[this.classId];
    const cd = cls.ability.cooldown;
    if (cls.ability.id === "turret") {
      if (this.turrets.length >= 2) this.turrets.shift();
      const tx = clamp(p.x + Math.sin(p.angle) * 1.8 + Math.cos(p.angle) * 1.1, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
      const tz = clamp(p.z + Math.cos(p.angle) * 1.8 - Math.sin(p.angle) * 1.1, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
      this.turrets.push({ x: tx, z: tz, life: 8, maxLife: 8, cd: 0.2, angle: p.angle });
      p.abilityCd = cd;
    } else if (cls.ability.id === "dash") {
      p.dashTimer = p.dashMax;
      p.dashDirX = Math.sin(p.aimAngle);
      p.dashDirZ = Math.cos(p.aimAngle);
      p.dashInvuln = 0.48;
      p.critReady = true;
      p.abilityCd = cd;
    } else if (cls.ability.id === "overdrive") {
      p.rampage = 5;
      p.abilityCd = cd;
    } else {
      p.shield = p.maxShield;
      p.shieldTimer = cls.shieldDelay;
      p.invuln = Math.max(p.invuln, 1.3);
      p.abilityCd = cd;
      const radius = 6.5;
      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d <= radius + e.radius * 0.5) {
          const inv = d > 0.01 ? 1 / d : 0;
          const dmg = (58 + p.level * 6) * cls.damageMult;
          this.damageEnemy(e, dmg, dx * inv, dz * inv, 10);
        }
      }
      this.emit({ type: "explosion", x: p.x, z: p.z, radius, color: cls.accent });
    }
    this.emit({ type: "ability", classId: this.classId, name: cls.ability.name });
  }

  interact(): boolean {
    const drop = this.getNearbyDrop();
    if (!drop || !drop.weapon) return false;
    const p = this.player;
    if (this.phase === "dead") return false;
    const old = p.slots[p.active];
    p.slots[p.active] = drop.weapon;
    p.slotAmmo[p.active] = weaponStats(drop.weapon).mag;
    p.ammo = p.slotAmmo[p.active];
    p.reloadTimer = 0;
    p.reloadTotal = 0;
    p.fireCd = Math.max(p.fireCd, 0.25);
    drop.weapon = old;
    drop.age = 0;
    this.emit({ type: "pickup", x: drop.x, z: drop.z, kind: "weapon", rarity: p.slots[p.active].rarity });
    this.emit({ type: "swap" });
    return true;
  }

  getNearbyDrop(): Drop | null {
    const p = this.player;
    let best: Drop | null = null;
    let bestDist = INTERACT_RANGE;
    for (const d of this.drops) {
      if (d.kind !== "weapon" || !d.weapon) continue;
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  nearestEnemy(x: number, z: number, maxDist: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  getHud(): HudSnapshot {
    const p = this.player;
    const cls = CLASSES[this.classId];
    const st = this.activeStats();
    const toHud = (w: Weapon): HudWeapon => {
      const ws = weaponStats(w);
      return {
        name: w.name,
        rarity: w.rarity,
        archetype: w.archetype,
        level: w.level,
        mods: w.mods,
        dps: weaponDps(w),
        mag: ws.mag,
        auto: true,
      };
    };
    const boss = this.enemies.find((e) => e.kind === "foreman");
    const drop = this.getNearbyDrop();
    let nearDrop: HudNearDrop | null = null;
    if (drop && drop.weapon) {
      const ws = weaponStats(drop.weapon);
      nearDrop = {
        id: drop.id,
        kind: "weapon",
        name: drop.weapon.name,
        rarity: drop.weapon.rarity,
        dps: weaponDps(drop.weapon),
        diff: weaponDps(drop.weapon) - weaponDps(this.activeWeapon()),
        archetype: drop.weapon.archetype,
        weaponLevel: drop.weapon.level,
        mods: drop.weapon.mods,
        mag: ws.mag,
      };
    }
    return {
      phase: this.phase,
      classId: this.classId,
      wave: this.wave,
      score: this.score,
      kills: this.kills,
      time: this.time,
      enemies: this.enemies.length,
      enemiesLeft: this.enemies.length + this.queue.length,
      boss: boss ? { name: BOSS_NAME, hp: Math.max(0, boss.hp), maxHp: boss.maxHp, enraged: boss.enraged } : null,
      hp: Math.max(0, p.hp),
      maxHp: p.maxHp,
      shield: Math.max(0, p.shield),
      maxShield: p.maxShield,
      xp: p.xp,
      xpNext: p.xpNext,
      level: p.level,
      active: p.active,
      slots: [toHud(p.slots[0]), toHud(p.slots[1])],
      ammo: p.ammo,
      mag: st.mag,
      reloading: p.reloadTimer > 0,
      reload: p.reloadTotal > 0 ? 1 - p.reloadTimer / p.reloadTotal : 0,
      reloadLeft: Math.max(0, p.reloadTimer),
      ability: { name: cls.ability.name, desc: cls.ability.desc, cd: p.abilityCd, max: cls.ability.cooldown },
      rampage: p.rampage,
      critReady: p.critReady,
      turretLife: this.turrets.length > 0 ? Math.max(...this.turrets.map((t) => t.life)) : 0,
      nearDrop,
      banner: this.banner,
      intermission: this.phase === "intermission" || this.phase === "prep" ? Math.max(0, this.intermission) : 0,
      nextBoss: (this.wave + 1) % BOSS_EVERY === 0,
      dashActive: p.dashTimer > 0,
    };
  }
}
