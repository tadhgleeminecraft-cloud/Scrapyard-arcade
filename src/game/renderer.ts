import * as THREE from "three";
import { CLASSES, type ClassId } from "@/lib/classes";
import { RARITY, type ArchetypeId, type RarityId } from "@/lib/loot";
import { AMBER, CORAL, INK, MINT, PAPER, SKY, TEAL } from "@/lib/palette";
import { buildArena, type Arena } from "./arena";
import {
  FX_GEO,
  buildDropRig,
  buildEnemy,
  buildHero,
  buildTurret,
  buildWeaponModel,
  disposeKit,
  disposeObject,
  type DropRig,
  type EnemyRig,
  type HeroRig,
  type TurretRig,
} from "./models";
import { ARENA_RADIUS, type DropKind, type EnemyKind, type Game, type GameEvent } from "./world";

export type CameraMode = "intro" | "play" | "dead";

interface EnemyView {
  rig: EnemyRig;
  kind: EnemyKind;
  seen: boolean;
}

interface DropView {
  rig: DropRig;
  key: string;
  kind: DropKind;
}

interface TracerFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface ParticleFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  spinX: number;
  spinZ: number;
}

interface RingFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  from: number;
  to: number;
}

interface OrbView {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  seen: boolean;
}

interface TelegraphView {
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  disc: THREE.Mesh;
  discMat: THREE.MeshBasicMaterial;
}

const ENEMY_COLORS: Record<EnemyKind, string[]> = {
  scrapper: ["#9a72e0", "#c9a6ff", CORAL],
  gunner: ["#6aa7c9", "#a9d8f0", AMBER],
  brute: ["#e06a4a", "#f7b32b", "#4a3c5c"],
  foreman: ["#f7b32b", CORAL, "#5fe0d6", "#6c6690"],
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function approachAngle(cur: number, target: number, t: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * clamp(t, 0, 1);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function tracerColor(archetype: ArchetypeId, crit: boolean, turret: boolean): string {
  if (crit) return "#ffd23f";
  if (turret) return "#5fe0d6";
  switch (archetype) {
    case "sidearm":
      return "#9fe9ff";
    case "repeater":
      return "#7df2e6";
    case "scattergun":
      return "#ffb28a";
    case "longrifle":
      return "#ffe9a6";
    default:
      return "#ff8f6b";
  }
}

export class GameRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena: Arena;
  private hero: HeroRig;
  private classColor: string;
  private weaponGroup: THREE.Group | null = null;
  private weaponKey = "";
  private recoil = 0;

  private camYaw = 0;
  private camPos = new THREE.Vector3(0, 5, -9);
  private camLook = new THREE.Vector3(0, 1.4, 0);
  private orbit = 0.7;
  private shake = 0;
  private mode: CameraMode = "intro";

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private tmp = new THREE.Vector3();
  private lastPlayer = { x: 0, z: 0 };

  private enemyViews = new Map<number, EnemyView>();
  private enemyPools: Record<EnemyKind, EnemyRig[]> = {
    scrapper: [],
    gunner: [],
    brute: [],
    foreman: [],
  };

  private tracers: TracerFx[] = [];
  private tracerPool: TracerFx[] = [];
  private particles: ParticleFx[] = [];
  private particlePool: ParticleFx[] = [];
  private rings: RingFx[] = [];
  private ringPool: RingFx[] = [];

  private drops = new Map<number, DropView>();
  private orbs: OrbView[] = [];
  private orbPool: OrbView[] = [];
  private turretRigs: TurretRig[] = [];
  private telegraphs: TelegraphView[] = [];

  private reticle: THREE.Mesh;
  private reticleMat: THREE.MeshBasicMaterial;
  private burstRing: THREE.Mesh;
  private burstRingMat: THREE.MeshBasicMaterial;

  constructor(canvas: HTMLCanvasElement, classId: ClassId) {
    this.classColor = CLASSES[classId].color;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#2b93a0");
    this.scene.fog = new THREE.Fog("#7ec6c3", 52, 150);

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 340);
    this.camera.position.copy(this.camPos);

    this.arena = buildArena(this.scene);
    this.arena.update(0, 0);

    this.hero = buildHero(classId);
    this.scene.add(this.hero.group);

    // Aim reticle on the ground
    this.reticleMat = new THREE.MeshBasicMaterial({
      color: TEAL,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.reticle = new THREE.Mesh(FX_GEO.reticle, this.reticleMat);
    this.reticle.scale.setScalar(0.42);
    this.reticle.position.y = 0.05;
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    // Expanding burst ring on the hero (ability / level up flash)
    this.burstRingMat = new THREE.MeshBasicMaterial({
      color: AMBER,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.burstRing = new THREE.Mesh(FX_GEO.ring, this.burstRingMat);
    this.burstRing.visible = false;
    this.scene.add(this.burstRing);

    // Slam telegraph pool
    for (let i = 0; i < 5; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: CORAL,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const discMat = new THREE.MeshBasicMaterial({
        color: CORAL,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(FX_GEO.reticle, ringMat);
      ring.visible = false;
      ring.renderOrder = 2;
      const disc = new THREE.Mesh(FX_GEO.disc, discMat);
      disc.visible = false;
      disc.renderOrder = 1;
      this.scene.add(ring);
      this.scene.add(disc);
      this.telegraphs.push({ ring, ringMat, disc, discMat });
    }
  }

  resize(w: number, h: number): void {
    const width = Math.max(1, w);
    const height = Math.max(1, h);
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    const portrait = aspect < 0.95;
    this.camera.fov = portrait ? 68 : 60;
    this.camera.updateProjectionMatrix();
  }

  /** Smoothed yaw of the chase camera; used for camera-relative movement. */
  getCameraYaw(): number {
    return this.camYaw;
  }

  /** Converts screen coordinates to a world point on the arena floor. */
  pointerToGround(clientX: number, clientY: number): { x: number; z: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: this.lastPlayer.x, z: this.lastPlayer.z + 10 };
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const ray = this.raycaster.ray;
    if (ray.direction.y < -0.015) {
      const t = (0.25 - ray.origin.y) / ray.direction.y;
      if (t > 0 && t < 160) {
        return { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t };
      }
    }
    return {
      x: this.lastPlayer.x + Math.sin(this.camYaw) * 18,
      z: this.lastPlayer.z + Math.cos(this.camYaw) * 18,
    };
  }

  sync(game: Game, events: GameEvent[], dt: number, time: number, mode: CameraMode): void {
    dt = Math.min(dt, 0.05);
    this.mode = mode;
    const p = game.player;
    this.lastPlayer.x = p.x;
    this.lastPlayer.z = p.z;

    this.handleEvents(events, game);

    // Hero
    this.ensureWeapon(p.slots[p.active].archetype, p.slots[p.active].rarity);
    this.updateHero(game, dt, time);

    // Camera
    this.updateCamera(game, dt, mode);

    // World objects
    this.syncEnemies(game, dt, time);
    this.syncTelegraphs(game, time);
    this.syncOrbs(game, dt, time);
    this.syncDrops(game, dt, time);
    this.syncTurrets(game, dt, time);
    this.syncReticle(game, dt, time);

    // FX
    this.updateFx(dt);
    this.updateBurstRing(dt);
    this.arena.update(dt, time);

    this.renderer.render(this.scene, this.camera);
  }

  private ensureWeapon(archetype: ArchetypeId, rarity: RarityId): void {
    const key = `${archetype}|${rarity}`;
    if (this.weaponKey === key) return;
    this.weaponKey = key;
    if (this.weaponGroup) {
      this.hero.weaponMount.remove(this.weaponGroup);
      disposeObject(this.weaponGroup);
    }
    const wm = buildWeaponModel(archetype, rarity);
    this.hero.weaponMount.add(wm);
    this.weaponGroup = wm;
  }

  private updateHero(game: Game, dt: number, time: number): void {
    const p = game.player;
    const rig = this.hero;
    rig.group.position.set(p.x, 0, p.z);
    rig.group.rotation.y = p.angle;

    const moveAmt = clamp(p.speedNow / 7, 0, 1.15);
    const phase = p.walkPhase;
    const dashing = p.dashTimer > 0;

    rig.legL.rotation.x = Math.sin(phase) * 0.9 * moveAmt;
    rig.legR.rotation.x = -Math.sin(phase) * 0.9 * moveAmt;
    rig.armL.rotation.x = -Math.sin(phase) * 0.75 * moveAmt + (p.rampage > 0 ? -0.5 : 0);
    rig.armL.rotation.z = -0.08 - (p.rampage > 0 ? 0.25 : 0);
    rig.armR.rotation.x = -1.12 - this.recoil * 0.18;
    rig.body.rotation.x = moveAmt * (p.rampage > 0 ? 0.16 : 0.08) + (dashing ? 0.3 : 0);
    rig.body.rotation.z = Math.sin(phase) * 0.045 * moveAmt;
    rig.bob.position.y = p.moving ? Math.abs(Math.sin(phase)) * 0.08 * moveAmt : Math.sin(time * 2.3) * 0.035;

    // Invulnerability blink (not during dash)
    rig.bob.visible = !(p.invuln > 0 && !dashing && p.dashInvuln <= 0 && Math.floor(time * 26) % 2 === 0);
    rig.ring.visible = this.mode !== "dead";

    // Ring color: danger / overdrive / crit ready / class color
    const hpRatio = p.hp / p.maxHp;
    let ringColor = this.classColor;
    if (p.rampage > 0) ringColor = AMBER;
    else if (p.critReady) ringColor = "#ffd23f";
    else if (hpRatio < 0.3) ringColor = CORAL;
    rig.ringMat.color.set(ringColor);
    rig.ringMat.opacity = 0.75 + Math.sin(time * 5) * 0.15;
    rig.ring.scale.setScalar(p.rampage > 0 ? 1.15 + Math.sin(time * 9) * 0.08 : 1);

    // Weapon recoil + rampage heft
    this.recoil = Math.max(0, this.recoil - dt * 7.5);
    rig.weaponMount.position.set(0.68, 1.74 - this.recoil * 0.03, 0.62 - this.recoil * 0.3);
    rig.weaponMount.rotation.x = -this.recoil * 0.24;
    rig.weaponMount.rotation.z = p.rampage > 0 ? -0.06 : 0;
    if (this.weaponGroup) this.weaponGroup.scale.setScalar(p.rampage > 0 ? 1.12 : 1);

    // Dash trail
    if (dashing) {
      this.spawnParticles(p.x, 1.1, p.z, 2, [CLASSES[game.classId].accent, PAPER], {
        speed: 1.4,
        size: 0.1,
        life: 0.28,
        up: 0.5,
        gravity: 0,
      });
    }
  }

  private updateCamera(game: Game, dt: number, mode: CameraMode): void {
    const p = game.player;
    const aspect = this.camera.aspect;

    if (mode === "play") {
      this.camYaw = approachAngle(this.camYaw, p.angle, 1 - Math.exp(-dt * 6.2));
      const fx = Math.sin(this.camYaw);
      const fz = Math.cos(this.camYaw);
      const rx = -Math.cos(this.camYaw);
      const rz = Math.sin(this.camYaw);

      const narrow = clamp((0.95 - aspect) / 0.5, 0, 1);
      const wide = clamp((aspect - 1.3) / 0.7, 0, 1);
      const dist = 8.4 + narrow * 3.1 - wide * 0.7;
      const height = 4.55 + narrow * 1.25;
      const side = 1.18 - narrow * 0.25;
      const lookAhead = 4.7 - narrow * 1.4 - wide * 0.6;

      const desiredX = p.x - fx * dist + rx * side;
      const desiredZ = p.z - fz * dist + rz * side;
      const posT = 1 - Math.exp(-dt * 9.5);
      this.camPos.x += (desiredX - this.camPos.x) * posT;
      this.camPos.y += (height - this.camPos.y) * posT;
      this.camPos.z += (desiredZ - this.camPos.z) * posT;

      const lookT = 1 - Math.exp(-dt * 12);
      this.camLook.x += (p.x + fx * lookAhead - this.camLook.x) * lookT;
      this.camLook.y += (1.42 - this.camLook.y) * lookT;
      this.camLook.z += (p.z + fz * lookAhead - this.camLook.z) * lookT;
    } else {
      this.orbit += dt * (mode === "intro" ? 0.22 : 0.1);
      const radius = mode === "intro" ? 10 : 8.8;
      const height = mode === "intro" ? 4.4 : 5.4;
      const dx = p.x + Math.sin(this.orbit) * radius;
      const dz = p.z + Math.cos(this.orbit) * radius;
      const posT = 1 - Math.exp(-dt * 3.5);
      this.camPos.x += (dx - this.camPos.x) * posT;
      this.camPos.y += (height - this.camPos.y) * posT;
      this.camPos.z += (dz - this.camPos.z) * posT;
      const lookT = 1 - Math.exp(-dt * 6);
      this.camLook.x += (p.x - this.camLook.x) * lookT;
      this.camLook.y += (1.4 - this.camLook.y) * lookT;
      this.camLook.z += (p.z - this.camLook.z) * lookT;
    }

    this.camPos.y = Math.max(1.25, this.camPos.y);

    this.shake = Math.max(0, this.shake - dt * (2.2 + this.shake * 3.4));
    const s = this.shake * this.shake;
    const jx = (Math.random() - 0.5) * s * 0.55;
    const jy = (Math.random() - 0.5) * s * 0.45;
    const jz = (Math.random() - 0.5) * s * 0.55;

    this.camera.position.set(this.camPos.x + jx, this.camPos.y + jy, this.camPos.z + jz);
    this.camera.lookAt(this.camLook.x + jx * 0.6, this.camLook.y + jy * 0.6, this.camLook.z + jz * 0.6);
  }

  // ---------- Enemies ----------

  private acquireEnemy(kind: EnemyKind): EnemyRig {
    const pool = this.enemyPools[kind];
    const rig = pool.pop();
    if (rig) {
      rig.group.visible = true;
      rig.group.scale.setScalar(1);
      rig.group.position.y = 0;
      rig.body.rotation.set(0, 0, 0);
      rig.body.position.y = 0;
      rig.hpGroup.visible = false;
      return rig;
    }
    const fresh = buildEnemy(kind);
    this.scene.add(fresh.group);
    return fresh;
  }

  private syncEnemies(game: Game, dt: number, time: number): void {
    const p = game.player;
    for (const view of this.enemyViews.values()) view.seen = false;

    // Turbo movement accumulates per-enemy walk phase in the sim, visuals read it
    for (const e of game.enemies) {
      let view = this.enemyViews.get(e.id);
      if (!view) {
        view = { rig: this.acquireEnemy(e.kind), kind: e.kind, seen: true };
        this.enemyViews.set(e.id, view);
      }
      view.seen = true;
      const rig = view.rig;

      rig.group.position.set(e.x, 0, e.z);
      rig.group.rotation.y = e.angle;

      // Spawn pop-in
      if (e.spawnTimer > 0) {
        const t = clamp(1 - e.spawnTimer / e.spawnMax, 0, 1);
        rig.group.scale.setScalar(0.25 + 0.75 * Math.max(0.01, easeOutBack(t)));
        rig.hpGroup.visible = false;
      } else {
        const punch = 1 + e.hitFlash * 0.08;
        rig.group.scale.setScalar(punch);
      }

      const striking = e.slamTimer > 0;
      const moveAmt = e.moving && !striking ? 1 : 0;
      const ph = e.walkPhase;
      rig.legL.rotation.x = Math.sin(ph) * 0.72 * moveAmt;
      rig.legR.rotation.x = -Math.sin(ph) * 0.72 * moveAmt;
      rig.body.position.y = Math.abs(Math.sin(ph)) * 0.06 * moveAmt;
      rig.body.rotation.x = e.lunge > 0 ? 0.3 : striking ? Math.sin(time * 55) * 0.03 : Math.sin(ph) * 0.03 * moveAmt;
      rig.body.rotation.z = striking ? Math.sin(time * 48) * 0.045 : 0;

      if (e.kind === "scrapper") {
        rig.armL.rotation.x = -Math.sin(ph) * 0.6 * moveAmt - (e.lunge > 0 ? 1.3 : 0.15);
        rig.armR.rotation.x = Math.sin(ph) * 0.6 * moveAmt - (e.lunge > 0 ? 1.3 : 0.15);
      } else if (e.kind === "gunner") {
        rig.armL.rotation.x = -0.45 + Math.sin(ph) * 0.2 * moveAmt;
        rig.armR.rotation.x = -0.12 + Math.sin(ph) * 0.12 * moveAmt;
        rig.armR.rotation.z = 0;
      } else if (e.kind === "brute") {
        rig.armL.rotation.x = -Math.sin(ph) * 0.4 * moveAmt;
        rig.armR.rotation.x = Math.sin(ph) * 0.4 * moveAmt;
        if (striking) {
          const up = 1 - e.slamTimer / e.slamMax;
          rig.armL.rotation.x = -2.4 * Math.sin(up * Math.PI);
          rig.armR.rotation.x = -2.4 * Math.sin(up * Math.PI);
        }
      } else {
        // Foreman
        const hammerTarget = striking ? -1.7 * (1 - e.slamTimer / e.slamMax) : 0;
        rig.armR.rotation.x += (hammerTarget - rig.armR.rotation.x) * Math.min(1, dt * 10);
        rig.armL.rotation.x = -Math.sin(ph) * 0.3 * moveAmt;
        if (e.enraged && Math.random() < dt * 22) {
          this.spawnParticles(e.x + (Math.random() - 0.5) * 2.2, 1.2 + Math.random() * 2.4, e.z + (Math.random() - 0.5) * 2.2, 1, [AMBER, CORAL], {
            speed: 1.2,
            size: 0.12,
            life: 0.5,
            up: 2.2,
            gravity: 1.5,
          });
        }
      }

      // Health bar
      const showBar = e.kind !== "foreman" && e.hp < e.maxHp && e.spawnTimer <= 0;
      rig.hpGroup.visible = showBar;
      if (showBar) {
        rig.hpGroup.lookAt(this.camera.position);
        const ratio = clamp(e.hp / e.maxHp, 0, 1);
        rig.hpFill.scale.x = Math.max(0.001, rig.hpWidth * ratio);
        rig.hpFillMat.color.set(ratio > 0.5 ? MINT : ratio > 0.25 ? AMBER : CORAL);
      }
    }

    // Release dead/removed enemies
    for (const [id, view] of this.enemyViews) {
      if (view.seen) continue;
      view.rig.group.visible = false;
      view.rig.hpGroup.visible = false;
      this.enemyPools[view.kind].push(view.rig);
      this.enemyViews.delete(id);
    }
    void p;
  }

  private syncTelegraphs(game: Game, _time: number): void {
    let slot = 0;
    for (const e of game.enemies) {
      if (e.slamTimer <= 0 || slot >= this.telegraphs.length) continue;
      const t = this.telegraphs[slot++];
      const progress = clamp(1 - e.slamTimer / e.slamMax, 0, 1);
      const color = e.kind === "foreman" ? AMBER : CORAL;
      t.ringMat.color.set(color);
      t.discMat.color.set(color);
      t.disc.position.set(e.slamX, 0.045, e.slamZ);
      t.disc.scale.setScalar(e.slamRadius);
      t.discMat.opacity = 0.1 + progress * 0.34;
      t.disc.visible = true;
      t.ring.position.set(e.slamX, 0.08, e.slamZ);
      t.ring.scale.setScalar(e.slamRadius * (1 - progress * 0.86));
      t.ringMat.opacity = 0.95;
      t.ring.visible = true;
    }
    for (let i = slot; i < this.telegraphs.length; i++) {
      this.telegraphs[i].ring.visible = false;
      this.telegraphs[i].disc.visible = false;
    }
  }

  private acquireOrb(): OrbView {
    const pooled = this.orbPool.pop();
    if (pooled) {
      pooled.mesh.visible = true;
      return pooled;
    }
    const mat = new THREE.MeshBasicMaterial({ color: "#ff8a5c" });
    const mesh = new THREE.Mesh(FX_GEO.orb, mat);
    this.scene.add(mesh);
    return { mesh, mat, seen: true };
  }

  private syncOrbs(game: Game, dt: number, time: number): void {
    for (const o of this.orbs) o.seen = false;
    let idx = 0;
    for (const s of game.enemyShots) {
      let view = this.orbs[idx];
      if (!view) {
        view = this.acquireOrb();
        this.orbs.push(view);
      }
      view.seen = true;
      view.mat.color.set(s.kind === "foreman" ? "#ffb703" : "#ff8559");
      const bob = Math.sin(time * 9 + s.id) * 0.07;
      view.mesh.position.set(s.x, 1.05 + bob, s.z);
      view.mesh.scale.setScalar(s.radius * (1 + Math.sin(time * 16 + s.id) * 0.08));
      // tiny trailing spark
      if (Math.random() < dt * 30) {
        this.spawnParticles(s.x, 1.05, s.z, 1, [s.kind === "foreman" ? "#ffb703" : "#ff8559"], {
          speed: 0.4,
          size: 0.07,
          life: 0.22,
          up: 0.3,
          gravity: 0,
        });
      }
      idx++;
    }
    for (let i = idx; i < this.orbs.length; i++) {
      this.orbs[i].mesh.visible = false;
      this.orbs[i].seen = false;
      this.orbPool.push(this.orbs[i]);
    }
    if (this.orbs.length > idx) this.orbs.length = idx;
  }

  // ---------- Drops & turrets ----------

  private releaseDrop(id: number): void {
    const view = this.drops.get(id);
    if (!view) return;
    this.scene.remove(view.rig.group);
    disposeObject(view.rig.group);
    this.drops.delete(id);
  }

  private syncDrops(game: Game, dt: number, time: number): void {
    const near = game.getNearbyDrop();
    const alive = new Set<number>();
    for (const d of game.drops) {
      alive.add(d.id);
      const key =
        d.kind === "weapon" && d.weapon ? `${d.id}:${d.weapon.id}:${d.weapon.rarity}:${d.weapon.archetype}` : `${d.id}:${d.kind}`;
      let view = this.drops.get(d.id);
      if (view && view.key !== key) {
        this.releaseDrop(d.id);
        view = undefined;
      }
      if (!view) {
        const rig = buildDropRig(d.kind, d.weapon?.rarity ?? "common", d.weapon);
        this.scene.add(rig.group);
        view = { rig, key, kind: d.kind };
        this.drops.set(d.id, view);
      }
      const rig = view.rig;
      rig.group.position.set(d.x, 0, d.z);
      rig.group.visible = d.age > 40 ? Math.floor(time * 8) % 2 === 0 : true;
      rig.spinner.rotation.y += dt * (d.kind === "weapon" ? 1.5 : 2.1);
      rig.spinner.position.y = 1.18 + Math.sin(time * 2.6 + d.id) * 0.14;
      const highlighted = near !== null && near.id === d.id;
      rig.beamMat.opacity = (highlighted ? 0.3 : 0.15) + (Math.sin(time * 3.6 + d.id) * 0.5 + 0.5) * 0.12;
      rig.groundRing.scale.setScalar(highlighted ? 1.18 + Math.sin(time * 6) * 0.07 : 0.95);
    }
    for (const id of [...this.drops.keys()]) {
      if (!alive.has(id)) this.releaseDrop(id);
    }
    // Turrets
    for (let i = 0; i < game.turrets.length && i < 2; i++) {
      const t = game.turrets[i];
      let rig = this.turretRigs[i];
      if (!rig) {
        rig = buildTurret(this.classColor);
        this.scene.add(rig.group);
        this.turretRigs[i] = rig;
      }
      rig.group.visible = !(t.life < 1.2 && Math.floor(time * 10) % 2 === 0);
      rig.group.position.set(t.x, 0, t.z);
      rig.head.rotation.y = t.angle;
      rig.head.position.y = 0.95 + Math.sin(time * 4 + i) * 0.03;
    }
    for (let i = game.turrets.length; i < this.turretRigs.length; i++) {
      this.turretRigs[i].group.visible = false;
    }
  }

  private syncReticle(game: Game, dt: number, time: number): void {
    const show = this.mode === "play" && !game.input.autoAim;
    this.reticle.visible = show;
    if (!show) return;
    let x = game.input.aimX;
    let z = game.input.aimZ;
    const rad = Math.hypot(x, z);
    const lim = ARENA_RADIUS - 0.4;
    if (rad > lim) {
      x = (x / rad) * lim;
      z = (z / rad) * lim;
    }
    this.reticle.position.set(x, 0.05, z);
    this.reticle.rotation.y += dt * 1.4;
    this.reticle.scale.setScalar(0.42 + this.recoil * 0.2 + Math.sin(time * 5) * 0.02);
    const rarity = game.player.slots[game.player.active].rarity;
    this.reticleMat.color.set(RARITY[rarity].color === "#b8b3a6" ? "#fff6e8" : RARITY[rarity].color);
  }

  // ---------- FX pools ----------

  private spawnTracer(
    x: number,
    y: number,
    z: number,
    angle: number,
    length: number,
    color: string,
    thickness = 0.055,
    life = 0.085,
  ): void {
    let fx = this.tracerPool.pop();
    if (!fx) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
      const mesh = new THREE.Mesh(FX_GEO.tracer, mat);
      this.scene.add(mesh);
      fx = { mesh, mat, life: 0, maxLife: 0.1 };
    }
    fx.mesh.visible = true;
    fx.mat.color.set(color);
    fx.mat.opacity = 0.95;
    fx.life = life;
    fx.maxLife = life;
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    fx.mesh.position.set(x + (dx * length) / 2, y, z + (dz * length) / 2);
    fx.mesh.rotation.set(0, angle, 0);
    fx.mesh.scale.set(thickness, thickness, length);
    this.tracers.push(fx);
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: string[],
    opts: { speed?: number; size?: number; life?: number; up?: number; gravity?: number; dirX?: number; dirZ?: number } = {},
  ): void {
    const speed = opts.speed ?? 4;
    const size = opts.size ?? 0.16;
    const life = opts.life ?? 0.55;
    const up = opts.up ?? 2.6;
    const gravity = opts.gravity ?? 9;
    for (let i = 0; i < count; i++) {
      let fx = this.particlePool.pop();
      if (!fx) {
        const mat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
        const mesh = new THREE.Mesh(FX_GEO.particle, mat);
        mesh.castShadow = false;
        this.scene.add(mesh);
        fx = { mesh, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size, gravity };
      }
      fx.mat.color.set(colors[Math.floor(Math.random() * colors.length)]);
      const a = Math.random() * Math.PI * 2;
      const m = Math.random();
      const s = speed * (0.35 + m * 0.85);
      fx.vx = Math.cos(a) * s + (opts.dirX ?? 0);
      fx.vz = Math.sin(a) * s + (opts.dirZ ?? 0);
      fx.vy = up * (0.35 + Math.random() * 0.9);
      fx.size = size * (0.65 + Math.random() * 0.75);
      fx.maxLife = life * (0.65 + Math.random() * 0.6);
      fx.life = fx.maxLife;
      fx.gravity = gravity;
      fx.spinX = (Math.random() - 0.5) * 14;
      fx.spinZ = (Math.random() - 0.5) * 14;
      fx.mesh.visible = true;
      fx.mesh.position.set(x, Math.max(0.1, y), z);
      fx.mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      fx.mesh.scale.setScalar(fx.size);
      this.particles.push(fx);
    }
  }

  private spawnRing(x: number, z: number, color: string, from: number, to: number, life = 0.38, y = 0.07): void {
    let fx = this.ringPool.pop();
    if (!fx) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(FX_GEO.ring, mat);
      mesh.renderOrder = 3;
      this.scene.add(mesh);
      fx = { mesh, mat, life: 0, maxLife: 0.4, from: 0.2, to: 1.5 };
    }
    fx.mesh.visible = true;
    fx.mat.color.set(color);
    fx.mat.opacity = 0.9;
    fx.mesh.position.set(x, y, z);
    fx.mesh.scale.setScalar(from);
    fx.life = life;
    fx.maxLife = life;
    fx.from = from;
    fx.to = to;
    this.rings.push(fx);
  }

  private flashBurst(color: string, radius: number, life = 0.45): void {
    this.burstRing.visible = true;
    this.burstRingMat.color.set(color);
    this.burstRingMat.opacity = 0.85;
    this.burstRing.position.set(this.lastPlayer.x, 0.09, this.lastPlayer.z);
    this.burstRing.scale.setScalar(radius * 0.25);
    this.burstRing.userData.from = radius * 0.25;
    this.burstRing.userData.to = radius;
    this.burstRing.userData.life = life;
    this.burstRing.userData.maxLife = life;
  }

  private updateBurstRing(dt: number): void {
    if (!this.burstRing.visible) return;
    const u = this.burstRing.userData;
    u.life -= dt;
    if (u.life <= 0) {
      this.burstRing.visible = false;
      return;
    }
    const t = 1 - u.life / u.maxLife;
    const e = 1 - Math.pow(1 - t, 3);
    this.burstRing.scale.setScalar(u.from + (u.to - u.from) * e);
    this.burstRingMat.opacity = 0.85 * (1 - t);
  }

  private updateFx(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
        this.tracers.splice(i, 1);
        this.tracerPool.push(t);
      } else {
        t.mat.opacity = t.life / t.maxLife;
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.particles.splice(i, 1);
        this.particlePool.push(p);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.vy = Math.abs(p.vy) * 0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      p.mesh.rotation.x += p.spinX * dt;
      p.mesh.rotation.z += p.spinZ * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.size * (0.35 + 0.65 * ratio));
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        this.rings.splice(i, 1);
        this.ringPool.push(r);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const e = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * e);
      r.mat.opacity = 0.9 * (1 - t);
    }
  }

  private handleEvents(events: GameEvent[], game: Game): void {
    const px = game.player.x;
    const pz = game.player.z;
    for (const ev of events) {
      switch (ev.type) {
        case "shot": {
          const color = tracerColor(ev.archetype, ev.crit, ev.turret);
          const oy = ev.turret ? 1.05 : 1.42;
          const ox = ev.x + Math.sin(ev.angle) * (ev.turret ? 0.5 : 1.0);
          const oz = ev.z + Math.cos(ev.angle) * (ev.turret ? 0.5 : 1.0);
          const thick = ev.crit ? 0.085 : ev.archetype === "longrifle" ? 0.07 : 0.052;
          for (let i = 0; i < ev.pellets; i++) {
            const a = ev.angle + (Math.random() - 0.5) * 2 * ev.spread;
            const len = Math.min(ev.range, 14 + Math.random() * 8);
            this.spawnTracer(ox, oy, oz, a, len, color, thick, ev.crit ? 0.11 : 0.08);
          }
          this.spawnParticles(ox, oy, oz, ev.archetype === "scattergun" ? 4 : 2, [color, PAPER], {
            speed: 2.2,
            size: 0.09,
            life: 0.16,
            up: 1.2,
            gravity: 3,
            dirX: Math.sin(ev.angle) * 3,
            dirZ: Math.cos(ev.angle) * 3,
          });
          if (!ev.turret) {
            const kick = ev.archetype === "scattergun" || ev.archetype === "thumper" ? 0.95 : ev.archetype === "longrifle" ? 1 : 0.45;
            this.recoil = Math.min(1.2, this.recoil + kick);
          }
          break;
        }
        case "kill": {
          const colors = ENEMY_COLORS[ev.kind];
          const count = ev.kind === "foreman" ? 56 : ev.kind === "brute" ? 22 : 11;
          const size = ev.kind === "foreman" ? 0.34 : ev.kind === "brute" ? 0.26 : 0.19;
          const radius = ev.kind === "foreman" ? 6.5 : ev.kind === "brute" ? 3 : 1.7;
          const life = ev.kind === "foreman" ? 1.1 : 0.6;
          this.spawnParticles(ev.x, 1.1, ev.z, count, colors, { speed: ev.kind === "foreman" ? 9 : 6, size, life, up: 4 });
          this.spawnRing(ev.x, ev.z, colors[0], 0.3, radius, ev.kind === "foreman" ? 0.7 : 0.4);
          if (ev.kind === "foreman") {
            this.spawnRing(ev.x, ev.z, PAPER, 0.4, radius * 1.4, 0.85);
            this.spawnParticles(ev.x, 1.6, ev.z, 24, [AMBER, PAPER], { speed: 12, size: 0.26, life: 0.9, up: 6 });
            this.shake = Math.min(1.5, this.shake + 1.0);
          } else if (ev.kind === "brute") {
            this.shake = Math.min(1.2, this.shake + 0.28);
          }
          break;
        }
        case "hurt": {
          this.shake = Math.min(1.3, this.shake + 0.32 + Math.min(0.5, ev.amount * 0.015));
          this.spawnParticles(ev.x, 1.4, ev.z, ev.fatal ? 18 : 5, [CORAL, "#ff9a7a"], {
            speed: ev.fatal ? 6 : 3.2,
            size: 0.14,
            life: 0.4,
            up: 2.6,
          });
          break;
        }
        case "shieldBreak": {
          this.spawnRing(ev.x, ev.z, SKY, 0.4, 1.8, 0.35, 0.95);
          this.spawnParticles(ev.x, 1.4, ev.z, 9, [SKY, "#d9f4ff"], { speed: 4, size: 0.13, life: 0.4, up: 2 });
          break;
        }
        case "death": {
          this.shake = Math.min(1.6, this.shake + 0.85);
          this.spawnParticles(ev.x, 1.2, ev.z, 26, [this.classColor, CORAL, PAPER], { speed: 6.5, size: 0.2, life: 0.9, up: 4.5 });
          this.spawnRing(ev.x, ev.z, this.classColor, 0.4, 4.2, 0.7);
          break;
        }
        case "pickup": {
          const color = ev.kind === "health" ? MINT : ev.kind === "shield" ? SKY : RARITY[ev.rarity ?? "common"].color;
          this.spawnRing(ev.x, ev.z, color, 0.3, 1.9, 0.4);
          this.spawnParticles(ev.x, 1.2, ev.z, 8, [color, PAPER], { speed: 2.6, size: 0.12, life: 0.45, up: 2.6 });
          break;
        }
        case "swap": {
          this.recoil = Math.max(this.recoil, 0.25);
          break;
        }
        case "reloaded": {
          this.spawnRing(px, pz, PAPER, 0.5, 1.2, 0.22);
          break;
        }
        case "ability": {
          const cls = CLASSES[ev.classId];
          if (cls.ability.id === "overdrive") {
            this.flashBurst(AMBER, 3.2, 0.55);
            this.spawnParticles(px, 1.3, pz, 18, [AMBER, "#ffd777", PAPER], { speed: 5.5, size: 0.18, life: 0.6, up: 3.5 });
            this.shake = Math.min(1.2, this.shake + 0.4);
          } else if (cls.ability.id === "dash") {
            this.spawnRing(px, pz, cls.accent, 0.3, 1.6, 0.3);
            this.spawnParticles(px, 1.2, pz, 12, [cls.color, cls.accent, PAPER], { speed: 3.5, size: 0.16, life: 0.4, up: 1.6, gravity: 1 });
          } else if (cls.ability.id === "turret") {
            this.spawnRing(px, pz, cls.color, 0.4, 1.8, 0.35);
            this.spawnParticles(px, 1.2, pz, 10, [cls.color, cls.accent, PAPER], { speed: 3, size: 0.14, life: 0.5, up: 3 });
          } else {
            this.spawnParticles(px, 1.3, pz, 20, [SKY, cls.accent, PAPER], { speed: 7, size: 0.18, life: 0.65, up: 2, gravity: 2 });
            this.spawnRing(px, pz, SKY, 0.6, 2.4, 0.45);
          }
          break;
        }
        case "explosion": {
          const color = ev.color ?? "#ffb276";
          this.spawnRing(ev.x, ev.z, color, 0.4, ev.radius, 0.36);
          this.spawnRing(ev.x, ev.z, PAPER, 0.2, ev.radius * 0.62, 0.24);
          this.spawnParticles(ev.x, 0.7, ev.z, 16, [color, "#ffd9a8", "#6b6478"], {
            speed: ev.radius * 1.4,
            size: 0.22,
            life: 0.5,
            up: 3.8,
          });
          const d = Math.hypot(px - ev.x, pz - ev.z);
          const reach = ev.radius + 8;
          if (d < reach) this.shake = Math.min(1.3, this.shake + 0.42 * (1 - d / reach));
          break;
        }
        case "slam": {
          this.spawnRing(ev.x, ev.z, CORAL, 0.4, ev.radius, 0.35);
          this.spawnRing(ev.x, ev.z, AMBER, 0.2, ev.radius * 0.7, 0.24);
          this.spawnParticles(ev.x, 0.4, ev.z, 18, ["#e8c08a", "#c98d55", CORAL], {
            speed: ev.radius * 1.5,
            size: 0.2,
            life: 0.55,
            up: 4.2,
          });
          const d = Math.hypot(px - ev.x, pz - ev.z);
          const reach = ev.radius + 9;
          if (d < reach) this.shake = Math.min(1.4, this.shake + 0.65 * (1 - d / reach));
          break;
        }
        case "spawn": {
          this.spawnRing(ev.x, ev.z, "#c9b6ff", 0.3, ev.kind === "foreman" ? 3.4 : 1.25, 0.5);
          this.spawnParticles(ev.x, 0.5, ev.z, ev.kind === "foreman" ? 22 : 6, ["#c9b6ff", "#8a72d6", PAPER], {
            speed: 2.6,
            size: 0.16,
            life: 0.5,
            up: 3,
          });
          break;
        }
        case "levelUp": {
          this.flashBurst(AMBER, 2.6, 0.5);
          this.spawnParticles(px, 1.4, pz, 16, [AMBER, "#ffd777", MINT, PAPER], { speed: 4.5, size: 0.16, life: 0.7, up: 5 });
          break;
        }
        case "bossEnrage": {
          this.spawnRing(ev.x, ev.z, CORAL, 0.8, 5.5, 0.6);
          this.spawnRing(ev.x, ev.z, AMBER, 0.5, 3.8, 0.45);
          this.spawnParticles(ev.x, 2.2, ev.z, 30, [AMBER, CORAL, "#6c6690"], { speed: 8, size: 0.26, life: 0.8, up: 5.5 });
          this.shake = Math.min(1.5, this.shake + 0.7);
          break;
        }
        default:
          break;
      }
    }
  }

  dispose(): void {
    this.arena.dispose();
    disposeObject(this.scene);
    disposeKit();
    this.enemyViews.clear();
    this.drops.clear();
    this.renderer.dispose();
  }
}
