import type { Level, Pylon } from "@/lib/levels";
import { CUBE_SIZE } from "./engine";

type Vec3 = { x: number; y: number; z: number };

interface Face {
  pts: Vec3[];
  depth: number;
  fill: string;
  edge: string;
  alpha: number;
  glow: boolean;
}

interface Cam {
  pos: Vec3;
  f: Vec3;
  r: Vec3;
  u: Vec3;
  focal: number;
  cx: number;
  cy: number;
}

export interface SceneOptions {
  level: Level;
  z: number;
  y: number;
  vy: number;
  deathAge: number;
  time: number;
  practice: boolean;
  checkpointZ: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const norm = (a: Vec3): Vec3 => {
  const len = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / len, y: a.y / len, z: a.z / len };
};

const hsl = (h: number, s: number, l: number, a = 1) =>
  `hsla(${((h % 360) + 360) % 360}, ${s}%, ${l}%, ${a})`;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function makeCamera(pos: Vec3, target: Vec3, w: number, h: number): Cam {
  const f = norm(sub(target, pos));
  const r = norm(cross({ x: 0, y: 1, z: 0 }, f));
  const u = cross(f, r);
  const fov = w / h < 1 ? 68 : 56;
  const focal = h / 2 / Math.tan((fov * Math.PI) / 180 / 2);
  return { pos, f, r, u, focal, cx: w / 2, cy: h / 2 };
}

function project(cam: Cam, p: Vec3) {
  const d = sub(p, cam.pos);
  const cz = dot(d, cam.f);
  if (cz < 0.2) return null;
  return {
    x: cam.cx + (dot(d, cam.r) / cz) * cam.focal,
    y: cam.cy - (dot(d, cam.u) / cz) * cam.focal,
    z: cz,
  };
}

const LIGHT = norm({ x: -0.25, y: 0.92, z: 0.3 });

function shadeOf(n: Vec3): number {
  return 0.5 + 0.5 * Math.max(0, dot(n, LIGHT));
}

function addFace(
  out: Face[],
  pts: Vec3[],
  center: Vec3,
  cam: Cam,
  hue: number,
  edgeHue: number,
  maxDist: number,
) {
  const [p0, p1, p2] = pts;
  let n = norm(cross(sub(p1, p0), sub(p2, p0)));
  const centroid: Vec3 = {
    x: (pts[0].x + pts[1].x + pts[2].x + (pts[3]?.x ?? pts[2].x)) / (pts[3] ? 4 : 3),
    y: (pts[0].y + pts[1].y + pts[2].y + (pts[3]?.y ?? pts[2].y)) / (pts[3] ? 4 : 3),
    z: (pts[0].z + pts[1].z + pts[2].z + (pts[3]?.z ?? pts[2].z)) / (pts[3] ? 4 : 3),
  };
  if (dot(n, sub(centroid, center)) < 0) n = { x: -n.x, y: -n.y, z: -n.z };
  const toCam = sub(cam.pos, centroid);
  if (dot(n, toCam) <= 0) return;

  const depth = Math.hypot(toCam.x, toCam.y, toCam.z);
  if (depth > maxDist) return;

  const shade = shadeOf(n);
  const fade = clamp(1.15 - depth / maxDist, 0.18, 1);

  out.push({
    pts,
    depth,
    fill: hsl(hue, 72 + shade * 22, 8 + shade * 26, 0.9 * fade),
    edge: hsl(edgeHue, 100, 62 + shade * 16, 0.95 * fade),
    alpha: fade,
    glow: depth < 62,
  });
}

function boxPoints(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): Vec3[] {
  return [
    { x: cx - hx, y: cy - hy, z: cz - hz },
    { x: cx + hx, y: cy - hy, z: cz - hz },
    { x: cx + hx, y: cy + hy, z: cz - hz },
    { x: cx - hx, y: cy + hy, z: cz - hz },
    { x: cx - hx, y: cy - hy, z: cz + hz },
    { x: cx + hx, y: cy - hy, z: cz + hz },
    { x: cx + hx, y: cy + hy, z: cz + hz },
    { x: cx - hx, y: cy + hy, z: cz + hz },
  ];
}

const BOX_FACES = [
  [4, 5, 6, 7],
  [1, 0, 3, 2],
  [5, 1, 2, 6],
  [0, 4, 7, 3],
  [7, 6, 2, 3],
  [0, 1, 5, 4],
];

function addBox(
  out: Face[],
  cam: Cam,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  hue: number,
  edgeHue: number,
  maxDist: number,
) {
  const v = boxPoints(cx, cy, cz, hx, hy, hz);
  const center = { x: cx, y: cy, z: cz };
  for (const idx of BOX_FACES) {
    addFace(out, [v[idx[0]], v[idx[1]], v[idx[2]], v[idx[3]]], center, cam, hue, edgeHue, maxDist);
  }
}

function tracePath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

export function drawScene(ctx: CanvasRenderingContext2D, w: number, h: number, o: SceneOptions) {
  const L = o.level;
  const hue = L.hue;
  const spikeHue = (hue + 152) % 360;
  const flyerHue = (hue + 58) % 360;

  ctx.clearRect(0, 0, w, h);

  const camPos: Vec3 = { x: 0, y: 2.9, z: o.z - 7.6 };
  const target: Vec3 = { x: 0, y: 0.2 + Math.min(Math.max(o.y, 0), 2.1) * 0.06, z: o.z + 13 };
  const cam = makeCamera(camPos, target, w, h);

  const horizonPoint = project(cam, { x: 0, y: 0, z: camPos.z + 4000 });
  const horizonY = horizonPoint ? horizonPoint.y : h * 0.42;

  // ---------- sky ----------
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, hsl(hue, 62, 4));
  sky.addColorStop(0.55, hsl(hue + 14, 64, 9));
  sky.addColorStop(0.85, hsl(hue + 290, 68, 15));
  sky.addColorStop(1, hsl(hue + 312, 78, 22));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Math.max(horizonY, 0) + 1);

  // ---------- stars ----------
  const starCount = 90;
  for (let i = 0; i < starCount; i += 1) {
    const sx = ((i * 9301 + 49297) % 233280) / 233280;
    const sy = ((i * 4523 + 13007) % 233280) / 233280;
    const px = sx * w;
    const py = sy * horizonY * 0.92;
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(o.time * 1.7 + i));
    const size = i % 11 === 0 ? 2 : 1.2;
    ctx.fillStyle = `rgba(220, 235, 255, ${0.12 + twinkle * 0.5})`;
    ctx.fillRect(px, py, size, size);
  }

  // ---------- sun ----------
  const sunR = Math.max(120, Math.min(w * 0.34, h * 0.44));
  const sunX = w / 2;
  const sunY = horizonY - sunR * 0.34;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.1, sunX, sunY, sunR * 2.1);
  sunGlow.addColorStop(0, hsl(spikeHue, 100, 72, 0.55));
  sunGlow.addColorStop(0.35, hsl(spikeHue, 100, 60, 0.22));
  sunGlow.addColorStop(1, hsl(spikeHue, 100, 50, 0));
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, horizonY + 2);

  const sunBody = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunBody.addColorStop(0, hsl(flyerHue, 100, 76, 0.95));
  sunBody.addColorStop(0.55, hsl(spikeHue, 100, 64, 0.9));
  sunBody.addColorStop(1, hsl(hue + 300, 100, 52, 0.85));
  ctx.fillStyle = sunBody;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 6; i += 1) {
    const bandH = 3 + i * 2.4;
    const by = sunY + sunR * 0.12 + i * sunR * 0.16;
    ctx.fillStyle = hsl(hue, 70, 5, 0.85);
    ctx.fillRect(sunX - sunR, by, sunR * 2, bandH);
  }
  ctx.restore();

  // ---------- floor ----------
  const floor = ctx.createLinearGradient(0, horizonY, 0, h);
  floor.addColorStop(0, hsl(hue + 280, 60, 10, 0.55));
  floor.addColorStop(0.25, hsl(hue, 55, 5, 0.92));
  floor.addColorStop(1, hsl(hue, 62, 3));
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  const horizonGlow = ctx.createLinearGradient(0, horizonY - 6, 0, horizonY + 40);
  horizonGlow.addColorStop(0, hsl(spikeHue, 100, 62, 0.5));
  horizonGlow.addColorStop(1, hsl(spikeHue, 100, 50, 0));
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, horizonY - 6, w, 46);

  // ---------- grid ----------
  const gridRange = 30;
  const farGrid = 170;
  ctx.lineCap = "round";

  for (let gx = -gridRange; gx <= gridRange; gx += 3) {
    const near = project(cam, { x: gx, y: 0, z: camPos.z + 1.2 });
    const far = project(cam, { x: gx, y: 0, z: camPos.z + farGrid });
    if (!near || !far) continue;
    const centerBoost = 1 - Math.min(1, Math.abs(gx) / gridRange);
    const alpha = gx === 0 ? 0.5 : 0.1 + centerBoost * 0.22;
    ctx.strokeStyle = hsl(gx === 0 ? spikeHue : hue, 100, 62, alpha);
    ctx.lineWidth = gx === 0 ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(near.x, near.y);
    ctx.lineTo(far.x, far.y);
    ctx.stroke();
  }

  const gridStep = 3;
  const firstCross = Math.ceil((camPos.z + 2) / gridStep) * gridStep;
  for (let gz = firstCross; gz < camPos.z + farGrid; gz += gridStep) {
    const left = project(cam, { x: -gridRange, y: 0, z: gz });
    const right = project(cam, { x: gridRange, y: 0, z: gz });
    if (!left || !right) continue;
    const dist = gz - camPos.z;
    const alpha = clamp(1 - dist / farGrid, 0.03, 0.7) * 0.55;
    ctx.strokeStyle = hsl(hue, 100, 64, alpha);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
  }

  // ---------- geometry ----------
  const faces: Face[] = [];
  const zMin = camPos.z - 3;
  const zMax = camPos.z + 120;

  const drawPylon = (p: Pylon) => {
    if (p.z < zMin || p.z > zMax) return;
    addBox(faces, cam, p.x, p.h / 2, p.z, 0.55, p.h / 2, 0.55, hue + 20, hue + 30, 135);
  };
  L.pylons.forEach(drawPylon);

  if (o.practice) {
    for (const cp of L.checkpoints) {
      if (cp < zMin || cp > zMax || cp === 0) continue;
      addBox(faces, cam, -1.35, 1.1, cp, 0.08, 1.1, 0.08, 150, 150, 120);
      addBox(faces, cam, 1.35, 1.1, cp, 0.08, 1.1, 0.08, 150, 150, 120);
      addBox(faces, cam, 0, 2.3, cp, 1.6, 0.09, 0.09, 150, 150, 120);
    }
  }

  for (const ob of L.obstacles) {
    if (ob.bounds.maxZ < zMin || ob.bounds.minZ > zMax) continue;
    const isSpike = ob.kind === "spike" || ob.kind === "double";
    const bodyHue = isSpike ? spikeHue : ob.kind === "flyer" ? flyerHue : hue;
    const edgeHue = isSpike ? spikeHue : ob.kind === "flyer" ? flyerHue : hue + 24;

    for (const part of ob.parts) {
      if (part.type === "box") {
        addBox(faces, cam, 0, part.y, part.z, part.hx, part.hy, part.hz, bodyHue, edgeHue, 128);
      } else {
        const apex: Vec3 = { x: 0, y: part.h, z: part.z };
        const base: Vec3[] = [
          { x: -part.hx, y: 0, z: part.z - part.hz },
          { x: part.hx, y: 0, z: part.z - part.hz },
          { x: part.hx, y: 0, z: part.z + part.hz },
          { x: -part.hx, y: 0, z: part.z + part.hz },
        ];
        const center: Vec3 = { x: 0, y: part.h / 3, z: part.z };
        for (let i = 0; i < 4; i += 1) {
          addFace(faces, [base[i], base[(i + 1) % 4], apex], center, cam, bodyHue, edgeHue, 128);
        }
        addFace(faces, [base[3], base[2], base[1], base[0]], center, cam, bodyHue, edgeHue, 128);
      }
    }
  }

  // ---------- cube (drawn within the same depth sort) ----------
  const cubeHalf = CUBE_SIZE / 2;
  const cubeY = o.y + cubeHalf;
  const cubeRot = clamp(-o.vy * 0.022, -0.32, 0.32);
  const cosR = Math.cos(cubeRot);
  const sinR = Math.sin(cubeRot);
  const rotate = (p: Vec3): Vec3 => {
    const dy = p.y - cubeY;
    const dz = p.z - o.z;
    return {
      x: p.x,
      y: cubeY + dy * cosR - dz * sinR,
      z: o.z + dy * sinR + dz * cosR,
    };
  };

  const cubeFaceStart = faces.length;
  {
    const v = boxPoints(0, cubeY, o.z, cubeHalf, cubeHalf, cubeHalf).map(rotate);
    const center: Vec3 = { x: 0, y: cubeY, z: o.z };
    for (const idx of BOX_FACES) {
      addFace(
        faces,
        [v[idx[0]], v[idx[1]], v[idx[2]], v[idx[3]]],
        center,
        cam,
        hue,
        hue,
        400,
      );
    }
    for (let i = cubeFaceStart; i < faces.length; i += 1) {
      const face = faces[i];
      face.fill = hsl(hue, 95, 46, 0.95);
      face.edge = hsl(0, 0, 100, 1);
      face.glow = true;
      face.alpha = 1;
    }
  }

  faces.sort((a, b) => b.depth - a.depth);

  // floor shadow under the cube
  const shadowPt = project(cam, { x: 0, y: 0, z: o.z });
  if (shadowPt) {
    const r = (0.85 / shadowPt.z) * cam.focal;
    const shadow = ctx.createRadialGradient(shadowPt.x, shadowPt.y, 0, shadowPt.x, shadowPt.y, r);
    const strength = clamp(0.5 - o.y * 0.18, 0.08, 0.5);
    shadow.addColorStop(0, hsl(hue, 100, 60, strength));
    shadow.addColorStop(1, hsl(hue, 100, 50, 0));
    ctx.save();
    ctx.translate(shadowPt.x, shadowPt.y);
    ctx.scale(1, 0.34);
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const face of faces) {
    const projected = face.pts.map((p) => project(cam, p));
    if (projected.some((p) => p === null)) continue;
    const pts = projected as { x: number; y: number; z: number }[];

    tracePath(ctx, pts);
    ctx.fillStyle = face.fill;
    ctx.fill();

    ctx.lineJoin = "round";
    if (face.glow) {
      ctx.globalAlpha = 0.2 * face.alpha;
      ctx.strokeStyle = face.edge;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = face.edge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // airborne light beam under the cube
  if (o.y > 0.05 && o.deathAge < 0) {
    const top = project(cam, { x: 0, y: o.y, z: o.z });
    const bottom = project(cam, { x: 0, y: 0, z: o.z });
    if (top && bottom) {
      const beam = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
      beam.addColorStop(0, hsl(hue, 100, 70, 0.5));
      beam.addColorStop(1, hsl(hue, 100, 60, 0));
      ctx.strokeStyle = beam;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.stroke();
    }
  }

  // ---------- death shockwave ----------
  if (o.deathAge >= 0 && o.deathAge < 1.1) {
    const impact = project(cam, { x: 0, y: cubeY, z: o.z });
    if (impact) {
      const age = o.deathAge;
      const ringR = 20 + age * 320;
      ctx.strokeStyle = hsl(spikeHue, 100, 70, Math.max(0, 0.75 - age * 0.7));
      ctx.lineWidth = 7 * Math.max(0, 1 - age);
      ctx.beginPath();
      ctx.arc(impact.x, impact.y, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hsl(0, 0, 100, Math.max(0, 0.5 - age * 0.5));
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(impact.x, impact.y, ringR * 0.6, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 10; i += 1) {
        const ang = (i / 10) * Math.PI * 2 + age * 2;
        const len = 26 + age * 150;
        ctx.strokeStyle = hsl(spikeHue, 100, 72, Math.max(0, 0.8 - age * 0.8));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(impact.x + Math.cos(ang) * ringR * 0.4, impact.y + Math.sin(ang) * ringR * 0.4);
        ctx.lineTo(impact.x + Math.cos(ang) * (ringR * 0.4 + len), impact.y + Math.sin(ang) * (ringR * 0.4 + len));
        ctx.stroke();
      }
    }
  }

  // ---------- vignette ----------
  const vignette = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.25, w / 2, h * 0.55, Math.max(w, h) * 0.78);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(4,2,16,0.82)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}
