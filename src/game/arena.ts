/**
 * The scrapyard: a wide concrete plate inside a hazard rim, scattered cover,
 * outside scrap props, desert mesas and the sun + sky light rig.
 */
import * as THREE from "three";
import { ARENA_OBSTACLES, ARENA_RADIUS, ARENA_ZONES, type Obstacle } from "@/game/world";
import { boxMesh, coneMesh, cylMesh, pbr, sphereMesh } from "@/game/models";
import { INK, PAPER, TEAL } from "@/lib/palette";

export const FLOOR_RADIUS = ARENA_RADIUS + 1.3;
const RIM_RADIUS = ARENA_RADIUS + 1.25;
const RIM_SEGMENTS = 64;
const HAZE = "#e7dbc2";

export interface Arena {
  group: THREE.Group;
  update(dt: number, focusX?: number, focusZ?: number): void;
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

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * Equirectangular desert sky: cool zenith, pale horizon haze, warm sand bounce below.
 * Used as the backdrop and, through a PMREM pass, as the scene's reflection lighting.
 */
function makeSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#4d95bd");
  sky.addColorStop(0.3, "#7fbcd4");
  sky.addColorStop(0.44, "#b9d8dc");
  sky.addColorStop(0.5, HAZE);
  sky.addColorStop(0.56, "#dcc59b");
  sky.addColorStop(1, "#a97c50");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft high cloud bands so reflections have some break-up instead of a clean gradient.
  const rnd = mulberry32(77);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w;
    const y = h * (0.16 + rnd() * 0.24);
    const rx = 50 + rnd() * 140;
    const ry = 5 + rnd() * 12;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, "rgba(250,246,236,0.5)");
    g.addColorStop(1, "rgba(250,246,236,0)");
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Tileable grayscale noise used as a roughness map to break up flat surface sheen. */
function makeGritTexture(seed: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rnd = mulberry32(seed);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 148 + Math.floor(rnd() * 107);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 8 + rnd() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() < 0.5 ? "rgba(104,104,104,0.32)" : "rgba(236,236,236,0.26)");
    g.addColorStop(1, "rgba(150,150,150,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeFloorTexture(): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rnd = mulberry32(11);
  const c = size / 2;
  const A = ARENA_RADIUS;
  const s = size / (FLOOR_RADIUS * 2);
  const R = (u: number) => u * s;
  const X = (x: number) => c + x * s;
  const Z = (z: number) => c + z * s;

  // Sand-concrete base
  ctx.fillStyle = "#e5c085";
  ctx.fillRect(0, 0, size, size);

  // Wear blotches
  for (let i = 0; i < 300; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = R(0.5 + rnd() * 3);
    ctx.fillStyle = rnd() < 0.5 ? "rgba(196, 138, 72, 0.13)" : "rgba(255, 236, 198, 0.16)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Plate seam rings
  const seamRings = [0.14 * A, 0.44 * A, 0.71 * A, 0.965 * A];
  ctx.strokeStyle = "rgba(27, 26, 46, 0.42)";
  ctx.lineWidth = R(0.36);
  for (const rr of seamRings) {
    ctx.beginPath();
    ctx.arc(c, c, R(rr), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radial seams per ring band
  const bands: [number, number, number, number][] = [
    [0.145 * A, 0.435 * A, 20, 0.13],
    [0.445 * A, 0.705 * A, 30, 0.31],
    [0.715 * A, 0.96 * A, 40, 0.07],
  ];
  ctx.strokeStyle = "rgba(27, 26, 46, 0.36)";
  ctx.lineWidth = R(0.2);
  for (const [r0, r1, n, off] of bands) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + off;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * R(r0), c + Math.sin(a) * R(r0));
      ctx.lineTo(c + Math.cos(a) * R(r1), c + Math.sin(a) * R(r1));
      ctx.stroke();
    }
  }

  // Bolts along the seam rings
  ctx.fillStyle = "rgba(27, 26, 46, 0.55)";
  const boltCounts = [18, 30, 42, 54];
  for (let ri = 0; ri < seamRings.length; ri++) {
    const n = boltCounts[ri];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * R(seamRings[ri]), c + Math.sin(a) * R(seamRings[ri]), R(0.23), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dashed guide rings
  ctx.strokeStyle = "rgba(27, 26, 46, 0.35)";
  ctx.lineWidth = R(0.22);
  ctx.setLineDash([R(0.9), R(0.72)]);
  for (const rr of [0.26 * A, 0.53 * A, 0.8 * A]) {
    ctx.beginPath();
    ctx.arc(c, c, R(rr), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // District lanes, pads and stencilled labels
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const zone of ARENA_ZONES) {
    const phi = Math.atan2(zone.z, zone.x);
    const ux = Math.cos(phi);
    const uz = Math.sin(phi);
    const dist = Math.hypot(zone.x, zone.z);
    const from = 11;
    const to = Math.max(from + 2, dist - zone.r * 0.94);

    // Dashed amber lane out from the plaza
    ctx.strokeStyle = "rgba(245, 165, 36, 0.5)";
    ctx.lineWidth = R(0.38);
    ctx.setLineDash([R(1.2), R(0.95)]);
    ctx.beginPath();
    ctx.moveTo(X(ux * from), Z(uz * from));
    ctx.lineTo(X(ux * to), Z(uz * to));
    ctx.stroke();
    ctx.setLineDash([]);

    // Chevrons pointing toward the district
    ctx.strokeStyle = "rgba(245, 165, 36, 0.62)";
    ctx.lineWidth = R(0.4);
    for (let d = from + 1.5; d < to; d += 6.5) {
      const bx = ux * d;
      const bz = uz * d;
      const tx = bx + ux * 1.2;
      const tz = bz + uz * 1.2;
      const lx = bx - ux * 0.55 - uz * 1.15;
      const lz = bz - uz * 0.55 + ux * 1.15;
      const rx = bx - ux * 0.55 + uz * 1.15;
      const rz = bz - uz * 0.55 - ux * 1.15;
      ctx.beginPath();
      ctx.moveTo(X(lx), Z(lz));
      ctx.lineTo(X(tx), Z(tz));
      ctx.lineTo(X(rx), Z(rz));
      ctx.stroke();
    }

    // Painted district pad
    const px = X(zone.x);
    const py = Z(zone.z);
    const pr = R(zone.r);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(245, 165, 36, 0.1)";
    ctx.fill();
    ctx.strokeStyle = "rgba(27, 26, 46, 0.4)";
    ctx.lineWidth = R(0.34);
    ctx.setLineDash([R(1.6), R(1.05)]);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(27, 26, 46, 0.24)";
    ctx.lineWidth = R(0.2);
    ctx.setLineDash([R(0.8), R(0.7)]);
    ctx.beginPath();
    ctx.arc(px, py, pr * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Stencilled label, readable from the plaza looking out
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(phi + Math.PI / 2);
    ctx.font = `900 ${Math.round(R(2.5))}px 'Bowlby One', 'Arial Black', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const labelW = Math.max(ctx.measureText(zone.label).width, 1);
    ctx.scale(Math.min(1, (pr * 1.45) / labelW), 1);
    ctx.fillStyle = "rgba(27, 26, 46, 0.36)";
    ctx.fillText(zone.label, 0, 0);
    ctx.restore();
  }

  // Scuffs
  for (let i = 0; i < 110; i++) {
    const a = rnd() * Math.PI * 2;
    const r = (0.12 + rnd() * 0.8) * A;
    const x = c + Math.cos(a) * R(r);
    const y = c + Math.sin(a) * R(r);
    const len = R(0.9 + rnd() * 2.6);
    const ang = rnd() * Math.PI;
    ctx.strokeStyle = `rgba(27, 26, 46, ${0.12 + rnd() * 0.16})`;
    ctx.lineWidth = R(0.13 + rnd() * 0.08);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.lineTo(x + Math.cos(ang + 0.5) * len * 0.7, y + Math.sin(ang + 0.5) * len * 0.7);
    ctx.stroke();
  }

  // Center emblem
  const hub = 0.125 * A;
  ctx.beginPath();
  ctx.arc(c, c, R(hub), 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c, c, R(hub * 0.927), 0, Math.PI * 2);
  ctx.fillStyle = "#f5a524";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c, c, R(hub * 0.798), 0, Math.PI * 2);
  ctx.fillStyle = TEAL;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = R(0.42);
  ctx.stroke();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = R(0.26);
  ctx.setLineDash([R(0.9), R(0.72)]);
  ctx.beginPath();
  ctx.arc(c, c, R(hub * 0.663), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  polygonStar(ctx, c, c, 5, R(hub * 0.51), R(hub * 0.221));
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = R(0.46);
  ctx.lineJoin = "round";
  ctx.stroke();

  // Wordmark plate
  const plateZ = 0.3 * A;
  const plateW = R(0.59 * A);
  const plateH = R(0.145 * A);
  const plateX = c - plateW / 2;
  const plateY = Z(plateZ) - plateH / 2;
  roundRectPath(ctx, plateX, plateY, plateW, plateH, R(1.5));
  ctx.fillStyle = "rgba(251, 243, 226, 0.46)";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = R(0.52);
  ctx.lineJoin = "round";
  ctx.stroke();
  const inset = R(0.85);
  roundRectPath(ctx, plateX + inset, plateY + inset, plateW - inset * 2, plateH - inset * 2, R(1));
  ctx.strokeStyle = "#f5a524";
  ctx.lineWidth = R(0.31);
  ctx.setLineDash([R(1.4), R(1.0)]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(c, Z(plateZ));
  ctx.font = `900 ${Math.round(R(7.2))}px 'Bowlby One', 'Arial Black', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const wordmark = "RUSTLINE";
  const w = ctx.measureText(wordmark).width || 700;
  ctx.scale((plateW * 0.82) / w, 1);
  ctx.fillStyle = "rgba(27, 26, 46, 0.86)";
  ctx.fillText(wordmark, 0, 0);
  ctx.restore();

  // Outer rim ticks
  ctx.strokeStyle = "rgba(27, 26, 46, 0.45)";
  ctx.lineWidth = R(0.24);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + 0.17;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * R(A - 2.6), c + Math.sin(a) * R(A - 2.6));
    ctx.lineTo(c + Math.cos(a) * R(A - 0.9), c + Math.sin(a) * R(A - 0.9));
    ctx.stroke();
  }

  // Hazard band around the rim (A - 0.5 to A + 1.1)
  const inner = R(A - 0.5);
  const outer = R(A + 1.1);
  const wedges = 96;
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
  ctx.lineWidth = R(0.46);
  for (const rr of [A - 0.5, A + 1.1]) {
    ctx.beginPath();
    ctx.arc(c, c, R(rr), 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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

  // Draw each motif at its wrapped copies so the texture tiles seamlessly.
  const wrap = (x: number, y: number, r: number, paint: (px: number, py: number) => void): void => {
    for (let dx = -size; dx <= size; dx += size) {
      for (let dy = -size; dy <= size; dy += size) {
        const px = x + dx;
        const py = y + dy;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        paint(px, py);
      }
    }
  };

  for (let i = 0; i < 70; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 14 + rnd() * 55;
    const rot = rnd() * Math.PI;
    const dark = rnd() < 0.55;
    ctx.fillStyle = dark ? "rgba(176, 120, 66, 0.22)" : "rgba(244, 208, 152, 0.2)";
    wrap(x, y, r, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.45, rot, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.strokeStyle = "rgba(150, 96, 52, 0.32)";
  for (let i = 0; i < 26; i++) {
    const y = rnd() * size;
    const bend = 10 + rnd() * 8;
    ctx.lineWidth = 2 + rnd() * 3;
    for (const dy of [-size, 0, size]) {
      const py = y + dy;
      if (py < -24 || py > size + 24) continue;
      ctx.beginPath();
      ctx.moveTo(-4, py);
      ctx.bezierCurveTo(size * 0.3, py - bend, size * 0.6, py + bend, size + 4, py);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

// ------------------------------------------------------------------- props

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
    const brace2 = brace.clone();
    brace2.position.y = 4.6;
    brace2.rotation.z = -0.55;
    g.add(brace, brace2);
  }
  const deck = boxMesh(3.4, 0.28, 3.4, "#c96f3f", 1.05);
  deck.position.y = 6.45;
  const roof = coneMesh(2.7, 1.3, "#f2543d", 1.05, 4);
  roof.position.y = 7.6;
  roof.rotation.y = Math.PI / 4;
  const lamp = sphereMesh(0.26, "#ffd166", 1.1, 20, 14);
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
      const wheel = cylMesh(0.36, 0.36, 0.24, "#2b2d42", 1.08, 28);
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
  const drum = cylMesh(0.48, 0.48, 1.15, color, 1.07, 28);
  drum.position.y = 0.58;
  for (const y of [0.28, 0.9]) {
    const band = cylMesh(0.51, 0.51, 0.1, "#2b2d42", 1.06, 28);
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

function buildTireStack(seed: number): THREE.Group {
  const g = new THREE.Group();
  const rnd = mulberry32(seed);
  for (let i = 0; i < 3; i++) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.22, 16, 40), pbr("#2f3446"));
    tire.castShadow = true;
    tire.receiveShadow = true;
    tire.rotation.x = Math.PI / 2;
    tire.rotation.z = i * 0.6 + rnd();
    tire.position.set(i === 2 ? 0.25 : 0, 0.23 + i * 0.4, i === 1 ? 0.12 : 0);
    g.add(tire);
  }
  return g;
}

function buildCargoCluster(seed: number): THREE.Group {
  const g = new THREE.Group();
  const rnd = mulberry32(seed);
  const colors = ["#f5a524", "#2fbf71", "#c96f3f", "#3b9dff"];

  const crateA = buildCrate(1.3);
  crateA.rotation.y = rnd() * 0.6;
  const crateB = buildCrate(0.95);
  crateB.position.set(1.1, 0, 0.35);
  crateB.rotation.y = 0.6 + rnd() * 0.5;
  const crateC = buildCrate(1.05);
  crateC.position.set(0.12, 1.3, 0.06);
  crateC.rotation.y = 0.3 + rnd() * 0.4;

  const barrelA = buildBarrel(colors[Math.floor(rnd() * colors.length)]);
  barrelA.position.set(-0.95, 0, 0.7);
  const barrelB = buildBarrel(colors[Math.floor(rnd() * colors.length)]);
  barrelB.position.set(0.75, 0, -0.85);

  g.add(crateA, crateB, crateC, barrelA, barrelB);
  return g;
}

// ------------------------------------------------------------------- cover

function buildContainer(color: string): THREE.Group {
  const g = new THREE.Group();
  const dark = "#2b2d42";
  const trim = "#39415a";

  const body = boxMesh(3.9, 1.8, 1.76, color, 1.04);
  body.position.y = 0.98;
  g.add(body);

  for (const sz of [-0.62, 0.62]) {
    const skid = boxMesh(3.6, 0.16, 0.3, dark, 1.05);
    skid.position.set(0, 0.08, sz);
    g.add(skid);
  }
  for (const sx of [-1.85, 1.85]) {
    for (const sz of [-0.78, 0.78]) {
      const post = boxMesh(0.2, 1.84, 0.2, trim, 1.05);
      post.position.set(sx, 0.98, sz);
      g.add(post);
    }
  }
  const roof = boxMesh(3.96, 0.14, 1.82, trim, 1.05);
  roof.position.y = 1.9;
  g.add(roof);

  for (const sx of [-0.55, 0.55]) {
    const bar = boxMesh(0.12, 1.5, 0.1, dark, 1.06);
    bar.position.set(sx, 0.98, 0.92);
    g.add(bar);
  }
  const plate = boxMesh(1.0, 0.34, 0.08, "#f5a524", 1.06);
  plate.position.set(0, 1.5, 0.94);
  g.add(plate);

  return g;
}

function buildBarricade(): THREE.Group {
  const g = new THREE.Group();

  const board = boxMesh(2.5, 0.88, 0.16, "#f5a524", 1.06);
  board.position.y = 0.86;
  for (const sx of [-0.72, 0, 0.72]) {
    const stripe = boxMesh(0.36, 0.6, 0.05, INK, false);
    stripe.position.set(sx, 0, 0.09);
    stripe.rotation.z = 0.6;
    board.add(stripe);
  }
  g.add(board);

  const rail = boxMesh(2.6, 0.16, 0.24, "#39415a", 1.06);
  rail.position.y = 1.42;
  g.add(rail);
  for (const sx of [-1.0, 1.0]) {
    const lamp = sphereMesh(0.13, "#ffd166", 1.12, 20, 14);
    lamp.position.set(sx, 1.62, 0);
    g.add(lamp);
  }
  for (const sx of [-0.92, 0.92]) {
    const leg = boxMesh(0.18, 1.0, 0.18, "#7a4b2a", 1.06);
    leg.position.set(sx, 0.5, 0);
    g.add(leg);
    const foot = boxMesh(0.34, 0.14, 0.72, "#4b2f1c", 1.06);
    foot.position.set(sx, 0.07, 0);
    g.add(foot);
  }
  return g;
}

function buildRockPile(radius: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const rnd = mulberry32(seed);
  const tones = ["#c98756", "#b96a45", "#d9a468", "#c47a4c"];

  const makeRock = (r: number, squash: number): THREE.Mesh => {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 1),
      pbr(tones[Math.floor(rnd() * tones.length)]),
    );
    rock.castShadow = true;
    rock.receiveShadow = true;
    rock.scale.set(1, squash, 1);
    return rock;
  };

  const mainR = radius * (0.62 + rnd() * 0.02);
  const main = makeRock(mainR, 0.86);
  main.scale.x = 1.1;
  main.position.set((rnd() - 0.5) * radius * 0.12, mainR * 0.66, (rnd() - 0.5) * radius * 0.12);
  main.rotation.set(rnd() * 1.1, rnd() * Math.PI * 2, rnd() * 1.1);
  g.add(main);

  for (let i = 0; i < 3; i++) {
    const r = radius * (0.26 + rnd() * 0.06);
    const ang = (i / 3) * Math.PI * 2 + rnd() * 1.1;
    const dist = Math.max(0, radius - r * 1.06 - 0.02);
    const rock = makeRock(r, 0.8);
    rock.position.set(Math.cos(ang) * dist, r * 0.5, Math.sin(ang) * dist);
    rock.rotation.set(rnd() * 1.3, rnd() * Math.PI * 2, rnd() * 1.3);
    g.add(rock);
  }
  return g;
}

// ------------------------------------------------------------------- arena

export function buildArena(scene: THREE.Scene): Arena {
  const skyTex = makeSkyTexture();
  scene.background = skyTex;
  scene.fog = new THREE.Fog(HAZE, ARENA_RADIUS + 55, ARENA_RADIUS + 290);

  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [skyTex];
  const ownedMaterials: THREE.Material[] = [];
  const clouds: { obj: THREE.Group; speed: number }[] = [];

  // ---- lights
  const hemi = new THREE.HemisphereLight("#dbe9ef", "#b07a4a", 0.55);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight("#fff0d2", 2.6);
  const sunOffset = new THREE.Vector3(-52, 50, -85);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -42;
  sunLight.shadow.camera.right = 42;
  sunLight.shadow.camera.top = 42;
  sunLight.shadow.camera.bottom = -42;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 230;
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // ---- ground
  const floorTex = makeFloorTexture();
  ownedTextures.push(floorTex);
  const floorGrit = makeGritTexture(19);
  floorGrit.repeat.set(6, 6);
  floorGrit.anisotropy = 8;
  ownedTextures.push(floorGrit);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.94,
    roughnessMap: floorGrit,
    metalness: 0.02,
  });
  ownedMaterials.push(floorMat);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_RADIUS, 128), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const sandTex = makeSandTexture();
  ownedTextures.push(sandTex);
  const sandGrit = makeGritTexture(53);
  sandGrit.repeat.set(22, 22);
  ownedTextures.push(sandGrit);
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    roughness: 1,
    roughnessMap: sandGrit,
    metalness: 0,
  });
  ownedMaterials.push(sandMat);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(440, 96), sandMat);
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = -0.06;
  group.add(sand);

  // ---- hazard rim barrier
  const panelColors = ["#8d99ad", "#c96f3f", "#8d99ad", "#f5a524", "#c96f3f", "#66738a"];
  const flagColors = ["#f2543d", "#f5a524", "#14b8a6"];
  const panelW = (2 * Math.PI * RIM_RADIUS) / RIM_SEGMENTS + 0.09;
  let flagIndex = 0;
  for (let i = 0; i < RIM_SEGMENTS; i++) {
    const a = (i / RIM_SEGMENTS) * Math.PI * 2;
    const panel = boxMesh(panelW, 1.15, 0.6, panelColors[i % panelColors.length], 1.06);
    panel.position.set(Math.sin(a) * RIM_RADIUS, 0.6, Math.cos(a) * RIM_RADIUS);
    panel.rotation.y = a;
    const band = boxMesh(panelW + 0.04, 0.2, 0.66, "#2b2d42", false);
    band.position.y = -0.2;
    panel.add(band);
    group.add(panel);

    const sa = ((i + 0.5) / RIM_SEGMENTS) * Math.PI * 2;
    const px = Math.sin(sa) * (RIM_RADIUS + 0.04);
    const pz = Math.cos(sa) * (RIM_RADIUS + 0.04);
    const post = cylMesh(0.2, 0.25, 1.55, "#39415a", 1.08, 24);
    post.position.set(px, 0.78, pz);
    group.add(post);
    const cap = sphereMesh(0.26, "#f5a524", 1.1, 20, 14);
    cap.position.set(px, 1.62, pz);
    group.add(cap);

    if ((i + 1) % 8 === 0) {
      const pole = cylMesh(0.06, 0.06, 2.6, "#39415a", 1.1, 18);
      pole.position.set(px, 3.0, pz);
      group.add(pole);
      const tx = Math.cos(sa);
      const tz = -Math.sin(sa);
      const flag = boxMesh(1.1, 0.62, 0.08, flagColors[flagIndex % flagColors.length], 1.06);
      flagIndex += 1;
      flag.position.set(px + tx * 0.62, 3.95, pz + tz * 0.62);
      flag.rotation.y = sa;
      group.add(flag);
    }
  }

  // ---- cover scattered across the yard
  const containerColors = ["#c96f3f", "#2a9d8f", "#3b82c4"];
  let containerIndex = 0;
  let rockIndex = 0;

  const buildCover = (o: Obstacle): THREE.Group => {
    switch (o.kind) {
      case "container": {
        const obj = buildContainer(containerColors[containerIndex % containerColors.length]);
        containerIndex += 1;
        return obj;
      }
      case "wreck": {
        const obj = buildWreckCar();
        obj.scale.setScalar(1.1);
        return obj;
      }
      case "barricade":
        return buildBarricade();
      default: {
        rockIndex += 1;
        return buildRockPile(o.radius, 31 + rockIndex * 17);
      }
    }
  };

  for (const o of ARENA_OBSTACLES) {
    const cover = buildCover(o);
    cover.position.set(o.x, 0, o.z);
    cover.rotation.y = o.rot;
    group.add(cover);
  }

  // ---- scrap yard outside the wall
  const outside = new THREE.Group();
  group.add(outside);

  const placeOutside = (obj: THREE.Group, angle: number, dist: number, rot: number, scale = 1): void => {
    obj.position.set(Math.sin(angle) * dist, 0, Math.cos(angle) * dist);
    obj.rotation.y = rot;
    obj.scale.setScalar(scale);
    outside.add(obj);
  };

  // Watchtowers framing the yard
  for (const a of [0.7, 2.35, 3.85, 5.5]) {
    placeOutside(buildTower(), a, ARENA_RADIUS + 10, a + Math.PI, 1.45);
  }

  // Wrecked cars
  const wreckAngles = [1.45, 2.95, 4.45];
  const wreckDists = [ARENA_RADIUS + 7.4, ARENA_RADIUS + 8.6, ARENA_RADIUS + 7.2];
  for (let i = 0; i < wreckAngles.length; i++) {
    placeOutside(buildWreckCar(), wreckAngles[i], wreckDists[i], wreckAngles[i] * 1.7 + 0.3, 1.32);
  }

  // Cargo clusters
  const cargoSpots: [number, number][] = [
    [0.25, ARENA_RADIUS + 6.2],
    [1.95, ARENA_RADIUS + 6.6],
    [4.95, ARENA_RADIUS + 6.0],
    [5.95, ARENA_RADIUS + 6.4],
  ];
  for (let i = 0; i < cargoSpots.length; i++) {
    const [a, d] = cargoSpots[i];
    placeOutside(buildCargoCluster(101 + i * 23), a, d, a * 1.3 + 0.5, 1.15);
  }

  // Tire stacks
  const tireAngles = [2.65, 3.4, 5.25];
  for (let i = 0; i < tireAngles.length; i++) {
    placeOutside(buildTireStack(70 + i * 11), tireAngles[i], ARENA_RADIUS + 5.6 + (i % 2) * 0.6, tireAngles[i], 1.15);
  }

  // Rock piles further out in the sand
  const farRocks: [number, number, number][] = [
    [0.55, ARENA_RADIUS + 18, 4.6],
    [2.0, ARENA_RADIUS + 22, 5.4],
    [3.1, ARENA_RADIUS + 17, 4.2],
    [4.6, ARENA_RADIUS + 20, 5.0],
    [5.7, ARENA_RADIUS + 24, 5.6],
  ];
  for (let i = 0; i < farRocks.length; i++) {
    const [a, d, r] = farRocks[i];
    placeOutside(buildRockPile(r, 211 + i * 31), a, d, a * 2.3);
  }

  // Rock spires
  const spireData = [
    { a: 0.9, d: ARENA_RADIUS + 30, h: 12, r: 3.0, c: "#c98756" },
    { a: 1.85, d: ARENA_RADIUS + 36, h: 15, r: 3.6, c: "#b96a45" },
    { a: 2.7, d: ARENA_RADIUS + 28, h: 10, r: 2.6, c: "#d9a468" },
    { a: 3.6, d: ARENA_RADIUS + 42, h: 16, r: 3.8, c: "#c47a4c" },
    { a: 4.6, d: ARENA_RADIUS + 32, h: 11, r: 2.8, c: "#d18f58" },
    { a: 5.5, d: ARENA_RADIUS + 46, h: 14, r: 3.4, c: "#a9643f" },
  ];
  for (const sp of spireData) {
    const rock = coneMesh(sp.r, sp.h, sp.c, 1.06, 20);
    rock.position.set(Math.sin(sp.a) * sp.d, sp.h / 2 - 0.3, Math.cos(sp.a) * sp.d);
    rock.rotation.y = sp.a * 2.1;
    group.add(rock);
  }

  // Desert mesas on the horizon
  const mesaTones = [
    { c: "#c47a4c", cap: "#dd9b62" },
    { c: "#b96a45", cap: "#d69062" },
    { c: "#d18f58", cap: "#e8af76" },
    { c: "#a9643f", cap: "#c98756" },
  ];
  const mesaData = [
    { a: 0.55, d: ARENA_RADIUS + 134, r: 26, h: 42 },
    { a: 1.35, d: ARENA_RADIUS + 110, r: 18, h: 31 },
    { a: 2.1, d: ARENA_RADIUS + 98, r: 15, h: 26 },
    { a: 2.75, d: ARENA_RADIUS + 122, r: 22, h: 37 },
    { a: 3.5, d: ARENA_RADIUS + 106, r: 19, h: 34 },
    { a: 4.2, d: ARENA_RADIUS + 114, r: 20, h: 30 },
    { a: 4.95, d: ARENA_RADIUS + 100, r: 16, h: 28 },
    { a: 5.75, d: ARENA_RADIUS + 128, r: 24, h: 40 },
  ];
  for (let i = 0; i < mesaData.length; i++) {
    const m = mesaData[i];
    const tone = mesaTones[i % mesaTones.length];
    const x = Math.sin(m.a) * m.d;
    const z = Math.cos(m.a) * m.d;
    const base = cylMesh(m.r * 0.82, m.r * 1.18, m.h, tone.c, 1.035, 28);
    base.position.set(x, m.h / 2 - 0.2, z);
    base.rotation.y = m.a * 1.7;
    const cap = cylMesh(m.r * 0.66, m.r * 0.86, m.h * 0.2, tone.cap, 1.05, 28);
    cap.position.set(x, m.h + m.h * 0.09 - 0.2, z);
    cap.rotation.y = base.rotation.y;
    group.add(base, cap);
  }

  // ---- sky dressing: sun + clouds
  const sunMat = new THREE.MeshBasicMaterial({ color: "#ffe27a", fog: false, toneMapped: false });
  ownedMaterials.push(sunMat);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(34, 64), sunMat);
  sun.position.set(-168, 164, -276);
  sun.lookAt(0, 4, 0);
  const haloMat = new THREE.MeshBasicMaterial({ color: "#fbe9a6", fog: false, toneMapped: false });
  ownedMaterials.push(haloMat);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(49, 64), haloMat);
  halo.position.set(-186, 177, -299);
  halo.lookAt(0, 4, 0);
  group.add(halo, sun);

  const cloudDefs = [
    { x: -255, y: 58, z: -225, s: 2.8, sp: 1.1 },
    { x: -90, y: 72, z: -255, s: 3.4, sp: 0.7 },
    { x: 60, y: 55, z: -210, s: 2.4, sp: 1.4 },
    { x: 195, y: 66, z: -180, s: 2.9, sp: 0.9 },
    { x: -210, y: 52, z: 30, s: 2.5, sp: 1.2 },
    { x: 225, y: 60, z: 60, s: 3.0, sp: 0.8 },
  ];
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 2.6],
    [2.6, -0.3, 0.4, 2.0],
    [-2.5, -0.4, -0.3, 1.9],
    [0.9, 0.7, -0.6, 1.8],
  ];
  for (const def of cloudDefs) {
    const cg = new THREE.Group();
    for (const [px, py, pz, r] of puffs) {
      const puff = sphereMesh(r, "#fdf8ea", 1.035, 20, 14);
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
    update(dt: number, focusX = 0, focusZ = 0) {
      for (const c of clouds) {
        c.obj.position.x += c.speed * dt;
        if (c.obj.position.x > 380) c.obj.position.x = -380;
      }
      // Keep the shadow frustum centred on the hero as they roam the yard.
      sunLight.position.set(focusX + sunOffset.x, sunOffset.y, focusZ + sunOffset.z);
      sunLight.target.position.set(focusX, 0, focusZ);
      sunLight.target.updateMatrixWorld();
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
      for (const mat of ownedMaterials) mat.dispose();
    },
  };
}
