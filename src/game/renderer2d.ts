import type { Level } from "@/lib/levels";
import { CUBE_SIZE } from "./engine";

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

const hsl = (h: number, s: number, l: number, a = 1) =>
  `hsla(${((h % 360) + 360) % 360}, ${s}%, ${l}%, ${a})`;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

const HEAD_FRAC = 0.56;
const LEG_FRAC = CUBE_SIZE - HEAD_FRAC;

interface HeadOptions {
  phase: number;
  vy: number;
  airborne: boolean;
  dead: boolean;
  alpha: number;
}

/** The runner: a rounded square head on two little legs, seen from the side. */
function drawSquareHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  unit: number,
  hue: number,
  opts: HeadOptions,
) {
  if (opts.alpha <= 0.01) return;
  const hs = unit * HEAD_FRAC;
  const legH = unit * LEG_FRAC;
  const { phase, vy, airborne, dead, alpha } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;

  // ---- legs ----
  const legW = unit * 0.15;
  const hipY = baseY - legH;
  const swings = airborne ? [0.75, 0.55] : [Math.sin(phase), -Math.sin(phase)];
  swings.forEach((swing, i) => {
    const dir = i === 0 ? -1 : 1;
    const lift = airborne ? legH * 0.4 : Math.max(0, swing) * legH * 0.45;
    const x = cx + dir * unit * 0.14 - legW / 2;
    roundRect(ctx, x, hipY, legW, legH - lift, legW * 0.45);
    const g = ctx.createLinearGradient(0, hipY, 0, baseY);
    g.addColorStop(0, hsl(hue, 90, 62, 0.95));
    g.addColorStop(1, hsl(hue, 80, 34, 0.95));
    ctx.fillStyle = g;
    ctx.fill();
  });

  // ground contact shadow
  if (!dead) {
    const spread = 0.55 + Math.min(1, (baseY - (hipY - hs)) / (unit * 3)) * 0.45;
    ctx.fillStyle = hsl(hue, 100, 60, airborne ? 0.12 : 0.28);
    ctx.beginPath();
    ctx.ellipse(cx, baseY + unit * 0.04, unit * 0.42 * spread, unit * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- head ----
  ctx.save();
  ctx.translate(cx, hipY);
  ctx.rotate(dead ? 0.25 : clamp(-vy * 0.016, -0.2, 0.2));

  roundRect(ctx, -hs / 2, -hs, hs, hs, hs * 0.22);
  const body = ctx.createLinearGradient(0, -hs, 0, 0);
  body.addColorStop(0, hsl(hue, 100, 76));
  body.addColorStop(0.5, hsl(hue, 96, 57));
  body.addColorStop(1, hsl(hue + 26, 92, 38));
  ctx.fillStyle = body;
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = alpha * 0.32;
  ctx.strokeStyle = hsl(hue, 100, 70);
  ctx.lineWidth = Math.max(6, unit * 0.09);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = hsl(hue, 100, 93, 0.95);
  ctx.lineWidth = Math.max(1.6, unit * 0.022);
  ctx.stroke();

  // ---- face ----
  const eyeW = hs * 0.14;
  const eyeH = hs * 0.19;
  const eyeY = -hs * 0.66;
  const eyes = [-hs * 0.2, hs * 0.1];

  if (dead) {
    ctx.strokeStyle = hsl(hue, 100, 96);
    ctx.lineWidth = Math.max(2, hs * 0.055);
    ctx.lineCap = "round";
    for (const ex of eyes) {
      const r = eyeW * 0.85;
      ctx.beginPath();
      ctx.moveTo(ex - r, eyeY - r);
      ctx.lineTo(ex + r, eyeY + r);
      ctx.moveTo(ex + r, eyeY - r);
      ctx.lineTo(ex - r, eyeY + r);
      ctx.stroke();
    }
  } else {
    for (const ex of eyes) {
      roundRect(ctx, ex - eyeW / 2, eyeY - eyeH / 2, eyeW, eyeH, eyeW * 0.45);
      ctx.fillStyle = "rgba(250, 253, 255, 0.96)";
      ctx.fill();
      // pupil looks forward
      roundRect(
        ctx,
        ex - eyeW * 0.05,
        eyeY - eyeH * 0.28,
        eyeW * 0.5,
        eyeH * 0.56,
        eyeW * 0.24,
      );
      ctx.fillStyle = "rgba(9, 6, 24, 0.92)";
      ctx.fill();
    }
  }

  roundRect(ctx, -hs * 0.1, -hs * 0.3, hs * 0.26, hs * 0.085, hs * 0.05);
  ctx.fillStyle = "rgba(9, 6, 24, 0.55)";
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  o: SceneOptions,
) {
  const L = o.level;
  const hue = L.hue;
  const spikeHue = (hue + 152) % 360;
  const flyerHue = (hue + 58) % 360;

  // ---- camera: constant reaction runway, so faster levels see further ----
  const aspect = w / h;
  const wide = clamp((aspect - 0.5) / 0.9, 0, 1);
  const lookahead = 0.72 + 0.33 * wide; // seconds of track visible ahead
  const playerFrac = 0.28;
  const span = (L.speed * lookahead) / (1 - playerFrac);
  const unit = Math.min(w / span, h / 5.6);
  const playerX = w * playerFrac;
  const groundY = h - clamp(unit * 1.35, h * 0.14, h * 0.3);

  const sx = (z: number) => playerX + (z - o.z) * unit;
  const sy = (y: number) => groundY - y * unit;
  const leftZ = o.z - playerX / unit;
  const rightZ = o.z + (w - playerX) / unit;

  const dead = o.deathAge >= 0;
  const shake =
    dead && o.deathAge < 0.3
      ? {
          x: Math.sin(o.deathAge * 92) * unit * 0.11 * (1 - o.deathAge / 0.3),
          y: Math.cos(o.deathAge * 117) * unit * 0.09 * (1 - o.deathAge / 0.3),
        }
      : { x: 0, y: 0 };

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(shake.x, shake.y);

  // ---------- sky ----------
  const sky = ctx.createLinearGradient(0, -30, 0, groundY);
  sky.addColorStop(0, hsl(252, 70, 4));
  sky.addColorStop(0.45, hsl(260, 62, 7));
  sky.addColorStop(0.78, hsl(276, 58, 12));
  sky.addColorStop(1, hsl(spikeHue, 58, 17));
  ctx.fillStyle = sky;
  ctx.fillRect(-40, -40, w + 80, groundY + 80);

  const skyGlow = ctx.createRadialGradient(w * 0.52, groundY - h * 0.1, 0, w * 0.52, groundY - h * 0.1, w * 0.8);
  skyGlow.addColorStop(0, hsl(spikeHue, 90, 55, 0.28));
  skyGlow.addColorStop(0.5, hsl(272, 90, 45, 0.1));
  skyGlow.addColorStop(1, hsl(272, 90, 40, 0));
  ctx.fillStyle = skyGlow;
  ctx.fillRect(-40, -40, w + 80, groundY + 60);

  // ---------- stars ----------
  for (let i = 0; i < 80; i += 1) {
    const bx = hash(i * 3.1);
    const by = hash(i * 7.7 + 4.2);
    const starX = ((((bx - o.z * 0.0018) % 1) + 1) % 1) * w;
    const starY = by * groundY * 0.72;
    const twinkle = 0.5 + 0.5 * Math.sin(o.time * 1.8 + i * 1.7);
    const size = i % 13 === 0 ? 2.2 : 1.3;
    ctx.fillStyle = `rgba(220, 236, 255, ${0.1 + twinkle * 0.5})`;
    ctx.fillRect(starX, starY, size, size);
  }

  // ---------- sun ----------
  const sunR = Math.min(w * 0.36, h * 0.28);
  const sunX = w * 0.53;
  const sunY = groundY - sunR * 0.62;
  const sunAura = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.4);
  sunAura.addColorStop(0, hsl(spikeHue, 100, 64, 0.4));
  sunAura.addColorStop(0.45, hsl(spikeHue, 100, 58, 0.14));
  sunAura.addColorStop(1, hsl(spikeHue, 100, 52, 0));
  ctx.fillStyle = sunAura;
  ctx.fillRect(-40, -40, w + 80, groundY + 40);

  const sunBody = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunBody.addColorStop(0, hsl(flyerHue, 100, 78, 0.95));
  sunBody.addColorStop(0.5, hsl(spikeHue, 100, 63, 0.92));
  sunBody.addColorStop(1, hsl(300, 92, 50, 0.9));
  ctx.fillStyle = sunBody;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 7; i += 1) {
    const bandH = 2 + i * sunR * 0.03;
    const by = sunY + sunR * 0.1 + i * sunR * 0.13;
    ctx.fillStyle = hsl(268, 76, 6, 0.92);
    ctx.fillRect(sunX - sunR, by, sunR * 2, bandH);
  }
  ctx.restore();

  // ---------- distant ridges ----------
  const ridge = (parallax: number, amp: number, period: number, alpha: number, ridgeHue: number) => {
    const off = o.z * parallax;
    ctx.beginPath();
    ctx.moveTo(-40, groundY + 6);
    for (let x = -40; x <= w + 40; x += 16) {
      const t = (x + off) / period;
      const yv =
        groundY -
        amp * (0.55 + 0.45 * Math.sin(t)) * (0.55 + 0.45 * Math.sin(t * 2.7 + 1.3));
      ctx.lineTo(x, yv);
    }
    ctx.lineTo(w + 40, groundY + 6);
    ctx.closePath();
    ctx.fillStyle = hsl(ridgeHue, 58, 7, alpha);
    ctx.fill();
  };
  ridge(0.1, h * 0.075, 260, 0.85, 256);
  ridge(0.22, h * 0.05, 170, 0.9, 280);

  // ---------- background skyline ----------
  for (const p of L.pylons) {
    const px = playerX + (p.z - o.z * 0.45) * unit * 0.5;
    if (px < -80 || px > w + 80) continue;
    const towerH = unit * (0.7 + (p.h / 17.5) * 2.7);
    const towerW = Math.max(4, unit * 0.32);
    ctx.fillStyle = hsl(262, 46, 8, 0.9);
    ctx.fillRect(px - towerW / 2, groundY - towerH, towerW, towerH);
    ctx.fillStyle = hsl(hue + 20, 90, 62, 0.35);
    ctx.fillRect(px - towerW / 2, groundY - towerH, towerW, Math.max(1.5, unit * 0.03));
    // window slots
    const slots = Math.floor(towerH / (unit * 0.3));
    ctx.fillStyle = hsl(hue + 12, 100, 70, 0.16);
    for (let i = 1; i < slots; i += 2) {
      ctx.fillRect(px - towerW * 0.25, groundY - towerH + i * unit * 0.3, towerW * 0.5, unit * 0.08);
    }
  }

  // ---------- ground ----------
  const floor = ctx.createLinearGradient(0, groundY, 0, h);
  floor.addColorStop(0, hsl(hue, 66, 11));
  floor.addColorStop(0.4, hsl(hue, 58, 6));
  floor.addColorStop(1, hsl(hue, 64, 3));
  ctx.fillStyle = floor;
  ctx.fillRect(-40, groundY, w + 80, h - groundY + 40);

  // scrolling floor grid
  const gridStep = 1.5;
  const gStart = Math.floor(leftZ / gridStep) * gridStep;
  for (let gz = gStart; gz <= rightZ + gridStep; gz += gridStep) {
    const x = sx(gz);
    if (x < -20 || x > w + 20) continue;
    const major = Math.abs(gz / (gridStep * 4) - Math.round(gz / (gridStep * 4))) < 0.001;
    ctx.strokeStyle = hsl(hue + 10, 100, 62, major ? 0.3 : 0.12);
    ctx.lineWidth = major ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + (x - playerX) * 0.22, h + 20);
    ctx.stroke();
  }

  for (let i = 1; i <= 4; i += 1) {
    const yv = groundY + Math.pow(i / 4, 1.7) * (h - groundY);
    ctx.strokeStyle = hsl(spikeHue, 90, 60, 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, yv);
    ctx.lineTo(w, yv);
    ctx.stroke();
  }

  // horizon line + glow
  const line = ctx.createLinearGradient(0, groundY - unit * 0.4, 0, groundY + unit * 0.05);
  line.addColorStop(0, hsl(spikeHue, 100, 65, 0));
  line.addColorStop(0.85, hsl(spikeHue, 100, 65, 0.35));
  line.addColorStop(1, hsl(spikeHue, 100, 80, 0.95));
  ctx.fillStyle = line;
  ctx.fillRect(0, groundY - unit * 0.4, w, unit * 0.42);
  ctx.fillStyle = hsl(spikeHue, 100, 88, 0.95);
  ctx.fillRect(0, groundY - Math.max(1.4, unit * 0.018), w, Math.max(1.6, unit * 0.022));

  // ---------- obstacles ----------
  const drawSpike = (z: number, halfW: number, height: number) => {
    const x0 = sx(z - halfW);
    const x1 = sx(z + halfW);
    const yb = sy(0);
    const yt = sy(height);
    if (x1 < -60 || x0 > w + 60) return;
    const cx = (x0 + x1) / 2;

    ctx.beginPath();
    ctx.moveTo(cx, yt);
    ctx.lineTo(x1, yb);
    ctx.lineTo(x0, yb);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, yt, 0, yb);
    g.addColorStop(0, hsl(spikeHue, 100, 84, 0.95));
    g.addColorStop(0.55, hsl(spikeHue, 100, 54, 0.92));
    g.addColorStop(1, hsl(spikeHue + 22, 100, 26, 0.95));
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = hsl(spikeHue, 100, 70);
    ctx.lineWidth = Math.max(5, unit * 0.07);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = hsl(spikeHue, 100, 92, 0.9);
    ctx.lineWidth = Math.max(1.4, unit * 0.02);
    ctx.stroke();

    // inner seam
    ctx.strokeStyle = hsl(spikeHue, 100, 96, 0.4);
    ctx.beginPath();
    ctx.moveTo(cx, yt + (yb - yt) * 0.18);
    ctx.lineTo(cx, yb - (yb - yt) * 0.12);
    ctx.stroke();
  };

  const drawBlock = (z: number, halfW: number, yBottom: number, yTop: number, kind: string) => {
    const x0 = sx(z - halfW);
    const x1 = sx(z + halfW);
    const yt = sy(yTop);
    const yb = sy(yBottom);
    if (x1 < -60 || x0 > w + 60) return;
    const isFlyer = kind === "flyer";

    if (isFlyer) {
      // thruster haze below the pod
      const haze = ctx.createLinearGradient(0, yb, 0, yb + unit * 1.1);
      haze.addColorStop(0, hsl(spikeHue, 100, 64, 0.4));
      haze.addColorStop(1, hsl(spikeHue, 100, 60, 0));
      ctx.fillStyle = haze;
      ctx.fillRect(x0, yb, x1 - x0, unit * 1.1);
    }

    roundRect(ctx, x0, yt, x1 - x0, yb - yt, Math.min((x1 - x0) * 0.18, unit * 0.14));
    const g = ctx.createLinearGradient(0, yt, 0, yb);
    g.addColorStop(0, hsl(flyerHue, 88, 40, 0.96));
    g.addColorStop(0.6, hsl(flyerHue, 82, 25, 0.97));
    g.addColorStop(1, hsl(flyerHue, 90, 14, 0.97));
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = hsl(flyerHue, 100, 76, 0.95);
    ctx.lineWidth = Math.max(1.8, unit * 0.024);
    ctx.stroke();

    // lit top surface — these blocks are solid, you can land on them
    const capH = Math.max(3, unit * 0.1);
    const cap = ctx.createLinearGradient(0, yt, 0, yt + capH * 2.4);
    cap.addColorStop(0, hsl(flyerHue, 100, 88, 0.95));
    cap.addColorStop(0.5, hsl(flyerHue, 100, 68, 0.5));
    cap.addColorStop(1, hsl(flyerHue, 100, 62, 0));
    ctx.fillStyle = cap;
    roundRect(ctx, x0 + 2, yt + 1.5, x1 - x0 - 4, capH * 2.4, capH);
    ctx.fill();
    ctx.fillStyle = hsl(flyerHue, 100, 94, 0.95);
    ctx.fillRect(x0 + 2, yt, x1 - x0 - 4, Math.max(1.6, unit * 0.022));

    // inner frame
    const inset = Math.min((x1 - x0) * 0.16, unit * 0.22);
    roundRect(ctx, x0 + inset, yt + inset, x1 - x0 - inset * 2, yb - yt - inset * 2, unit * 0.06);
    ctx.strokeStyle = hsl(flyerHue, 100, 82, 0.35);
    ctx.lineWidth = Math.max(1, unit * 0.014);
    ctx.stroke();

    if (isFlyer) {
      ctx.strokeStyle = hsl(spikeHue, 100, 84, 0.85);
      ctx.lineWidth = Math.max(1.6, unit * 0.022);
      for (let i = 0; i < 2; i += 1) {
        const cxc = (x0 + x1) / 2;
        const half = (x1 - x0) * (0.22 - i * 0.06);
        const yy = yb - unit * (0.16 + i * 0.14);
        ctx.beginPath();
        ctx.moveTo(cxc - half, yy - half * 0.6);
        ctx.lineTo(cxc, yy);
        ctx.lineTo(cxc + half, yy - half * 0.6);
        ctx.stroke();
      }
    }
  };

  for (const ob of L.obstacles) {
    if (ob.bounds.maxZ < leftZ - 2 || ob.bounds.minZ > rightZ + 2) continue;
    const isSpike = ob.kind === "spike" || ob.kind === "double";
    for (const part of ob.parts) {
      if (part.type === "pyramid") {
        drawSpike(part.z, Math.min(part.hx, 0.44), part.h);
      } else {
        drawBlock(part.z, part.hz, part.y - part.hy, part.y + part.hy, isSpike ? "block" : ob.kind);
      }
    }
  }

  // ---------- practice checkpoints ----------
  if (o.practice) {
    for (const cp of L.checkpoints) {
      if (cp <= 0 || cp < leftZ || cp > rightZ) continue;
      const x = sx(cp);
      const passed = cp <= o.checkpointZ;
      const top = sy(2.6);
      ctx.save();
      ctx.globalAlpha = passed ? 0.28 : 0.75;
      ctx.strokeStyle = hsl(150, 90, 68);
      ctx.lineWidth = Math.max(1.4, unit * 0.02);
      ctx.setLineDash([unit * 0.12, unit * 0.1]);
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x, top);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = hsl(150, 92, 62, 0.9);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + unit * 0.42, top + unit * 0.16);
      ctx.lineTo(x, top + unit * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // ---------- finish gate ----------
  if (L.length > leftZ - 4 && L.length < rightZ + 4) {
    const x = sx(L.length);
    const top = sy(3.1);
    const postW = Math.max(3, unit * 0.14);
    ctx.fillStyle = hsl(150, 92, 58, 0.9);
    ctx.fillRect(x - postW / 2, top, postW, groundY - top);
    ctx.fillStyle = hsl(150, 92, 70, 0.35);
    ctx.fillRect(x - postW * 1.6, top, postW * 3.2, Math.max(2, unit * 0.06));
    const banner = ctx.createLinearGradient(x, 0, x + unit * 1.1, 0);
    banner.addColorStop(0, hsl(150, 92, 58, 0.55));
    banner.addColorStop(1, hsl(150, 92, 58, 0.05));
    ctx.fillStyle = banner;
    ctx.fillRect(x, top, unit * 1.1, groundY - top);
    ctx.fillStyle = hsl(150, 100, 82, 0.9);
    ctx.fillRect(x, top, Math.max(2, unit * 0.05), groundY - top);
  }

  // ---------- runner ----------
  const runnerBase = sy(o.y);
  const phase = o.z * 4.4;

  if (!dead) {
    for (let i = 3; i >= 1; i -= 1) {
      drawSquareHead(ctx, playerX - i * unit * 0.26, runnerBase, unit, hue, {
        phase: phase - i * 0.5,
        vy: o.vy,
        airborne: o.y > 0.02,
        dead: false,
        alpha: 0.16 / i,
      });
    }
    drawSquareHead(ctx, playerX, runnerBase, unit, hue, {
      phase,
      vy: o.vy,
      airborne: o.y > 0.02,
      dead: false,
      alpha: 1,
    });
  } else {
    // shattered head
    const t = o.deathAge;
    const cy = runnerBase - unit * 0.55;
    if (t < 1.15) {
      const flash = ctx.createRadialGradient(playerX, cy, 0, playerX, cy, unit * 3.2);
      flash.addColorStop(0, hsl(spikeHue, 100, 88, Math.max(0, 0.5 - t * 1.6)));
      flash.addColorStop(1, hsl(spikeHue, 100, 70, 0));
      ctx.fillStyle = flash;
      ctx.fillRect(playerX - unit * 3.4, cy - unit * 3.4, unit * 6.8, unit * 6.8);

      for (let i = 0; i < 9; i += 1) {
        const ang = (i / 9) * Math.PI * 2 + 0.6;
        const sp = unit * (1.8 + hash(i + 3) * 2.6);
        const px = playerX + Math.cos(ang) * sp * t;
        const py = cy + Math.sin(ang) * sp * t + unit * 4 * t * t;
        const size = unit * (0.2 - t * 0.11) * (0.7 + hash(i + 11) * 0.5);
        if (size <= 0.5) continue;
        ctx.save();
        ctx.globalAlpha = clamp(1 - t * 1.1, 0, 1);
        ctx.translate(px, py);
        ctx.rotate(ang + t * 7);
        roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.28);
        ctx.fillStyle = hsl(hue, 95, 62, 0.95);
        ctx.fill();
        ctx.strokeStyle = hsl(hue, 100, 92, 0.9);
        ctx.lineWidth = Math.max(1, unit * 0.016);
        ctx.stroke();
        ctx.restore();
      }

      const ringR = unit * (0.35 + t * 4.6);
      ctx.globalAlpha = clamp(0.75 - t * 1.1, 0, 1);
      ctx.strokeStyle = hsl(spikeHue, 100, 72);
      ctx.lineWidth = Math.max(2, unit * (0.11 - t * 0.08));
      ctx.beginPath();
      ctx.arc(playerX, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // ---------- vignette ----------
  const vignette = ctx.createRadialGradient(
    w / 2,
    h * 0.5,
    Math.min(w, h) * 0.32,
    w / 2,
    h * 0.5,
    Math.max(w, h) * 0.78,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(4,2,16,0.8)");
  ctx.fillStyle = vignette;
  ctx.fillRect(-40, -40, w + 80, h + 80);

  ctx.restore();
}
