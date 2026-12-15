import type { Level } from "@/lib/levels";

export const CUBE_SIZE = 0.86;
export const GRAVITY = 52;
export const JUMP_V = 14.2;
export const STEP = 1 / 120;

export type Status = "ready" | "running" | "dead" | "won";

export class Game {
  readonly level: Level;
  readonly practice: boolean;

  status: Status = "ready";
  z = 0;
  y = 0;
  vy = 0;
  runMs = 0;
  attempts = 1;
  jumps = 0;
  deathZ = 0;
  checkpointZ = 0;
  /** Height of the surface the runner is standing on (ground = 0, or a block top). */
  support = 0;

  constructor(level: Level, practice: boolean) {
    this.level = level;
    this.practice = practice;
  }

  get speed(): number {
    return this.level.speed;
  }

  get progress(): number {
    return Math.max(0, Math.min(1, this.z / this.level.length));
  }

  get grounded(): boolean {
    return this.y <= this.support + 0.0004;
  }

  start() {
    if (this.status === "ready") this.status = "running";
  }

  jump() {
    if (this.status !== "running") return;
    if (!this.grounded) return;
    this.vy = JUMP_V;
    this.jumps += 1;
    this.support = this.y;
  }

  /** Full restart. Respawns at the start, or at the latest checkpoint in practice mode. */
  restart(practiceRespawn: boolean): { fromCheckpoint: boolean } {
    const fromCheckpoint = practiceRespawn && this.checkpointZ > 0;
    this.z = fromCheckpoint ? this.checkpointZ : 0;
    this.y = 0;
    this.vy = 0;
    this.support = 0;
    this.status = "running";
    this.attempts += 1;
    if (!fromCheckpoint) {
      this.runMs = 0;
      this.jumps = 0;
    }
    return { fromCheckpoint };
  }

  step(dt: number) {
    if (this.status !== "running") return;

    this.runMs += dt * 1000;

    const half = CUBE_SIZE / 2;
    const prevY = this.y;

    this.z += this.speed * dt;

    this.vy -= GRAVITY * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0;
      if (this.vy < 0) this.vy = 0;
    }

    let support = 0;

    for (const obstacle of this.level.obstacles) {
      const b = obstacle.bounds;
      if (b.maxZ < this.z - half || b.minZ > this.z + half) continue;

      // Spikes are lethal, always.
      if (obstacle.parts[0].type === "pyramid") {
        if (this.y < b.maxY && this.y + CUBE_SIZE > b.minY) {
          this.die();
          return;
        }
        continue;
      }

      // Blocks and pods are solid: land on top, crash into the side.
      for (const part of obstacle.parts) {
        if (part.type !== "box") continue;
        if (part.z + part.hz < this.z - half || part.z - part.hz > this.z + half) continue;

        const top = part.y + part.hy;
        const bottom = part.y - part.hy;

        if (prevY >= top - 0.03) {
          if (top > support) support = top;
        } else if (this.y < top && this.y + CUBE_SIZE > bottom) {
          this.die();
          return;
        }
      }
    }

    this.support = support;
    if (this.y < support) {
      this.y = support;
      if (this.vy < 0) this.vy = 0;
    }

    if (this.practice) {
      const next = this.level.checkpoints.reduce(
        (best, cp) => (cp <= this.z && cp > best ? cp : best),
        this.checkpointZ,
      );
      this.checkpointZ = next;
    }

    if (this.z >= this.level.length) {
      this.status = "won";
    }
  }

  private die() {
    this.status = "dead";
    this.deathZ = this.z;
    this.vy = 0;
  }
}
