/**
 * Procedural cel-shaded model kit. Every character, weapon and prop is assembled from
 * primitives with toon materials and inverted-hull ink outlines — no external assets.
 */
import * as THREE from "three";
import { getClass, type ClassId } from "@/lib/classes";
import { RARITY, type ArchetypeId, type RarityId, type Weapon } from "@/lib/loot";
import { INK } from "@/lib/palette";
import type { DropKind, EnemyKind } from "@/game/world";

// ---------------------------------------------------------------- materials

const gradientData = new Uint8Array([85, 150, 215, 255]);
const gradientMap = new THREE.DataTexture(gradientData, 4, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.needsUpdate = true;

const toonCache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: string): THREE.MeshToonMaterial {
  let mat = toonCache.get(color);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({ color, gradientMap });
    toonCache.set(color, mat);
  }
  return mat;
}

const flatCache = new Map<string, THREE.MeshBasicMaterial>();
export function flat(color: string, opts?: { transparent?: boolean; opacity?: number; side?: THREE.Side; depthWrite?: boolean }): THREE.MeshBasicMaterial {
  const key = opts ? `${color}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.side ?? 0}|${opts.depthWrite === false ? 0 : 1}` : color;
  let mat = flatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color, ...opts });
    flatCache.set(key, mat);
  }
  return mat;
}

export const INK_MAT = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const outlineCache = new Map<string, THREE.MeshBasicMaterial>();
export function inkMaterialFor(thickness: number): THREE.MeshBasicMaterial {
  const key = thickness.toFixed(2);
  let m = outlineCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    outlineCache.set(key, m);
  }
  return m;
}

type InkOpt = number | false;

export function addOutline(mesh: THREE.Mesh, thickness = 1.08): THREE.Mesh {
  const o = new THREE.Mesh(mesh.geometry, INK_MAT);
  o.scale.setScalar(thickness);
  o.castShadow = false;
  o.receiveShadow = false;
  mesh.add(o);
  return mesh;
}

export function boxMesh(w: number, h: number, d: number, color: string, ink: InkOpt = 1.07): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.castShadow = true;
  m.receiveShadow = true;
  if (ink !== false) addOutline(m, ink);
  return m;
}

export function cylMesh(rt: number, rb: number, h: number, color: string, ink: InkOpt = 1.07, seg = 24): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), toon(color));
  m.castShadow = true;
  m.receiveShadow = true;
  if (ink !== false) addOutline(m, ink);
  return m;
}

export function sphereMesh(r: number, color: string, ink: InkOpt = 1.08, ws = 24, hs = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), toon(color));
  m.castShadow = true;
  m.receiveShadow = true;
  if (ink !== false) addOutline(m, ink);
  return m;
}

export function coneMesh(r: number, h: number, color: string, ink: InkOpt = 1.08, seg = 20): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), toon(color));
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

  const primary = cls.color;
  const trim = cls.trim;
  const accent = cls.accent;
  const dark = "#2b2d42";
  const paper = "#fbf3e2";
  const bulk = classId === "bram" ? 1.2 : classId === "sable" ? 1.04 : 1;
  const torsoW = 0.82 * bulk;

  // Legs
  const makeLeg = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(0.2 * bulk * side, 0.8, 0);
    const thigh = boxMesh(0.24 * (classId === "bram" ? 1.15 : 1), 0.62, 0.28, trim, 1.09);
    thigh.position.y = -0.32;
    const boot = boxMesh(0.3 * (classId === "bram" ? 1.15 : 1), 0.18, 0.44, dark, 1.08);
    boot.position.set(0, -0.71, 0.07);
    pivot.add(thigh, boot);
    return pivot;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  body.add(legL, legR);

  // Torso
  const torso = boxMesh(torsoW, 0.66, 0.5, primary, 1.06);
  torso.position.y = 1.15;
  const belt = boxMesh(torsoW + 0.08, 0.14, 0.56, dark, 1.06);
  belt.position.y = 0.86;
  const chest = boxMesh(torsoW * 0.62, 0.34, 0.1, classId === "bram" ? accent : paper, 1.08);
  chest.position.set(0, 1.23, 0.25);
  const emblem = boxMesh(0.18, 0.18, 0.06, classId === "bram" ? trim : accent, 1.1);
  emblem.position.set(0, 1.23, 0.31);
  body.add(torso, belt, chest, emblem);

  // Back gear
  if (classId === "bolt") {
    const pack = boxMesh(0.42, 0.44, 0.22, trim, 1.08);
    pack.position.set(0, 1.22, -0.34);
    const lamp = sphereMesh(0.07, accent, 1.12);
    lamp.position.set(0.14, 1.44, -0.36);
    body.add(pack, lamp);
  } else if (classId === "bram") {
    for (const sx of [-0.24, 0.24]) {
      const pipe = cylMesh(0.1, 0.12, 0.56, "#55607a", 1.08, 24);
      pipe.position.set(sx, 1.56, -0.38);
      pipe.rotation.x = -0.28;
      body.add(pipe);
      const cap = cylMesh(0.12, 0.12, 0.1, dark, 1.08, 24);
      cap.position.set(sx, 1.83, -0.46);
      cap.rotation.x = -0.28;
      body.add(cap);
    }
  } else if (classId === "sable") {
    const pack = cylMesh(0.2, 0.2, 0.2, trim, 1.08, 24);
    pack.rotation.x = Math.PI / 2;
    pack.position.set(0, 1.25, -0.34);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 12, 32), flat(accent));
    halo.position.set(0, 1.25, -0.46);
    body.add(pack, halo);
  } else {
    const pack = boxMesh(0.34, 0.36, 0.18, trim, 1.08);
    pack.position.set(0, 1.2, -0.32);
    const scarfTail = boxMesh(0.16, 0.5, 0.12, accent, 1.1);
    scarfTail.position.set(-0.16, 1.36, -0.42);
    scarfTail.rotation.x = 0.35;
    body.add(pack, scarfTail);
  }

  // Shoulders
  for (const sx of [-1, 1]) {
    if (classId === "bram") {
      const pad = boxMesh(0.44, 0.3, 0.58, trim, 1.08);
      pad.position.set(sx * (torsoW / 2 + 0.14), 1.44, 0);
      body.add(pad);
      const stud = coneMesh(0.09, 0.2, accent, 1.1, 20);
      stud.position.set(sx * (torsoW / 2 + 0.14), 1.66, 0);
      body.add(stud);
    } else {
      const pad = boxMesh(0.28, 0.2, 0.44, trim, 1.09);
      pad.position.set(sx * (torsoW / 2 + 0.08), 1.43, 0);
      body.add(pad);
    }
  }

  // Arms (left swings, right holds the gun forward)
  const armL = new THREE.Group();
  armL.position.set(-(torsoW / 2 + 0.12), 1.4, 0);
  const armLMesh = boxMesh(classId === "bram" ? 0.26 : 0.2, 0.5, 0.24, primary, 1.09);
  armLMesh.position.y = -0.26;
  const handL = sphereMesh(0.13, dark, 1.12, 20, 14);
  handL.position.y = -0.55;
  armL.add(armLMesh, handL);
  body.add(armL);

  const armR = new THREE.Group();
  armR.position.set(torsoW / 2 + 0.12, 1.4, 0);
  const armRMesh = boxMesh(classId === "bram" ? 0.26 : 0.2, 0.48, 0.24, primary, 1.09);
  armRMesh.position.y = -0.25;
  armR.add(armRMesh);
  armR.rotation.x = -1.12;
  body.add(armR);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.42 * bulk, 1.14, 0.34);
  body.add(weaponMount);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  const neck = cylMesh(0.14, 0.17, 0.18, dark, 1.1, 24);
  neck.position.y = -0.3;

  if (classId === "bolt") {
    const helm = sphereMesh(0.31, primary, 1.09);
    helm.scale.set(1, 0.96, 0.96);
    const visor = boxMesh(0.42, 0.14, 0.1, "#20233a", 1.1);
    visor.position.set(0, 0.03, 0.25);
    const eye = boxMesh(0.32, 0.07, 0.05, accent, 1.12);
    eye.position.set(0, 0.04, 0.3);
    const ant = cylMesh(0.025, 0.025, 0.36, dark, 1.14, 18);
    ant.position.set(0.16, 0.42, 0);
    const tip = sphereMesh(0.075, accent, 1.14, 20, 14);
    tip.position.set(0.16, 0.62, 0);
    const earL = cylMesh(0.09, 0.09, 0.08, accent, 1.1, 24);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.3, 0.04, 0);
    const earR = earL.clone();
    earR.position.x = 0.3;
    head.add(helm, visor, eye, ant, tip, earL, earR);
  } else if (classId === "vex") {
    const helm = boxMesh(0.48, 0.42, 0.44, primary, 1.09);
    const visor = boxMesh(0.4, 0.12, 0.08, "#20233a", 1.12);
    visor.position.set(0, 0.03, 0.22);
    const eye = boxMesh(0.3, 0.055, 0.05, accent, 1.14);
    eye.position.set(0, 0.04, 0.27);
    for (const sx of [-1, 1]) {
      const fin = coneMesh(0.13, 0.44, trim, 1.1, 20);
      fin.position.set(sx * 0.22, 0.4, -0.02);
      fin.rotation.z = -sx * 0.38;
      head.add(fin);
    }
    const mask = boxMesh(0.3, 0.12, 0.08, trim, 1.12);
    mask.position.set(0, -0.13, 0.22);
    head.add(helm, visor, eye, mask);
  } else if (classId === "bram") {
    const helm = boxMesh(0.56, 0.44, 0.48, primary, 1.08);
    const brow = boxMesh(0.6, 0.11, 0.52, trim, 1.08);
    brow.position.set(0, 0.2, 0);
    const visor = boxMesh(0.4, 0.1, 0.08, "#20233a", 1.12);
    visor.position.set(0, 0.04, 0.24);
    for (const sx of [-1, 1]) {
      const eye = boxMesh(0.1, 0.06, 0.05, "#ffd166", 1.14);
      eye.position.set(sx * 0.11, 0.045, 0.28);
      head.add(eye);
    }
    const jaw = boxMesh(0.44, 0.16, 0.14, "#d9c8a8", 1.1);
    jaw.position.set(0, -0.15, 0.22);
    const teeth = boxMesh(0.34, 0.05, 0.05, dark, false);
    teeth.position.set(0, -0.12, 0.29);
    head.add(helm, brow, visor, jaw, teeth);
  } else {
    const helm = boxMesh(0.46, 0.5, 0.42, primary, 1.08);
    const crest = boxMesh(0.12, 0.36, 0.38, accent, 1.1);
    crest.position.set(0, 0.42, -0.03);
    const visor = boxMesh(0.42, 0.12, 0.08, "#20233a", 1.12);
    visor.position.set(0, 0.04, 0.21);
    const eye = boxMesh(0.32, 0.055, 0.05, accent, 1.14);
    eye.position.set(0, 0.045, 0.26);
    for (const sx of [-1, 1]) {
      const cheek = boxMesh(0.09, 0.32, 0.32, trim, 1.1);
      cheek.position.set(sx * 0.24, -0.06, 0.02);
      head.add(cheek);
    }
    head.add(helm, crest, visor, eye);
  }
  head.add(neck);
  body.add(head);

  // Ground ring in the hero color
  const ringMat = new THREE.MeshBasicMaterial({ color: cls.color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.64, 0.8, 64), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  return { group, body, legL, legR, armL, armR, head, weaponMount, ring, ringMat, height: 2.0 };
}

// ------------------------------------------------------------------ weapons

export function buildWeaponModel(archetype: ArchetypeId, rarity: RarityId): THREE.Group {
  const g = new THREE.Group();
  const body = "#31364f";
  const metal = "#a6b0bf";
  const grip = "#6b4226";
  const accent = RARITY[rarity].color;

  const add = (mesh: THREE.Mesh, x = 0, y = 0, z = 0): THREE.Mesh => {
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };

  if (archetype === "sidearm") {
    add(boxMesh(0.16, 0.22, 0.42, body, 1.1), 0, 0.08, 0.12);
    const barrel = add(cylMesh(0.055, 0.055, 0.28, metal, 1.12, 24), 0, 0.11, 0.44);
    barrel.rotation.x = Math.PI / 2;
    add(boxMesh(0.175, 0.07, 0.2, accent, 1.12), 0, 0.205, 0.08);
    const handle = add(boxMesh(0.13, 0.27, 0.16, grip, 1.12), 0, -0.12, -0.05);
    handle.rotation.x = 0.22;
  } else if (archetype === "repeater") {
    add(boxMesh(0.2, 0.24, 0.66, body, 1.08), 0, 0.08, 0.2);
    for (const ox of [-0.07, 0, 0.07]) {
      const b = add(cylMesh(0.045, 0.045, 0.46, metal, 1.12, 24), ox, 0.1, 0.68);
      b.rotation.x = Math.PI / 2;
    }
    const drum = add(cylMesh(0.17, 0.17, 0.26, accent, 1.08, 28), 0, -0.07, 0.16);
    drum.rotation.z = Math.PI / 2;
    add(boxMesh(0.16, 0.18, 0.3, grip, 1.1), 0, 0.03, -0.28);
    const handle = add(boxMesh(0.13, 0.25, 0.15, grip, 1.12), 0, -0.15, -0.02);
    handle.rotation.x = 0.2;
  } else if (archetype === "scattergun") {
    for (const ox of [-0.085, 0.085]) {
      const b = add(cylMesh(0.072, 0.072, 0.74, metal, 1.1, 24), ox, 0.1, 0.4);
      b.rotation.x = Math.PI / 2;
    }
    add(boxMesh(0.32, 0.22, 0.4, body, 1.08), 0, 0.05, 0.0);
    add(boxMesh(0.34, 0.1, 0.14, accent, 1.1), 0, 0.12, 0.12);
    add(boxMesh(0.27, 0.17, 0.22, grip, 1.08), 0, -0.04, 0.42);
    const handle = add(boxMesh(0.14, 0.27, 0.3, grip, 1.08), 0, -0.08, -0.3);
    handle.rotation.x = 0.3;
  } else if (archetype === "longrifle") {
    const b = add(cylMesh(0.05, 0.05, 1.16, metal, 1.1, 24), 0, 0.12, 0.58);
    b.rotation.x = Math.PI / 2;
    const muzzle = add(cylMesh(0.085, 0.07, 0.16, accent, 1.1, 24), 0, 0.12, 1.16);
    muzzle.rotation.x = Math.PI / 2;
    add(boxMesh(0.2, 0.2, 0.72, body, 1.08), 0, 0.08, 0.04);
    add(boxMesh(0.19, 0.22, 0.42, grip, 1.08), 0, 0.0, -0.42);
    const scope = add(cylMesh(0.075, 0.075, 0.44, accent, 1.1, 24), 0, 0.32, 0.06);
    scope.rotation.x = Math.PI / 2;
    add(boxMesh(0.06, 0.12, 0.08, body, 1.12), 0, 0.22, 0.0);
    add(boxMesh(0.06, 0.12, 0.08, body, 1.12), 0, 0.22, 0.18);
  } else {
    const barrel = add(cylMesh(0.17, 0.17, 0.5, body, 1.07, 28), 0, 0.12, 0.3);
    barrel.rotation.x = Math.PI / 2;
    const ring = add(cylMesh(0.21, 0.21, 0.1, accent, 1.08, 28), 0, 0.12, 0.56);
    ring.rotation.x = Math.PI / 2;
    const drum = add(cylMesh(0.22, 0.22, 0.26, metal, 1.07, 28), 0, 0.06, -0.02);
    drum.rotation.z = Math.PI / 2;
    add(boxMesh(0.28, 0.24, 0.36, body, 1.08), 0, 0.06, -0.14);
    const handle = add(boxMesh(0.14, 0.27, 0.16, grip, 1.1), 0, -0.15, -0.16);
    handle.rotation.x = 0.22;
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
  hpGroup: THREE.Group;
  hpFill: THREE.Mesh;
  height: number;
  baseScale: number;
}

function buildHpBar(y: number, width: number): { hpGroup: THREE.Group; hpFill: THREE.Mesh } {
  const hpGroup = new THREE.Group();
  hpGroup.position.y = y;
  const bgMat = new THREE.MeshBasicMaterial({ color: INK, depthTest: false, transparent: true });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.14, 0.22), bgMat);
  bg.renderOrder = 30;
  hpGroup.add(bg);

  const fillMat = new THREE.MeshBasicMaterial({ color: "#f2543d", depthTest: false, transparent: true });
  const fillGeo = new THREE.PlaneGeometry(width, 0.12);
  fillGeo.translate(width / 2, 0, 0);
  const hpFill = new THREE.Mesh(fillGeo, fillMat);
  hpFill.position.set(-width / 2, 0, 0.002);
  hpFill.renderOrder = 31;
  hpGroup.add(hpFill);
  hpGroup.visible = false;
  return { hpGroup, hpFill };
}

function makeLeg(pivotX: number, color: string, w: number, h: number, d: number, hipY: number): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(pivotX, hipY, 0);
  const leg = boxMesh(w, h, d, color, 1.1);
  leg.position.y = -h / 2;
  pivot.add(leg);
  return pivot;
}

export function buildEnemy(kind: EnemyKind): EnemyRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const red = "#ff4b3e";
  const metal = "#9aa5b1";
  const hazard = "#ffd166";
  const dark = "#2b2d42";

  if (kind === "scrapper") {
    const shell = sphereMesh(0.4, "#7d8ca1", 1.09);
    shell.position.y = 0.56;
    shell.scale.set(1, 0.9, 0.95);
    const plate = boxMesh(0.46, 0.22, 0.12, "#4a5568", 1.1);
    plate.position.set(0, 0.5, 0.33);
    const jaw = boxMesh(0.52, 0.17, 0.26, hazard, 1.08);
    jaw.position.set(0, 0.33, 0.25);
    const mouth = boxMesh(0.36, 0.06, 0.06, dark, false);
    mouth.position.set(0, 0.35, 0.39);
    for (const sx of [-1, 1]) {
      const eye = glowMesh(new THREE.SphereGeometry(0.085, 20, 14), red);
      eye.position.set(sx * 0.16, 0.68, 0.32);
      const brow = boxMesh(0.2, 0.055, 0.06, dark, 1.12);
      brow.position.set(sx * 0.15, 0.82, 0.33);
      brow.rotation.z = -sx * 0.42;
      const spike = coneMesh(0.1, 0.28, "#4a5568", 1.1, 20);
      spike.position.set(sx * 0.38, 0.86, 0);
      spike.rotation.z = -sx * 0.4;
      const arm = boxMesh(0.14, 0.34, 0.2, "#4a5568", 1.1);
      arm.position.set(sx * 0.46, 0.52, 0.1);
      arm.rotation.z = -sx * 0.18;
      const claw = coneMesh(0.1, 0.26, metal, 1.1, 20);
      claw.position.set(sx * 0.5, 0.24, 0.2);
      claw.rotation.x = Math.PI;
      body.add(eye, brow, spike, arm, claw);
    }
    const legL = makeLeg(-0.18, "#4a5568", 0.18, 0.26, 0.24, 0.3);
    const legR = makeLeg(0.18, "#4a5568", 0.18, 0.26, 0.24, 0.3);
    const exhaust = coneMesh(0.1, 0.3, metal, 1.1, 20);
    exhaust.position.set(0, 0.9, -0.3);
    exhaust.rotation.x = -0.5;
    body.add(shell, plate, jaw, mouth, legL, legR, exhaust);
    const hp = buildHpBar(1.35, 0.95);
    group.add(hp.hpGroup);
    return { group, body, legL, legR, hpGroup: hp.hpGroup, hpFill: hp.hpFill, height: 1.15, baseScale: 1 };
  }

  if (kind === "gunner") {
    const primary = "#6a4c93";
    const trim = "#3d2c5e";
    const legL = makeLeg(-0.18, metal, 0.16, 0.66, 0.2, 0.68);
    const legR = makeLeg(0.18, metal, 0.16, 0.66, 0.2, 0.68);
    const torso = boxMesh(0.56, 0.62, 0.42, primary, 1.08);
    torso.position.y = 0.98;
    const stripe = boxMesh(0.6, 0.12, 0.46, hazard, 1.08);
    stripe.position.y = 0.82;
    const pack = boxMesh(0.36, 0.42, 0.22, trim, 1.08);
    pack.position.set(0, 1.1, -0.32);
    const head = new THREE.Group();
    head.position.set(0, 1.5, 0);
    const helm = sphereMesh(0.27, primary, 1.09);
    const visor = boxMesh(0.44, 0.15, 0.14, "#20233a", 1.1);
    visor.position.set(0, 0.02, 0.18);
    const eye = glowMesh(new THREE.BoxGeometry(0.34, 0.065, 0.05), red);
    eye.position.set(0, 0.02, 0.26);
    const ant = cylMesh(0.02, 0.02, 0.32, dark, 1.14, 16);
    ant.position.set(-0.15, 0.4, -0.06);
    const tip = glowMesh(new THREE.SphereGeometry(0.055, 18, 12), red);
    tip.position.set(-0.15, 0.58, -0.06);
    head.add(helm, visor, eye, ant, tip);

    const armR = new THREE.Group();
    armR.position.set(0.42, 1.12, 0.08);
    const shoulder = sphereMesh(0.18, trim, 1.1, 20, 14);
    const cannon = cylMesh(0.13, 0.16, 0.66, metal, 1.08, 24);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(0, 0, 0.4);
    const collar = cylMesh(0.19, 0.19, 0.12, hazard, 1.08, 24);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, 0.72);
    armR.add(shoulder, cannon, collar);

    const armL = new THREE.Group();
    armL.position.set(-0.4, 1.18, 0);
    const armLBox = boxMesh(0.16, 0.52, 0.18, trim, 1.1);
    armLBox.position.y = -0.26;
    const handL = sphereMesh(0.12, primary, 1.12, 20, 14);
    handL.position.y = -0.56;
    armL.add(armLBox, handL);
    armL.rotation.x = -0.9;

    body.add(legL, legR, torso, stripe, pack, head, armR, armL);
    const hp = buildHpBar(2.05, 1.05);
    group.add(hp.hpGroup);
    return { group, body, legL, legR, armL, armR, head, hpGroup: hp.hpGroup, hpFill: hp.hpFill, height: 1.85, baseScale: 1 };
  }

  if (kind === "brute") {
    const primary = "#d05a2a";
    const trim = "#7a3b1e";
    const legL = makeLeg(-0.38, trim, 0.34, 0.5, 0.4, 0.58);
    const legR = makeLeg(0.38, trim, 0.34, 0.5, 0.4, 0.58);
    const torso = boxMesh(1.3, 1.0, 0.86, primary, 1.06);
    torso.position.y = 1.12;
    const chest = boxMesh(0.72, 0.52, 0.12, hazard, 1.08);
    chest.position.set(0, 1.2, 0.44);
    for (const sx of [-1, 1]) {
      const stripe = boxMesh(0.12, 0.46, 0.05, INK, false);
      stripe.position.set(sx * 0.16, 1.2, 0.51);
      stripe.rotation.z = 0.5;
      body.add(stripe);
      const pad = sphereMesh(0.42, primary, 1.07);
      pad.position.set(sx * 0.78, 1.58, 0);
      const spike = coneMesh(0.14, 0.38, metal, 1.08, 20);
      spike.position.set(sx * 0.9, 1.98, 0);
      spike.rotation.z = -sx * 0.28;
      body.add(pad, spike);
    }
    const head = new THREE.Group();
    head.position.set(0, 1.78, 0.12);
    const helm = boxMesh(0.46, 0.32, 0.42, trim, 1.09);
    for (const sx of [-1, 1]) {
      const eye = glowMesh(new THREE.BoxGeometry(0.11, 0.07, 0.05), red);
      eye.position.set(sx * 0.12, 0.02, 0.22);
      head.add(eye);
    }
    const brow = boxMesh(0.5, 0.09, 0.46, hazard, 1.08);
    brow.position.y = 0.16;
    head.add(helm, brow);

    const armL = new THREE.Group();
    armL.position.set(-0.8, 1.45, 0);
    const upperL = cylMesh(0.2, 0.2, 0.56, trim, 1.08, 24);
    upperL.position.y = -0.3;
    const fistL = sphereMesh(0.36, primary, 1.07, 24, 16);
    fistL.position.y = -0.72;
    armL.add(upperL, fistL);

    const armR = new THREE.Group();
    armR.position.set(0.8, 1.45, 0);
    const upperR = cylMesh(0.2, 0.2, 0.56, trim, 1.08, 24);
    upperR.position.y = -0.3;
    const fistR = sphereMesh(0.36, primary, 1.07, 24, 16);
    fistR.position.y = -0.72;
    const knuckle = boxMesh(0.56, 0.2, 0.3, metal, 1.08);
    knuckle.position.set(0, -0.86, 0.16);
    armR.add(upperR, fistR, knuckle);

    for (const sx of [-0.3, 0.3]) {
      const vent = cylMesh(0.12, 0.14, 0.52, metal, 1.08, 24);
      vent.position.set(sx, 1.62, -0.54);
      vent.rotation.x = 0.38;
      body.add(vent);
    }
    body.add(legL, legR, torso, chest, head, armL, armR);
    const hp = buildHpBar(2.55, 1.45);
    group.add(hp.hpGroup);
    return { group, body, legL, legR, armL, armR, head, hpGroup: hp.hpGroup, hpFill: hp.hpFill, height: 2.25, baseScale: 1 };
  }

  // FOREMAN — the boss
  const armor = "#27324a";
  const trim = "#141b2d";
  const legL = makeLeg(-0.5, armor, 0.5, 0.86, 0.58, 0.98);
  const legR = makeLeg(0.5, armor, 0.5, 0.86, 0.58, 0.98);
  for (const sx of [-1, 1]) {
    const boot = boxMesh(0.62, 0.26, 0.86, trim, 1.06);
    boot.position.set(sx * 0.5, 0.13, 0.08);
    const knee = sphereMesh(0.26, metal, 1.08, 24, 16);
    knee.position.set(sx * 0.5, 0.82, 0.3);
    body.add(boot, knee);
  }
  const torso = boxMesh(1.8, 1.45, 1.05, armor, 1.05);
  torso.position.y = 1.72;
  const chest = boxMesh(1.0, 0.62, 0.14, hazard, 1.06);
  chest.position.set(0, 1.92, 0.55);
  for (const sx of [-1, 1]) {
    const chevron = boxMesh(0.14, 0.56, 0.06, INK, false);
    chevron.position.set(sx * 0.22, 1.92, 0.63);
    chevron.rotation.z = sx * 0.55;
    body.add(chevron);
  }
  const core = glowMesh(new THREE.SphereGeometry(0.2, 28, 20), red);
  core.position.set(0, 1.52, 0.56);
  const belt = boxMesh(1.86, 0.2, 1.1, trim, 1.06);
  belt.position.y = 1.04;

  for (const sx of [-1, 1]) {
    const pauldron = boxMesh(0.72, 0.56, 0.92, armor, 1.06);
    pauldron.position.set(sx * 1.16, 2.32, 0);
    const trimStrip = boxMesh(0.76, 0.14, 0.96, hazard, 1.07);
    trimStrip.position.set(sx * 1.16, 2.06, 0);
    const spike = coneMesh(0.2, 0.52, hazard, 1.08, 20);
    spike.position.set(sx * 1.32, 2.76, 0);
    spike.rotation.z = -sx * 0.22;
    body.add(pauldron, trimStrip, spike);
  }

  const head = new THREE.Group();
  head.position.set(0, 2.76, 0.14);
  const helm = boxMesh(0.64, 0.5, 0.58, armor, 1.08);
  const visor = boxMesh(0.52, 0.16, 0.1, "#0e1320", 1.1);
  visor.position.set(0, 0.03, 0.28);
  for (const sx of [-1, 1]) {
    const eye = glowMesh(new THREE.BoxGeometry(0.16, 0.07, 0.05), red);
    eye.position.set(sx * 0.13, 0.03, 0.34);
    head.add(eye);
    const pipe = cylMesh(0.09, 0.11, 0.72, metal, 1.09, 24);
    pipe.position.set(sx * 0.3, 0.36, -0.24);
    const pipeTip = cylMesh(0.12, 0.12, 0.12, hazard, 1.09, 24);
    pipeTip.position.set(sx * 0.3, 0.74, -0.24);
    head.add(pipe, pipeTip);
  }
  const jaw = boxMesh(0.48, 0.15, 0.18, hazard, 1.08);
  jaw.position.set(0, -0.2, 0.32);
  head.add(helm, visor, jaw);

  const armL = new THREE.Group();
  armL.position.set(-1.16, 2.2, 0);
  const upperL = boxMesh(0.44, 0.86, 0.52, armor, 1.07);
  upperL.position.y = -0.44;
  const foreL = boxMesh(0.52, 0.54, 0.64, metal, 1.07);
  foreL.position.y = -1.02;
  const fistL = boxMesh(0.62, 0.44, 0.68, armor, 1.07);
  fistL.position.y = -1.4;
  for (const ox of [-0.2, 0, 0.2]) {
    const claw = coneMesh(0.09, 0.42, metal, 1.1, 20);
    claw.position.set(ox, -1.78, 0.04);
    claw.rotation.x = Math.PI;
    armL.add(claw);
  }
  armL.add(upperL, foreL, fistL);

  const armR = new THREE.Group();
  armR.position.set(1.16, 2.2, 0);
  const upperR = boxMesh(0.44, 0.86, 0.52, armor, 1.07);
  upperR.position.y = -0.44;
  const handle = cylMesh(0.11, 0.11, 0.9, trim, 1.08, 24);
  handle.position.y = -1.0;
  const hammer = boxMesh(0.86, 0.58, 0.66, metal, 1.06);
  hammer.position.y = -1.46;
  const hammerBand = boxMesh(0.9, 0.16, 0.7, hazard, 1.07);
  hammerBand.position.y = -1.46;
  armR.add(upperR, handle, hammer, hammerBand);
  armR.rotation.x = -0.3;

  const engine = boxMesh(0.96, 0.74, 0.56, trim, 1.06);
  engine.position.set(0, 2.02, -0.72);
  for (const ox of [-0.28, 0.28]) {
    const smokestack = cylMesh(0.11, 0.13, 0.7, metal, 1.08, 24);
    smokestack.position.set(ox, 2.6, -0.76);
    body.add(smokestack);
  }
  body.add(legL, legR, torso, chest, core, belt, head, armL, armR, engine);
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
  const metal = "#a6b0bf";
  const dark = "#31364f";
  const base = cylMesh(0.42, 0.58, 0.26, dark, 1.07, 24);
  base.position.y = 0.13;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = boxMesh(0.16, 0.12, 0.5, metal, 1.08);
    leg.position.set(Math.sin(a) * 0.42, 0.08, Math.cos(a) * 0.42);
    leg.rotation.y = a;
    group.add(leg);
  }
  const post = cylMesh(0.14, 0.2, 0.6, color, 1.07, 24);
  post.position.y = 0.56;
  const head = new THREE.Group();
  head.position.y = 1.02;
  const shell = boxMesh(0.5, 0.36, 0.54, color, 1.07);
  const eye = glowMesh(new THREE.BoxGeometry(0.3, 0.08, 0.05), "#ffd166");
  eye.position.set(0, 0.05, 0.29);
  for (const ox of [-0.11, 0.11]) {
    const barrel = cylMesh(0.06, 0.06, 0.62, metal, 1.1, 24);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(ox, 0.0, 0.52);
    head.add(barrel);
  }
  const dish = cylMesh(0.18, 0.18, 0.05, dark, 1.1, 24);
  dish.position.y = 0.24;
  const glow = glowMesh(new THREE.SphereGeometry(0.09, 20, 14), "#ffd166");
  glow.position.y = 0.36;
  head.add(shell, eye, dish, glow);
  group.add(base, post, head);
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
  const color = kind === "weapon" ? RARITY[rarity].color : kind === "health" ? "#2fbf71" : "#3b9dff";

  const pedestal = cylMesh(0.62, 0.74, 0.12, "#e9c88f", 1.06, 28);
  pedestal.position.y = 0.06;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 16, 56), flat(color));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.15;
  group.add(pedestal, ring);

  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, 3.6, 40, 4, true), beamMat);
  beam.position.y = 1.9;
  group.add(beam);

  const spinner = new THREE.Group();
  spinner.position.y = 1.12;
  if (kind === "weapon" && weapon) {
    const gun = buildWeaponModel(weapon.archetype, weapon.rarity);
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
      // Geometries owned by model builders are unique; shared toon/inline materials are cached.
      const geo = mesh.geometry;
      if (!geo.userData?.shared) geo.dispose();
    }
  });
}
