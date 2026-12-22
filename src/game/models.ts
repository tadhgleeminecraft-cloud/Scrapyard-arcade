/**
 * Procedural model kit. Every character, weapon and prop is assembled from primitives
 * with physically shaded materials (lit by the sun and the desert sky environment) and
 * unlit glow materials for lamps, eyes and energy effects — no external assets.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { getClass, type ClassId } from "@/lib/classes";
import { ELEMENTS, RARITY, type ArchetypeId, type ElementId, type RarityId, type Weapon } from "@/lib/loot";
import { INK } from "@/lib/palette";
import type { DropKind, EnemyKind } from "@/game/world";

// ---------------------------------------------------------------- materials

const pbrCache = new Map<string, THREE.MeshStandardMaterial>();
export function pbr(color: string): THREE.MeshStandardMaterial {
  let mat = pbrCache.get(color);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.06 });
    pbrCache.set(color, mat);
  }
  return mat;
}

const surfaceCache = new Map<string, THREE.MeshStandardMaterial>();
/** PBR material with an explicit finish: low roughness + high metalness reads as bare metal, high roughness as matte. */
function surface(color: string, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`;
  let mat = surfaceCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    surfaceCache.set(key, mat);
  }
  return mat;
}

/** Enemies are scrap-built machines: blued steel, painted armour plate, black rubber and matte cloth. */
const STEEL = surface("#8c96a6", 0.34, 0.9);
const STEEL_DARK = surface("#3a4252", 0.5, 0.85);
const GUNMETAL = surface("#2a2f3c", 0.42, 0.88);
const PLATE_ROBOT = surface("#7c8a9e", 0.52, 0.55);
const PLATE_GUNNER = surface("#5c4a86", 0.46, 0.4);
const PLATE_BRUTE = surface("#c2552a", 0.6, 0.35);
const PLATE_BOSS = surface("#232c42", 0.38, 0.62);
const RUBBER = surface("#1b1d26", 0.95, 0);
const CLOTH = surface("#343948", 0.92, 0.02);
const BRASS = surface("#c79a3c", 0.4, 0.9);
const HAZARD_PAINT = surface("#e0aa1f", 0.58, 0.25);

/** Bevelled plate: catches a rim highlight instead of reading as a hard box. */
function plateMesh(w: number, h: number, d: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.16), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Tapered capsule/cylinder limb. */
function limbMesh(rTop: number, rBottom: number, length: number, mat: THREE.Material, radial = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, length, radial, 2), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Small rivet/track stud, welded on with a shadow cast. */
function studMesh(r: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
  m.castShadow = true;
  return m;
}

/** Dark recessed socket that sits behind glowing eyes so they read as lamps in a housing. */
function housingMesh(w: number, h: number, d: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), GUNMETAL);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const flatCache = new Map<string, THREE.MeshBasicMaterial>();
export function flat(color: string, opts?: { transparent?: boolean; opacity?: number; side?: THREE.Side; depthWrite?: boolean }): THREE.MeshBasicMaterial {
  const key = opts ? `${color}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.side ?? 0}|${opts.depthWrite === false ? 0 : 1}` : color;
  let mat = flatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color, ...opts, toneMapped: false });
    flatCache.set(key, mat);
  }
  return mat;
}

/** Dark ink-colored back-face shell used for the hostile orb rim. */
export const INK_MAT = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

type InkOpt = number | false;

/**
 * Ink hull outlines belonged to the cel-shaded look. Model builders still pass outline
 * weights, so this stays as a no-op and returns the mesh untouched.
 */
export function addOutline(mesh: THREE.Mesh, _thickness = 1.08): THREE.Mesh {
  return mesh;
}

export function boxMesh(w: number, h: number, d: number, color: string, ink: InkOpt = 1.07): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pbr(color));
  m.castShadow = true;
  m.receiveShadow = true;
  if (ink !== false) addOutline(m, ink);
  return m;
}

export function cylMesh(rt: number, rb: number, h: number, color: string, ink: InkOpt = 1.07, seg = 24): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), pbr(color));
  m.castShadow = true;
  m.receiveShadow = true;
  if (ink !== false) addOutline(m, ink);
  return m;
}

export function sphereMesh(r: number, color: string, ink: InkOpt = 1.08, ws = 24, hs = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), pbr(color));
  m.castShadow = true;
  m.receiveShadow = true;
  if (ink !== false) addOutline(m, ink);
  return m;
}

export function coneMesh(r: number, h: number, color: string, ink: InkOpt = 1.08, seg = 20): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), pbr(color));
  m.castShadow = true;
  m.receiveShadow = true;
  if (ink !== false) addOutline(m, ink);
  return m;
}

function glowMesh(geo: THREE.BufferGeometry, color: string): THREE.Mesh {
  const m = new THREE.Mesh(geo, flat(color));
  return m;
}

function place<T extends THREE.Object3D>(obj: T, x: number, y: number, z: number): T {
  obj.position.set(x, y, z);
  return obj;
}

// ------------------------------------------------------------------- heroes

export interface HeroRig {
  group: THREE.Group;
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
  const cls = getClass(classId);
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const armor = surface(cls.color, 0.46, 0.45);
  const armorTrim = surface(cls.trim, 0.56, 0.38);
  const accentPaint = surface(cls.accent, 0.44, 0.4);
  const cloth = surface("#2b2d42", 0.94, 0.02);
  const leather = surface("#4a3524", 0.8, 0.05);
  const paper = surface("#fbf3e2", 0.7, 0.08);
  const rubber = surface("#1b1d26", 0.95, 0);
  const accentGlow = flat(cls.accent);
  const bulk = classId === "bram" ? 1.2 : classId === "sable" ? 1.04 : 1;
  const torsoW = 0.82 * bulk;

  // Legs: canvas thigh under a bevelled armour plate, knee joint, shin guard and a rubber-soled boot
  const makeLeg = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(0.2 * bulk * side, 0.8, 0);
    const legW = 0.25 * (classId === "bram" ? 1.15 : 1);
    const thigh = limbMesh(legW * 0.46, legW * 0.4, 0.5, cloth);
    thigh.position.y = -0.29;
    const thighPlate = plateMesh(legW, 0.36, 0.3, armor);
    thighPlate.position.set(0, -0.3, 0.02);
    const knee = studMesh(legW * 0.3, STEEL_DARK);
    knee.position.set(0, -0.535, 0.13);
    const shin = plateMesh(legW * 0.82, 0.26, 0.26, armorTrim);
    shin.position.set(0, -0.63, 0.01);
    const boot = plateMesh(legW * 1.12, 0.15, 0.46, leather);
    boot.position.set(0, -0.705, 0.07);
    const sole = plateMesh(legW * 1.16, 0.05, 0.48, rubber);
    sole.position.set(0, -0.775, 0.07);
    pivot.add(thigh, thighPlate, knee, shin, boot, sole);
    return pivot;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  body.add(legL, legR);

  // Torso: soft canvas core under armour plate, webbing belt with brass buckle and a riveted chest plate
  const torso = plateMesh(torsoW, 0.62, 0.48, armor);
  torso.position.y = 1.15;
  const under = limbMesh(torsoW * 0.42, torsoW * 0.38, 0.18, cloth);
  under.position.y = 0.83;
  const belt = plateMesh(torsoW + 0.07, 0.15, 0.54, leather);
  belt.position.y = 0.86;
  const buckle = plateMesh(0.17, 0.17, 0.06, BRASS);
  buckle.position.set(0, 0.86, 0.28);
  const chest = plateMesh(torsoW * 0.64, 0.36, 0.1, classId === "bram" ? accentPaint : paper);
  chest.position.set(0, 1.25, 0.23);
  const emblem = plateMesh(0.2, 0.2, 0.07, classId === "bram" ? armorTrim : accentPaint);
  emblem.position.set(0, 1.25, 0.29);
  const collar = limbMesh(0.2, 0.23, 0.12, STEEL_DARK);
  collar.position.y = 1.48;
  body.add(torso, under, belt, buckle, chest, emblem, collar);
  for (const sx of [-1, 1]) {
    for (const sy of [1.14, 1.36]) {
      const rivet = studMesh(0.028, STEEL);
      rivet.position.set(sx * torsoW * 0.25, sy, 0.285);
      body.add(rivet);
    }
  }

  // Back gear
  if (classId === "bolt") {
    const pack = plateMesh(0.42, 0.44, 0.22, armorTrim);
    pack.position.set(0, 1.22, -0.34);
    const strapA = plateMesh(0.44, 0.07, 0.24, leather);
    strapA.position.set(0, 1.37, -0.34);
    const strapB = plateMesh(0.44, 0.07, 0.24, leather);
    strapB.position.set(0, 1.07, -0.34);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), accentGlow);
    lamp.position.set(0.14, 1.44, -0.36);
    body.add(pack, strapA, strapB, lamp);
    for (const sx of [-0.14, 0.14]) {
      const bolt = studMesh(0.035, STEEL);
      bolt.position.set(sx, 1.22, -0.455);
      body.add(bolt);
    }
  } else if (classId === "bram") {
    const rig = plateMesh(0.62, 0.4, 0.18, STEEL_DARK);
    rig.position.set(0, 1.52, -0.34);
    body.add(rig);
    for (const sx of [-0.24, 0.24]) {
      const pipe = limbMesh(0.1, 0.12, 0.56, STEEL, 20);
      pipe.position.set(sx, 1.56, -0.38);
      pipe.rotation.x = -0.28;
      body.add(pipe);
      const cap = limbMesh(0.13, 0.13, 0.1, BRASS, 20);
      cap.position.set(sx, 1.83, -0.46);
      cap.rotation.x = -0.28;
      body.add(cap);
      const collarRing = limbMesh(0.135, 0.135, 0.06, GUNMETAL, 20);
      collarRing.position.set(sx, 1.68, -0.413);
      collarRing.rotation.x = -0.28;
      body.add(collarRing);
    }
  } else if (classId === "sable") {
    const pack = limbMesh(0.2, 0.2, 0.2, armorTrim, 24);
    pack.rotation.x = Math.PI / 2;
    pack.position.set(0, 1.25, -0.34);
    const packRing = limbMesh(0.23, 0.23, 0.05, BRASS, 24);
    packRing.rotation.x = Math.PI / 2;
    packRing.position.set(0, 1.25, -0.3);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 12, 32), accentGlow);
    halo.position.set(0, 1.25, -0.46);
    body.add(pack, packRing, halo);
  } else {
    const pack = plateMesh(0.34, 0.36, 0.18, armorTrim);
    pack.position.set(0, 1.2, -0.32);
    const scarfTail = plateMesh(0.16, 0.5, 0.1, surface(cls.accent, 0.9, 0.02));
    scarfTail.position.set(-0.16, 1.36, -0.42);
    scarfTail.rotation.x = 0.35;
    body.add(pack, scarfTail);
  }

  // Shoulders
  for (const sx of [-1, 1]) {
    if (classId === "bram") {
      const pad = plateMesh(0.44, 0.3, 0.58, armorTrim);
      pad.position.set(sx * (torsoW / 2 + 0.14), 1.44, 0);
      body.add(pad);
      const stud = limbMesh(0.07, 0.1, 0.22, accentPaint, 16);
      stud.position.set(sx * (torsoW / 2 + 0.14), 1.68, 0);
      body.add(stud);
      for (const sz of [-0.18, 0.18]) {
        const rivet = studMesh(0.035, STEEL);
        rivet.position.set(sx * (torsoW / 2 + 0.365), 1.44, sz);
        body.add(rivet);
      }
    } else {
      const pad = plateMesh(0.28, 0.2, 0.44, armorTrim);
      pad.position.set(sx * (torsoW / 2 + 0.08), 1.43, 0);
      const rivet = studMesh(0.03, STEEL);
      rivet.position.set(sx * (torsoW / 2 + 0.22), 1.43, 0);
      body.add(pad, rivet);
    }
  }

  // Arms (left swings, right holds the gun forward)
  const armL = new THREE.Group();
  armL.position.set(-(torsoW / 2 + 0.12), 1.4, 0);
  const armW = classId === "bram" ? 0.25 : 0.2;
  const sleeveL = limbMesh(armW * 0.44, armW * 0.4, 0.34, cloth);
  sleeveL.position.y = -0.2;
  const plateL = plateMesh(armW, 0.3, 0.24, armor);
  plateL.position.set(0, -0.19, 0.01);
  const elbowL = studMesh(armW * 0.34, STEEL_DARK);
  elbowL.position.set(0, -0.38, 0.12);
  const bracerL = plateMesh(armW * 0.86, 0.24, 0.2, armorTrim);
  bracerL.position.set(0, -0.45, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), rubber);
  handL.castShadow = true;
  handL.position.y = -0.6;
  armL.add(sleeveL, plateL, elbowL, bracerL, handL);
  body.add(armL);

  const armR = new THREE.Group();
  armR.position.set(torsoW / 2 + 0.12, 1.4, 0);
  const sleeveR = limbMesh(armW * 0.44, armW * 0.4, 0.34, cloth);
  sleeveR.position.y = -0.19;
  const plateR = plateMesh(armW, 0.28, 0.24, armor);
  plateR.position.set(0, -0.18, 0.01);
  const bracerR = plateMesh(armW * 0.86, 0.22, 0.2, armorTrim);
  bracerR.position.set(0, -0.43, 0);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), rubber);
  handR.castShadow = true;
  handR.position.y = -0.56;
  armR.add(sleeveR, plateR, bracerR, handR);
  armR.rotation.x = -1.12;
  body.add(armR);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.42 * bulk, 1.14, 0.34);
  body.add(weaponMount);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  const neck = limbMesh(0.13, 0.16, 0.18, cloth, 16);
  neck.position.y = -0.3;

  if (classId === "bolt") {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.31, 28, 20), armor);
    helm.castShadow = true;
    helm.receiveShadow = true;
    helm.scale.set(1, 0.96, 0.96);
    const visor = housingMesh(0.4, 0.15, 0.14);
    visor.position.set(0, 0.03, 0.24);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.05), accentGlow);
    eye.position.set(0, 0.04, 0.325);
    const brow = plateMesh(0.42, 0.06, 0.14, armorTrim);
    brow.position.set(0, 0.125, 0.25);
    const ant = limbMesh(0.018, 0.025, 0.36, STEEL, 12);
    ant.position.set(0.16, 0.42, 0);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), accentGlow);
    tip.position.set(0.16, 0.62, 0);
    const earL = limbMesh(0.095, 0.095, 0.09, BRASS, 20);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.3, 0.04, 0);
    const earR = earL.clone();
    earR.position.x = 0.3;
    head.add(helm, visor, eye, brow, ant, tip, earL, earR);
  } else if (classId === "vex") {
    const helm = plateMesh(0.48, 0.42, 0.44, armor);
    const visor = housingMesh(0.4, 0.13, 0.1);
    visor.position.set(0, 0.03, 0.2);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.05), accentGlow);
    eye.position.set(0, 0.04, 0.265);
    const mask = plateMesh(0.32, 0.12, 0.12, armorTrim);
    mask.position.set(0, -0.13, 0.19);
    for (const sx of [-1, 1]) {
      const fin = limbMesh(0.02, 0.13, 0.44, armorTrim, 12);
      fin.position.set(sx * 0.22, 0.4, -0.02);
      fin.rotation.z = -sx * 0.38;
      head.add(fin);
    }
    head.add(helm, visor, eye, mask);
  } else if (classId === "bram") {
    const helm = plateMesh(0.56, 0.44, 0.48, armor);
    const brow = plateMesh(0.6, 0.12, 0.52, armorTrim);
    brow.position.set(0, 0.21, 0);
    const visor = housingMesh(0.42, 0.12, 0.1);
    visor.position.set(0, 0.04, 0.22);
    const amber = flat("#ffd166");
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.05), amber);
      eye.position.set(sx * 0.11, 0.045, 0.275);
      head.add(eye);
    }
    const jaw = plateMesh(0.44, 0.17, 0.15, paper);
    jaw.position.set(0, -0.16, 0.2);
    const grille = housingMesh(0.34, 0.06, 0.05);
    grille.position.set(0, -0.15, 0.28);
    for (const sx of [-0.2, 0.2]) {
      const bolt = studMesh(0.032, STEEL);
      bolt.position.set(sx, -0.1, 0.265);
      head.add(bolt);
    }
    head.add(helm, brow, visor, jaw, grille);
  } else {
    const helm = plateMesh(0.46, 0.5, 0.42, armor);
    const crest = plateMesh(0.12, 0.36, 0.38, accentPaint);
    crest.position.set(0, 0.42, -0.03);
    const crestBase = plateMesh(0.2, 0.08, 0.3, STEEL_DARK);
    crestBase.position.set(0, 0.265, 0);
    const visor = housingMesh(0.42, 0.13, 0.1);
    visor.position.set(0, 0.04, 0.19);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.05), accentGlow);
    eye.position.set(0, 0.045, 0.255);
    for (const sx of [-1, 1]) {
      const cheek = plateMesh(0.09, 0.32, 0.32, armorTrim);
      cheek.position.set(sx * 0.24, -0.06, 0.02);
      const bolt = studMesh(0.03, STEEL);
      bolt.position.set(sx * 0.245, -0.06, 0.185);
      head.add(cheek, bolt);
    }
    head.add(helm, crest, crestBase, visor, eye);
  }
  head.add(neck);
  body.add(head);

  // Ground ring in the hero color
  const ringMat = new THREE.MeshBasicMaterial({ color: cls.color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.64, 0.8, 64), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  return { group, body, legL, legR, armL, armR, head, weaponMount, ring, ringMat, height: 2.0 };
}

// ------------------------------------------------------------------ weapons

export function buildWeaponModel(archetype: ArchetypeId, rarity: RarityId, element: ElementId = "kinetic"): THREE.Group {
  const g = new THREE.Group();
  const wood = surface("#6b4226", 0.78, 0.06);
  const accentPaint = surface(RARITY[rarity].color, 0.42, 0.45);
  const accentGlow = flat(element === "kinetic" ? RARITY[rarity].color : ELEMENTS[element].color);

  const add = (mesh: THREE.Mesh, x = 0, y = 0, z = 0): THREE.Mesh => {
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  /** Rarity tell: a glowing energy cell let into both sides of the receiver. */
  const cell = (x: number, y: number, z: number, h: number, d: number) => {
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.014, h, d), accentGlow);
      strip.position.set(sx * x, y, z);
      g.add(strip);
    }
  };

  if (archetype === "sidearm") {
    add(plateMesh(0.16, 0.22, 0.42, GUNMETAL), 0, 0.08, 0.12);
    const barrel = add(limbMesh(0.05, 0.055, 0.28, STEEL, 16), 0, 0.11, 0.44);
    barrel.rotation.x = Math.PI / 2;
    const muzzle = add(limbMesh(0.06, 0.06, 0.05, BRASS, 16), 0, 0.11, 0.575);
    muzzle.rotation.x = Math.PI / 2;
    add(plateMesh(0.175, 0.075, 0.2, accentPaint), 0, 0.205, 0.08);
    const handle = add(plateMesh(0.13, 0.27, 0.16, wood), 0, -0.12, -0.05);
    handle.rotation.x = 0.22;
    for (const sx of [-1, 1]) add(studMesh(0.026, STEEL), sx * 0.083, 0.1, 0.04);
    cell(0.085, 0.075, 0.14, 0.06, 0.22);
  } else if (archetype === "repeater") {
    add(plateMesh(0.2, 0.24, 0.66, GUNMETAL), 0, 0.08, 0.2);
    for (const ox of [-0.07, 0, 0.07]) {
      const b = add(limbMesh(0.04, 0.045, 0.46, STEEL, 14), ox, 0.1, 0.68);
      b.rotation.x = Math.PI / 2;
      const tip = add(limbMesh(0.052, 0.052, 0.05, BRASS, 14), ox, 0.1, 0.895);
      tip.rotation.x = Math.PI / 2;
    }
    add(plateMesh(0.25, 0.15, 0.07, STEEL_DARK), 0, 0.1, 0.57);
    add(plateMesh(0.25, 0.15, 0.07, STEEL_DARK), 0, 0.1, 0.8);
    const drum = add(limbMesh(0.17, 0.17, 0.26, accentPaint, 24), 0, -0.07, 0.16);
    drum.rotation.z = Math.PI / 2;
    add(plateMesh(0.16, 0.18, 0.3, wood), 0, 0.03, -0.28);
    const handle = add(plateMesh(0.13, 0.25, 0.15, wood), 0, -0.15, -0.02);
    handle.rotation.x = 0.2;
    cell(0.105, 0.08, 0.26, 0.06, 0.3);
  } else if (archetype === "scattergun") {
    for (const ox of [-0.085, 0.085]) {
      const b = add(limbMesh(0.068, 0.072, 0.74, STEEL, 18), ox, 0.1, 0.4);
      b.rotation.x = Math.PI / 2;
    }
    add(plateMesh(0.33, 0.17, 0.07, BRASS), 0, 0.1, 0.75);
    add(plateMesh(0.32, 0.22, 0.4, GUNMETAL), 0, 0.05, 0.0);
    add(plateMesh(0.34, 0.1, 0.14, accentPaint), 0, 0.12, 0.12);
    add(plateMesh(0.27, 0.17, 0.22, wood), 0, -0.04, 0.42);
    const handle = add(plateMesh(0.14, 0.27, 0.3, wood), 0, -0.08, -0.3);
    handle.rotation.x = 0.3;
    cell(0.165, 0.05, 0.1, 0.07, 0.16);
  } else if (archetype === "longrifle") {
    const b = add(limbMesh(0.048, 0.055, 1.16, STEEL, 16), 0, 0.12, 0.58);
    b.rotation.x = Math.PI / 2;
    const muzzle = add(limbMesh(0.085, 0.07, 0.16, accentPaint, 20), 0, 0.12, 1.16);
    muzzle.rotation.x = Math.PI / 2;
    add(plateMesh(0.2, 0.2, 0.72, GUNMETAL), 0, 0.08, 0.04);
    add(plateMesh(0.19, 0.22, 0.42, wood), 0, 0.0, -0.42);
    const scope = add(limbMesh(0.075, 0.075, 0.44, GUNMETAL, 20), 0, 0.32, 0.06);
    scope.rotation.x = Math.PI / 2;
    for (const oz of [-0.02, 0.14]) {
      const band = add(limbMesh(0.083, 0.083, 0.05, STEEL_DARK, 20), 0, 0.32, oz);
      band.rotation.x = Math.PI / 2;
    }
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.062, 24), accentGlow);
    add(lens, 0, 0.32, 0.282);
    add(plateMesh(0.06, 0.12, 0.08, GUNMETAL), 0, 0.22, 0.0);
    add(plateMesh(0.06, 0.12, 0.08, GUNMETAL), 0, 0.22, 0.18);
    cell(0.105, 0.08, 0.12, 0.06, 0.3);
  } else {
    const barrel = add(limbMesh(0.17, 0.17, 0.5, GUNMETAL, 28), 0, 0.12, 0.3);
    barrel.rotation.x = Math.PI / 2;
    const ring = add(limbMesh(0.21, 0.21, 0.1, accentPaint, 28), 0, 0.12, 0.56);
    ring.rotation.x = Math.PI / 2;
    const drum = add(limbMesh(0.22, 0.22, 0.26, STEEL_DARK, 28), 0, 0.06, -0.02);
    drum.rotation.z = Math.PI / 2;
    add(plateMesh(0.28, 0.24, 0.36, GUNMETAL), 0, 0.06, -0.14);
    const handle = add(plateMesh(0.14, 0.27, 0.16, wood), 0, -0.15, -0.16);
    handle.rotation.x = 0.22;
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), flat("#1a1d26"));
    add(bore, 0, 0.12, 0.556);
    cell(0.145, 0.06, -0.14, 0.08, 0.24);
  }
  return g;
}

// ------------------------------------------------------------------ enemies

export interface EnemyRig {
  group: THREE.Group;
  body: THREE.Group;
  legL?: THREE.Group;
  legR?: THREE.Group;
  armL?: THREE.Group;
  armR?: THREE.Group;
  head?: THREE.Group;
  jaw?: THREE.Group;
  hpGroup: THREE.Group;
  hpFill: THREE.Mesh;
  height: number;
  baseScale: number;
}

function buildHpBar(y: number, width: number): { hpGroup: THREE.Group; hpFill: THREE.Mesh } {
  const hpGroup = new THREE.Group();
  hpGroup.position.y = y;
  const bgMat = new THREE.MeshBasicMaterial({ color: INK, depthTest: false, transparent: true, toneMapped: false });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.14, 0.22), bgMat);
  bg.renderOrder = 30;
  hpGroup.add(bg);

  const fillMat = new THREE.MeshBasicMaterial({
    color: "#f2543d",
    depthTest: false,
    transparent: true,
    toneMapped: false,
  });
  const fillGeo = new THREE.PlaneGeometry(width, 0.12);
  fillGeo.translate(width / 2, 0, 0);
  const hpFill = new THREE.Mesh(fillGeo, fillMat);
  hpFill.position.set(-width / 2, 0, 0.002);
  hpFill.renderOrder = 31;
  hpGroup.add(hpFill);
  hpGroup.visible = false;
  return { hpGroup, hpFill };
}

function makeLeg(pivotX: number, mat: THREE.Material, w: number, h: number, d: number, hipY: number): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(pivotX, hipY, 0);
  const leg = plateMesh(w, h, d, mat);
  leg.position.y = -h / 2;
  const knee = studMesh(Math.min(w, d) * 0.34, STEEL_DARK);
  knee.position.set(0, -h * 0.45, d * 0.42);
  const foot = plateMesh(w * 1.12, h * 0.26, d * 1.45, RUBBER);
  foot.position.set(0, -h + h * 0.13, d * 0.16);
  pivot.add(leg, knee, foot);
  pivot.userData.hipY = hipY;
  return pivot;
}

export function buildEnemy(kind: EnemyKind): EnemyRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const red = "#ff4b3e";

  if (kind === "scrapper") {
    // Salvage bot: one scuffed steel carapace, a painted hazard jaw and exposed joints.
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 20), PLATE_ROBOT);
    shell.position.y = 0.56;
    shell.scale.set(1, 0.9, 0.95);
    shell.castShadow = true;
    shell.receiveShadow = true;
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.398, 0.018, 8, 36), GUNMETAL);
    seam.position.y = 0.56;
    seam.rotation.x = Math.PI / 2;
    seam.castShadow = true;
    const plate = plateMesh(0.46, 0.22, 0.12, STEEL_DARK);
    plate.position.set(0, 0.5, 0.33);
    // Hinged jaw so the bot can snap its maw open when it lunges.
    const jaw = new THREE.Group();
    jaw.position.set(0, 0.43, 0.24);
    const jawPlate = plateMesh(0.52, 0.17, 0.26, HAZARD_PAINT);
    jawPlate.position.set(0, -0.1, 0.01);
    const mouth = housingMesh(0.36, 0.06, 0.06);
    mouth.position.set(0, -0.08, 0.15);
    jaw.add(jawPlate, mouth);
    const armL = new THREE.Group();
    const armR = new THREE.Group();
    for (const sx of [-1, 1]) {
      const socket = housingMesh(0.2, 0.15, 0.1);
      socket.position.set(sx * 0.16, 0.68, 0.29);
      const eye = glowMesh(new THREE.SphereGeometry(0.075, 20, 14), red);
      eye.position.set(sx * 0.16, 0.68, 0.34);
      const brow = plateMesh(0.22, 0.05, 0.07, STEEL_DARK);
      brow.position.set(sx * 0.15, 0.805, 0.33);
      brow.rotation.z = -sx * 0.42;
      const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.085, 0.3, 14), STEEL);
      spike.castShadow = true;
      spike.position.set(sx * 0.37, 0.87, 0);
      spike.rotation.z = -sx * 0.42;
      body.add(socket, eye, brow, spike);
      const armPivot = sx < 0 ? armL : armR;
      armPivot.position.set(sx * 0.43, 0.62, 0.06);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), GUNMETAL);
      shoulder.castShadow = true;
      const arm = limbMesh(0.055, 0.045, 0.32, STEEL_DARK);
      arm.position.set(sx * 0.03, -0.16, 0.04);
      arm.rotation.z = -sx * 0.18;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 12), STEEL);
      claw.castShadow = true;
      claw.position.set(sx * 0.07, -0.4, 0.14);
      claw.rotation.x = Math.PI;
      armPivot.add(shoulder, arm, claw);
      body.add(armPivot);
    }
    const legL = makeLeg(-0.18, GUNMETAL, 0.18, 0.26, 0.24, 0.3);
    const legR = makeLeg(0.18, GUNMETAL, 0.18, 0.26, 0.24, 0.3);
    const exhaust = limbMesh(0.055, 0.095, 0.3, STEEL, 14);
    exhaust.position.set(0, 0.9, -0.3);
    exhaust.rotation.x = -0.5;
    const rivets: THREE.Mesh[] = [];
    for (const ox of [-0.16, 0, 0.16]) {
      const r = studMesh(0.022, STEEL);
      r.position.set(ox, 0.5, 0.4);
      rivets.push(r);
    }
    body.add(shell, seam, plate, jaw, legL, legR, exhaust, ...rivets);
    const hp = buildHpBar(1.35, 0.95);
    group.add(hp.hpGroup);
    return {
      group,
      body,
      legL,
      legR,
      armL,
      armR,
      jaw,
      hpGroup: hp.hpGroup,
      hpFill: hp.hpFill,
      height: 1.15,
      baseScale: 1,
    };
  }

  if (kind === "gunner") {
    // Heavy trooper: padded undersuit under painted purple plate, one arm replaced by a
    // shoulder-mounted barrel assembly fed from a back-mounted drum.
    const legL = makeLeg(-0.18, CLOTH, 0.16, 0.66, 0.2, 0.68);
    const legR = makeLeg(0.18, CLOTH, 0.16, 0.66, 0.2, 0.68);
    const torso = plateMesh(0.56, 0.62, 0.42, PLATE_GUNNER);
    torso.position.y = 0.98;
    const chestPlate = plateMesh(0.46, 0.34, 0.08, STEEL_DARK);
    chestPlate.position.set(0, 1.08, 0.22);
    const stripe = plateMesh(0.6, 0.12, 0.46, HAZARD_PAINT);
    stripe.position.y = 0.82;
    const pack = plateMesh(0.36, 0.42, 0.22, GUNMETAL);
    pack.position.set(0, 1.1, -0.32);
    const tank = limbMesh(0.09, 0.09, 0.38, STEEL, 16);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 1.16, -0.45);
    const head = new THREE.Group();
    head.position.set(0, 1.5, 0);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 20), PLATE_GUNNER);
    helm.castShadow = true;
    helm.receiveShadow = true;
    const visor = plateMesh(0.44, 0.15, 0.14, GUNMETAL);
    visor.position.set(0, 0.02, 0.22);
    const eye = glowMesh(new THREE.BoxGeometry(0.34, 0.06, 0.05), red);
    eye.position.set(0, 0.02, 0.29);
    const brow = plateMesh(0.46, 0.07, 0.1, STEEL_DARK);
    brow.position.set(0, 0.12, 0.24);
    const ant = limbMesh(0.012, 0.016, 0.32, STEEL, 10);
    ant.position.set(-0.15, 0.4, -0.06);
    const tip = glowMesh(new THREE.SphereGeometry(0.045, 18, 12), red);
    tip.position.set(-0.15, 0.58, -0.06);
    head.add(helm, visor, eye, brow, ant, tip);

    const armR = new THREE.Group();
    armR.position.set(0.42, 1.12, 0.08);
    const shoulder = plateMesh(0.3, 0.26, 0.32, PLATE_GUNNER);
    shoulder.position.y = 0.04;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), STEEL_DARK);
    joint.castShadow = true;
    const housing = plateMesh(0.3, 0.28, 0.42, GUNMETAL);
    housing.position.set(0, 0, 0.24);
    const cannon = limbMesh(0.085, 0.1, 0.7, STEEL_DARK, 20);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(0, 0, 0.62);
    const muzzle = limbMesh(0.13, 0.13, 0.12, BRASS, 20);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0, 0.96);
    const barrelTip = limbMesh(0.07, 0.08, 0.08, GUNMETAL, 16);
    barrelTip.rotation.x = Math.PI / 2;
    barrelTip.position.set(0, 0, 1.02);
    const collar = limbMesh(0.115, 0.115, 0.1, HAZARD_PAINT, 20);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, 0.5);
    armR.add(shoulder, joint, housing, cannon, muzzle, barrelTip, collar);

    const armL = new THREE.Group();
    armL.position.set(-0.4, 1.18, 0);
    const armLBox = limbMesh(0.07, 0.065, 0.5, CLOTH, 14);
    armLBox.position.y = -0.26;
    const bracer = limbMesh(0.085, 0.08, 0.2, STEEL_DARK, 14);
    bracer.position.y = -0.42;
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 14), RUBBER);
    handL.castShadow = true;
    handL.position.y = -0.56;
    armL.add(armLBox, bracer, handL);
    armL.rotation.x = -0.9;

    body.add(legL, legR, torso, chestPlate, stripe, pack, tank, head, armR, armL);
    const hp = buildHpBar(2.05, 1.05);
    group.add(hp.hpGroup);
    return { group, body, legL, legR, armL, armR, head, hpGroup: hp.hpGroup, hpFill: hp.hpFill, height: 1.85, baseScale: 1 };
  }

  if (kind === "brute") {
    // Bolted-together brawler: thick rust-orange armour slabs over dark frame steel,
    // steel shoulder caps and a hazard breastplate with welded chevrons.
    const legL = makeLeg(-0.38, GUNMETAL, 0.34, 0.5, 0.4, 0.58);
    const legR = makeLeg(0.38, GUNMETAL, 0.34, 0.5, 0.4, 0.58);
    const torso = plateMesh(1.3, 1.0, 0.86, PLATE_BRUTE);
    torso.position.y = 1.12;
    const spine = plateMesh(1.36, 0.18, 0.9, STEEL_DARK);
    spine.position.y = 1.06;
    const chest = plateMesh(0.72, 0.52, 0.12, HAZARD_PAINT);
    chest.position.set(0, 1.2, 0.44);
    for (const sx of [-1, 1]) {
      const stripe = plateMesh(0.12, 0.46, 0.05, GUNMETAL);
      stripe.position.set(sx * 0.16, 1.2, 0.51);
      stripe.rotation.z = 0.5;
      const ventPlate = plateMesh(0.5, 0.5, 0.1, STEEL_DARK);
      ventPlate.position.set(sx * 0.52, 1.28, 0.44);
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.42, 30, 22), PLATE_BRUTE);
      pad.castShadow = true;
      pad.receiveShadow = true;
      pad.position.set(sx * 0.78, 1.58, 0);
      pad.scale.set(1, 0.82, 1);
      const pauldronTrim = plateMesh(0.56, 0.12, 0.56, STEEL_DARK);
      pauldronTrim.position.set(sx * 0.78, 1.88, 0);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 18), STEEL);
      spike.castShadow = true;
      spike.position.set(sx * 0.9, 2.08, 0);
      spike.rotation.z = -sx * 0.28;
      const bolt = studMesh(0.05, STEEL);
      bolt.position.set(sx * 0.78, 1.58, 0.42);
      body.add(stripe, ventPlate, pad, pauldronTrim, spike, bolt);
    }
    const head = new THREE.Group();
    head.position.set(0, 1.78, 0.12);
    const helm = plateMesh(0.46, 0.32, 0.42, GUNMETAL);
    const brow = plateMesh(0.5, 0.09, 0.46, HAZARD_PAINT);
    brow.position.y = 0.16;
    for (const sx of [-1, 1]) {
      const socket = housingMesh(0.16, 0.11, 0.06);
      socket.position.set(sx * 0.12, 0.02, 0.2);
      const eye = glowMesh(new THREE.BoxGeometry(0.1, 0.055, 0.05), red);
      eye.position.set(sx * 0.12, 0.02, 0.235);
      head.add(socket, eye);
    }
    head.add(helm, brow);

    const armL = new THREE.Group();
    armL.position.set(-0.8, 1.45, 0);
    const upperL = limbMesh(0.18, 0.2, 0.56, STEEL_DARK, 18);
    upperL.position.y = -0.3;
    const fistL = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 20), PLATE_BRUTE);
    fistL.castShadow = true;
    fistL.receiveShadow = true;
    fistL.position.y = -0.72;
    fistL.scale.set(1, 0.92, 1);
    armL.add(upperL, fistL);

    const armR = new THREE.Group();
    armR.position.set(0.8, 1.45, 0);
    const upperR = limbMesh(0.18, 0.2, 0.56, STEEL_DARK, 18);
    upperR.position.y = -0.3;
    const fistR = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 20), PLATE_BRUTE);
    fistR.castShadow = true;
    fistR.receiveShadow = true;
    fistR.position.y = -0.72;
    fistR.scale.set(1, 0.92, 1);
    const knuckle = plateMesh(0.56, 0.2, 0.3, STEEL);
    knuckle.position.set(0, -0.86, 0.16);
    const knuckleWear = plateMesh(0.62, 0.1, 0.12, GUNMETAL);
    knuckleWear.position.set(0, -0.86, 0.3);
    armR.add(upperR, fistR, knuckle, knuckleWear);

    for (const sx of [-0.3, 0.3]) {
      const vent = limbMesh(0.1, 0.13, 0.52, STEEL, 18);
      vent.position.set(sx, 1.62, -0.54);
      vent.rotation.x = 0.38;
      const ventTip = limbMesh(0.135, 0.135, 0.08, GUNMETAL, 18);
      ventTip.position.set(sx, 1.71, -0.74);
      ventTip.rotation.x = 0.38;
      body.add(vent, ventTip);
    }
    body.add(legL, legR, torso, spine, chest, head, armL, armR);
    const hp = buildHpBar(2.55, 1.45);
    group.add(hp.hpGroup);
    return { group, body, legL, legR, armL, armR, head, hpGroup: hp.hpGroup, hpFill: hp.hpFill, height: 2.25, baseScale: 1 };
  }

  // FOREMAN — the boss. Blued steel and navy plating over a roaring engine block.
  const legL = makeLeg(-0.5, GUNMETAL, 0.5, 0.86, 0.58, 0.98);
  const legR = makeLeg(0.5, GUNMETAL, 0.5, 0.86, 0.58, 0.98);
  for (const sx of [-1, 1]) {
    const boot = plateMesh(0.62, 0.26, 0.86, STEEL_DARK);
    boot.position.set(sx * 0.5, 0.13, 0.08);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.26, 26, 18), STEEL);
    knee.castShadow = true;
    knee.receiveShadow = true;
    knee.position.set(sx * 0.5, 0.82, 0.3);
    const kneeCap = plateMesh(0.42, 0.24, 0.16, PLATE_BOSS);
    kneeCap.position.set(sx * 0.5, 0.86, 0.42);
    body.add(boot, knee, kneeCap);
  }
  const torso = plateMesh(1.8, 1.45, 1.05, PLATE_BOSS);
  torso.position.y = 1.72;
  const spineRib = plateMesh(1.86, 0.16, 1.11, STEEL_DARK);
  spineRib.position.y = 1.34;
  const chest = plateMesh(1.0, 0.62, 0.14, HAZARD_PAINT);
  chest.position.set(0, 1.92, 0.55);
  for (const sx of [-1, 1]) {
    const chevron = plateMesh(0.14, 0.56, 0.06, GUNMETAL);
    chevron.position.set(sx * 0.22, 1.92, 0.63);
    chevron.rotation.z = sx * 0.55;
    body.add(chevron);
  }
  const coreHousing = limbMesh(0.26, 0.26, 0.12, GUNMETAL, 24);
  coreHousing.rotation.x = Math.PI / 2;
  coreHousing.position.set(0, 1.48, 0.52);
  const core = glowMesh(new THREE.SphereGeometry(0.16, 28, 20), red);
  core.position.set(0, 1.48, 0.58);
  const belt = plateMesh(1.86, 0.2, 1.1, STEEL_DARK);
  belt.position.y = 1.04;

  for (const sx of [-1, 1]) {
    const pauldron = plateMesh(0.72, 0.56, 0.92, PLATE_BOSS);
    pauldron.position.set(sx * 1.16, 2.32, 0);
    const trimStrip = plateMesh(0.76, 0.14, 0.96, HAZARD_PAINT);
    trimStrip.position.set(sx * 1.16, 2.06, 0);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 18), STEEL);
    spike.castShadow = true;
    spike.position.set(sx * 1.32, 2.76, 0);
    spike.rotation.z = -sx * 0.22;
    const rivet = studMesh(0.05, STEEL);
    rivet.position.set(sx * 1.16, 2.36, 0.46);
    body.add(pauldron, trimStrip, spike, rivet);
  }

  const head = new THREE.Group();
  head.position.set(0, 2.76, 0.14);
  const helm = plateMesh(0.64, 0.5, 0.58, PLATE_BOSS);
  const visor = plateMesh(0.52, 0.16, 0.1, GUNMETAL);
  visor.position.set(0, 0.03, 0.28);
  for (const sx of [-1, 1]) {
    const eye = glowMesh(new THREE.BoxGeometry(0.15, 0.06, 0.05), red);
    eye.position.set(sx * 0.13, 0.03, 0.34);
    const socket = housingMesh(0.2, 0.1, 0.06);
    socket.position.set(sx * 0.13, 0.03, 0.3);
    head.add(eye, socket);
    const pipe = limbMesh(0.09, 0.11, 0.72, STEEL, 18);
    pipe.position.set(sx * 0.3, 0.36, -0.24);
    const pipeTip = limbMesh(0.12, 0.12, 0.12, BRASS, 18);
    pipeTip.position.set(sx * 0.3, 0.74, -0.24);
    head.add(pipe, pipeTip);
  }
  const jaw = plateMesh(0.48, 0.15, 0.18, HAZARD_PAINT);
  jaw.position.set(0, -0.2, 0.32);
  head.add(helm, visor, jaw);

  const armL = new THREE.Group();
  armL.position.set(-1.16, 2.2, 0);
  const upperL = plateMesh(0.44, 0.86, 0.52, PLATE_BOSS);
  upperL.position.y = -0.44;
  const elbowL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 16), STEEL_DARK);
  elbowL.castShadow = true;
  elbowL.position.y = -0.86;
  const foreL = plateMesh(0.52, 0.54, 0.64, STEEL);
  foreL.position.y = -1.02;
  const fistL = plateMesh(0.62, 0.44, 0.68, PLATE_BOSS);
  fistL.position.y = -1.4;
  for (const ox of [-0.2, 0, 0.2]) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 12), STEEL);
    claw.castShadow = true;
    claw.position.set(ox, -1.78, 0.04);
    claw.rotation.x = Math.PI;
    armL.add(claw);
  }
  armL.add(upperL, elbowL, foreL, fistL);

  const armR = new THREE.Group();
  armR.position.set(1.16, 2.2, 0);
  const upperR = plateMesh(0.44, 0.86, 0.52, PLATE_BOSS);
  upperR.position.y = -0.44;
  const handle = limbMesh(0.1, 0.1, 0.9, GUNMETAL, 18);
  handle.position.y = -1.0;
  const hammer = plateMesh(0.86, 0.58, 0.66, STEEL);
  hammer.position.y = -1.46;
  const hammerBand = plateMesh(0.9, 0.16, 0.7, HAZARD_PAINT);
  hammerBand.position.y = -1.46;
  const hammerFace = plateMesh(0.3, 0.5, 0.12, STEEL_DARK);
  hammerFace.position.set(0, -1.46, 0.36);
  armR.add(upperR, handle, hammer, hammerBand, hammerFace);
  armR.rotation.x = -0.3;

  const engine = plateMesh(0.96, 0.74, 0.56, GUNMETAL);
  engine.position.set(0, 2.02, -0.72);
  const engineGrill = plateMesh(0.7, 0.4, 0.08, STEEL_DARK);
  engineGrill.position.set(0, 2.02, -1.02);
  body.add(engine, engineGrill);
  for (const ox of [-0.28, 0.28]) {
    const smokestack = limbMesh(0.1, 0.13, 0.7, STEEL, 18);
    smokestack.position.set(ox, 2.6, -0.76);
    const stackCap = limbMesh(0.14, 0.14, 0.1, BRASS, 18);
    stackCap.position.set(ox, 2.94, -0.76);
    body.add(smokestack, stackCap);
  }
  body.add(legL, legR, torso, spineRib, chest, coreHousing, core, belt, head, armL, armR, engine);
  const hp = buildHpBar(3.65, 2.0);
  group.add(hp.hpGroup);
  return { group, body, legL, legR, armL, armR, head, hpGroup: hp.hpGroup, hpFill: hp.hpFill, height: 3.4, baseScale: 1 };
}

// ------------------------------------------------------------------- turret

export interface TurretRig {
  group: THREE.Group;
  head: THREE.Group;
  glow: THREE.Mesh;
}

export function buildTurret(color: string): TurretRig {
  const group = new THREE.Group();
  const armor = surface(color, 0.48, 0.42);
  const base = limbMesh(0.42, 0.58, 0.26, STEEL_DARK, 28);
  base.position.y = 0.13;
  group.add(base);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = plateMesh(0.16, 0.12, 0.5, STEEL);
    leg.position.set(Math.sin(a) * 0.42, 0.09, Math.cos(a) * 0.42);
    leg.rotation.y = a;
    const foot = plateMesh(0.2, 0.07, 0.16, RUBBER);
    foot.position.set(Math.sin(a) * 0.64, 0.035, Math.cos(a) * 0.64);
    foot.rotation.y = a;
    group.add(leg, foot);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const bolt = studMesh(0.04, STEEL);
    bolt.position.set(Math.sin(a) * 0.55, 0.22, Math.cos(a) * 0.55);
    group.add(bolt);
  }
  const post = limbMesh(0.14, 0.2, 0.6, armor, 20);
  post.position.y = 0.56;
  const collar = limbMesh(0.21, 0.24, 0.09, BRASS, 24);
  collar.position.y = 0.885;
  group.add(post, collar);

  const head = new THREE.Group();
  head.position.y = 1.02;
  const shell = plateMesh(0.5, 0.36, 0.54, armor);
  const socket = housingMesh(0.34, 0.11, 0.08);
  socket.position.set(0, 0.05, 0.27);
  const amber = flat("#ffd166");
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.05), amber);
  eye.position.set(0, 0.05, 0.315);
  for (const ox of [-0.11, 0.11]) {
    const barrel = limbMesh(0.055, 0.06, 0.62, STEEL, 16);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(ox, 0.0, 0.52);
    const muzzle = limbMesh(0.07, 0.07, 0.06, BRASS, 16);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(ox, 0.0, 0.82);
    head.add(barrel, muzzle);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-0.16, 0.16]) {
      const bolt = studMesh(0.03, STEEL);
      bolt.position.set(sx * 0.252, 0.09, sz);
      head.add(bolt);
    }
  }
  const dish = limbMesh(0.18, 0.18, 0.05, STEEL_DARK, 24);
  dish.position.y = 0.24;
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), amber);
  glow.position.y = 0.36;
  head.add(shell, socket, eye, dish, glow);
  group.add(head);
  return { group, head, glow };
}

// -------------------------------------------------------------------- drops

export interface DropRig {
  group: THREE.Group;
  spinner: THREE.Group;
  beam: THREE.Mesh;
  color: string;
}

export function buildDropRig(kind: DropKind, rarity: RarityId, weapon?: Weapon): DropRig {
  const group = new THREE.Group();
  const element = weapon?.element ?? "kinetic";
  const color =
    kind === "weapon"
      ? element === "kinetic"
        ? RARITY[rarity].color
        : ELEMENTS[element].color
      : kind === "health"
        ? "#2fbf71"
        : "#3b9dff";

  const pedestal = cylMesh(0.62, 0.74, 0.12, "#e9c88f", 1.06, 28);
  pedestal.position.y = 0.06;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 16, 56), flat(color));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.15;
  group.add(pedestal, ring);

  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, 3.6, 40, 4, true), beamMat);
  beam.position.y = 1.9;
  group.add(beam);

  const spinner = new THREE.Group();
  spinner.position.y = 1.12;
  if (kind === "weapon" && weapon) {
    const gun = buildWeaponModel(weapon.archetype, weapon.rarity, weapon.element);
    gun.scale.setScalar(1.5);
    gun.position.y = -0.08;
    spinner.add(gun);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 16, 56), flat(color));
    halo.position.y = -0.55;
    halo.rotation.x = Math.PI / 2;
    spinner.add(halo);
  } else if (kind === "health") {
    const a = boxMesh(0.26, 0.78, 0.26, "#f6fff9", 1.1);
    const b = boxMesh(0.78, 0.26, 0.26, "#f6fff9", 1.1);
    const back = sphereMesh(0.46, "#2fbf71", 1.08, 28, 20);
    back.scale.set(1, 1, 0.36);
    spinner.add(back, a, b);
  } else {
    const prism = cylMesh(0.42, 0.42, 0.24, "#3b9dff", 1.08, 24);
    prism.rotation.x = Math.PI / 2;
    const inner = cylMesh(0.24, 0.24, 0.28, "#d6f0ff", 1.1, 24);
    inner.rotation.x = Math.PI / 2;
    spinner.add(prism, inner);
  }
  group.add(spinner);
  return { group, spinner, beam, color };
}

// -------------------------------------------------------------------- cache

export interface CacheRig {
  group: THREE.Group;
  crate: THREE.Group;
  beam: THREE.Mesh;
  ring: THREE.Mesh;
  glow: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
}

/** Roaming scrap cache: a teal battery crate under a tall amber beacon. */
export function buildCacheRig(): CacheRig {
  const group = new THREE.Group();
  const teal = "#14b8a6";
  const amber = "#f5a524";

  const beamMat = new THREE.MeshBasicMaterial({
    color: amber,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.4, 16, 48, 8, true), beamMat);
  beam.position.y = 8.6;
  group.add(beam);

  const glowMat = new THREE.MeshBasicMaterial({
    color: amber,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.7, 72), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.08;
  group.add(glow);

  const pedestal = cylMesh(1.2, 1.45, 0.2, "#e9c88f", 1.05, 32);
  pedestal.position.y = 0.1;
  const ringMat = new THREE.MeshBasicMaterial({
    color: teal,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.32, 1.52, 72), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.23;
  group.add(pedestal, ring);

  const crate = new THREE.Group();
  crate.position.y = 0.2;
  const box = boxMesh(1.25, 1.05, 1.25, teal, 1.06);
  box.position.y = 0.52;
  const beltA = boxMesh(1.31, 0.2, 1.31, amber, 1.04);
  beltA.position.y = 0.84;
  const beltB = boxMesh(1.31, 0.2, 1.31, amber, 1.04);
  beltB.position.y = 0.22;
  const lock = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), flat(amber));
  addOutline(lock, 1.16);
  lock.position.y = 1.42;
  lock.rotation.y = Math.PI / 4;
  crate.add(box, beltA, beltB, lock);
  group.add(crate);

  return { group, crate, beam, ring, glow, beamMat, ringMat, glowMat };
}

// --------------------------------------------------------------------- misc

/** Shared low-poly geometry for renderer particle/effect pools. */
export const FX_GEO = {
  particle: new THREE.BoxGeometry(0.16, 0.16, 0.16),
  ring: new THREE.RingGeometry(0.82, 1, 64),
  disc: new THREE.CircleGeometry(1, 64),
  tracers: new THREE.BoxGeometry(1, 1, 1),
  orb: new THREE.SphereGeometry(0.22, 24, 18),
  halo: new THREE.SphereGeometry(0.34, 24, 18),
  flash: new THREE.IcosahedronGeometry(0.3, 1),
};

export function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && !Object.values(FX_GEO).includes(mesh.geometry as never)) {
      // Geometries owned by model builders are unique; shared PBR/glow materials are cached.
      const geo = mesh.geometry;
      if (!geo.userData?.shared) geo.dispose();
    }
  });
}
