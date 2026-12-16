import * as THREE from "three";
import { AMBER, CORAL, CREAM, INK, TEAL } from "@/lib/palette";
import { ARENA_RADIUS } from "./world";
import { basicMat, boxMesh, coneMesh, cylMesh, toonMat } from "./models";

export interface Arena {
  group: THREE.Group;
  update(dt: number, time: number): void;
  dispose(): void;
}

function makeFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.48;

  // Base warm concrete
  ctx.fillStyle = "#d59d58";
  ctx.fillRect(0, 0, size, size);

  // Plate patches
  const patchColors = ["#c98d4a", "#e0ab68", "#cf9752", "#b88246"];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * R * 0.95;
    const w = 40 + Math.random() * 120;
    const h = 30 + Math.random() * 90;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(Math.random() * Math.PI);
    ctx.globalAlpha = 0.16 + Math.random() * 0.12;
    ctx.fillStyle = patchColors[i % patchColors.length];
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  // Seams + scratches
  ctx.save();
  ctx.strokeStyle = "rgba(27,26,46,0.14)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.24, cy + Math.sin(a) * R * 0.24);
    ctx.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92);
    ctx.stroke();
  }
  for (let i = 0; i < 44; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * R * 0.9;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const len = 14 + Math.random() * 52;
    const ang = Math.random() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Painted teal ring
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.79, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(14,154,154,0.82)";
  ctx.lineWidth = R * 0.055;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.79, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(27,26,46,0.85)";
  ctx.lineWidth = 6;
  ctx.setLineDash([R * 0.12, R * 0.09]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner rings
  for (const f of [0.4, 0.58]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(27,26,46,0.3)";
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Hazard rim
  const segs = 56;
  const rIn = R * 0.925;
  const rOut = R * 0.995;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, a0, a1);
    ctx.arc(cx, cy, rIn, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? "#f7b32b" : "#1b1a2e";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, rIn, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(27,26,46,0.9)";
  ctx.lineWidth = 8;
  ctx.stroke();

  // Chevrons around the emblem
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * R * 0.31, cy + Math.sin(a) * R * 0.31);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = i % 2 === 0 ? "#f2543d" : "#fff6e8";
    ctx.strokeStyle = "#1b1a2e";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-R * 0.06, -R * 0.04);
    ctx.lineTo(0, R * 0.035);
    ctx.lineTo(R * 0.06, -R * 0.04);
    ctx.lineTo(R * 0.06, -R * 0.085);
    ctx.lineTo(0, -R * 0.01);
    ctx.lineTo(-R * 0.06, -R * 0.085);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Center emblem
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.23, 0, Math.PI * 2);
  ctx.fillStyle = "#0e9a9a";
  ctx.fill();
  ctx.strokeStyle = "#1b1a2e";
  ctx.lineWidth = 12;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.165, 0, Math.PI * 2);
  ctx.fillStyle = "#fff6e8";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.stroke();

  // Bolt glyph
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(R / 500, R / 500);
  ctx.beginPath();
  ctx.moveTo(14, -62);
  ctx.lineTo(-26, -6);
  ctx.lineTo(2, -6);
  ctx.lineTo(-16, 62);
  ctx.lineTo(32, -12);
  ctx.lineTo(4, -12);
  ctx.closePath();
  ctx.fillStyle = "#f7b32b";
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#1b1a2e";
  ctx.stroke();
  ctx.restore();

  // Painted wordmark
  ctx.save();
  ctx.font = "900 54px 'Bowlby One', Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(27,26,46,0.62)";
  ctx.translate(cx, cy + R * 0.44);
  ctx.fillText("RUSTLINE", 0, 0);
  ctx.restore();

  // Sand dusting at the edges
  const grad = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R);
  grad.addColorStop(0, "rgba(232,181,107,0)");
  grad.addColorStop(1, "rgba(232,181,107,0.65)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildArena(scene: THREE.Scene): Arena {
  const group = new THREE.Group();
  const owned: { dispose(): void }[] = [];
  const floorTex = makeFloorTexture();
  owned.push(floorTex);
  scene.add(group);

  // Lights
  const hemi = new THREE.HemisphereLight("#eafaf6", "#c98d55", 1.05);
  group.add(hemi);
  const sun = new THREE.DirectionalLight("#fff4dc", 2.35);
  sun.position.set(20, 34, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 28;
  sun.shadow.camera.bottom = -28;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 95;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  group.add(sun);
  group.add(sun.target);

  // Outer desert
  const desertGeo = new THREE.PlaneGeometry(520, 520);
  owned.push(desertGeo);
  const desert = new THREE.Mesh(desertGeo, toonMat("#e8b56b"));
  desert.rotation.x = -Math.PI / 2;
  desert.position.y = -0.06;
  desert.receiveShadow = true;
  group.add(desert);

  // Arena slab side
  const slabGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 1.3, ARENA_RADIUS + 1.9, 0.7, 64, 1, true);
  owned.push(slabGeo);
  const slab = new THREE.Mesh(slabGeo, toonMat("#a06b3c"));
  slab.position.y = -0.36;
  slab.receiveShadow = true;
  group.add(slab);

  // Arena top with painted texture
  const floorGeo = new THREE.CircleGeometry(ARENA_RADIUS + 1.32, 72);
  owned.push(floorGeo);
  const floorMat = new THREE.MeshToonMaterial({ color: "#ffffff", map: floorTex });
  owned.push(floorMat);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.005;
  floor.receiveShadow = true;
  group.add(floor);

  // Rim blocks
  const rimRadius = ARENA_RADIUS + 2.0;
  const colors = [TEAL, CORAL, AMBER, CREAM, "#7b5bd6"];
  const blockCount = 30;
  for (let i = 0; i < blockCount; i++) {
    if (i % 8 === 3) continue; // gate openings
    const a = (i / blockCount) * Math.PI * 2;
    const h = 1.25 + ((i * 37) % 5) * 0.14;
    const block = boxMesh(2.35, h, 0.75, colors[i % colors.length]);
    block.position.set(Math.sin(a) * rimRadius, h / 2, Math.cos(a) * rimRadius);
    block.rotation.y = a;
    group.add(block);

    const cap = boxMesh(2.45, 0.2, 0.88, INK, false);
    cap.position.set(Math.sin(a) * rimRadius, h + 0.08, Math.cos(a) * rimRadius);
    cap.rotation.y = a;
    group.add(cap);
  }

  // Gate pylons every 8th slot
  for (let i = 3; i < blockCount; i += 8) {
    const a = (i / blockCount) * Math.PI * 2;
    for (const side of [-1, 1]) {
      const tangentX = Math.cos(a) * side * 1.3;
      const tangentZ = -Math.sin(a) * side * 1.3;
      const px = Math.sin(a) * rimRadius + tangentX;
      const pz = Math.cos(a) * rimRadius + tangentZ;
      const pylon = cylMesh(0.26, 0.34, 3.1, "#3a3656", 8);
      pylon.position.set(px, 1.55, pz);
      group.add(pylon);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), basicMat(AMBER));
      owned.push(lamp.geometry);
      lamp.position.set(px, 3.35, pz);
      group.add(lamp);
    }
    const bar = boxMesh(3.1, 0.34, 0.4, "#f7b32b");
    bar.position.set(Math.sin(a) * rimRadius, 2.95, Math.cos(a) * rimRadius);
    bar.rotation.y = a + Math.PI / 2;
    group.add(bar);
  }

  // Scrap props around the yard
  const propSpots: { a: number; r: number }[] = [];
  for (let i = 0; i < 18; i++) {
    propSpots.push({ a: (i / 18) * Math.PI * 2 + (i % 3) * 0.13, r: 27 + ((i * 53) % 7) * 1.4 });
  }
  propSpots.forEach((spot, i) => {
    const x = Math.sin(spot.a) * spot.r;
    const z = Math.cos(spot.a) * spot.r;
    const kind = i % 5;
    if (kind === 0) {
      // Tire stack
      for (let k = 0; k < 2 + (i % 2); k++) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.3, 8, 16), toonMat(INK));
        owned.push(tire.geometry);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(x, 0.3 + k * 0.58, z);
        tire.castShadow = true;
        tire.receiveShadow = true;
        group.add(tire);
      }
    } else if (kind === 1) {
      // Barrel
      const b = cylMesh(0.55, 0.55, 1.4, i % 2 === 0 ? CORAL : TEAL, 12);
      b.position.set(x, 0.7, z);
      group.add(b);
    } else if (kind === 2) {
      // Crate stack
      const c1 = boxMesh(1.5, 1.2, 1.4, "#c98d4a");
      c1.position.set(x, 0.6, z);
      c1.rotation.y = spot.a * 1.7;
      group.add(c1);
      const c2 = boxMesh(1.0, 0.9, 1.0, AMBER);
      c2.position.set(x + 0.2, 1.65, z - 0.1);
      c2.rotation.y = spot.a + 0.5;
      group.add(c2);
    } else if (kind === 3) {
      // Giant gear
      const gear = cylMesh(1.7, 1.7, 0.5, "#8f8aa8", 9);
      gear.position.set(x, 1.3, z);
      gear.rotation.set(Math.PI / 2, 0, spot.a);
      group.add(gear);
      const hub = cylMesh(0.55, 0.55, 0.72, CORAL, 8);
      hub.position.set(x, 1.3, z);
      hub.rotation.set(Math.PI / 2, 0, spot.a);
      group.add(hub);
    } else {
      // Scrap heap cones
      const cone = coneMesh(1.5, 2.0, i % 2 === 0 ? "#8f8aa8" : "#b56a3c", 6);
      cone.position.set(x, 1.0, z);
      cone.rotation.y = spot.a;
      group.add(cone);
      const cone2 = coneMesh(0.9, 1.3, AMBER, 6);
      cone2.position.set(x + 1.2, 0.65, z + 0.5);
      cone2.rotation.y = spot.a * 2;
      group.add(cone2);
    }
  });

  // Distant mesas
  const mesas: { a: number; r: number; h: number; w: number; color: string }[] = [
    { a: 0.2, r: 74, h: 20, w: 17, color: "#c96a3a" },
    { a: 0.85, r: 88, h: 27, w: 23, color: "#b65c34" },
    { a: 1.5, r: 70, h: 15, w: 15, color: "#d07a44" },
    { a: 2.15, r: 84, h: 24, w: 20, color: "#b65c34" },
    { a: 2.8, r: 72, h: 18, w: 18, color: "#c96a3a" },
    { a: 3.45, r: 90, h: 30, w: 24, color: "#a85230" },
    { a: 4.05, r: 68, h: 16, w: 14, color: "#d07a44" },
    { a: 4.7, r: 86, h: 23, w: 21, color: "#b65c34" },
    { a: 5.35, r: 76, h: 19, w: 17, color: "#c96a3a" },
    { a: 5.95, r: 92, h: 26, w: 23, color: "#a85230" },
  ];
  for (const m of mesas) {
    const x = Math.sin(m.a) * m.r;
    const z = Math.cos(m.a) * m.r;
    const mesa = cylMesh(m.w * 0.6, m.w, m.h, m.color, 7, false);
    mesa.position.set(x, m.h / 2 - 0.5, z);
    mesa.rotation.y = m.a;
    mesa.castShadow = false;
    mesa.receiveShadow = false;
    group.add(mesa);
    const skirt = coneMesh(m.w * 1.25, m.h * 0.35, "#d59a5e", 7, false);
    skirt.position.set(x, m.h * 0.16, z);
    skirt.castShadow = false;
    skirt.receiveShadow = false;
    group.add(skirt);
  }

  // Sun
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(7.5, 20, 14), basicMat("#ffe08a", { fog: false }));
  owned.push(sunDisc.geometry);
  sunDisc.position.set(-44, 34, -78);
  group.add(sunDisc);
  const sunHalo = new THREE.Mesh(
    new THREE.RingGeometry(10, 13.5, 40),
    basicMat("#ffd166", { transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false, depthWrite: false }),
  );
  owned.push(sunHalo.geometry);
  sunHalo.position.copy(sunDisc.position);
  sunHalo.lookAt(0, 2, 0);
  group.add(sunHalo);

  // Clouds
  const clouds: { group: THREE.Group; a: number; r: number; y: number; speed: number }[] = [];
  const cloudMat = basicMat("#fff6e8", { fog: false });
  for (let i = 0; i < 9; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 2);
    for (let k = 0; k < puffs; k++) {
      const g = new THREE.SphereGeometry(1, 10, 8);
      owned.push(g);
      const puff = new THREE.Mesh(g, cloudMat);
      puff.position.set((k - puffs / 2) * 2.3, (k % 2) * 0.5, (k % 3) * 0.6);
      puff.scale.set(2.6 - k * 0.25, 1.15, 1.9);
      cg.add(puff);
    }
    const a = (i / 9) * Math.PI * 2 + 0.4;
    const r = 58 + (i % 3) * 14;
    const y = 20 + (i % 4) * 4;
    cg.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    group.add(cg);
    clouds.push({ group: cg, a, r, y, speed: 0.012 + (i % 3) * 0.005 });
  }

  return {
    group,
    update(dt: number, _time: number) {
      for (const c of clouds) {
        c.a += c.speed * dt;
        c.group.position.set(Math.sin(c.a) * c.r, c.y + Math.sin(c.a * 3) * 0.4, Math.cos(c.a) * c.r);
      }
      sunHalo.lookAt(0, 2, 0);
    },
    dispose() {
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.geometry && !owned.includes(mesh.geometry)) mesh.geometry.dispose();
      });
      for (const o of owned) o.dispose();
      scene.remove(group);
    },
  };
}
