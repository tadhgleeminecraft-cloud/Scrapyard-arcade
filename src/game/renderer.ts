/**
 * Three.js presentation layer for RUSTLINE. Reads the Game simulation, renders the
 * cel-shaded scene, and turns GameEvents into pooled visual effects.
 */
import * as THREE from "three";
import { buildArena, type Arena } from "@/game/arena";
import {
  FX_GEO,
  INK_MAT,
  buildCacheRig,
  buildDropRig,
  buildEnemy,
  buildHero,
  buildTurret,
  buildWeaponModel,
  disposeObject,
  type CacheRig,
  type DropRig,
  type EnemyRig,
  type HeroRig,
  type TurretRig,
} from "@/game/models";
import { ARENA_RADIUS, type DropKind, type EnemyKind, type Game, type GameEvent } from "@/game/world";
import { getClass, type ClassId } from "@/lib/classes";
import { RARITY } from "@/lib/loot";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Third-person chase camera tuning
const HALF_H_FOV = (36 * Math.PI) / 180; // ~72° horizontal view on wide screens
const MIN_AIM_DIST = 3.5; // keeps the aim point (and reticle) clear of the hero's feet
const STEER_DEAD = 0.26; // cursor offset (half-widths) that leaves the view alone
const STEER_FULL = 0.9; // cursor offset that pans the view at full speed
const STEER_RATE = 2.6; // rad/s

const ENEMY_COLOR: Record<EnemyKind, string> = {
  scrapper: "#aab4c4",
  gunner: "#a78bfa",
  brute: "#ff9a4d",
  foreman: "#ff4b6e",
};

const KILL_RADIUS: Record<EnemyKind, number> = {
  scrapper: 1.0,
  gunner: 1.3,
  brute: 2.2,
  foreman: 5.0,
};

const DROP_COLOR: Record<DropKind, string> = {
  health: "#2fbf71",
  shield: "#3b9dff",
  weapon: "#f5a524",
};

interface TracerSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface ParticleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  spin: number;
}

interface RingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  radius: number;
}

interface DecalSlot {
  group: THREE.Group;
  fill: THREE.Mesh;
  ring: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  used: boolean;
}

interface OrbSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface EnemyView {
  rig: EnemyRig;
  kind: EnemyKind;
}

interface DropView {
  rig: DropRig;
  key: string;
}

export class GameRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly arena: Arena;
  private readonly classColor: string;

  private width = 1;
  private height = 1;

  // Player rig
  private readonly hero: HeroRig;
  private readonly shieldMesh: THREE.Mesh;
  private readonly shieldMat: THREE.MeshBasicMaterial;
  private readonly mountBase = new THREE.Vector3();
  private weaponKey = "";
  private recoil = 0;
  private walkSwing = 0;
  private lean = 0;

  // Camera: sits behind and above the hero, looking along camYaw
  private readonly camPos = new THREE.Vector3(0, 5, 10.6);
  private readonly camLook = new THREE.Vector3(0, 2, 5.2);
  private camYaw = Math.PI;
  private camInit = false;
  private shake = 0;

  // Pointer aiming
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8);
  private readonly hitPoint = new THREE.Vector3();
  private readonly aimPoint = { x: 0, z: 8 };
  private pointerActive = false;
  private reticleActive = false;
  private readonly reticle: THREE.Group;

  // Pools
  private readonly tracers: TracerSlot[] = [];
  private tracerCursor = 0;
  private readonly particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private readonly rings: RingSlot[] = [];
  private ringCursor = 0;
  private readonly decals: DecalSlot[] = [];
  private decalCursor = 0;
  private readonly orbs: OrbSlot[] = [];

  // Enemies / drops / turret
  private readonly enemyViews = new Map<number, EnemyView>();
  private readonly enemyPools: Record<EnemyKind, EnemyRig[]> = {
    scrapper: [],
    gunner: [],
    brute: [],
    foreman: [],
  };
  private readonly enemySeen = new Set<number>();
  private readonly dropViews = new Map<number, DropView>();
  private readonly dropSeen = new Set<number>();
  private readonly cacheRig: CacheRig;
  private readonly turretRig: TurretRig;
  private emberTimer = 0;

  // Reusable scratch values
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, classId: ClassId) {
    this.canvas = canvas;
    this.classColor = getClass(classId).color;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 620);

    this.arena = buildArena(this.scene);

    // Player
    this.hero = buildHero(classId);
    this.mountBase.copy(this.hero.weaponMount.position);
    this.scene.add(this.hero.group);

    this.shieldMat = new THREE.MeshBasicMaterial({
      color: "#7fe3ff",
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), this.shieldMat);
    this.shieldMesh.position.y = 1.02;
    this.shieldMesh.scale.set(0.95, 1.3, 0.95);
    this.shieldMesh.visible = false;
    this.hero.group.add(this.shieldMesh);

    // Aim reticle: white ring with an ink outline so it reads on the sand
    this.reticle = new THREE.Group();
    const retMat = new THREE.MeshBasicMaterial({
      color: "#fffdf5",
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const retInkMat = new THREE.MeshBasicMaterial({
      color: "#1b1a2e",
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const retInk = new THREE.Mesh(FX_GEO.ring, retInkMat);
    retInk.rotation.x = -Math.PI / 2;
    retInk.scale.set(1.06, 1.06, 1);
    const retRing = new THREE.Mesh(FX_GEO.ring, retMat);
    retRing.rotation.x = -Math.PI / 2;
    retRing.position.y = 0.006;
    retRing.scale.set(0.95, 0.95, 1);
    const retDot = new THREE.Mesh(FX_GEO.disc, retMat);
    retDot.rotation.x = -Math.PI / 2;
    retDot.position.y = 0.008;
    retDot.scale.set(0.14, 0.14, 1);
    this.reticle.add(retInk, retRing, retDot);
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    // Tracer pool
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(FX_GEO.tracers, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracers.push({ mesh, mat, life: 0, maxLife: 0.08 });
    }

    // Particle pool
    for (let i = 0; i < 170; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true });
      const mesh = new THREE.Mesh(FX_GEO.particle, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        gravity: 14,
        spin: 0,
      });
    }

    // Ground ring pool
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(FX_GEO.ring, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.rings.push({ mesh, mat, life: 0, maxLife: 0.35, radius: 1 });
    }

    // Decal pool (telegraph fills + border rings, spawn markers)
    for (let i = 0; i < 30; i++) {
      const fillMat = new THREE.MeshBasicMaterial({
        color: "#ff5a4d",
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: "#ff5a4d",
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const group = new THREE.Group();
      const fill = new THREE.Mesh(FX_GEO.disc, fillMat);
      fill.rotation.x = -Math.PI / 2;
      const ring = new THREE.Mesh(FX_GEO.ring, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.006;
      group.add(fill, ring);
      group.visible = false;
      this.scene.add(group);
      this.decals.push({ group, fill, ring, fillMat, ringMat, used: false });
    }

    // Hostile orb pool
    for (let i = 0; i < 110; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: "#ffb347" });
      const mesh = new THREE.Mesh(FX_GEO.orb, mat);
      const ink = new THREE.Mesh(FX_GEO.orb, INK_MAT);
      ink.scale.setScalar(1.32);
      mesh.add(ink);
      mesh.visible = false;
      this.scene.add(mesh);
      this.orbs.push({ mesh, mat });
    }

    // Turret
    this.turretRig = buildTurret(this.classColor);
    this.turretRig.group.visible = false;
    this.scene.add(this.turretRig.group);

    // Roaming scrap cache beacon
    this.cacheRig = buildCacheRig();
    this.cacheRig.group.visible = false;
    this.scene.add(this.cacheRig.group);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    const aspect = this.width / this.height;
    // Hold a ~72° horizontal view on wide screens; tall screens trade it for vertical FOV instead.
    const fov = (2 * Math.atan(Math.tan(HALF_H_FOV) / Math.max(aspect, 0.55)) * 180) / Math.PI;
    this.camera.aspect = aspect;
    this.camera.fov = clamp(fov, 44, 76);
    this.camera.updateProjectionMatrix();
  }

  /** Heading the chase camera is looking along (radians, same convention as facing angles). */
  getCamYaw(): number {
    return this.camYaw;
  }

  /** Snap the camera back behind the hero, e.g. when a run restarts. */
  resetView(): void {
    this.camYaw = Math.PI;
    this.camInit = false;
    this.pointerActive = false;
    this.reticleActive = false;
  }

  /**
   * Aim where the cursor sits on the ground. The hero fires from its own feet toward this
   * point, so only the direction from the hero matters. Also drives the 3D reticle and the
   * cursor-offset camera steering.
   */
  pointerToGround(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.pointerActive = true;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const px = this.hero.group.position.x;
    const pz = this.hero.group.position.z;
    let ax: number;
    let az: number;
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint);
    if (hit) {
      ax = hit.x - px;
      az = hit.z - pz;
    } else {
      // Cursor sits above the horizon: aim out along the ray's ground projection.
      const dx = this.raycaster.ray.direction.x;
      const dz = this.raycaster.ray.direction.z;
      const len = Math.hypot(dx, dz);
      ax = len > 1e-4 ? (dx / len) * 16 : Math.sin(this.camYaw);
      az = len > 1e-4 ? (dz / len) * 16 : Math.cos(this.camYaw);
    }

    let d = Math.hypot(ax, az);
    if (d < 1e-4) {
      ax = Math.sin(this.camYaw);
      az = Math.cos(this.camYaw);
      d = 1;
    }
    const dist = clamp(d, MIN_AIM_DIST, ARENA_RADIUS + 10);
    this.aimPoint.x = px + (ax / d) * dist;
    this.aimPoint.z = pz + (az / d) * dist;
    this.reticleActive = true;
    return { x: this.aimPoint.x, z: this.aimPoint.z };
  }

  clearPointer(): void {
    this.pointerActive = false;
    this.reticleActive = false;
  }

  sync(game: Game, events: GameEvent[], dt: number, time: number): void {
    for (const ev of events) this.consumeEvent(ev, game);
    this.updateEffects(dt);
    this.updateHero(game, dt, time);
    this.updateEnemies(game, dt, time);
    this.updateDrops(game, time);
    this.updateCache(game, time);
    this.updateShots(game, time);
    this.updateTurret(game, time);
    this.updateCamera(game, dt, time);
    this.arena.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  // ------------------------------------------------------------------ events

  private consumeEvent(ev: GameEvent, game: Game): void {
    const px = game.player.x;
    const pz = game.player.z;
    switch (ev.type) {
      case "shot": {
        const turret = !!ev.turret;
        const color = turret ? "#7fe8ff" : ev.crit ? "#ffe066" : RARITY[ev.rarity].color;
        const thickness = turret ? 0.045 : ev.crit ? 0.11 : ev.archetype === "longrifle" ? 0.09 : 0.065;
        const life = ev.archetype === "longrifle" ? 0.11 : ev.archetype === "thumper" ? 0.09 : 0.065;
        this.emitTracer(ev.fromX, 1.14, ev.fromZ, ev.toX, 1.02, ev.toZ, color, thickness, life);

        if (!turret) {
          this.recoil = Math.min(
            1.3,
            this.recoil + (ev.archetype === "scattergun" || ev.archetype === "thumper" ? 0.9 : ev.archetype === "longrifle" ? 0.8 : 0.32),
          );
          if (ev.archetype !== "scattergun") {
            const dx = ev.toX - ev.fromX;
            const dz = ev.toZ - ev.fromZ;
            const len = Math.hypot(dx, dz) || 1;
            const ux = dx / len;
            const uz = dz / len;
            for (let i = 0; i < 2; i++) {
              this.emitParticle(
                ev.fromX + ux * 0.15,
                1.12,
                ev.fromZ + uz * 0.15,
                ux * (3 + Math.random() * 3) + (Math.random() - 0.5) * 2,
                (Math.random() - 0.2) * 2,
                uz * (3 + Math.random() * 3) + (Math.random() - 0.5) * 2,
                ev.crit ? "#ffe066" : color,
                0.13,
                0.9,
                2,
              );
            }
          }
        }
        if (ev.crit) {
          this.emitBurst(ev.toX, 1.0, ev.toZ, 3, "#ffe066", 5, 0.85, 10, 0.7);
        }
        break;
      }
      case "explosion": {
        const d = Math.hypot(ev.x - px, ev.z - pz);
        this.emitRing(ev.x, ev.z, ev.radius, ev.color, 0.4);
        this.emitBurst(ev.x, 0.5, ev.z, 10, ev.color, ev.radius * 2.2, 1.15, 14, 0.75);
        if (d < 9) this.shake = Math.min(1.6, this.shake + 0.22);
        break;
      }
      case "kill": {
        const color = ENEMY_COLOR[ev.kind];
        const radius = KILL_RADIUS[ev.kind];
        this.emitRing(ev.x, ev.z, radius, color, ev.boss ? 0.6 : 0.32);
        this.emitBurst(
          ev.x,
          0.8,
          ev.z,
          ev.boss ? 30 : ev.kind === "brute" ? 16 : 9,
          color,
          ev.boss ? 13 : 6.5,
          ev.boss ? 1.5 : 1.05,
          15,
          0.8,
        );
        if (ev.boss) this.shake = Math.min(1.8, this.shake + 0.9);
        break;
      }
      case "hurt": {
        this.shake = Math.min(1.6, this.shake + (ev.shield ? 0.28 : 0.5 + Math.min(ev.amount * 0.012, 0.35)));
        this.emitBurst(ev.x, 1.0, ev.z, 5, ev.shield ? "#7fe3ff" : "#ff5a4d", 4.5, 0.9, 12, 0.6);
        break;
      }
      case "shieldBreak": {
        this.emitRing(ev.x, ev.z, 1.9, "#7fe3ff", 0.32);
        this.emitBurst(ev.x, 1.1, ev.z, 10, "#7fe3ff", 6, 0.95, 10, 0.6);
        this.shake = Math.min(1.6, this.shake + 0.35);
        break;
      }
      case "pickup": {
        const color = ev.kind === "weapon" && ev.rarity ? RARITY[ev.rarity].color : DROP_COLOR[ev.kind];
        const radius = ev.kind === "weapon" ? 1.7 : 1.1;
        this.emitRing(ev.x, ev.z, radius, color, 0.36);
        this.emitBurst(ev.x, 0.9, ev.z, ev.kind === "weapon" ? 12 : 7, color, 5, 0.95, 10, 0.9);
        break;
      }
      case "ability": {
        this.emitRing(ev.x, ev.z, 2.4, this.classColor, 0.42);
        this.emitBurst(ev.x, 1.0, ev.z, 12, this.classColor, 6.5, 1.0, 10, 0.8);
        this.shake = Math.min(1.6, this.shake + 0.2);
        break;
      }
      case "slam": {
        const d = Math.hypot(ev.x - px, ev.z - pz);
        this.emitRing(ev.x, ev.z, ev.radius, "#ff5a4d", 0.42);
        this.emitBurst(ev.x, 0.3, ev.z, 9, "#f3e6cc", 6, 1.05, 12, 0.5);
        this.shake = Math.min(1.8, this.shake + 0.5 * clamp(1 - d / 18, 0.2, 1));
        break;
      }
      case "spawn": {
        this.emitBurst(ev.x, 0.1, ev.z, 4, "#f5a524", 3, 0.8, 8, 1.1);
        break;
      }
      case "cacheSpawn": {
        this.emitRing(ev.x, ev.z, 3.2, "#f5a524", 0.6);
        this.emitBurst(ev.x, 0.6, ev.z, 10, "#14b8a6", 5.5, 0.9, 8, 0.9);
        break;
      }
      case "cache": {
        this.emitRing(ev.x, ev.z, 4.2, "#f5a524", 0.55);
        this.emitRing(ev.x, ev.z, 2.4, "#14b8a6", 0.4);
        this.emitBurst(ev.x, 1.0, ev.z, 16, "#f5a524", 7.5, 1.0, 9, 0.95);
        this.emitBurst(ev.x, 1.0, ev.z, 10, "#14b8a6", 6, 0.9, 9, 0.85);
        break;
      }
      case "impact": {
        this.emitRing(ev.x, ev.z, 0.75, "#f3e6cc", 0.22);
        this.emitBurst(ev.x, 1.0, ev.z, 3, "#f3e6cc", 3.5, 0.8, 10, 0.6);
        break;
      }
      case "death": {
        this.emitRing(ev.x, ev.z, 3.6, "#ff5a4d", 0.65);
        this.emitBurst(ev.x, 1.0, ev.z, 26, "#f2543d", 9, 1.25, 14, 0.9);
        this.shake = 1.5;
        break;
      }
      case "bossEnrage": {
        this.emitRing(ev.x, ev.z, 5.2, "#ff5a4d", 0.65);
        this.emitBurst(ev.x, 1.5, ev.z, 22, "#ff6b4a", 10, 1.35, 12, 0.95);
        this.shake = Math.min(1.8, this.shake + 0.8);
        break;
      }
      case "levelUp": {
        this.emitRing(ev.x, ev.z, 2.9, "#ffd166", 0.55);
        this.emitBurst(ev.x, 0.8, ev.z, 16, "#ffd166", 4.5, 0.95, 5, 1.5);
        break;
      }
      case "wave": {
        if (ev.boss) this.shake = Math.min(1.6, this.shake + 0.45);
        break;
      }
      default:
        break;
    }
  }

  // ----------------------------------------------------------------- effects

  private emitTracer(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    color: string,
    thickness: number,
    life: number,
  ): void {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    const slot = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    slot.mesh.visible = true;
    slot.mesh.position.set((fromX + toX) / 2, (fromY + toY) / 2, (fromZ + toZ) / 2);
    slot.mesh.lookAt(toX, toY, toZ);
    slot.mesh.scale.set(thickness, thickness, len);
    slot.mat.color.set(color);
    slot.mat.opacity = 1;
    slot.life = life;
    slot.maxLife = life;
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: string,
    life: number,
    size: number,
    gravity: number,
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    slot.mesh.scale.setScalar(size);
    slot.mat.color.set(color);
    slot.mat.opacity = 1;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = life;
    slot.maxLife = life;
    slot.size = size;
    slot.gravity = gravity;
    slot.spin = (Math.random() - 0.5) * 14;
  }

  private emitBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    color: string,
    speed: number,
    size: number,
    gravity: number,
    up: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      this.emitParticle(
        x + (Math.random() - 0.5) * 0.3,
        y + (Math.random() - 0.5) * 0.3,
        z + (Math.random() - 0.5) * 0.3,
        Math.cos(a) * sp,
        speed * up * (0.35 + Math.random() * 0.9),
        Math.sin(a) * sp,
        color,
        0.3 + Math.random() * 0.32,
        size * (0.7 + Math.random() * 0.6),
        gravity,
      );
    }
  }

  private emitRing(x: number, z: number, radius: number, color: string, life: number): void {
    const slot = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, 0.07, z);
    slot.mesh.scale.setScalar(0.2);
    slot.mat.color.set(color);
    slot.mat.opacity = 0.9;
    slot.radius = radius;
    slot.life = life;
    slot.maxLife = life;
  }

  private claimDecal(
    x: number,
    z: number,
    ringRadius: number,
    color: string,
    fillRadius: number,
    fillOpacity: number,
    ringOpacity: number,
  ): void {
    const slot = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decals.length;
    slot.used = true;
    slot.group.visible = true;
    slot.group.position.set(x, 0.055, z);
    slot.fillMat.color.set(color);
    slot.ringMat.color.set(color);
    slot.fillMat.opacity = fillOpacity;
    slot.ringMat.opacity = ringOpacity;
    const fr = Math.max(0.05, fillRadius);
    const rr = Math.max(0.05, ringRadius);
    slot.fill.scale.set(fr, fr, 1);
    slot.ring.scale.set(rr, rr, 1);
  }

  private updateEffects(dt: number): void {
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
      } else {
        t.mat.opacity = clamp(t.life / t.maxLife, 0, 1);
      }
    }

    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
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
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const ratio = clamp(p.life / p.maxLife, 0, 1);
      p.mat.opacity = Math.min(1, ratio * 1.5);
      p.mesh.scale.setScalar(p.size * (0.35 + 0.65 * ratio));
    }

    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(r.radius * (0.2 + 0.85 * eased));
      r.mat.opacity = (1 - t) * 0.9;
    }
  }

  // -------------------------------------------------------------------- hero

  private updateHero(game: Game, dt: number, time: number): void {
    const p = game.player;
    const hero = this.hero;

    hero.group.position.set(p.x, 0, p.z);
    hero.group.rotation.y = p.angle;

    // Weapon swap
    const w = p.weapons[p.slot];
    const key = `${w.archetype}|${w.rarity}`;
    if (key !== this.weaponKey) {
      this.weaponKey = key;
      while (hero.weaponMount.children.length > 0) {
        const child = hero.weaponMount.children[0];
        hero.weaponMount.remove(child);
        disposeObject(child);
      }
      const gun = buildWeaponModel(w.archetype, w.rarity);
      gun.scale.setScalar(0.95);
      hero.weaponMount.add(gun);
    }

    // Walk cycle + bob
    const phase = p.walkPhase * 2.2;
    const targetSwing = p.alive && p.moving ? Math.sin(phase) * 0.62 : 0;
    const k = 1 - Math.exp(-14 * dt);
    this.walkSwing += (targetSwing - this.walkSwing) * k;
    if (p.dashTimer > 0) this.walkSwing = Math.sin(time * 40) * 0.7;
    hero.legL.rotation.x = this.walkSwing;
    hero.legR.rotation.x = -this.walkSwing;
    hero.armL.rotation.x = -this.walkSwing * 0.6;

    const rampage = p.rampageTimer > 0;
    const bob = p.alive ? (p.moving ? Math.abs(Math.sin(phase)) * 0.07 : Math.sin(time * 2.2) * 0.018) : 0;
    hero.body.position.y = bob;

    const targetLean = !p.alive ? 0 : p.dashTimer > 0 ? 0.34 : 0;
    this.lean += (targetLean - this.lean) * k;
    hero.body.rotation.x = this.lean;
    const fallTarget = p.alive ? 0 : -1.35;
    hero.body.rotation.z += (fallTarget - hero.body.rotation.z) * (1 - Math.exp(-9 * dt));
    hero.body.position.z += ((p.alive ? 0 : -0.25) - hero.body.position.z) * k;

    // Rampage aura
    hero.ringMat.color.set(rampage ? "#ffb020" : this.classColor);
    const ringPulse = rampage ? 1.06 + 0.14 * Math.sin(time * 14) : 1;
    hero.ring.scale.setScalar(ringPulse);
    hero.ringMat.opacity = p.alive ? (rampage ? 0.95 : 0.8) : 0.25;
    const bodyScale = p.alive ? (rampage ? 1.05 + 0.02 * Math.sin(time * 12) : 1) : 1;
    hero.body.scale.setScalar(bodyScale);

    // Invulnerability blink
    const blink = p.alive && p.invuln > 0 && p.dashTimer <= 0 && Math.floor(time * 26) % 2 === 0;
    hero.body.visible = p.alive ? !blink : true;

    // Shield bubble
    const showShield = p.alive && p.shield > 0.5;
    hero.group.updateMatrixWorld();
    this.shieldMesh.visible = showShield;
    if (showShield) {
      const frac = clamp(p.shield / Math.max(1, p.maxShield), 0, 1);
      this.shieldMat.opacity = 0.07 + 0.1 * frac + (p.shieldDelay <= 0 ? 0.03 * Math.sin(time * 7) : 0);
      const s = 0.95 + 0.025 * Math.sin(time * 4 + 1);
      this.shieldMesh.scale.set(s, 1.3, s);
      this.shieldMesh.rotation.y = time * 0.5;
    }

    // Weapon recoil + reload dip
    this.recoil = Math.max(0, this.recoil - dt * 10);
    let dip = 0;
    if (p.reloadSlot >= 0) {
      const rp = clamp(1 - p.reloadTimer / Math.max(0.01, p.reloadDuration), 0, 1);
      dip = Math.sin(rp * Math.PI);
    }
    hero.weaponMount.position.set(
      this.mountBase.x,
      this.mountBase.y + this.recoil * 0.035 - dip * 0.14,
      this.mountBase.z - this.recoil * 0.2,
    );
    hero.weaponMount.rotation.x = -this.recoil * 0.18 - dip * 0.5;
    hero.weaponMount.rotation.z = dip * 0.35;
  }

  // ----------------------------------------------------------------- enemies

  private acquireEnemyRig(kind: EnemyKind): EnemyRig {
    const pool = this.enemyPools[kind];
    const rig = pool.pop() ?? buildEnemy(kind);
    rig.group.visible = true;
    rig.hpGroup.visible = false;
    this.scene.add(rig.group);
    this.scene.add(rig.hpGroup);
    return rig;
  }

  private updateEnemies(game: Game, dt: number, time: number): void {
    this.enemySeen.clear();
    for (const d of this.decals) d.used = false;

    for (const e of game.enemies) {
      this.enemySeen.add(e.id);
      let view = this.enemyViews.get(e.id);
      if (!view) {
        view = { rig: this.acquireEnemyRig(e.kind), kind: e.kind };
        this.enemyViews.set(e.id, view);
      }
      const rig = view.rig;
      const g = rig.group;

      let scale = rig.baseScale;
      if (e.spawnTimer > 0) {
        const prog = clamp(1 - e.spawnTimer / Math.max(0.01, e.spawnMax), 0, 1);
        scale *= 0.15 + 0.85 * prog;
        g.position.set(e.x, -0.55 * (1 - prog), e.z);
        this.claimDecal(e.x, e.z, e.radius + 0.5, "#f5a524", (e.radius + 0.3) * prog, 0.18 + 0.1 * prog, 0.7);
      } else {
        g.position.set(e.x, 0, e.z);
      }
      g.rotation.y = e.angle;

      const speed = Math.hypot(e.vx, e.vz);
      const moving = speed > 0.4 && e.spawnTimer <= 0;
      const stride = e.kind === "scrapper" ? 9 : e.kind === "gunner" ? 7 : e.kind === "brute" ? 4.6 : 3.6;
      const amp = e.kind === "foreman" ? 0.3 : e.kind === "brute" ? 0.4 : 0.62;
      const ph = time * stride + e.id * 1.7;
      const swing = moving ? Math.sin(ph) * amp : 0;
      if (rig.legL) rig.legL.rotation.x = swing;
      if (rig.legR) rig.legR.rotation.x = -swing;

      if (e.kind === "scrapper") {
        rig.body.position.y = moving ? Math.abs(Math.sin(ph)) * 0.09 : Math.sin(time * 2 + e.id) * 0.03;
        rig.body.position.z += ((e.lunge > 0 ? 0.32 : 0) - rig.body.position.z) * Math.min(1, dt * 18);
      } else if (e.kind === "gunner") {
        rig.body.position.y = moving ? Math.abs(Math.sin(ph)) * 0.045 : 0;
        if (rig.armL) rig.armL.rotation.x = -0.9 + swing * 0.2;
      } else if (e.kind === "brute") {
        rig.body.position.y = moving ? Math.abs(Math.sin(ph)) * 0.07 : Math.sin(time * 1.8 + e.id) * 0.03;
        const windup = e.telegraph ? -1.7 : 0;
        if (rig.armL) rig.armL.rotation.x = e.telegraph ? windup : swing * 0.55;
        if (rig.armR) rig.armR.rotation.x = e.telegraph ? windup : -swing * 0.55;
      } else {
        const enraged = e.enraged;
        rig.body.position.y = moving
          ? Math.abs(Math.sin(ph)) * 0.1
          : Math.sin(time * 1.6) * 0.05 + (enraged ? Math.abs(Math.sin(time * 7)) * 0.14 : 0);
        if (rig.armL) rig.armL.rotation.x = e.telegraph ? -0.55 : swing * 0.45;
        if (rig.armR) rig.armR.rotation.x = e.telegraph ? -0.6 : -0.3 + swing * 0.35;
        if (enraged) scale *= 1.05;
      }

      if (e.hitFlash > 0) scale *= 1 + (e.hitFlash / 0.16) * 0.07;
      g.scale.setScalar(scale);

      // Overhead health bar (billboarded separately from the body rotation)
      const showHp = e.spawnTimer <= 0 && (e.hp < e.maxHp || e.kind === "brute" || e.kind === "foreman");
      rig.hpGroup.visible = showHp;
      if (showHp) {
        rig.hpGroup.position.set(e.x, rig.height * scale + 0.5, e.z);
        rig.hpGroup.quaternion.copy(this.camera.quaternion);
        rig.hpGroup.scale.setScalar(e.kind === "foreman" ? 1.5 : e.kind === "brute" ? 1.25 : 1);
        rig.hpFill.scale.x = clamp(e.hp / e.maxHp, 0.001, 1);
        const fillMat = rig.hpFill.material as THREE.MeshBasicMaterial;
        fillMat.color.set(e.enraged ? "#ffd166" : e.kind === "foreman" ? "#ff4b6e" : "#f2543d");
      }

      // Telegraph danger zone
      if (e.telegraph) {
        const tg = e.telegraph;
        const prog = clamp(1 - tg.timer / Math.max(0.01, tg.duration), 0, 1);
        this.claimDecal(tg.x, tg.z, tg.radius, "#ff5a4d", tg.radius * (0.2 + 0.8 * prog), 0.16 + 0.16 * prog, 0.9);
      }

      // Enraged boss gives off embers
      if (e.kind === "foreman" && e.enraged && e.spawnTimer <= 0) {
        this.emberTimer += dt;
        while (this.emberTimer > 0.055) {
          this.emberTimer -= 0.055;
          this.emitParticle(
            e.x + (Math.random() - 0.5) * 2.6,
            1.2 + Math.random() * 2.4,
            e.z + (Math.random() - 0.5) * 2.6,
            (Math.random() - 0.5) * 1.5,
            1.6 + Math.random() * 2.2,
            (Math.random() - 0.5) * 1.5,
            Math.random() < 0.5 ? "#ff6b4a" : "#ffd166",
            0.4 + Math.random() * 0.3,
            0.9,
            -1.5,
          );
        }
      }
    }

    for (const d of this.decals) {
      if (!d.used) d.group.visible = false;
    }

    // Recycle rigs for enemies that are gone
    for (const [id, view] of this.enemyViews) {
      if (this.enemySeen.has(id)) continue;
      const rig = view.rig;
      rig.group.visible = false;
      rig.group.removeFromParent();
      rig.hpGroup.visible = false;
      rig.hpGroup.removeFromParent();
      rig.group.scale.setScalar(rig.baseScale);
      rig.body.position.set(0, 0, 0);
      rig.body.rotation.set(0, 0, 0);
      this.enemyPools[view.kind].push(rig);
      this.enemyViews.delete(id);
    }
  }

  // ------------------------------------------------------------------- drops

  private updateDrops(game: Game, time: number): void {
    this.dropSeen.clear();
    for (const d of game.drops) {
      this.dropSeen.add(d.id);
      let view = this.dropViews.get(d.id);
      const key = `${d.kind}|${d.weapon?.id ?? ""}`;
      if (view && view.key !== key) {
        this.scene.remove(view.rig.group);
        disposeObject(view.rig.group);
        this.dropViews.delete(d.id);
        view = undefined;
      }
      if (!view) {
        const rig = buildDropRig(d.kind, d.weapon?.rarity ?? "common", d.weapon);
        this.scene.add(rig.group);
        view = { rig, key };
        this.dropViews.set(d.id, view);
      }
      const rig = view.rig;
      rig.group.position.set(d.x, 0, d.z);
      rig.spinner.rotation.y = time * 1.7 + d.id;
      rig.spinner.position.y = 1.12 + Math.sin(time * 2.6 + d.id) * 0.12;
      const mat = rig.beam.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.12 + 0.05 * Math.sin(time * 3.4 + d.id);
      const bs = 1 + 0.06 * Math.sin(time * 3.4 + d.id);
      rig.beam.scale.set(bs, 1, bs);
      const expiring = d.life < 6;
      rig.group.visible = !expiring || Math.floor(time * 8 + d.id) % 2 === 0;
    }

    for (const [id, view] of this.dropViews) {
      if (this.dropSeen.has(id)) continue;
      this.scene.remove(view.rig.group);
      disposeObject(view.rig.group);
      this.dropViews.delete(id);
    }
  }

  // ------------------------------------------------------------------- cache

  private updateCache(game: Game, time: number): void {
    const cache = game.cache;
    const rig = this.cacheRig;
    if (!cache) {
      rig.group.visible = false;
      return;
    }
    const expiring = cache.time < 6;
    rig.group.visible = !expiring || Math.floor(time * 9) % 2 === 0;
    rig.group.position.set(cache.x, 0, cache.z);
    rig.crate.rotation.y = time * 1.1;
    rig.crate.position.y = 0.22 + Math.sin(time * 2.4) * 0.12;
    const pulse = 1 + 0.05 * Math.sin(time * 4.2);
    rig.ring.scale.set(pulse, pulse, 1);
    rig.beam.scale.set(pulse, 1, pulse);
    const glowScale = 1 + 0.12 * Math.sin(time * 3.1);
    rig.glow.scale.set(glowScale, glowScale, 1);
    rig.beamMat.opacity = 0.13 + 0.05 * Math.sin(time * 3.4);
    rig.glowMat.opacity = 0.14 + 0.06 * Math.sin(time * 3.1);
  }

  // ------------------------------------------------------------------- shots

  private updateShots(game: Game, time: number): void {
    let n = 0;
    for (const s of game.shots) {
      if (n >= this.orbs.length) break;
      const orb = this.orbs[n++];
      orb.mesh.visible = true;
      orb.mesh.position.set(s.x, 0.95 + Math.sin(time * 7 + s.id) * 0.07, s.z);
      orb.mesh.rotation.y = time * 5 + s.id;
      const sc = (s.kind === "foreman" ? 1.25 : 1) * (1 + Math.sin(time * 12 + s.id) * 0.07);
      orb.mesh.scale.setScalar(sc);
      orb.mat.color.set(s.kind === "foreman" ? "#ff4b6e" : "#ffb347");
    }
    for (let i = n; i < this.orbs.length; i++) this.orbs[i].mesh.visible = false;
  }

  // ------------------------------------------------------------------ turret

  private updateTurret(game: Game, time: number): void {
    const t = game.turret;
    if (!t) {
      this.turretRig.group.visible = false;
      return;
    }
    const remain = t.time / Math.max(0.01, t.maxTime);
    const blink = remain < 0.16 && Math.floor(time * 10) % 2 === 0;
    this.turretRig.group.visible = !blink;
    this.turretRig.group.position.set(t.x, 0, t.z);
    this.turretRig.group.rotation.y = t.angle;
    this.turretRig.head.position.z = -t.recoil * 0.16;
    this.turretRig.glow.scale.setScalar(1 + 0.2 * Math.sin(time * 9));
  }

  // ------------------------------------------------------------------ camera

  private updateCamera(game: Game, dt: number, time: number): void {
    const p = game.player;
    const aspect = this.width / this.height;
    const portrait = clamp((1 - aspect) / 0.5, 0, 1);

    // Steer the view: the cursor's horizontal offset pans it on desktop; on touch
    // (or whenever no mouse is over the canvas) the camera settles behind the hero.
    if (dt > 0 && p.alive) {
      if (this.pointerActive) {
        const nx = this.pointerNdc.x;
        const mag = clamp((Math.abs(nx) - STEER_DEAD) / (STEER_FULL - STEER_DEAD), 0, 1);
        const ease = mag * mag * (3 - 2 * mag);
        this.camYaw -= Math.sign(nx) * ease * STEER_RATE * dt;
      } else {
        const diff = Math.atan2(Math.sin(p.angle - this.camYaw), Math.cos(p.angle - this.camYaw));
        this.camYaw += diff * (1 - Math.exp(-5 * dt));
      }
    }

    // Over-the-shoulder chase rig: behind the hero along camYaw, offset to screen-right.
    const dirX = Math.sin(this.camYaw);
    const dirZ = Math.cos(this.camYaw);
    const side = 1.15 * (1 - 0.55 * portrait);
    const rightX = -dirZ * side;
    const rightZ = dirX * side;

    const back = 8.6 * (1 + 0.2 * portrait);
    const height = 4.9 * (1 + 0.1 * portrait);
    const ahead = 3.2 - 2.4 * portrait;
    const lookY = 2.0 - 0.4 * portrait;

    this.tmpA.set(p.x - dirX * back + rightX, height, p.z - dirZ * back + rightZ);
    this.tmpB.set(p.x + dirX * ahead + rightX, lookY, p.z + dirZ * ahead + rightZ);

    if (this.camInit) {
      const k = 1 - Math.exp(-12 * dt);
      this.camPos.lerp(this.tmpA, k);
      this.camLook.lerp(this.tmpB, k);
    } else {
      this.camInit = true;
      this.camPos.copy(this.tmpA);
      this.camLook.copy(this.tmpB);
    }

    this.shake = Math.max(0, this.shake - dt * 2.6);
    const sh = this.shake * this.shake;
    const sx = Math.sin(time * 131) * sh * 0.42;
    const sy = Math.cos(time * 149) * sh * 0.3;
    const sz = Math.sin(time * 113) * sh * 0.36;

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z + sz);
    this.camera.lookAt(this.camLook.x + sx * 0.6, this.camLook.y + sy * 0.5, this.camLook.z + sz * 0.6);

    // 3D aim reticle
    const show = this.reticleActive && p.alive;
    this.reticle.visible = show;
    if (show) this.reticle.position.set(this.aimPoint.x, 0.07, this.aimPoint.z);
  }

  dispose(): void {
    for (const view of this.enemyViews.values()) {
      disposeObject(view.rig.group);
    }
    for (const pool of Object.values(this.enemyPools)) {
      for (const rig of pool) disposeObject(rig.group);
    }
    for (const view of this.dropViews.values()) {
      disposeObject(view.rig.group);
    }
    disposeObject(this.hero.group);
    disposeObject(this.turretRig.group);
    disposeObject(this.cacheRig.group);
    this.cacheRig.beamMat.dispose();
    this.cacheRig.ringMat.dispose();
    this.cacheRig.glowMat.dispose();
    this.arena.dispose();
    this.renderer.dispose();
  }
}
