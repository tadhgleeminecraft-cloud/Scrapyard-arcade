/**
 * The scrapyard arena: circular fighting plate, hazard rim, desert mesas,
 * scrap props, drifting clouds and the cel-shaded light rig.
 */
import * as THREE from "three";
import { ARENA_RADIUS } from "@/game/world";
import { INK_MAT, boxMesh, coneMesh, cylMesh, sphereMesh, toon } from "@/game/models";
import { INK, PAPER, SKY, TEAL } from "@/lib/palette";

export const FLOOR_RADIUS = ARENA_RADIUS + 1.3;
const RIM_RADIUS = ARENA_RADIUS + 1.25;
const RIM_SEGMENTS = 34;

export interface Arena {
  group: THREE.Group;
  update(dt: number): void;
  dispose(): void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function polygonStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outer: number, inner: number): void {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function makeFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rnd = mulberry32(11);
  const c = size / 2;
  const s = size / (FLOOR_RADIUS * 2);
  const R = (u: number) => u * s;

  // Sand-concrete base
  ctx.fillStyle = "#e5c085";
  ctx.fillRect(0, 0, size, size);

  // Blotches and wear
  for (let i = 0; i < 110; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 12 + rnd() * 52;
    ctx.fillStyle = rnd() < 0.5 ? "rgba(196, 138, 72, 0.14)" : "rgba(255, 236, 198, 0.18)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Plate seams
  ctx.strokeStyle = "rgba(27, 26, 46, 0.5)";
  ctx.lineWidth = 6;
  for (const rr of [7.0, 13.7]) {
    ctx.beginPath();
    ctx.arc(c, c, R(rr), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * R(7.3), c + Math.sin(a) * R(7.3));
    ctx.lineTo(c + Math.cos(a) * R(13.5), c + Math.sin(a) * R(13.5));
    ctx.stroke();
  }
  ctx.setLineDash([16, 14]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, R(17.1), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Scuffs and bolts
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 4 + rnd() * 14;
    const x = c + Math.cos(a) * R(r);
    const y = c + Math.sin(a) * R(r);
    const len = 14 + rnd() * 44;
    const ang = rnd() * Math.PI;
    ctx.strokeStyle = `rgba(27, 26, 46, ${0.16 + rnd() * 0.2})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.lineTo(x + Math.cos(ang + 0.5) * len * 0.7, y + Math.sin(ang + 0.5) * len * 0.7);
    ctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.2;
    const rr = i % 2 === 0 ? 7.0 : 13.7;
    ctx.fillStyle = "rgba(27, 26, 46, 0.55)";
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * R(rr), c + Math.sin(a) * R(rr), 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hazard rim (stripes between 19.9 and 21.4)
  const inner = R(19.9);
  const outer = R(21.45);
  const wedges = 44;
  for (let i = 0; i < wedges; i++) {
    const a0 = (i / wedges) * Math.PI * 2;
    const a1 = ((i + 1) / wedges) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c, c, outer, a0, a1);
    ctx.arc(c, c, inner, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? "#f5a524" : INK;
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  for (const rr of [19.9, 21.45]) {
    ctx.beginPath();
    ctx.arc(c, c, R(rr), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Center emblem
  ctx.beginPath();
  ctx.arc(c, c, R(4.5), 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c, c, R(4.15), 0, Math.PI * 2);
  ctx.fillStyle = "#f5a524";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c, c, R(3.55), 0, Math.PI * 2);
  ctx.fillStyle = TEAL;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 5;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(c, c, R(2.95), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  polygonStar(ctx, c, c, 5, R(2.25), R(0.98));
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.lineJoin = "round";
  ctx.stroke();

  // Stencilled wordmark under the emblem
  ctx.save();
  ctx.translate(c, c + R(11.4));
  ctx.font = "900 110px 'Bowlby One', 'Arial Black', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const text = "RUSTLINE";
  const w = ctx.measureText(text).width || 600;
  ctx.scale((R(15) * 2) / w, 1);
  ctx.fillStyle = "rgba(27, 26, 46, 0.5)";
  ctx.fillText(text, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeSandTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rnd = mulberry32(5);
  ctx.fillStyle = "#d8a466";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 14 + rnd() * 55;
    ctx.fillStyle = rnd() < 0.55 ? "rgba(176, 120, 66, 0.22)" : "rgba(244, 208, 152, 0.2)";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.45, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(150, 96, 52, 0.32)";
  for (let i = 0; i < 26; i++) {
    const y = rnd() * size;
    ctx.lineWidth = 2 + rnd() * 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.3, y - 14, size * 0.6, y + 16, size, y - 4);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTower(): THREE.Group {
  const g = new THREE.Group();
  const wood = "#7a4b2a";
  const dark = "#4b2f1c";
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = boxMesh(0.3, 6.4, 0.3, wood, 1.05);
      leg.position.set(sx * 0.95, 3.2, sz * 0.95);
      g.add(leg);
    }
  }
  for (const sz of [-1, 1]) {
    const brace = boxMesh(3.0, 0.18, 0.16, dark, 1.06);
    brace.position.set(0, 1.5, sz * 0.92);
    brace.rotation.z = 0.55;
    g.add(brace);
    const brace2 = brace.clone();
    brace2.position.y = 4.6;
    brace2.rotation.z = -0.55;
    g.add(brace2);
  }
  const deck = boxMesh(3.4, 0.28, 3.4, "#c96f3f", 1.05);
  deck.position.y = 6.45;
  const roof = coneMesh(2.7, 1.3, "#f2543d", 1.05, 4);
  roof.position.y = 7.6;
  roof.rotation.y = Math.PI / 4;
  const lamp = sphereMesh(0.26, "#ffd166", 1.1, 10, 8);
  lamp.position.set(0, 6.95, 1.45);
  const rail = boxMesh(3.4, 0.55, 0.16, wood, 1.06);
  rail.position.set(0, 6.85, 1.62);
  g.add(deck, roof, lamp, rail);
  return g;
}

function buildWreckCar(): THREE.Group {
  const g = new THREE.Group();
  const body = boxMesh(2.7, 0.72, 1.35, "#2f9e9a", 1.05);
  body.position.y = 0.72;
  const cabin = boxMesh(1.4, 0.62, 1.2, "#f3e6cc", 1.05);
  cabin.position.set(-0.15, 1.32, 0);
  const roofRack = boxMesh(1.2, 0.12, 1.0, "#c96f3f", 1.08);
  roofRack.position.set(-0.15, 1.7, 0);
  for (const sx of [-0.85, 0.85]) {
    for (const sz of [-0.7, 0.7]) {
      const wheel = cylMesh(0.36, 0.36, 0.24, "#2b2d42", 1.08, 12);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(sx, 0.36, sz);
      g.add(wheel);
    }
  }
  g.add(body, cabin, roofRack);
  g.rotation.z = 0.07;
  return g;
}

function buildBarrel(color: string): THREE.Group {
  const g = new THREE.Group();
  const drum = cylMesh(0.48, 0.48, 1.15, color, 1.07, 12);
  drum.position.y = 0.58;
  for (const y of [0.28, 0.9]) {
    const band = cylMesh(0.51, 0.51, 0.1, "#2b2d42", 1.06, 12);
    band.position.y = y;
    g.add(band);
  }
  g.add(drum);
  return g;
}

function buildCrate(size: number): THREE.Group {
  const g = new THREE.Group();
  const box = boxMesh(size, size, size, "#c08c52", 1.06);
  box.position.y = size / 2;
  const band = boxMesh(size + 0.06, size * 0.2, size + 0.06, "#7a4b2a", 1.06);
  band.position.y = size * 0.72;
  const band2 = band.clone();
  band2.position.y = size * 0.28;
  g.add(box, band, band2);
  return g;
}

export function buildArena(scene: THREE.Scene): Arena {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 62, 190);

  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];
  const clouds: { obj: THREE.Group; speed: number }[] = [];

  // ---- lights
  const hemi = new THREE.HemisphereLight("#eafaf6", "#c98d55", 0.95);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight("#fff4dc", 2.2);
  sunLight.position.set(19, 36, 15);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -28;
  sunLight.shadow.camera.right = 28;
  sunLight.shadow.camera.top = 28;
  sunLight.shadow.camera.bottom = -28;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 95;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // ---- ground
  const floorTex = makeFloorTexture();
  ownedTextures.push(floorTex);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(FLOOR_RADIUS, 72),
    new THREE.MeshToonMaterial({ map: floorTex }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const sandTex = makeSandTexture();
  ownedTextures.push(sandTex);
  const sand = new THREE.Mesh(
    new THREE.CircleGeometry(240, 40),
    new THREE.MeshBasicMaterial({ map: sandTex, color: "#e8bd83" }),
  );
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = -0.06;
  group.add(sand);

  // ---- hazard rim barrier
  const panelColors = ["#8d99ad", "#c96f3f", "#8d99ad", "#f5a524", "#c96f3f", "#66738a"];
  for (let i = 0; i < RIM_SEGMENTS; i++) {
    const a = (i / RIM_SEGMENTS) * Math.PI * 2;
    const panel = boxMesh(3.6, 1.05, 0.55, panelColors[i % panelColors.length], 1.06);
    panel.position.set(Math.sin(a) * RIM_RADIUS, 0.55, Math.cos(a) * RIM_RADIUS);
    panel.rotation.y = a;
    const band = boxMesh(3.64, 0.18, 0.62, "#2b2d42", false);
    band.position.y = -0.26;
    panel.add(band);
    group.add(panel);

    const sa = ((i + 0.5) / RIM_SEGMENTS) * Math.PI * 2;
    const post = cylMesh(0.2, 0.25, 1.55, "#39415a", 1.08, 8);
    post.position.set(Math.sin(sa) * (RIM_RADIUS + 0.04), 0.78, Math.cos(sa) * (RIM_RADIUS + 0.04));
    group.add(post);
    const cap = sphereMesh(0.26, "#f5a524", 1.1, 10, 8);
    cap.position.set(post.position.x, 1.62, post.position.z);
    group.add(cap);
  }

  // ---- desert mesas in the distance
  const mesas = [
    { a: Math.PI, d: 82, r: 14, h: 22, c: "#c47a4c", cap: "#dd9b62" },
    { a: Math.PI - 0.44, d: 68, r: 9, h: 14, c: "#d18f58", cap: "#e8af76" },
    { a: Math.PI + 0.52, d: 74, r: 11, h: 18, c: "#b96a45", cap: "#d69062" },
    { a: Math.PI - 0.98, d: 60, r: 7, h: 11, c: "#d9a468", cap: "#ecc089" },
    { a: Math.PI + 1.08, d: 62, r: 8, h: 13, c: "#c47a4c", cap: "#dd9b62" },
    { a: -Math.PI / 2, d: 72, r: 10, h: 16, c: "#b96a45", cap: "#d69062" },
    { a: Math.PI / 2, d: 74, r: 11, h: 19, c: "#d18f58", cap: "#e8af76" },
    { a: 0.62, d: 90, r: 12, h: 20, c: "#a9643f", cap: "#c98756" },
  ];
  for (const m of mesas) {
    const x = Math.sin(m.a) * m.d;
    const z = Math.cos(m.a) * m.d;
    const base = cylMesh(m.r * 0.82, m.r * 1.18, m.h, m.c, 1.035, 9);
    base.position.set(x, m.h / 2 - 0.2, z);
    base.rotation.y = m.a * 1.7;
    const cap = cylMesh(m.r * 0.66, m.r * 0.86, m.h * 0.2, m.cap, 1.05, 9);
    cap.position.set(x, m.h + m.h * 0.09 - 0.2, z);
    cap.rotation.y = base.rotation.y;
    group.add(base, cap);
  }
  // Rock spires
  const spireData = [
    { a: Math.PI - 0.2, d: 44, h: 9, r: 2.2, c: "#c98756" },
    { a: Math.PI + 0.78, d: 48, h: 11, r: 2.6, c: "#b96a45" },
    { a: Math.PI - 0.75, d: 40, h: 7, r: 1.8, c: "#d9a468" },
    { a: 2.3, d: 52, h: 12, r: 2.8, c: "#c47a4c" },
    { a: -2.4, d: 50, h: 10, r: 2.4, c: "#d18f58" },
  ];
  for (const sp of spireData) {
    const rock = coneMesh(sp.r, sp.h, sp.c, 1.06, 6);
    rock.position.set(Math.sin(sp.a) * sp.d, sp.h / 2 - 0.3, Math.cos(sp.a) * sp.d);
    rock.rotation.y = sp.a * 2.1;
    group.add(rock);
  }

  // ---- scrap props around the outside of the rim
  const propR = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];

  const wreck = buildWreckCar();
  {
    const [x, z] = propR(2.55, 29.2);
    wreck.position.set(x, 0, z);
    wreck.rotation.y = 2.1;
    group.add(wreck);
  }

  const barrelSpots: [number, number, string][] = [
    [propR(-2.2, 26.4)[0], propR(-2.2, 26.4)[1], "#f5a524"],
    [propR(-2.34, 27.1)[0], propR(-2.34, 27.1)[1], "#2fbf71"],
    [propR(-2.08, 27.2)[0], propR(-2.08, 27.2)[1], "#c96f3f"],
    [propR(2.98, 26.6)[0], propR(2.98, 26.6)[1], "#3b9dff"],
    [propR(3.12, 27.4)[0], propR(3.12, 27.4)[1], "#f5a524"],
    [propR(0.85, 25.8)[0], propR(0.85, 25.8)[1], "#c96f3f"],
  ];
  for (const [x, z, color] of barrelSpots) {
    const b = buildBarrel(color);
    b.position.set(x, 0, z);
    b.rotation.y = x * 1.3;
    group.add(b);
  }

  const crateA = buildCrate(1.25);
  {
    const [x, z] = propR(-1.12, 27);
    crateA.position.set(x, 0, z);
    crateA.rotation.y = 0.4;
    const crateB = buildCrate(0.9);
    crateB.position.set(x + 0.35, 1.25, z + 0.2);
    crateB.rotation.y = 0.9;
    const crateC = buildCrate(1.1);
    const [x2, z2] = propR(-1.0, 28.4);
    crateC.position.set(x2, 0, z2);
    crateC.rotation.y = -0.3;
    group.add(crateA, crateB, crateC);
  }

  // Tire stacks
  for (const [ang, rad] of [
    [0.95, 26.2],
    [-2.75, 25.9],
  ] as [number, number][]) {
    const [x, z] = propR(ang, rad);
    for (let i = 0; i < 3; i++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.22, 8, 16), toon("#2f3446"));
      tire.rotation.x = Math.PI / 2;
      tire.rotation.z = i * 0.6;
      tire.position.set(x + (i === 2 ? 0.25 : 0), 0.23 + i * 0.4, z + (i === 1 ? 0.12 : 0));
      tire.castShadow = true;
      tire.receiveShadow = true;
      const ink = new THREE.Mesh(tire.geometry, INK_MAT);
      ink.scale.setScalar(1.1);
      tire.add(ink);
      group.add(tire);
    }
  }

  // Watchtowers framing the yard
  const towerAngles = [Math.PI - 1.25, Math.PI + 1.25, 1.45];
  for (const a of towerAngles) {
    const t = buildTower();
    const [x, z] = propR(a, 29.5);
    t.position.set(x, 0, z);
    t.rotation.y = a + Math.PI;
    group.add(t);
  }

  // ---- sky dressing: sun + clouds
  const sun = new THREE.Mesh(new THREE.CircleGeometry(13, 40), new THREE.MeshBasicMaterial({ color: "#ffe27a", fog: false }));
  sun.position.set(-62, 58, -122);
  sun.lookAt(0, 4, 0);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(19.5, 40), new THREE.MeshBasicMaterial({ color: "#fbe9a6", fog: false }));
  halo.position.set(-68, 63, -133);
  halo.lookAt(0, 4, 0);
  group.add(halo, sun);

  const cloudDefs = [
    { x: -64, y: 34, z: -86, s: 1.2, sp: 0.9 },
    { x: 18, y: 44, z: -110, s: 1.6, sp: 0.55 },
    { x: 70, y: 30, z: -66, s: 1.0, sp: 1.1 },
    { x: -46, y: 26, z: 30, s: 0.9, sp: 0.8 },
    { x: 52, y: 40, z: 44, s: 1.3, sp: 0.7 },
    { x: -8, y: 48, z: -70, s: 0.8, sp: 1.25 },
  ];
  for (const def of cloudDefs) {
    const cg = new THREE.Group();
    const puffs: [number, number, number, number][] = [
      [0, 0, 0, 2.6],
      [2.6, -0.3, 0.4, 2.0],
      [-2.5, -0.4, -0.3, 1.9],
      [0.9, 0.7, -0.6, 1.8],
      [-1.0, 0.5, 0.5, 1.6],
    ];
    for (const [px, py, pz, r] of puffs) {
      const puff = sphereMesh(r, "#fdf8ea", 1.035, 10, 8);
      puff.castShadow = false;
      puff.receiveShadow = false;
      puff.position.set(px, py, pz);
      puff.scale.y = 0.72;
      cg.add(puff);
    }
    cg.position.set(def.x, def.y, def.z);
    cg.scale.setScalar(def.s);
    group.add(cg);
    clouds.push({ obj: cg, speed: def.sp });
  }

  scene.add(group);

  return {
    group,
    update(dt: number) {
      for (const c of clouds) {
        c.obj.position.x += c.speed * dt;
        if (c.obj.position.x > 130) c.obj.position.x = -130;
      }
    },
    dispose() {
      scene.remove(group);
      scene.remove(hemi);
      scene.remove(sunLight);
      scene.remove(sunLight.target);
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
      for (const tex of ownedTextures) tex.dispose();
      floor.material.dispose();
      sand.material.dispose();
      sun.material.dispose();
      halo.material.dispose();
    },
  };
}
