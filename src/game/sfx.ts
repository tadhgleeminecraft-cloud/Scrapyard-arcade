/**
 * Fully procedural audio for RUSTLINE: synthesized weapon/combat SFX plus a small
 * looping scrapyard groove. The AudioContext is only created after a user gesture.
 */
import type { ArchetypeId, RarityId } from "@/lib/loot";
import type { ClassId } from "@/lib/classes";
import type { GameEvent } from "@/game/world";

const RARITY_STEPS: Record<RarityId, number> = {
  common: 2,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
};

const PICKUP_NOTES = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
const BASS_LINE = [
  55, 55, 65.41, 55, 73.42, 55, 82.41, 65.41, 55, 55, 65.41, 55, 87.31, 82.41, 73.42, 65.41,
];
const LEAD_LINE = [
  440, 659.25, 587.33, 523.25, 440, 587.33, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 440, 523.25, 659.25, 783.99,
];

export class SfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastAt: Record<string, number> = {};
  private playing = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextNoteTime = 0;

  /** Create the context (if needed) and resume it. Call from a user gesture. */
  unlock(): void {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
  }

  private init(): void {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(ctx.destination);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.85;
    this.sfxGain.connect(this.master);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.5;
    this.musicGain.connect(this.master);

    const len = Math.floor(ctx.sampleRate);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  private gate(key: string, seconds: number): boolean {
    if (!this.ctx) return false;
    const t = this.ctx.currentTime;
    if (t - (this.lastAt[key] ?? -1) < seconds) return false;
    this.lastAt[key] = t;
    return true;
  }

  // -------------------------------------------------------------- primitives

  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    delay = 0,
  ): void {
    const ctx = this.ctx;
    const out = this.sfxGain;
    if (!ctx || !out) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private burst(
    dur: number,
    vol: number,
    filter: BiquadFilterType,
    f0: number,
    f1: number,
    q = 1,
    delay = 0,
  ): void {
    const ctx = this.ctx;
    const out = this.sfxGain;
    const buf = this.noiseBuffer;
    if (!ctx || !out || !buf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = filter;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(40, f0), t);
    if (f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.04);
  }

  // ------------------------------------------------------------------ events

  handle(events: GameEvent[]): void {
    if (!this.ctx || !this.sfxGain) return;
    for (const ev of events) this.play(ev);
  }

  private play(ev: GameEvent): void {
    switch (ev.type) {
      case "shot":
        this.shot(ev.archetype, ev.crit, !!ev.turret);
        break;
      case "hit":
        if (this.gate("hit", 0.035)) {
          const deep = ev.kind === "brute" || ev.kind === "foreman";
          this.burst(0.045, 0.13, "bandpass", deep ? 600 : 950, deep ? 280 : 420, 1.6);
          this.tone("triangle", deep ? 140 : 190, 90, 0.05, 0.08);
          if (ev.crit) {
            this.tone("square", 980, 1340, 0.055, 0.075);
            this.burst(0.04, 0.1, "highpass", 2600, 2600, 1);
          }
        }
        break;
      case "kill":
        if (this.gate("kill", 0.045)) {
          if (ev.boss) {
            this.explosion(1);
          } else {
            this.burst(0.25, 0.28, "lowpass", 1700, 150, 0.8);
            this.tone("sawtooth", 230, 48, 0.22, 0.17);
          }
        }
        break;
      case "hurt":
        if (this.gate("hurt", 0.09)) {
          if (ev.shield) {
            this.tone("sine", 640, 230, 0.17, 0.19);
            this.burst(0.1, 0.12, "highpass", 2000, 900, 1);
          } else {
            this.tone("sawtooth", 215, 68, 0.2, 0.25);
            this.burst(0.16, 0.24, "lowpass", 950, 200, 0.9);
          }
        }
        break;
      case "shieldBreak":
        this.tone("triangle", 920, 130, 0.4, 0.22);
        this.burst(0.3, 0.2, "highpass", 2500, 600, 1);
        break;
      case "pickup":
        if (ev.kind === "health") {
          this.tone("sine", 520, 760, 0.13, 0.14);
          this.tone("sine", 780, 1040, 0.16, 0.1, 0.07);
        } else if (ev.kind === "shield") {
          this.tone("triangle", 440, 880, 0.2, 0.12);
          this.tone("sine", 660, 1320, 0.18, 0.07, 0.05);
        } else {
          const steps = RARITY_STEPS[ev.rarity ?? "common"];
          for (let i = 0; i < steps; i++) {
            this.tone("triangle", PICKUP_NOTES[i], PICKUP_NOTES[i], 0.16, 0.11, i * 0.055);
          }
          this.burst(0.2, 0.06, "highpass", 5200, 3200, 1, 0.04);
        }
        break;
      case "ability":
        this.ability(ev.classId);
        break;
      case "enemyShot":
        if (this.gate("enemyShot", 0.055)) this.tone("square", 660, 215, 0.11, 0.065);
        break;
      case "explosion":
        this.explosion(0.65);
        break;
      case "slam":
        if (this.gate("slam", 0.11)) {
          this.tone("sine", 112, 34, 0.4, 0.36);
          this.burst(0.35, 0.3, "lowpass", 1000, 120, 0.9);
        }
        break;
      case "spawn":
        if (this.gate("spawn", 0.07)) this.tone("triangle", 260, 140, 0.12, 0.045);
        break;
      case "wave":
        this.tone("square", 330, 330, 0.12, 0.08);
        this.tone("square", 440, 440, 0.12, 0.08, 0.1);
        if (ev.boss) {
          this.tone("sawtooth", 82, 62, 0.85, 0.22, 0.05);
          this.burst(0.8, 0.14, "lowpass", 320, 110, 1, 0.05);
        } else {
          this.tone("square", 554, 554, 0.16, 0.08, 0.2);
        }
        break;
      case "waveClear":
        if (this.gate("waveClear", 0.3)) {
          [392, 523.25, 659.25, 783.99].forEach((f, i) => {
            this.tone("triangle", f, f, 0.2, 0.1, i * 0.08);
          });
        }
        break;
      case "levelUp":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone("sine", f, f, 0.2, 0.11, i * 0.06);
        });
        this.burst(0.3, 0.06, "highpass", 6000, 4200, 1, 0.08);
        break;
      case "death":
        this.burst(1.0, 0.42, "lowpass", 1700, 80, 0.8);
        this.tone("sawtooth", 310, 38, 1.0, 0.28);
        this.tone("square", 420, 58, 0.6, 0.11, 0.05);
        break;
      case "bossEnrage":
        this.tone("sawtooth", 70, 152, 0.7, 0.28);
        this.burst(0.6, 0.26, "lowpass", 420, 1800, 1.5);
        this.tone("square", 180, 118, 0.5, 0.09, 0.1);
        break;
      case "swap":
        if (this.gate("swap", 0.06)) {
          this.burst(0.07, 0.15, "bandpass", 1900, 720, 2);
          this.tone("square", 300, 430, 0.06, 0.055);
        }
        break;
      case "reload":
        if (this.gate("reload", 0.09)) {
          this.tone("triangle", 330, 240, 0.08, 0.085);
          this.burst(0.05, 0.09, "highpass", 2300, 1500, 1, 0.02);
        }
        break;
      case "reloaded":
        this.tone("square", 520, 700, 0.06, 0.095);
        this.burst(0.05, 0.11, "bandpass", 2100, 1200, 2, 0.05);
        break;
      case "empty":
        if (this.gate("empty", 0.3)) {
          this.tone("square", 205, 160, 0.045, 0.095);
          this.tone("square", 160, 128, 0.05, 0.075, 0.07);
        }
        break;
      case "cacheSpawn":
        if (this.gate("cacheSpawn", 0.4)) {
          this.tone("sine", 880, 880, 0.16, 0.1);
          this.tone("sine", 1318.51, 1318.51, 0.18, 0.08, 0.12);
          this.burst(0.14, 0.06, "highpass", 5200, 3600, 1);
        }
        break;
      case "cache":
        [659.25, 830.61, 987.77, 1318.51].forEach((f, i) => {
          this.tone("triangle", f, f, 0.18, 0.11, i * 0.06);
        });
        this.tone("sine", 329.63, 329.63, 0.4, 0.1);
        this.burst(0.28, 0.07, "highpass", 5400, 3800, 1, 0.08);
        break;
      case "impact":
        if (this.gate("impact", 0.045)) {
          this.burst(0.07, 0.12, "bandpass", 1500, 600, 1.4);
          this.tone("triangle", 150, 90, 0.07, 0.06);
        }
        break;
      case "jump":
        if (this.gate("jump", 0.08)) {
          this.tone("sine", 240, 480, 0.14, 0.11);
          this.burst(0.12, 0.07, "highpass", 1400, 2600, 1.4);
        }
        break;
      case "status":
        if (this.gate(`status-${ev.element}`, 0.09)) {
          if (ev.element === "incendiary") {
            this.burst(0.22, 0.12, "bandpass", 1300, 480, 1.1);
          } else if (ev.element === "shock") {
            this.tone("square", 1700, 640, 0.08, 0.06);
            this.tone("triangle", 980, 1500, 0.07, 0.05, 0.03);
          } else if (ev.element === "cryo") {
            this.tone("sine", 1900, 1450, 0.18, 0.07);
            this.burst(0.14, 0.08, "highpass", 5200, 3600, 1.2);
          } else {
            this.tone("sawtooth", 190, 96, 0.2, 0.07);
            this.burst(0.18, 0.09, "bandpass", 520, 280, 1.4);
          }
        }
        break;
      case "statusTick":
        if (this.gate(`statusTick-${ev.element}`, 0.16)) {
          if (ev.element === "incendiary") {
            this.burst(0.07, 0.06, "bandpass", 900, 520, 1.2);
          } else {
            this.tone("triangle", 130, 78, 0.08, 0.05);
          }
        }
        break;
      case "arc":
        if (this.gate("arc", 0.07)) {
          this.tone("sawtooth", 2200, 620, 0.07, 0.045);
          this.burst(0.05, 0.05, "highpass", 4200, 2200, 1.3);
        }
        break;
      default:
        break;
    }
  }

  private shot(archetype: ArchetypeId, crit: boolean, turret: boolean): void {
    if (turret) {
      if (this.gate("turretShot", 0.05)) this.tone("triangle", 740, 260, 0.06, 0.075);
      return;
    }
    if (!this.gate("shot", 0.028)) return;
    switch (archetype) {
      case "sidearm":
        this.tone("square", 520, 140, 0.09, 0.15);
        this.burst(0.07, 0.2, "bandpass", 1900, 620, 0.8);
        break;
      case "repeater":
        this.tone("square", 380, 120, 0.055, 0.1);
        this.burst(0.045, 0.14, "bandpass", 2400, 900, 0.8);
        break;
      case "scattergun":
        this.burst(0.2, 0.36, "lowpass", 2200, 260, 0.7);
        this.tone("sawtooth", 155, 50, 0.16, 0.19);
        break;
      case "longrifle":
        this.tone("sawtooth", 260, 55, 0.28, 0.22);
        this.burst(0.22, 0.3, "bandpass", 3200, 300, 1.2);
        this.tone("triangle", 900, 300, 0.07, 0.075);
        break;
      case "thumper":
        this.tone("sine", 170, 44, 0.24, 0.3);
        this.burst(0.18, 0.26, "lowpass", 1400, 180, 0.9);
        break;
    }
    if (crit) {
      this.tone("square", 1250, 1720, 0.06, 0.06);
      this.tone("sine", 1900, 2350, 0.09, 0.045);
    }
  }

  private explosion(scale: number): void {
    this.burst(0.42 * scale, 0.38 * Math.min(1, scale + 0.2), "lowpass", 1800, 95, 0.8);
    this.tone("sine", 125, 36, 0.36, 0.3);
    if (scale > 0.9) {
      this.tone("sawtooth", 180, 40, 0.5, 0.16, 0.04);
    }
  }

  private ability(classId: ClassId): void {
    switch (classId) {
      case "bolt":
        this.tone("square", 300, 620, 0.18, 0.12);
        this.burst(0.2, 0.13, "bandpass", 500, 2200, 2);
        this.tone("triangle", 620, 300, 0.14, 0.09, 0.14);
        break;
      case "vex":
        this.burst(0.24, 0.24, "bandpass", 2800, 500, 1.4);
        this.tone("sine", 1200, 300, 0.22, 0.13);
        break;
      case "bram":
        this.tone("sawtooth", 95, 182, 0.35, 0.25);
        this.burst(0.35, 0.22, "lowpass", 500, 1600, 1.5);
        this.tone("square", 140, 90, 0.4, 0.09, 0.05);
        break;
      case "sable":
        this.tone("sine", 200, 900, 0.3, 0.2);
        this.burst(0.3, 0.22, "highpass", 500, 2400, 1);
        this.tone("triangle", 900, 300, 0.25, 0.11, 0.1);
        break;
    }
  }

  // ------------------------------------------------------------------- music

  startMusic(): void {
    this.unlock();
    if (!this.ctx || this.playing) return;
    this.playing = true;
    this.musicStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 30);
  }

  stopMusic(): void {
    this.playing = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.playing) return;
    const stepDur = 60 / 112 / 4;
    while (this.nextNoteTime < ctx.currentTime + 0.14) {
      this.musicTick(this.musicStep, this.nextNoteTime);
      this.musicStep = (this.musicStep + 1) % 32;
      this.nextNoteTime += stepDur;
    }
  }

  private mTone(
    type: OscillatorType,
    f: number,
    at: number,
    dur: number,
    vol: number,
    cutoff = 0,
  ): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    if (cutoff > 0) {
      const flt = ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.value = cutoff;
      osc.connect(flt).connect(g).connect(out);
    } else {
      osc.connect(g).connect(out);
    }
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  private mBurst(at: number, dur: number, vol: number, filter: BiquadFilterType, freq: number): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    const buf = this.noiseBuffer;
    if (!ctx || !out || !buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = filter;
    flt.frequency.value = freq;
    flt.Q.value = 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(flt).connect(g).connect(out);
    src.start(at, Math.random() * 0.5);
    src.stop(at + dur + 0.03);
  }

  private mKick(at: number, vol = 0.3): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, at);
    osc.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + 0.22);
  }

  private musicTick(step: number, at: number): void {
    const s = step % 16;
    const phrase = Math.floor(step / 16);

    // Kick
    if (s === 0 || s === 6 || s === 8 || s === 10) this.mKick(at, s === 0 ? 0.32 : 0.24);
    // Snare / clap
    if (s === 4 || s === 12) {
      this.mBurst(at, 0.12, 0.13, "bandpass", 1900);
      this.mTone("triangle", 180, at, 0.07, 0.06);
    }
    // Hats
    if (s % 2 === 1) this.mBurst(at, 0.035, 0.045, "highpass", 7600);
    if (s === 14) this.mBurst(at, 0.11, 0.05, "highpass", 6800);

    // Bass (8th notes)
    if (s % 2 === 0) {
      const idx = (phrase * 8 + s / 2) % BASS_LINE.length;
      this.mTone("sawtooth", BASS_LINE[idx], at, 0.24, 0.15, 420);
    }
    // Lead pluck
    if (s % 4 === 2) {
      const idx = (phrase * 4 + Math.floor(s / 4)) % LEAD_LINE.length;
      const f = LEAD_LINE[idx];
      this.mTone("triangle", f, at, 0.22, 0.052);
      this.mTone("sine", f * 2, at + 0.002, 0.14, 0.02);
    }
  }

  dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
  }
}
