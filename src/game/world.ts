import type { ClassId, HeroClass } from "@/lib/classes";
import {
  KIND_META,
  MOD_META,
  RARITY_META,
  rollWeapon,
  starterWeapon,
  type Rarity,
  type Weapon,
  type WeaponKind,
} from "@/lib/loot";

export const ARENA_RADIUS = 21;
export const PLAYER_RADIUS = 0.55;
export const STEP = 1 / 60;
const DASH_SPEED = 34;

export type GameStatus = "ready" | "running" | "dead";
export type EnemyType = "scrapper" | "gunner" | "brute" | "boss";

export interface InputState {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  firing: boolean;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  aimX: number;
  aimZ: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  xp: number;
  xpNext: number;
  reloadT: number;
  reloadDuration: number;
  fireCd: number;
  abilityCd: number;
  dashT: number;
  dashX: number;
  dashZ: number;
  invulnT: number;
  critShot: boolean;
  rampageT: number;
  aegisT: number;
  shieldDelay: number;
  hitT: number;
  weapons: (Weapon | null)[];
  activeSlot: number;
}

export interface Enemy {
  id: number;
  type: EnemyType;
  elite: boolean;
  alive: boolean;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  damage: number;
  xp: number;
  score: number;
  facing: number;
  attackCd: number;
  burstCd: number;
  state: "chase" | "windup";
  stateT: number;
  stateMax: number;
  strafeDir: number;
  strafeT: number;
  hitT: number;
  addsTriggered: number;
}

export interface EnemyShot {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  damage: number;
  life: number;
}

export interface Turret {
  id: number;
  x: number;
  z: number;
  angle: number;
  ttl: number;
  cd: number;
}

export interface Drop {
  id: number;
  kind: "weapon" | "health";
  x: number;
  z: number;
  weapon?: Weapon;
  age: number;
  ttl: number;
}

export interface Banner {
  id: number;
  text: string;
  sub: string;
  tone: "wave" | "boss" | "level" | "info";
}

export type GameEvent =
  | {
      type: "shot";
      from: "player" | "turret";
      x: number;
      z: number;
      tx: number;
      tz: number;
      kind: WeaponKind;
      color: string;
    }
  | { type: "explosion"; x: number; z: number; radius: number; color: string }
  | { type: "hit"; x: number; z: number; crit: boolean }
  | { type: "kill"; x: number; z: number; enemy: EnemyType; elite: boolean }
  | { type: "hurt"; x: number; z: number; shield: boolean }
  | { type: "shieldBreak"; x: number; z: number }
  | { type: "pickup"; x: number; z: number; rarity: Rarity; kind: "weapon" | "health" }
  | { type: "ability"; x: number; z: number; classId: ClassId }
  | { type: "enemyShot"; x: number; z: number }
  | { type: "slam"; x: number; z: number; radius: number }
  | { type: "spawn"; x: number; z: number; boss: boolean }
  | { type: "wave"; wave: number }
  | { type: "waveClear" }
  | { type: "levelUp" }
  | { type: "death"; x: number; z: number }
  | { type: "swap" }
  | { type: "reload" }
  | { type: "reloaded" };

export interface HudWeapon {
  name: string;
  kind: WeaponKind;
  kindLabel: string;
  rarity: Rarity;
  rarityLabel: string;
  color: string;
  damage: number;
  fireRate: number;
  magSize: number;
  ammo: number;
  dps: number;
  mods: string[];
}

export interface HudSnapshot {
  status: GameStatus;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  xp: number;
  xpNext: number;
  wave: number;
  active: boolean;
  enemiesLeft: number;
  intermission: number;
  score: number;
  kills: number;
  timeMs: number;
  weapons: (HudWeapon | null)[];
  activeSlot: number;
  reloadPct: number;
  reloading: boolean;
  abilityCd: number;
  abilityMax: number;
  abilityReady: boolean;
  buffs: { crit: boolean; rampage: number; aegis: number; dash: boolean };
  boss: { frac: number; name: string } | null;
  nearDrop: {
    name: string;
    kindLabel: string;
    rarity: Rarity;
    rarityLabel: string;
    color: string;
    dps: number;
    dmgDelta: number;
    full: boolean;
  } | null;
  banner: Banner | null;
}

interface EnemyBase {
  hp: number;
  speed: number;
  damage: number;
  r: number;
  xp: number;
  score: number;
}

const ENEMY_BASE: Record<EnemyType, EnemyBase> = {
  scrapper: { hp: 36, speed: 5.2, damage: 10, r: 0.6, xp: 12, score: 25 },
  gunner: { hp: 30, speed: 3.4, damage: 13, r: 0.65, xp: 15, score: 35 },
  brute: { hp: 155, speed: 2.5, damage: 26, r: 1.15, xp: 45, score: 120 },
  boss: { hp: 620, speed: 2.6, damage: 30, r: 2.2, xp: 140, score: 500 },
};

export const BOSS_NAME = "FOREMAN";

function clampArena(x: number, z: number, margin = 0) {
  const limit = ARENA_RADIUS - margin;
  const d = Math.hypot(x, z);
  if (d > limit && d > 0.0001) {
    return { x: (x / d) * limit, z: (z / d) * limit };
  }
  return { x, z };
}

export class Game {
  readonly hero: HeroClass;
  status: GameStatus = "ready";
  time = 0;
  runMs = 0;
  wave = 0;
  kills = 0;
  bossKills = 0;
  score = 0;
  player: PlayerState;
  enemies: Enemy[] = [];
  shots: EnemyShot[] = [];
  drops: Drop[] = [];
  turrets: Turret[] = [];
  events: GameEvent[] = [];
  banner: Banner | null = null;
  phase: "intermission" | "spawning" = "intermission";
  intermissionT = 1.4;
  private bannerT = 0;
  private bannerSeq = 1;
  private spawnQueue: { at: number; type: EnemyType; elite: boolean }[] = [];
  private input: InputState = { moveX: 0, moveZ: 0, aimX: 0, aimZ: -10, firing: false };
  private nextId = 1;

  constructor(hero: HeroClass) {
    this.hero = hero;
    this.player = this.freshPlayer();
  }

  private freshPlayer(): PlayerState {
    const h = this.hero;
    return {
      x: 0,
      z: 3,
      vx: 0,
      vz: 0,
      aimX: 0,
      aimZ: -1,
      hp: h.hp,
      maxHp: h.hp,
      shield: h.shield,
      maxShield: h.shield,
      level: 1,
      xp: 0,
      xpNext: 60,
      reloadT: 0,
      reloadDuration: 0,
      fireCd: 0,
      abilityCd: 0,
      dashT: 0,
      dashX: 0,
      dashZ: 0,
      invulnT: 0,
      critShot: false,
      rampageT: 0,
      aegisT: 0,
      shieldDelay: 0,
      hitT: 0,
      weapons: [starterWeapon(), null],
      activeSlot: 0,
    };
  }

  reset() {
    this.status = "ready";
    this.time = 0;
    this.runMs = 0;
    this.wave = 0;
    this.kills = 0;
    this.bossKills = 0;
    this.score = 0;
    this.player = this.freshPlayer();
    this.enemies = [];
    this.shots = [];
    this.drops = [];
    this.turrets = [];
    this.events = [];
    this.banner = null;
    this.bannerT = 0;
    this.phase = "intermission";
    this.intermissionT = 1.4;
    this.spawnQueue = [];
    this.input = { moveX: 0, moveZ: 0, aimX: 0, aimZ: -10, firing: false };
  }

  start() {
    if (this.status !== "ready") return;
    this.status = "running";
    this.phase = "intermission";
    this.intermissionT = 1.4;
    this.setBanner({ text: "SCRAPLINE ARENA", sub: "Survive the waves", tone: "info" });
  }

  restart() {
    this.reset();
    this.start();
  }

  setInput(input: InputState) {
    this.input = input;
  }

  drainEvents(): GameEvent[] {
    const list = this.events;
    this.events = [];
    return list;
  }

  get activeWeapon(): Weapon | null {
    return this.player.weapons[this.player.activeSlot];
  }

  private setBanner(banner: Omit<Banner, "id">) {
    this.banner = { ...banner, id: this.bannerSeq++ };
    this.bannerT = 2.75;
  }

  step(dt: number) {
    if (this.status !== "running") return;
    this.time += dt;
    this.runMs += dt * 1000;
    this.updateTimers(dt);
    this.updateWave(dt);
    this.updatePlayer(dt);
    this.updateTurrets(dt);
    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updateDrops(dt);
    this.separateEnemies();
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.banner = null;
    }
  }

  private updateTimers(dt: number) {
    const p = this.player;
    const h = this.hero;
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.abilityCd = Math.max(0, p.abilityCd - dt);
    if (p.invulnT > 0) p.invulnT = Math.max(0, p.invulnT - dt);
    if (p.rampageT > 0) p.rampageT = Math.max(0, p.rampageT - dt);
    if (p.aegisT > 0) p.aegisT = Math.max(0, p.aegisT - dt);
    if (p.hitT > 0) p.hitT = Math.max(0, p.hitT - dt);
    if (p.shieldDelay > 0) p.shieldDelay = Math.max(0, p.shieldDelay - dt);
    if (p.shieldDelay <= 0 && p.shield < p.maxShield) {
      p.shield = Math.min(p.maxShield, p.shield + h.shieldRegen * dt);
    }
    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) {
        p.reloadT = 0;
        const w = this.activeWeapon;
        if (w && w.ammo < w.magSize) {
          w.ammo = w.magSize;
          this.events.push({ type: "reloaded" });
        }
      }
    }
  }

  // ---------------------------------------------------------------- waves

  private updateWave(dt: number) {
    if (this.phase === "spawning") {
      while (this.spawnQueue.length && this.spawnQueue[0].at <= this.time) {
        const item = this.spawnQueue.shift()!;
        this.spawnEnemy(item.type, item.elite);
      }
      if (!this.spawnQueue.length && this.enemies.length === 0) {
        this.waveCleared();
      }
      return;
    }
    this.intermissionT -= dt;
    if (this.intermissionT <= 0) {
      this.beginWave(this.wave + 1);
    }
  }

  private waveCleared() {
    const bonus = 100 * this.wave;
    this.score += bonus;
    this.phase = "intermission";
    this.intermissionT = 3.6;
    this.setBanner({
      text: `WAVE ${this.wave} CLEARED`,
      sub: `+${bonus} pts · next wave incoming`,
      tone: "info",
    });
    this.events.push({ type: "waveClear" });
    const ang = Math.random() * Math.PI * 2;
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    this.spawnDrop(
      "weapon",
      this.player.x + dx * 3.2,
      this.player.z + dz * 3.2,
      rollWeapon(this.wave, { luck: 0.12 }),
    );
    if (this.player.hp < this.player.maxHp * 0.72) {
      this.spawnDrop("health", this.player.x - dx * 2.4, this.player.z - dz * 2.4);
    }
  }

  private beginWave(n: number) {
    this.wave = n;
    this.phase = "spawning";
    const boss = n % 5 === 0;
    const count = boss ? 3 + Math.floor(n / 5) * 2 : Math.min(30, 4 + Math.floor(n * 1.45));
    const regular: { type: EnemyType; elite: boolean }[] = [];
    for (let i = 0; i < count; i++) {
      let type: EnemyType = "scrapper";
      const roll = Math.random();
      if (n >= 4 && roll < 0.13 + n * 0.004) type = "brute";
      else if (n >= 2 && roll < 0.48) type = "gunner";
      const elite = n >= 3 && Math.random() < Math.min(0.22, 0.05 + n * 0.007);
      regular.push({ type, elite });
    }
    for (let i = regular.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [regular[i], regular[j]] = [regular[j], regular[i]];
    }
    this.spawnQueue = [];
    if (boss) {
      this.spawnQueue.push({ at: this.time + 0.9, type: "boss", elite: false });
    }
    let delay = boss ? 0.7 : 0;
    for (const item of regular) {
      this.spawnQueue.push({ at: this.time + delay, type: item.type, elite: item.elite });
      delay += 0.38 + (item.type === "brute" ? 0.4 : 0);
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);

    if (boss) {
      this.setBanner({ text: "FOREMAN INBOUND", sub: `Wave ${n} · boss fight`, tone: "boss" });
    } else {
      this.setBanner({
        text: `WAVE ${n}`,
        sub: `${this.spawnQueue.length} hostiles inbound`,
        tone: "wave",
      });
    }
    this.events.push({ type: "wave", wave: n });
  }

  private pickSpawnPoint(): { x: number; z: number } {
    const p = this.player;
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 17.4 + Math.random() * 1.6;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (Math.hypot(x - p.x, z - p.z) > 9) return { x, z };
    }
    return { x: -Math.sign(p.x || 1) * 17, z: -Math.sign(p.z || 1) * 17 };
  }

  private spawnEnemy(type: EnemyType, elite: boolean) {
    const pt = this.pickSpawnPoint();
    this.spawnEnemyAt(type, elite, pt.x, pt.z);
  }

  private spawnEnemyAt(type: EnemyType, elite: boolean, sx: number, sz: number) {
    const base = ENEMY_BASE[type];
    const pt = clampArena(sx, sz, Math.min(base.r, 2.2) + 0.4);
    const hpScale = 1 + (this.wave - 1) * 0.17;
    const dmgScale = 1 + (this.wave - 1) * 0.075;
    const spdScale = 1 + (this.wave - 1) * 0.012;
    const p = this.player;
    const enemy: Enemy = {
      id: this.nextId++,
      type,
      elite,
      alive: true,
      x: pt.x,
      z: pt.z,
      hp: base.hp * hpScale * (elite ? 1.8 : 1),
      maxHp: base.hp * hpScale * (elite ? 1.8 : 1),
      r: base.r * (elite ? 1.15 : 1),
      speed: base.speed * spdScale * (elite ? 1.08 : 1),
      damage: base.damage * dmgScale * (elite ? 1.3 : 1),
      xp: Math.round(base.xp * (1 + this.wave * 0.06) * (elite ? 2.5 : 1)),
      score: Math.round(base.score * (elite ? 2.5 : 1)),
      facing: Math.atan2(p.x - pt.x, p.z - pt.z),
      attackCd: 0.5 + Math.random() * 1.2,
      burstCd: 1.8 + Math.random() * 1.6,
      state: "chase",
      stateT: 0,
      stateMax: 1,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeT: 1.2 + Math.random() * 1.6,
      hitT: 0,
      addsTriggered: 0,
    };
    this.enemies.push(enemy);
    this.events.push({ type: "spawn", x: pt.x, z: pt.z, boss: type === "boss" });
  }

  // --------------------------------------------------------------- player

  private updatePlayer(dt: number) {
    const p = this.player;

    const ax = this.input.aimX - p.x;
    const az = this.input.aimZ - p.z;
    const al = Math.hypot(ax, az);
    if (al > 0.25) {
      p.aimX = ax / al;
      p.aimZ = az / al;
    }

    let mx = this.input.moveX;
    let mz = this.input.moveZ;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) {
      mx /= ml;
      mz /= ml;
    }

    if (p.dashT > 0) {
      p.x += p.dashX * DASH_SPEED * dt;
      p.z += p.dashZ * DASH_SPEED * dt;
      p.vx = p.dashX * DASH_SPEED;
      p.vz = p.dashZ * DASH_SPEED;
      p.dashT = Math.max(0, p.dashT - dt);
    } else {
      const speed = this.hero.speed;
      const blend = Math.min(1, 20 * dt);
      p.vx += (mx * speed - p.vx) * blend;
      p.vz += (mz * speed - p.vz) * blend;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
    }

    const clamped = clampArena(p.x, p.z, 0.85);
    if (clamped.x !== p.x || clamped.z !== p.z) {
      p.x = clamped.x;
      p.z = clamped.z;
      p.vx = 0;
      p.vz = 0;
    }

    if (this.input.firing) this.tryFire();
  }

  private tryFire() {
    const p = this.player;
    const w = this.activeWeapon;
    if (!w) return;
    if (p.fireCd > 0 || p.reloadT > 0) return;
    if (w.ammo <= 0) {
      this.beginReload();
      return;
    }
    w.ammo -= 1;
    p.fireCd = 1 / w.fireRate;

    const dmgMult =
      (1 + 0.04 * (p.level - 1)) * this.hero.damageMult * (p.rampageT > 0 ? 1.5 : 1);
    const critPending = p.critShot;
    if (critPending) p.critShot = false;
    const crit = critPending || Math.random() < this.hero.critChance;

    const baseAngle = Math.atan2(p.aimX, p.aimZ);
    const color = w.rarity === "common" ? "#ffe6a3" : RARITY_META[w.rarity].color;
    const ox = p.x + p.aimX * 0.95;
    const oz = p.z + p.aimZ * 0.95;

    for (let i = 0; i < w.pellets; i++) {
      let angle = baseAngle;
      if (w.pellets > 1) {
        const frac = i / Math.max(1, w.pellets - 1) - 0.5;
        angle += frac * w.spread * 1.2 + (Math.random() - 0.5) * w.spread * 0.8;
      } else {
        angle += (Math.random() - 0.5) * 2 * w.spread;
      }
      this.fireRay({
        ox,
        oz,
        dx: Math.sin(angle),
        dz: Math.cos(angle),
        weapon: w,
        dmgMult,
        crit,
        color,
        from: "player",
      });
    }

    if (w.ammo <= 0) this.beginReload();
  }

  private fireRay(o: {
    ox: number;
    oz: number;
    dx: number;
    dz: number;
    weapon: Weapon;
    dmgMult: number;
    crit: boolean;
    color: string;
    from: "player" | "turret";
  }) {
    const w = o.weapon;
    const maxRange = 26;
    const hits: { enemy: Enemy; t: number }[] = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const ex = e.x - o.ox;
      const ez = e.z - o.oz;
      const t = ex * o.dx + ez * o.dz;
      if (t < -1) continue;
      const perp2 = ex * ex + ez * ez - t * t;
      const rr = e.r + 0.3;
      if (perp2 > rr * rr) continue;
      const back = Math.sqrt(Math.max(0, rr * rr - perp2));
      const tHit = Math.max(0, t - back);
      if (tHit > maxRange) continue;
      hits.push({ enemy: e, t: tHit });
    }
    hits.sort((a, b) => a.t - b.t);

    const selected = hits.slice(0, 1 + w.pierce);
    let endX = o.ox + o.dx * maxRange;
    let endZ = o.oz + o.dz * maxRange;

    if (w.aoe > 0) {
      const target = selected[0];
      if (target) {
        endX = o.ox + o.dx * target.t;
        endZ = o.oz + o.dz * target.t;
      }
      this.events.push({
        type: "shot",
        from: o.from,
        x: o.ox,
        z: o.oz,
        tx: endX,
        tz: endZ,
        kind: w.kind,
        color: o.color,
      });
      this.explode(endX, endZ, w.aoe, w.damage * o.dmgMult * (o.crit ? 2 : 1), o.crit, o.color);
      return;
    }

    if (selected.length > 0) {
      const last = selected[selected.length - 1];
      endX = o.ox + o.dx * last.t;
      endZ = o.oz + o.dz * last.t;
    }

    this.events.push({
      type: "shot",
      from: o.from,
      x: o.ox,
      z: o.oz,
      tx: endX,
      tz: endZ,
      kind: w.kind,
      color: o.color,
    });

    for (const hit of selected) {
      if (!hit.enemy.alive) continue;
      const hx = o.ox + o.dx * hit.t;
      const hz = o.oz + o.dz * hit.t;
      const dmg = w.damage * o.dmgMult * (o.crit ? 2 : 1);
      this.dealDamage(hit.enemy, dmg, o.crit, hx, hz);
      if (w.mods.includes("blast")) {
        this.explode(hx, hz, 1.8, dmg * 0.35, false, o.color, hit.enemy);
      }
    }
  }

  private explode(
    x: number,
    z: number,
    radius: number,
    dmg: number,
    crit: boolean,
    color: string,
    exclude?: Enemy,
  ) {
    this.events.push({ type: "explosion", x, z, radius, color });
    for (const e of [...this.enemies]) {
      if (!e.alive || e === exclude) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d <= radius + e.r) {
        const falloff = 1 - 0.3 * Math.min(1, d / radius);
        this.dealDamage(e, dmg * falloff, crit, e.x, e.z);
      }
    }
  }

  private dealDamage(e: Enemy, amount: number, crit: boolean, hx: number, hz: number) {
    if (!e.alive) return;
    amount = Math.max(1, amount);
    e.hp -= amount;
    e.hitT = 0.12;
    this.events.push({ type: "hit", x: hx, z: hz, crit });
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy) {
    if (!e.alive) return;
    e.alive = false;
    this.enemies = this.enemies.filter((en) => en !== e);
    this.kills += 1;
    if (e.type === "boss") this.bossKills += 1;
    this.score += Math.round(e.score * (1 + this.wave * 0.08));
    this.gainXp(e.xp);
    this.events.push({ type: "kill", x: e.x, z: e.z, enemy: e.type, elite: e.elite });

    const p = this.player;
    if (p.rampageT > 0 && p.hp > 0) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12);
    }

    const jitter = () => (Math.random() - 0.5) * 1.3;
    if (Math.random() < (p.hp < p.maxHp * 0.6 ? 0.3 : 0.12)) {
      this.spawnDrop("health", e.x + jitter(), e.z + jitter());
    }
    const weaponChance = e.type === "boss" ? 1 : e.elite ? 0.5 : 0.11;
    if (Math.random() < weaponChance) {
      const luck = e.type === "boss" ? 0.35 : e.elite ? 0.15 : 0;
      const minRarity = e.type === "boss" ? "epic" : undefined;
      this.spawnDrop(
        "weapon",
        e.x + jitter(),
        e.z + jitter(),
        rollWeapon(this.wave + (e.elite ? 1 : 0), { minRarity, luck }),
      );
    }
  }

  private gainXp(amount: number) {
    const p = this.player;
    p.xp += amount;
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level += 1;
      p.xpNext = Math.round(p.xpNext * 1.22 + 12);
      p.maxHp += 12;
      p.hp = Math.min(p.maxHp, p.hp + 25);
      this.events.push({ type: "levelUp" });
      this.setBanner({
        text: "LEVEL UP",
        sub: `Level ${p.level} · +12 max health`,
        tone: "level",
      });
    }
  }

  private damagePlayer(amount: number) {
    const p = this.player;
    if (p.hp <= 0) return;
    if (p.dashT > 0 || p.invulnT > 0 || p.aegisT > 0) return;
    if (p.rampageT > 0) amount *= 0.5;
    amount = Math.max(1, amount);
    p.hitT = 0.18;
    p.shieldDelay = this.hero.shieldDelay;

    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, amount);
      p.shield -= absorbed;
      amount -= absorbed;
      this.events.push({ type: "hurt", x: p.x, z: p.z, shield: true });
      if (p.shield <= 0) this.events.push({ type: "shieldBreak", x: p.x, z: p.z });
    } else {
      this.events.push({ type: "hurt", x: p.x, z: p.z, shield: false });
    }

    if (amount > 0) p.hp = Math.max(0, p.hp - amount);
    if (p.hp <= 0) {
      this.status = "dead";
      this.banner = null;
      this.events.push({ type: "death", x: p.x, z: p.z });
    }
  }

  // ------------------------------------------------------------ abilities

  useAbility() {
    if (this.status !== "running") return;
    const p = this.player;
    const h = this.hero;
    if (p.hp <= 0 || p.abilityCd > 0) return;
    p.abilityCd = h.abilityCooldown;
    this.events.push({ type: "ability", x: p.x, z: p.z, classId: h.id });

    switch (h.id) {
      case "bolt": {
        const pt = clampArena(p.x + p.aimX * 2.0, p.z + p.aimZ * 2.0, 1.2);
        this.turrets.push({
          id: this.nextId++,
          x: pt.x,
          z: pt.z,
          angle: Math.atan2(p.aimX, p.aimZ),
          ttl: 10,
          cd: 0.2,
        });
        break;
      }
      case "vex": {
        let dx = this.input.moveX;
        let dz = this.input.moveZ;
        const l = Math.hypot(dx, dz);
        if (l > 0.15) {
          dx /= l;
          dz /= l;
        } else {
          dx = p.aimX;
          dz = p.aimZ;
        }
        p.dashX = dx;
        p.dashZ = dz;
        p.dashT = 0.2;
        p.invulnT = Math.max(p.invulnT, 0.34);
        p.critShot = true;
        break;
      }
      case "bram":
        p.rampageT = 6;
        break;
      case "sable":
        p.aegisT = 3;
        p.invulnT = Math.max(p.invulnT, 3);
        p.shield = p.maxShield;
        p.hp = Math.min(p.maxHp, p.hp + 25);
        break;
    }
  }

  reload() {
    if (this.status !== "running") return;
    this.beginReload();
  }

  private beginReload() {
    const p = this.player;
    const w = this.activeWeapon;
    if (!w || p.reloadT > 0 || w.ammo >= w.magSize) return;
    p.reloadDuration = w.reloadTime * this.hero.reloadMult;
    p.reloadT = p.reloadDuration;
    this.events.push({ type: "reload" });
  }

  swapWeapon() {
    if (this.status !== "running") return;
    const p = this.player;
    if (!p.weapons[0] || !p.weapons[1]) return;
    p.activeSlot = 1 - p.activeSlot;
    this.cancelReload();
    this.events.push({ type: "swap" });
  }

  selectSlot(slot: number) {
    if (this.status !== "running") return;
    const p = this.player;
    if (slot < 0 || slot > 1 || slot === p.activeSlot) return;
    if (!p.weapons[slot]) return;
    p.activeSlot = slot;
    this.cancelReload();
    this.events.push({ type: "swap" });
  }

  private cancelReload() {
    this.player.reloadT = 0;
    this.player.reloadDuration = 0;
    this.player.fireCd = Math.max(this.player.fireCd, 0.12);
  }

  // ---------------------------------------------------------------- loot

  getNearbyDrop(): Drop | null {
    const p = this.player;
    let best: Drop | null = null;
    let bestD = 2.4;
    for (const d of this.drops) {
      if (d.kind !== "weapon") continue;
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  interact() {
    if (this.status !== "running") return;
    const drop = this.getNearbyDrop();
    if (!drop || !drop.weapon) return;
    const p = this.player;
    const picked = drop.weapon;
    let placed = p.activeSlot;
    let replaced: Weapon | null = null;

    if (!p.weapons[0]) {
      p.weapons[0] = picked;
      placed = 0;
    } else if (!p.weapons[1]) {
      p.weapons[1] = picked;
      placed = 1;
    } else {
      replaced = p.weapons[p.activeSlot];
      p.weapons[p.activeSlot] = picked;
      placed = p.activeSlot;
    }

    this.drops = this.drops.filter((d) => d !== drop);
    p.activeSlot = placed;
    this.cancelReload();
    this.events.push({ type: "pickup", x: drop.x, z: drop.z, rarity: picked.rarity, kind: "weapon" });

    if (replaced) {
      const awayX = drop.x - p.x;
      const awayZ = drop.z - p.z;
      const awayLen = Math.hypot(awayX, awayZ) || 1;
      this.spawnDrop("weapon", drop.x + (awayX / awayLen) * 2.4, drop.z + (awayZ / awayLen) * 2.4, replaced);
    }
  }

  private spawnDrop(kind: "weapon" | "health", x: number, z: number, weapon?: Weapon) {
    const pt = clampArena(x, z, 1.1);
    this.drops.push({
      id: this.nextId++,
      kind,
      x: pt.x,
      z: pt.z,
      weapon,
      age: 0,
      ttl: kind === "weapon" ? 45 : 25,
    });
  }

  private updateDrops(dt: number) {
    const p = this.player;
    const next: Drop[] = [];
    for (const d of this.drops) {
      d.age += dt;
      if (d.age > d.ttl) continue;
      if (d.kind === "health" && p.hp < p.maxHp && Math.hypot(d.x - p.x, d.z - p.z) < 1.4) {
        p.hp = Math.min(p.maxHp, p.hp + 26);
        this.events.push({ type: "pickup", x: d.x, z: d.z, rarity: "uncommon", kind: "health" });
        continue;
      }
      next.push(d);
    }
    this.drops = next;
  }

  // --------------------------------------------------------------- enemies

  private fireEnemyOrb(e: Enemy, nx: number, nz: number, damage: number, speed: number) {
    this.shots.push({
      id: this.nextId++,
      x: e.x + nx * (e.r + 0.35),
      z: e.z + nz * (e.r + 0.35),
      vx: nx * speed,
      vz: nz * speed,
      r: 0.32,
      damage,
      life: 4.5,
    });
    this.events.push({ type: "enemyShot", x: e.x, z: e.z });
  }

  private spawnAdds(boss: Enemy, types: EnemyType[]) {
    types.forEach((type, i) => {
      const a = Math.random() * Math.PI * 2;
      const x = boss.x + Math.sin(a) * (boss.r + 2 + i * 0.9);
      const z = boss.z + Math.cos(a) * (boss.r + 2 + i * 0.9);
      this.spawnEnemyAt(type, false, x, z);
    });
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (const e of [...this.enemies]) {
      if (!e.alive) continue;
      if (e.hitT > 0) e.hitT = Math.max(0, e.hitT - dt);
      if (e.attackCd > 0) e.attackCd = Math.max(0, e.attackCd - dt);
      if (e.burstCd > 0) e.burstCd = Math.max(0, e.burstCd - dt);

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;
      e.facing = Math.atan2(nx, nz);

      if (p.hp <= 0) continue;

      if (e.state === "windup") {
        e.stateT -= dt;
        if (e.stateT <= 0) {
          e.state = "chase";
          const radius = e.type === "boss" ? 5.6 : 4.2;
          this.events.push({ type: "slam", x: e.x, z: e.z, radius });
          if (dist <= radius + PLAYER_RADIUS) this.damagePlayer(e.damage);
          e.attackCd = e.type === "boss" ? 2.6 : 2.2;
        }
        continue;
      }

      switch (e.type) {
        case "scrapper": {
          if (dist > e.r + PLAYER_RADIUS - 0.05) {
            e.x += nx * e.speed * dt;
            e.z += nz * e.speed * dt;
          }
          if (dist <= e.r + PLAYER_RADIUS + 0.25 && e.attackCd <= 0) {
            e.attackCd = 0.9;
            this.damagePlayer(e.damage);
          }
          break;
        }
        case "gunner": {
          e.strafeT -= dt;
          if (e.strafeT <= 0) {
            e.strafeDir *= -1;
            e.strafeT = 1.3 + Math.random() * 1.5;
          }
          const perpX = -nz * e.strafeDir;
          const perpZ = nx * e.strafeDir;
          let moveX = perpX * 0.35;
          let moveZ = perpZ * 0.35;
          if (dist > 13.5) {
            moveX += nx;
            moveZ += nz;
          } else if (dist < 8) {
            moveX -= nx;
            moveZ -= nz;
          } else {
            moveX += perpX * 0.5;
            moveZ += perpZ * 0.5;
          }
          const ml = Math.hypot(moveX, moveZ) || 1;
          e.x += (moveX / ml) * e.speed * dt;
          e.z += (moveZ / ml) * e.speed * dt;
          if (e.attackCd <= 0 && dist < 20) {
            e.attackCd = Math.max(1.25, 2.0 - this.wave * 0.015);
            this.fireEnemyOrb(e, nx, nz, e.damage, 10.5);
          }
          break;
        }
        case "brute": {
          if (dist <= 3.5 && e.attackCd <= 0) {
            e.state = "windup";
            e.stateT = 0.62;
            e.stateMax = 0.62;
          } else if (dist > 2.8) {
            e.x += nx * e.speed * dt;
            e.z += nz * e.speed * dt;
          }
          break;
        }
        case "boss": {
          if (e.addsTriggered === 0 && e.hp <= e.maxHp * 0.66) {
            e.addsTriggered = 1;
            this.spawnAdds(e, ["scrapper", "scrapper"]);
          } else if (e.addsTriggered === 1 && e.hp <= e.maxHp * 0.33) {
            e.addsTriggered = 2;
            this.spawnAdds(e, ["scrapper", "gunner", "scrapper"]);
          }
          if (e.burstCd <= 0 && dist < 22) {
            e.burstCd = 3.1;
            const count = 12;
            const offset = Math.random() * Math.PI * 2;
            for (let i = 0; i < count; i++) {
              const a = offset + (i / count) * Math.PI * 2;
              this.shots.push({
                id: this.nextId++,
                x: e.x + Math.sin(a) * (e.r + 0.4),
                z: e.z + Math.cos(a) * (e.r + 0.4),
                vx: Math.sin(a) * 8.6,
                vz: Math.cos(a) * 8.6,
                r: 0.34,
                damage: e.damage * 0.42,
                life: 4.5,
              });
            }
            this.events.push({ type: "enemyShot", x: e.x, z: e.z });
          }
          if (dist <= 4.4 && e.attackCd <= 0) {
            e.state = "windup";
            e.stateT = 0.8;
            e.stateMax = 0.8;
          } else if (dist > 3.6) {
            e.x += nx * e.speed * dt;
            e.z += nz * e.speed * dt;
          }
          break;
        }
      }
    }
  }

  private separateEnemies() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minD = a.r + b.r + 0.15;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const overlap = minD - d;
        const nx = dx / d;
        const nz = dz / d;
        const wa = b.r / (a.r + b.r);
        const wb = a.r / (a.r + b.r);
        a.x -= nx * overlap * wa;
        a.z -= nz * overlap * wa;
        b.x += nx * overlap * wb;
        b.z += nz * overlap * wb;
      }
    }
    for (const e of list) {
      const pt = clampArena(e.x, e.z, Math.min(e.r, 2.2) + 0.1);
      e.x = pt.x;
      e.z = pt.z;
    }
  }

  private updateShots(dt: number) {
    const p = this.player;
    const next: EnemyShot[] = [];
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.life -= dt;
      if (s.life <= 0) continue;
      if (Math.hypot(s.x, s.z) > ARENA_RADIUS + 0.6) continue;
      if (p.hp > 0 && Math.hypot(s.x - p.x, s.z - p.z) <= s.r + PLAYER_RADIUS) {
        this.damagePlayer(s.damage);
        continue;
      }
      next.push(s);
    }
    this.shots = next;
  }

  private updateTurrets(dt: number) {
    const p = this.player;
    const lvlMult = 1 + 0.04 * (p.level - 1);
    for (const t of this.turrets) {
      t.ttl -= dt;
      if (t.cd > 0) t.cd -= dt;
      let target: Enemy | null = null;
      let best = 13;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - t.x, e.z - t.z);
        if (d < best) {
          best = d;
          target = e;
        }
      }
      if (!target) continue;
      t.angle = Math.atan2(target.x - t.x, target.z - t.z);
      if (t.cd <= 0) {
        t.cd = 0.34;
        const dmg = 14 * lvlMult * this.hero.damageMult * (p.rampageT > 0 ? 1.5 : 1);
        this.events.push({
          type: "shot",
          from: "turret",
          x: t.x,
          z: t.z,
          tx: target.x,
          tz: target.z,
          kind: "repeater",
          color: "#27d6e8",
        });
        this.dealDamage(target, dmg, false, target.x, target.z);
      }
    }
    this.turrets = this.turrets.filter((t) => t.ttl > 0);
  }

  // ----------------------------------------------------------------- HUD

  private toHudWeapon(w: Weapon | null): HudWeapon | null {
    if (!w) return null;
    return {
      name: w.name,
      kind: w.kind,
      kindLabel: KIND_META[w.kind].label,
      rarity: w.rarity,
      rarityLabel: RARITY_META[w.rarity].label,
      color: RARITY_META[w.rarity].color,
      damage: Math.round(w.damage * 10) / 10,
      fireRate: Math.round(w.fireRate * 10) / 10,
      magSize: w.magSize,
      ammo: w.ammo,
      dps: w.dps,
      mods: w.mods.map((m) => MOD_META[m].label),
    };
  }

  getHud(): HudSnapshot {
    const p = this.player;
    const active = this.activeWeapon;
    const near = this.getNearbyDrop();
    const nearWeapon = near?.weapon ?? null;
    const boss = this.enemies.find((e) => e.type === "boss" && e.alive);

    return {
      status: this.status,
      hp: Math.max(0, Math.ceil(p.hp)),
      maxHp: p.maxHp,
      shield: Math.max(0, Math.ceil(p.shield)),
      maxShield: p.maxShield,
      level: p.level,
      xp: p.xp,
      xpNext: p.xpNext,
      wave: this.wave,
      active: this.phase === "spawning",
      enemiesLeft: this.enemies.length + this.spawnQueue.length,
      intermission: Math.max(0, this.intermissionT),
      score: this.score,
      kills: this.kills,
      timeMs: this.runMs,
      weapons: [this.toHudWeapon(p.weapons[0]), this.toHudWeapon(p.weapons[1])],
      activeSlot: p.activeSlot,
      reloadPct: p.reloadT > 0 && p.reloadDuration > 0 ? 1 - p.reloadT / p.reloadDuration : 0,
      reloading: p.reloadT > 0,
      abilityCd: p.abilityCd,
      abilityMax: this.hero.abilityCooldown,
      abilityReady: p.abilityCd <= 0,
      buffs: {
        crit: p.critShot,
        rampage: p.rampageT,
        aegis: p.aegisT,
        dash: p.dashT > 0,
      },
      boss: boss ? { frac: Math.max(0, boss.hp / boss.maxHp), name: BOSS_NAME } : null,
      nearDrop: nearWeapon
        ? {
            name: nearWeapon.name,
            kindLabel: KIND_META[nearWeapon.kind].label,
            rarity: nearWeapon.rarity,
            rarityLabel: RARITY_META[nearWeapon.rarity].label,
            color: RARITY_META[nearWeapon.rarity].color,
            dps: nearWeapon.dps,
            dmgDelta: active ? nearWeapon.dps - active.dps : nearWeapon.dps,
            full: !!p.weapons[0] && !!p.weapons[1],
          }
        : null,
      banner: this.banner,
    };
  }
}
