import * as THREE from "three";
import type { ClassId } from "@/lib/classes";
import { CLASSES } from "@/lib/classes";
import { RARITY, type ArchetypeId, type RarityId, type Weapon } from "@/lib/loot";
import { AMBER, CORAL, CREAM, INK, MINT, PAPER, SKY, TEAL, VIOLET } from "@/lib/palette";
import type { DropKind, EnemyKind } from "./world";

// ---------- Shared toon kit ----------

const TOON_GRADIENT: THREE.DataTexture = (() => {
  const steps = [70, 70, 70, 255, 132, 132, 132, 255, 196, 196, 196, 255, 255, 255, 255, 255];
  const tex = new THREE.DataTexture(new Uint8Array(steps), 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

export const INK_MAT = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

const matCache = new Map<string, THREE.Material>();
const geoCache = new Map<string, THREE.BufferGeometry>();
const sharedMats = new Set<THREE.Material>([INK_MAT]);
const sharedGeos = new Set<THREE.BufferGeometry>();

interface ToonOpts {
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

export function toonMat(color: string, opts: ToonOpts = {}): THREE.MeshToonMaterial {
  const key = `t|${color}|${opts.emissive ?? ""}|${opts.emissiveIntensity ?? ""}|${opts.transparent ?? ""}|${opts.opacity ?? ""}|${opts.side ?? ""}`;
  const hit = matCache.get(key);
  if (hit) return hit as THREE.MeshToonMaterial;
  const m = new THREE.MeshToonMaterial({ color, gradientMap: TOON_GRADIENT });
  if (opts.emissive) {
    m.emissive = new THREE.Color(opts.emissive);
    m.emissiveIntensity = opts.emissiveIntensity ?? 1;
  }
  if (opts.transparent) {
    m.transparent = true;
    m.opacity = opts.opacity ?? 1;
  }
  if (opts.side !== undefined) m.side = opts.side;
  matCache.set(key, m);
  sharedMats.add(m);
  return m;
}

interface BasicOpts {
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  depthTest?: boolean;
  depthWrite?: boolean;
  fog?: boolean;
  blending?: THREE.Blending;
}

export function basicMat(color: string, opts: BasicOpts = {}): THREE.MeshBasicMaterial {
  const key = `b|${color}|${opts.transparent ?? ""}|${opts.opacity ?? ""}|${opts.side ?? ""}|${opts.depthTest ?? ""}|${opts.depthWrite ?? ""}|${opts.fog ?? ""}|${opts.blending ?? ""}`;
  const hit = matCache.get(key);
  if (hit) return hit as THREE.MeshBasicMaterial;
  const m = new THREE.MeshBasicMaterial({ color });
  if (opts.transparent) {
    m.transparent = true;
    m.opacity = opts.opacity ?? 1;
  }
  if (opts.side !== undefined) m.side = opts.side;
  if (opts.depthTest !== undefined) m.depthTest = opts.depthTest;
  if (opts.depthWrite !== undefined) m.depthWrite = opts.depthWrite;
  if (opts.fog !== undefined) m.fog = opts.fog;
  if (opts.blending !== undefined) m.blending = opts.blending;
  matCache.set(key, m);
  sharedMats.add(m);
  return m;
}

function cachedGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  const hit = geoCache.get(key);
  if (hit) return hit as T;
  const g = make();
  geoCache.set(key, g);
  sharedGeos.add(g);
  return g;
}

function addInk(mesh: THREE.Mesh, thickness = 0.05): void {
  const geo = mesh.geometry;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return;
  const sx = Math.max(0.02, bb.max.x - bb.min.x);
  const sy = Math.max(0.02, bb.max.y - bb.min.y);
  const sz = Math.max(0.02, bb.max.z - bb.min.z);
  const ink = new THREE.Mesh(geo, INK_MAT);
  ink.scale.set(1 + (2 * thickness) / sx, 1 + (2 * thickness) / sy, 1 + (2 * thickness) / sz);
  ink.castShadow = false;
  ink.receiveShadow = false;
  mesh.add(ink);
}

export function boxMesh(w: number, h: number, d: number, color: string, ink = true, opts?: ToonOpts): THREE.Mesh {
  const geo = cachedGeo(`box|${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
  const mesh = new THREE.Mesh(geo, toonMat(color, opts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (ink) addInk(mesh);
  return mesh;
}

export function cylMesh(
  rTop: number,
  rBottom: number,
  height: number,
  color: string,
  seg = 10,
  ink = true,
  opts?: ToonOpts,
): THREE.Mesh {
  const geo = cachedGeo(`cyl|${rTop}|${rBottom}|${height}|${seg}`, () => new THREE.CylinderGeometry(rTop, rBottom, height, seg));
  const mesh = new THREE.Mesh(geo, toonMat(color, opts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (ink) addInk(mesh);
  return mesh;
}

export function sphereMesh(radius: number, color: string, ink = true, ws = 10, hs = 8, opts?: ToonOpts): THREE.Mesh {
  const geo = cachedGeo(`sph|${radius}|${ws}|${hs}`, () => new THREE.SphereGeometry(radius, ws, hs));
  const mesh = new THREE.Mesh(geo, toonMat(color, opts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (ink) addInk(mesh);
  return mesh;
}

export function coneMesh(radius: number, height: number, color: string, seg = 8, ink = true, opts?: ToonOpts): THREE.Mesh {
  const geo = cachedGeo(`cone|${radius}|${height}|${seg}`, () => new THREE.ConeGeometry(radius, height, seg));
  const mesh = new THREE.Mesh(geo, toonMat(color, opts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (ink) addInk(mesh);
  return mesh;
}

export const FX_GEO: Record<string, THREE.BufferGeometry> = {
  tracer: cachedGeo("fx|tracer", () => new THREE.BoxGeometry(1, 1, 1)),
  particle: cachedGeo("fx|particle", () => new THREE.IcosahedronGeometry(1, 0)),
  orb: cachedGeo("fx|orb", () => new THREE.SphereGeometry(1, 10, 8)),
  ring: cachedGeo("fx|ring", () => {
    const g = new THREE.TorusGeometry(1, 0.045, 6, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }),
  disc: cachedGeo("fx|disc", () => {
    const g = new THREE.CircleGeometry(1, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }),
  reticle: cachedGeo("fx|reticle", () => {
    const g = new THREE.RingGeometry(0.8, 1, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }),
  beam: cachedGeo("fx|beam", () => new THREE.CylinderGeometry(0.55, 0.85, 1, 12, 1, true)),
  gem: cachedGeo("fx|gem", () => new THREE.OctahedronGeometry(1, 0)),
  plane: cachedGeo("fx|plane", () => new THREE.PlaneGeometry(1, 1)),
  hpFill: cachedGeo("fx|hpFill", () => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0.5, 0, 0);
    return g;
  }),
  groundRing: cachedGeo("fx|groundRing", () => {
    const g = new THREE.RingGeometry(0.86, 1, 48);
    g.rotateX(-Math.PI / 2);
    return g;
  }),
  heroRing: cachedGeo("fx|heroRing", () => {
    const g = new THREE.TorusGeometry(0.95, 0.055, 6, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }),
  heroDisc: cachedGeo("fx|heroDisc", () => {
    const g = new THREE.CircleGeometry(0.95, 36);
    g.rotateX(-Math.PI / 2);
    return g;
  }),
};
for (const g of Object.values(FX_GEO)) sharedGeos.add(g);

function grp(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function put(parent: THREE.Object3D, mesh: THREE.Mesh, x = 0, y = 0, z = 0): THREE.Mesh {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m && !sharedMats.has(m)) m.dispose();
    }
  });
}

/** Disposes every cached geometry/material. Only call when no RUSTLINE scene is alive. */
export function disposeKit(): void {
  for (const g of geoCache.values()) g.dispose();
  for (const m of matCache.values()) m.dispose();
  geoCache.clear();
  matCache.clear();
  sharedMats.clear();
  sharedMats.add(INK_MAT);
  sharedGeos.clear();
}

// ---------- Hero ----------

export interface HeroRig {
  group: THREE.Group;
  bob: THREE.Group;
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  weaponMount: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  height: number;
}

export function buildHero(classId: ClassId): HeroRig {
  const cls = CLASSES[classId];
  const group = new THREE.Group();
  const bob = grp(group);
  const ringMat = new THREE.MeshBasicMaterial({ color: cls.color, transparent: true, opacity: 0.9 });
  const ring = new THREE.Mesh(FX_GEO.heroRing, ringMat);
  ring.position.y = 0.07;
  group.add(ring);
  const disc = new THREE.Mesh(FX_GEO.heroDisc, basicMat(cls.color, { transparent: true, opacity: 0.16, depthWrite: false }));
  disc.position.y = 0.05;
  group.add(disc);

  const primary = cls.color;
  const accent = cls.accent;
  const pants = classId === "sable" ? "#2f2a4f" : "#3a3656";
  const metal = "#8f8aa8";
  const skinTone = classId === "bram" ? "#b7744a" : "#e8b48f";
  const slim = classId === "vex" ? 0.9 : classId === "bram" ? 1.16 : classId === "sable" ? 0.94 : 1;

  // Legs
  const legL = grp(bob, -0.27 * slim, 0.95, 0);
  put(legL, boxMesh(0.34, 0.82, 0.4, pants), 0, -0.4, 0);
  put(legL, boxMesh(0.4, 0.2, 0.56, INK), 0, -0.86, 0.07);
  const legR = grp(bob, 0.27 * slim, 0.95, 0);
  put(legR, boxMesh(0.34, 0.82, 0.4, pants), 0, -0.4, 0);
  put(legR, boxMesh(0.4, 0.2, 0.56, INK), 0, -0.86, 0.07);

  const body = grp(bob);

  // Torso
  const torsoW = 0.94 * slim;
  if (classId === "sable") {
    put(body, cylMesh(0.42 * slim, 0.68 * slim, 1.5, primary, 12), 0, 1.45, 0);
    put(body, cylMesh(0.46 * slim, 0.46 * slim, 0.16, accent, 10), 0, 0.88, 0);
    put(body, boxMesh(0.5, 0.55, 0.12, CREAM), 0, 1.62, 0.5);
  } else {
    put(body, boxMesh(torsoW, 0.92, 0.56, primary), 0, 1.5, 0);
    put(body, boxMesh(torsoW * 0.72, 0.42, 0.36, classId === "bram" ? metal : accent), 0, 1.66, 0.36);
    put(body, boxMesh(torsoW + 0.06, 0.16, 0.62, INK), 0, 1.0, 0);
    put(body, boxMesh(0.28, 0.12, 0.06, AMBER), 0, 1.03, 0.33);
  }

  // Backpack / cape
  if (classId === "bolt") {
    put(body, boxMesh(0.62, 0.72, 0.3, "#3a3656"), 0, 1.6, -0.42);
    put(body, cylMesh(0.07, 0.07, 0.42, accent, 8), -0.2, 2.1, -0.44);
    put(body, boxMesh(0.2, 0.16, 0.2, AMBER), 0.18, 2.02, -0.46);
  } else if (classId === "vex") {
    put(body, boxMesh(0.56, 0.66, 0.26, "#3a3656"), 0, 1.6, -0.4);
    const scarf = put(body, boxMesh(0.3, 0.14, 0.85, accent), 0.18, 2.08, -0.6);
    scarf.rotation.x = 0.35;
  } else if (classId === "bram") {
    put(body, cylMesh(0.34, 0.34, 0.5, metal, 10), -0.16, 1.66, -0.48);
    put(body, cylMesh(0.34, 0.34, 0.5, metal, 10), 0.34, 1.66, -0.48);
    put(body, boxMesh(0.26, 0.26, 0.2, AMBER), 0.4, 2.02, -0.5);
  } else {
    put(body, boxMesh(0.6, 0.9, 0.24, "#3d2d78"), 0, 1.35, -0.5);
  }

  // Arms
  const armL = grp(body, -(torsoW / 2 + 0.2), 1.86, 0);
  if (classId === "bram") {
    put(armL, boxMesh(0.4, 0.8, 0.44, primary), 0, -0.36, 0);
    put(armL, boxMesh(0.52, 0.46, 0.55, metal), 0, -0.88, 0.05);
  } else if (classId === "sable") {
    put(armL, boxMesh(0.24, 0.5, 0.28, primary), 0, -0.24, 0);
    put(armL, boxMesh(0.3, 0.42, 0.34, "#3d2d78"), 0, -0.62, 0);
    put(armL, sphereMesh(0.15, skinTone), 0, -0.88, 0);
  } else {
    put(armL, boxMesh(0.28, 0.72, 0.3, classId === "bolt" ? accent : primary), 0, -0.33, 0);
    put(armL, sphereMesh(0.17, INK), 0, -0.74, 0.02);
  }

  const armR = grp(body, torsoW / 2 + 0.16, 1.86, 0);
  armR.rotation.x = -1.12;
  if (classId === "bram") {
    put(armR, boxMesh(0.4, 0.8, 0.44, primary), 0, -0.36, 0);
    put(armR, boxMesh(0.5, 0.44, 0.52, metal), 0, -0.86, 0.05);
  } else {
    put(armR, boxMesh(0.28, 0.72, 0.3, primary), 0, -0.33, 0);
    put(armR, sphereMesh(0.17, classId === "sable" || classId === "vex" ? skinTone : INK), 0, -0.74, 0.02);
  }
  // Left shoulder pad (except bram who has both)
  if (classId === "bolt") {
    put(body, boxMesh(0.46, 0.24, 0.5, accent), -(torsoW / 2 + 0.14), 2.05, 0);
  } else if (classId === "bram") {
    put(body, boxMesh(0.54, 0.3, 0.56, accent), -(torsoW / 2 + 0.14), 2.0, 0);
    put(body, boxMesh(0.54, 0.3, 0.56, accent), torsoW / 2 + 0.14, 2.0, 0);
  }

  // Head
  const head = grp(body, 0, 2.36, 0.02);
  if (classId === "bram") {
    put(head, boxMesh(0.56, 0.52, 0.54, skinTone), 0, 0, 0);
    put(head, boxMesh(0.62, 0.2, 0.58, "#5a3a2a"), 0, 0.22, 0);
    put(head, boxMesh(0.2, 0.1, 0.06, INK), -0.14, 0.04, 0.28);
    put(head, boxMesh(0.2, 0.1, 0.06, INK), 0.14, 0.04, 0.28);
    put(head, boxMesh(0.32, 0.12, 0.08, CREAM), 0, -0.16, 0.27);
  } else if (classId === "sable") {
    const hood = put(head, coneMesh(0.46, 0.78, primary, 8), 0, 0.22, -0.04);
    hood.rotation.x = -0.12;
    put(head, sphereMesh(0.28, "#f0d7c2"), 0, -0.02, 0.16);
    put(head, boxMesh(0.1, 0.06, 0.05, VIOLET), -0.11, 0.02, 0.42);
    put(head, boxMesh(0.1, 0.06, 0.05, VIOLET), 0.11, 0.02, 0.42);
    const gem = new THREE.Mesh(FX_GEO.gem, basicMat(cls.accent));
    gem.scale.setScalar(0.13);
    gem.position.set(0, 0.62, 0.08);
    head.add(gem);
  } else if (classId === "vex") {
    put(head, boxMesh(0.46, 0.42, 0.46, skinTone), 0, 0, 0);
    put(head, boxMesh(0.54, 0.22, 0.54, primary), 0, 0.2, -0.02);
    const tail = put(head, coneMesh(0.18, 0.6, accent, 6), 0, 0.34, -0.42);
    tail.rotation.x = -1.25;
    put(head, boxMesh(0.11, 0.07, 0.05, INK), -0.12, 0.02, 0.25);
    put(head, boxMesh(0.11, 0.07, 0.05, INK), 0.12, 0.02, 0.25);
    put(head, boxMesh(0.24, 0.07, 0.06, CORAL), 0, -0.14, 0.24);
  } else {
    // Bolt
    put(head, boxMesh(0.52, 0.48, 0.52, metal), 0, 0.02, 0);
    put(head, boxMesh(0.46, 0.16, 0.08, accent), 0, 0.06, 0.28);
    put(head, boxMesh(0.48, 0.14, 0.5, primary), 0, 0.3, 0);
    put(head, boxMesh(0.14, 0.2, 0.06, AMBER), 0.12, 0.08, 0.3);
    put(head, boxMesh(0.14, 0.2, 0.06, AMBER), -0.14, 0.08, 0.3);
    put(head, cylMesh(0.045, 0.045, 0.34, accent, 6), 0.24, 0.4, -0.08);
  }

  // Weapon mount (right hand area, forward)
  const weaponMount = grp(body, torsoW / 2 + 0.22, 1.74, 0.62);

  return { group, bob, body, legL, legR, armL, armR, head, weaponMount, ring, ringMat, height: 2.75 };
}

// ---------- Weapons ----------

export function buildWeaponModel(archetype: ArchetypeId, rarity: RarityId): THREE.Group {
  const g = new THREE.Group();
  const metal = "#6f6a8c";
  const dark = "#2c2a45";
  const rarityColor = RARITY[rarity].color;
  const trim = rarity === "common" ? "#9b96ac" : rarityColor;

  // Grip + trigger housing
  put(g, boxMesh(0.16, 0.36, 0.2, dark), 0, -0.16, 0.02);
  put(g, boxMesh(0.2, 0.16, 0.3, trim), 0, 0.02, 0.2);

  if (archetype === "sidearm") {
    put(g, boxMesh(0.24, 0.28, 0.62, metal), 0, 0.14, 0.34);
    const barrel = put(g, cylMesh(0.06, 0.06, 0.36, dark, 8), 0, 0.16, 0.82);
    barrel.rotation.x = Math.PI / 2;
    put(g, boxMesh(0.1, 0.1, 0.14, trim), 0, 0.32, 0.52);
  } else if (archetype === "repeater") {
    put(g, boxMesh(0.28, 0.32, 0.94, metal), 0, 0.14, 0.5);
    for (const x of [-0.1, 0, 0.1]) {
      const barrel = put(g, cylMesh(0.05, 0.05, 0.62, dark, 8), x, 0.2, 1.02);
      barrel.rotation.x = Math.PI / 2;
    }
    const drum = put(g, cylMesh(0.24, 0.24, 0.22, trim, 12), 0, -0.14, 0.42);
    drum.rotation.z = Math.PI / 2;
    put(g, boxMesh(0.12, 0.14, 0.5, dark), 0, -0.18, 0.1);
  } else if (archetype === "scattergun") {
    put(g, boxMesh(0.36, 0.3, 0.7, metal), 0, 0.14, 0.42);
    for (const x of [-0.1, 0.1]) {
      const barrel = put(g, cylMesh(0.095, 0.095, 0.82, dark, 10), x, 0.16, 1.0);
      barrel.rotation.x = Math.PI / 2;
      put(g, cylMesh(0.12, 0.12, 0.08, trim, 10), x, 0.16, 1.42).rotation.x = Math.PI / 2;
    }
    const stock = put(g, boxMesh(0.26, 0.3, 0.55, "#b56a3c"), 0, -0.06, -0.32);
    stock.rotation.x = 0.16;
  } else if (archetype === "longrifle") {
    put(g, boxMesh(0.2, 0.24, 1.3, metal), 0, 0.14, 0.72);
    const barrel = put(g, cylMesh(0.045, 0.045, 1.1, dark, 8), 0, 0.17, 1.6);
    barrel.rotation.x = Math.PI / 2;
    put(g, cylMesh(0.1, 0.1, 0.08, trim, 8), 0, 0.17, 2.16).rotation.x = Math.PI / 2;
    const scope = put(g, cylMesh(0.075, 0.075, 0.62, dark, 10), 0, 0.38, 0.82);
    scope.rotation.x = Math.PI / 2;
    put(g, boxMesh(0.08, 0.16, 0.1, trim), 0, 0.27, 0.7);
    put(g, boxMesh(0.08, 0.16, 0.1, trim), 0, 0.27, 0.98);
    const stock = put(g, boxMesh(0.18, 0.3, 0.6, "#b56a3c"), 0, -0.06, -0.2);
    stock.rotation.x = 0.12;
  } else {
    // thumper
    put(g, boxMesh(0.34, 0.34, 0.72, metal), 0, 0.16, 0.42);
    const barrel = put(g, cylMesh(0.2, 0.22, 0.66, dark, 12), 0, 0.18, 0.98);
    barrel.rotation.x = Math.PI / 2;
    put(g, cylMesh(0.27, 0.27, 0.12, trim, 12), 0, 0.18, 1.32).rotation.x = Math.PI / 2;
    const drum = put(g, cylMesh(0.24, 0.24, 0.2, trim, 12), 0, -0.2, 0.24);
    drum.rotation.z = Math.PI / 2;
  }

  // Rarity gem sits on top-rear so it reads from behind
  const gem = new THREE.Mesh(FX_GEO.gem, basicMat(rarityColor));
  gem.scale.setScalar(0.13);
  gem.position.set(0, 0.4, 0.06);
  gem.rotation.y = Math.PI / 4;
  g.add(gem);
  put(g, boxMesh(0.09, 0.09, 0.09, rarityColor, false), 0, 0.29, 0.06);
  return g;
}

// ---------- Enemies ----------

export interface EnemyRig {
  group: THREE.Group;
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  hpGroup: THREE.Group;
  hpFill: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  hpWidth: number;
  height: number;
}

function makeHp(width: number, y: number): { hpGroup: THREE.Group; hpFill: THREE.Mesh; hpFillMat: THREE.MeshBasicMaterial } {
  const hpGroup = new THREE.Group();
  hpGroup.position.y = y;
  const bg = new THREE.Mesh(FX_GEO.plane, basicMat(INK, { transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, fog: false }));
  bg.scale.set(width + 0.08, 0.2, 1);
  bg.renderOrder = 20;
  hpGroup.add(bg);
  const hpFillMat = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, depthTest: false, depthWrite: false, fog: false });
  const hpFill = new THREE.Mesh(FX_GEO.hpFill, hpFillMat);
  hpFill.position.set(-width / 2, 0, 0.002);
  hpFill.scale.set(width, 0.12, 1);
  hpFill.renderOrder = 21;
  hpGroup.add(hpFill);
  hpGroup.visible = false;
  return { hpGroup, hpFill, hpFillMat };
}

export function buildEnemy(kind: EnemyKind): EnemyRig {
  const group = new THREE.Group();
  const body = grp(group);
  let legL: THREE.Group;
  let legR: THREE.Group;
  let armL: THREE.Group;
  let armR: THREE.Group;
  let head: THREE.Group;
  let height: number;
  let hpWidth: number;

  if (kind === "scrapper") {
    height = 1.85;
    hpWidth = 0.95;
    const hide = "#7c5cc4";
    const accent = CORAL;
    const jaw = "#3a2f5c";
    legL = grp(body, -0.26, 0.7, 0);
    put(legL, boxMesh(0.26, 0.6, 0.3, jaw), 0, -0.3, 0);
    put(legL, boxMesh(0.3, 0.14, 0.42, INK), 0, -0.62, 0.06);
    legR = grp(body, 0.26, 0.7, 0);
    put(legR, boxMesh(0.26, 0.6, 0.3, jaw), 0, -0.3, 0);
    put(legR, boxMesh(0.3, 0.14, 0.42, INK), 0, -0.62, 0.06);
    put(body, boxMesh(0.8, 0.7, 0.62, hide), 0, 1.04, 0);
    put(body, boxMesh(0.84, 0.18, 0.66, jaw), 0, 0.76, 0);
    put(body, boxMesh(0.3, 0.3, 0.1, accent), 0, 1.14, 0.33);
    // Back spikes
    for (const x of [-0.2, 0.2]) {
      const spike = put(body, coneMesh(0.12, 0.42, jaw, 5), x, 1.5, -0.28);
      spike.rotation.x = -0.5;
    }
    head = grp(body, 0, 1.62, 0.06);
    put(head, boxMesh(0.58, 0.42, 0.5, hide), 0, 0, 0);
    put(head, boxMesh(0.62, 0.14, 0.52, jaw), 0, 0.2, 0);
    put(head, boxMesh(0.14, 0.12, 0.06, AMBER), -0.14, 0.02, 0.26);
    put(head, boxMesh(0.14, 0.12, 0.06, AMBER), 0.14, 0.02, 0.26);
    put(head, boxMesh(0.3, 0.1, 0.08, jaw), 0, -0.14, 0.25);
    armL = grp(body, -0.55, 1.26, 0);
    put(armL, boxMesh(0.22, 0.55, 0.24, jaw), 0, -0.24, 0);
    put(armL, coneMesh(0.16, 0.38, accent, 5), 0, -0.62, 0.08).rotation.x = Math.PI;
    armR = grp(body, 0.55, 1.26, 0);
    put(armR, boxMesh(0.22, 0.55, 0.24, jaw), 0, -0.24, 0);
    put(armR, coneMesh(0.16, 0.38, accent, 5), 0, -0.62, 0.08).rotation.x = Math.PI;
  } else if (kind === "gunner") {
    height = 2.1;
    hpWidth = 0.95;
    const armor = "#4c7f9e";
    const dark = "#2c3a55";
    const accent = AMBER;
    legL = grp(body, -0.24, 0.86, 0);
    put(legL, boxMesh(0.26, 0.74, 0.3, dark), 0, -0.37, 0);
    put(legL, boxMesh(0.32, 0.16, 0.48, INK), 0, -0.8, 0.08);
    legR = grp(body, 0.24, 0.86, 0);
    put(legR, boxMesh(0.26, 0.74, 0.3, dark), 0, -0.37, 0);
    put(legR, boxMesh(0.32, 0.16, 0.48, INK), 0, -0.8, 0.08);
    put(body, boxMesh(0.64, 1.0, 0.5, armor), 0, 1.36, 0);
    put(body, boxMesh(0.5, 0.5, 0.14, dark), 0, 1.44, 0.27);
    put(body, boxMesh(0.22, 0.22, 0.08, accent), 0, 1.5, 0.35);
    put(body, boxMesh(0.5, 0.62, 0.34, dark), 0, 1.48, -0.4);
    put(body, boxMesh(0.12, 0.1, 0.06, CORAL), -0.2, 1.66, -0.58);
    head = grp(body, 0, 1.98, 0.02);
    put(head, boxMesh(0.48, 0.36, 0.44, armor), 0, 0, 0);
    put(head, boxMesh(0.42, 0.12, 0.06, accent), 0, 0.02, 0.23);
    put(head, coneMesh(0.06, 0.34, dark, 5), 0.18, 0.28, -0.1);
    armL = grp(body, -0.46, 1.68, 0);
    put(armL, boxMesh(0.2, 0.62, 0.22, dark), 0, -0.28, 0);
    armR = grp(body, 0.46, 1.68, 0);
    put(armR, boxMesh(0.2, 0.58, 0.22, dark), 0, -0.26, 0);
    put(armR, boxMesh(0.24, 0.26, 0.9, armor), 0, -0.56, 0.42);
    const muzzle = put(armR, cylMesh(0.07, 0.07, 0.3, INK, 8), 0, -0.56, 0.98);
    muzzle.rotation.x = Math.PI / 2;
    put(armR, boxMesh(0.12, 0.12, 0.16, accent), 0, -0.46, 0.62);
  } else if (kind === "brute") {
    height = 2.95;
    hpWidth = 1.7;
    const armor = "#c2553c";
    const dark = "#4a3c5c";
    const accent = AMBER;
    legL = grp(body, -0.48, 1.0, 0);
    put(legL, boxMesh(0.4, 0.9, 0.46, dark), 0, -0.44, 0);
    put(legL, boxMesh(0.48, 0.2, 0.66, INK), 0, -0.96, 0.1);
    legR = grp(body, 0.48, 1.0, 0);
    put(legR, boxMesh(0.4, 0.9, 0.46, dark), 0, -0.44, 0);
    put(legR, boxMesh(0.48, 0.2, 0.66, INK), 0, -0.96, 0.1);
    put(body, boxMesh(1.46, 1.24, 1.0, armor), 0, 1.82, 0);
    put(body, boxMesh(0.8, 0.5, 0.16, dark), 0, 1.96, 0.52);
    put(body, boxMesh(0.3, 0.3, 0.1, accent), 0, 2.02, 0.61);
    put(body, boxMesh(1.2, 0.2, 1.06, "#2f2740"), 0, 1.18, 0);
    // Back vents
    for (const x of [-0.36, 0, 0.36]) {
      put(body, cylMesh(0.12, 0.12, 0.5, dark, 8), x, 2.35, -0.5);
    }
    head = grp(body, 0, 2.62, 0.16);
    put(head, boxMesh(0.5, 0.42, 0.46, "#8c3d2c"), 0, 0, 0);
    put(head, boxMesh(0.14, 0.1, 0.06, AMBER), -0.13, 0.02, 0.24);
    put(head, boxMesh(0.14, 0.1, 0.06, AMBER), 0.13, 0.02, 0.24);
    armL = grp(body, -1.02, 2.2, 0);
    put(armL, boxMesh(0.56, 0.34, 0.72, armor), 0, 0.05, 0);
    put(armL, boxMesh(0.42, 1.05, 0.48, dark), 0, -0.55, 0);
    put(armL, boxMesh(0.62, 0.56, 0.66, armor), 0, -1.14, 0.04);
    armR = grp(body, 1.02, 2.2, 0);
    put(armR, boxMesh(0.56, 0.34, 0.72, armor), 0, 0.05, 0);
    put(armR, boxMesh(0.42, 1.05, 0.48, dark), 0, -0.55, 0);
    put(armR, boxMesh(0.62, 0.56, 0.66, armor), 0, -1.14, 0.04);
  } else {
    // Foreman boss
    height = 4.55;
    hpWidth = 2.6;
    const armor = "#464160";
    const dark = "#2a2740";
    const accent = AMBER;
    legL = grp(body, -0.66, 1.35, 0);
    put(legL, boxMesh(0.58, 1.2, 0.72, dark), 0, -0.6, 0);
    put(legL, boxMesh(0.72, 0.3, 0.98, INK), 0, -1.2, 0.14);
    legR = grp(body, 0.66, 1.35, 0);
    put(legR, boxMesh(0.58, 1.2, 0.72, dark), 0, -0.6, 0);
    put(legR, boxMesh(0.72, 0.3, 0.98, INK), 0, -1.2, 0.14);
    put(body, boxMesh(2.2, 1.8, 1.4, armor), 0, 2.48, 0);
    put(body, boxMesh(1.5, 0.36, 0.16, accent), 0, 2.82, 0.72);
    put(body, boxMesh(1.1, 0.24, 0.16, dark), 0, 2.58, 0.74);
    // Core
    const core = put(body, cylMesh(0.34, 0.34, 0.2, TEAL, 12, true, { emissive: TEAL, emissiveIntensity: 0.6 }), 0, 2.06, 0.7);
    core.rotation.x = Math.PI / 2;
    put(body, boxMesh(2.3, 0.26, 1.46, dark), 0, 1.58, 0);
    // Back exhausts
    for (const x of [-0.62, 0, 0.62]) {
      put(body, cylMesh(0.2, 0.24, 0.95, dark, 10), x, 3.4, -0.66);
      put(body, cylMesh(0.26, 0.26, 0.16, accent, 10), x, 3.9, -0.66);
    }
    head = grp(body, 0, 3.72, 0.2);
    put(head, boxMesh(0.78, 0.62, 0.68, "#8f8aa8"), 0, 0, 0);
    put(head, boxMesh(0.84, 0.2, 0.72, dark), 0, 0.26, 0);
    put(head, boxMesh(0.18, 0.12, 0.06, CORAL), -0.2, 0.02, 0.35);
    put(head, boxMesh(0.18, 0.12, 0.06, CORAL), 0.2, 0.02, 0.35);
    put(head, boxMesh(0.46, 0.12, 0.08, dark), 0, -0.2, 0.34);
    armL = grp(body, -1.42, 3.2, 0);
    put(armL, boxMesh(0.86, 0.6, 0.92, accent), 0, 0.04, 0);
    put(armL, boxMesh(0.6, 1.35, 0.68, armor), 0, -0.76, 0);
    put(armL, boxMesh(0.82, 0.72, 0.86, dark), 0, -1.6, 0.05);
    armR = grp(body, 1.42, 3.2, 0);
    put(armR, boxMesh(0.86, 0.6, 0.92, accent), 0, 0.04, 0);
    put(armR, boxMesh(0.6, 1.3, 0.68, armor), 0, -0.72, 0);
    // Hammer
    put(armR, cylMesh(0.1, 0.1, 1.5, "#b56a3c", 8), 0, -1.62, 0.34).rotation.x = 0.32;
    put(armR, boxMesh(0.8, 0.72, 1.25, dark), 0, -2.32, 0.86);
    put(armR, boxMesh(0.86, 0.2, 1.31, accent), 0, -2.32, 0.86);
  }

  const { hpGroup, hpFill, hpFillMat } = makeHp(hpWidth, height + 0.5);
  group.add(hpGroup);

  return { group, body, legL, legR, armL, armR, head, hpGroup, hpFill, hpFillMat, hpWidth, height };
}

// ---------- Turret ----------

export interface TurretRig {
  group: THREE.Group;
  head: THREE.Group;
  height: number;
}

export function buildTurret(color: string): TurretRig {
  const group = new THREE.Group();
  const metal = "#565173";
  put(group, cylMesh(0.34, 0.46, 0.3, metal, 10), 0, 0.15, 0);
  put(group, cylMesh(0.12, 0.14, 0.5, metal, 8), 0, 0.52, 0);
  put(group, cylMesh(0.32, 0.32, 0.1, color, 10), 0, 0.3, 0);
  const head = grp(group, 0, 0.95, 0);
  put(head, boxMesh(0.5, 0.36, 0.56, color), 0, 0, 0);
  for (const x of [-0.12, 0.12]) {
    const barrel = put(head, cylMesh(0.055, 0.055, 0.56, INK, 8), x, 0.02, 0.52);
    barrel.rotation.x = Math.PI / 2;
  }
  put(head, boxMesh(0.14, 0.1, 0.1, AMBER), 0, 0.22, 0.08);
  put(head, boxMesh(0.24, 0.16, 0.05, PAPER), 0, 0.02, -0.29);
  return { group, head, height: 1.25 };
}

// ---------- Drops ----------

export interface DropRig {
  group: THREE.Group;
  spinner: THREE.Group;
  beam: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  color: string;
  rarity: RarityId;
  groundRing: THREE.Mesh;
}

export function buildDropRig(kind: DropKind, rarity: RarityId = "common", weapon?: Weapon): DropRig {
  const group = new THREE.Group();
  const color = kind === "weapon" ? RARITY[rarity].color : kind === "health" ? MINT : SKY;
  const beamMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(FX_GEO.beam, beamMat);
  beam.scale.set(0.75, 4.2, 0.75);
  beam.position.y = 2.1;
  group.add(beam);

  const groundRing = new THREE.Mesh(
    FX_GEO.groundRing,
    basicMat(color, { transparent: true, opacity: 0.85, depthWrite: false }),
  );
  groundRing.scale.setScalar(0.95);
  groundRing.position.y = 0.06;
  group.add(groundRing);

  const spinner = grp(group, 0, 1.15, 0);

  if (kind === "weapon" && weapon) {
    const wm = buildWeaponModel(weapon.archetype, weapon.rarity);
    wm.scale.setScalar(1.25);
    wm.position.z = -0.25;
    spinner.add(wm);
    // Pedestal
    put(group, cylMesh(0.55, 0.68, 0.16, RARITY[rarity].color, 12), 0, 0.1, 0);
  } else if (kind === "health") {
    put(spinner, boxMesh(0.62, 0.2, 0.24, MINT), 0, 0, 0);
    put(spinner, boxMesh(0.2, 0.62, 0.24, MINT), 0, 0, 0);
    put(spinner, sphereMesh(0.23, "#f4fff8"), 0, 0, -0.16);
  } else {
    const gem = new THREE.Mesh(FX_GEO.gem, basicMat(SKY));
    gem.scale.setScalar(0.42);
    spinner.add(gem);
    const halo = new THREE.Mesh(FX_GEO.ring, basicMat("#d9f4ff"));
    halo.scale.setScalar(0.62);
    spinner.add(halo);
  }

  return { group, spinner, beam, beamMat, color, rarity, groundRing };
}
