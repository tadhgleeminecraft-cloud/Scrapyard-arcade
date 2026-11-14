import type { Level, MusicSpec } from "@/lib/levels";
import { mulberry32 } from "@/lib/rng";

/**
 * Procedural synthwave sequencer. Every level seeds its own pattern, key and
 * tempo, so each track is unique but always in sync with the grid.
 */

const TICK_MS = 25;
const LOOKAHEAD = 0.16;
const VOLUME = 0.5;

const mtof = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const degreeToMidi = (base: number, scale: number[], degree: number) => {
  const n = scale.length;
  const wrapped = ((degree % n) + n) % n;
  const octave = Math.floor(degree / n);
  return base + scale[wrapped] + 12 * octave;
};

interface Pattern {
  kick: boolean[];
  snare: boolean[];
  hat: boolean[];
  bass: boolean[];
  arp: boolean[];
  /** Scale-degree offsets (relative to the current chord root) per 16th step. */
  arpSteps: number[];
  lead: (number | null)[];
}

interface AudioGraph {
  ctx: AudioContext;
  bus: GainNode;
  master: GainNode;
  send: GainNode;
  delay: DelayNode;
  noise: AudioBuffer;
}

function buildPattern(spec: MusicSpec): Pattern {
  const rnd = mulberry32(spec.seed);
  const d = spec.density;

  const kick = Array.from({ length: 16 }, (_, i) => i % 4 === 0);
  if (d > 0.5) {
    kick[6] = rnd() < 0.35;
    kick[10] = rnd() < 0.75;
    kick[14] = rnd() < 0.25;
  }
  if (d > 0.8) {
    kick[3] = rnd() < 0.3;
    kick[11] = rnd() < 0.45;
    kick[15] = rnd() < 0.3;
  }

  const snare = Array.from({ length: 16 }, (_, i) => i === 4 || i === 12);
  if (d > 0.75) snare[15] = rnd() < 0.5;

  const hat = Array.from({ length: 16 }, (_, i) => {
    if (i % 4 === 2) return d > 0.45;
    return rnd() < 0.2 + d * 0.55;
  });

  const bass = Array.from({ length: 16 }, (_, i) => {
    if (i % 8 === 0) return true;
    return i % 2 === 0 ? !kick[i] || rnd() < 0.4 : rnd() < d * 0.5;
  });

  const arp = Array.from({ length: 16 }, (_, i) => (d > 0.6 ? rnd() < 0.92 : i % 2 === 0));

  const shapes = [
    [0, 2, 4, 2],
    [0, 4, 2, 4],
    [0, 2, 4, 7],
    [0, 4, 7, 4],
    [0, 7, 4, 2],
  ];
  const shape = shapes[Math.floor(rnd() * shapes.length)];
  const arpSteps = Array.from({ length: 16 }, (_, i) => {
    const base = shape[i % shape.length];
    return rnd() < 0.16 ? base + 7 : base;
  });

  const lead: (number | null)[] = Array.from({ length: 16 }, () => null);
  const motif = [0, 2, 4, 7, 9, 4, 2, 7];
  for (let i = 0; i < 16; i += 2) {
    if (rnd() < 0.28 + d * 0.4) {
      lead[i] = motif[(i / 2) % motif.length];
    }
  }

  return { kick, snare, hat, bass, arp, arpSteps, lead };
}

export class LevelMusic {
  private readonly spec: MusicSpec;
  private readonly pattern: Pattern;
  private audio: AudioGraph | null = null;
  private sources = new Set<AudioScheduledSourceNode>();
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private playing = false;
  private muted = false;

  constructor(level: Level) {
    this.spec = level.music;
    this.pattern = buildPattern(level.music);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    const a = this.audio;
    if (!a) return;
    const now = a.ctx.currentTime;
    a.master.gain.cancelScheduledValues(now);
    a.master.gain.setTargetAtTime(this.muted || !this.playing ? 0 : VOLUME, now, 0.04);
  }

  play() {
    const a = this.ensure();
    if (!a) return;
    if (a.ctx.state === "suspended") void a.ctx.resume();
    if (this.playing) return;

    this.playing = true;
    this.step = 0;
    this.nextTime = a.ctx.currentTime + 0.08;
    a.delay.delayTime.setValueAtTime((15 / this.spec.bpm) * 3, a.ctx.currentTime);
    a.master.gain.cancelScheduledValues(a.ctx.currentTime);
    a.master.gain.setTargetAtTime(this.muted ? 0 : VOLUME, a.ctx.currentTime, 0.03);

    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(fade = 0.15) {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (!this.playing) return;
    this.playing = false;
    const a = this.audio;
    if (!a) return;
    const now = a.ctx.currentTime;
    a.master.gain.cancelScheduledValues(now);
    a.master.gain.setTargetAtTime(0, now, Math.max(fade, 0.02) / 3);
    for (const src of this.sources) {
      try {
        src.stop(now + 0.12);
      } catch {
        /* already scheduled to stop */
      }
    }
    this.sources.clear();
  }

  dispose() {
    this.stop(0.05);
    const a = this.audio;
    this.audio = null;
    if (a) void a.ctx.close();
  }

  private ensure(): AudioGraph | null {
    if (this.audio) return this.audio;
    if (typeof window === "undefined") return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 22;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    master.connect(comp);
    comp.connect(ctx.destination);

    const bus = ctx.createGain();
    bus.gain.value = 0.85;
    bus.connect(master);

    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.28;
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 2400;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.26;
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    damp.connect(wet);
    wet.connect(master);

    const send = ctx.createGain();
    send.gain.value = 1;
    send.connect(delay);

    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

    this.audio = { ctx, bus, master, send, delay, noise };
    return this.audio;
  }

  /** Registers a source so `stop()` can silence it immediately on retry. */
  private track<T extends AudioScheduledSourceNode>(src: T): T {
    this.sources.add(src);
    src.onended = () => {
      this.sources.delete(src);
    };
    return src;
  }

  private tick() {
    const a = this.audio;
    if (!a || !this.playing) return;
    const now = a.ctx.currentTime;
    const stepDur = 15 / this.spec.bpm;
    if (this.nextTime < now - 0.25) this.nextTime = now + 0.05;
    while (this.nextTime < now + LOOKAHEAD) {
      this.scheduleStep(this.step, this.nextTime, stepDur);
      this.step += 1;
      this.nextTime += stepDur;
    }
  }

  private scheduleStep(step: number, t: number, stepDur: number) {
    const { spec, pattern } = this;
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const degree = spec.progression[bar % spec.progression.length];

    if (s === 0) {
      const chord = [0, 2, 4].map((o) => degreeToMidi(spec.root + 12, spec.scale, degree + o));
      this.pad(chord, t, stepDur * 16);
    }

    if (pattern.kick[s]) this.kick(t);
    if (pattern.snare[s]) this.snare(t);
    if (pattern.hat[s]) this.hat(t, s % 2 === 0 ? 0.1 : 0.055);

    if (pattern.bass[s]) {
      this.bass(degreeToMidi(spec.root, spec.scale, degree), t, stepDur * 1.6);
    }

    if (pattern.arp[s]) {
      const midi = degreeToMidi(spec.root + 24, spec.scale, degree + pattern.arpSteps[s]);
      this.arp(midi, t, stepDur * 1.4, s % 2 === 0 ? -0.32 : 0.32);
    }

    const leadNote = pattern.lead[s];
    if (leadNote !== null && bar % 2 === 1) {
      this.lead(degreeToMidi(spec.root + 36, spec.scale, degree + leadNote), t, stepDur * 3.2);
    }
  }

  private kick(t: number) {
    const a = this.audio;
    if (!a) return;
    const osc = this.track(a.ctx.createOscillator());
    const g = a.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.13);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.27);
    osc.connect(g);
    g.connect(a.bus);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  private snare(t: number) {
    const a = this.audio;
    if (!a) return;
    const src = this.track(a.ctx.createBufferSource());
    src.buffer = a.noise;
    const bp = a.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1900;
    bp.Q.value = 0.8;
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(a.bus);
    src.start(t, Math.random() * 1.5, 0.2);

    const body = this.track(a.ctx.createOscillator());
    const bg = a.ctx.createGain();
    body.type = "triangle";
    body.frequency.value = 190;
    bg.gain.setValueAtTime(0.16, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    body.connect(bg);
    bg.connect(a.bus);
    body.start(t);
    body.stop(t + 0.12);
  }

  private hat(t: number, level: number) {
    const a = this.audio;
    if (!a) return;
    const src = this.track(a.ctx.createBufferSource());
    src.buffer = a.noise;
    const hp = a.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 8200;
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp);
    hp.connect(g);
    g.connect(a.bus);
    src.start(t, Math.random() * 1.5, 0.08);
  }

  private bass(midi: number, t: number, dur: number) {
    const a = this.audio;
    if (!a) return;
    const osc = this.track(a.ctx.createOscillator());
    osc.type = this.spec.bassWave;
    osc.frequency.value = mtof(midi);

    const filter = a.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 5;
    filter.frequency.setValueAtTime(880, t);
    filter.frequency.exponentialRampToValueAtTime(240, t + 0.2);

    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    // Octave layer keeps the bass audible on small speakers.
    const octave = this.track(a.ctx.createOscillator());
    octave.type = "square";
    octave.frequency.value = mtof(midi + 12);
    const og = a.ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.07, t + 0.014);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.85);
    octave.connect(og);
    og.connect(filter);

    osc.connect(filter);
    filter.connect(g);
    g.connect(a.bus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
    octave.start(t);
    octave.stop(t + dur + 0.03);
  }

  private pad(notes: number[], t: number, dur: number) {
    const a = this.audio;
    if (!a) return;
    const filter = a.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1150;
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.32);
    g.gain.setValueAtTime(0.06, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
    filter.connect(g);
    g.connect(a.bus);
    g.connect(a.send);

    notes.forEach((midi, i) => {
      const osc = this.track(a.ctx.createOscillator());
      osc.type = "sawtooth";
      osc.frequency.value = mtof(midi);
      osc.detune.value = (i - 1) * 8;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.3);
    });
  }

  private arp(midi: number, t: number, dur: number, pan: number) {
    const a = this.audio;
    if (!a) return;
    const osc = this.track(a.ctx.createOscillator());
    osc.type = this.spec.arpWave;
    osc.frequency.value = mtof(midi);

    const filter = a.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2600;

    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const panner = a.ctx.createStereoPanner();
    panner.pan.value = pan;

    osc.connect(filter);
    filter.connect(g);
    g.connect(panner);
    panner.connect(a.bus);
    panner.connect(a.send);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private lead(midi: number, t: number, dur: number) {
    const a = this.audio;
    if (!a) return;
    const filter = a.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3400, t);
    filter.frequency.exponentialRampToValueAtTime(1400, t + dur);

    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filter.connect(g);
    g.connect(a.bus);
    g.connect(a.send);

    [-5, 5].forEach((offset) => {
      const osc = this.track(a.ctx.createOscillator());
      osc.type = this.spec.leadWave;
      osc.frequency.value = mtof(midi);
      osc.detune.value = offset;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }
}
