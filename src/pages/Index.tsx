import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, Flag, Gauge, Music2, Play, Sparkles, Trophy, Zap } from "lucide-react";
import SquareHeadMark from "@/components/SquareHeadMark";
import SynthBackdrop from "@/components/SynthBackdrop";
import { MadeWithDyad } from "@/components/made-with-dyad";
import { LEVELS } from "@/lib/levels";
import { hv, levelAccent } from "@/lib/palette";
import { loadStats, totalBest } from "@/lib/stats";

const Index = () => {
  const stats = useMemo(() => loadStats(), []);
  const overall = totalBest(stats);
  const totalCompletions = stats.completions;

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#05030f] text-white">
      <SynthBackdrop hue={188} />
      <div className="scanlines pointer-events-none absolute inset-0" />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col px-5 pb-14 pt-6 sm:px-8 sm:pt-8">
        {/* header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SquareHeadMark size={44} hue={188} />
            <div>
              <p className="font-display text-sm font-bold uppercase tracking-[0.26em] text-white">Cube Runner</p>
              <p className="font-display text-[10px] uppercase tracking-[0.4em] text-white/35">2D · neon grid</p>
            </div>
          </div>
          <Link
            to="/stats"
            className="group flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white/70 backdrop-blur-md transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
          >
            <BarChart3 className="h-4 w-4" />
            <span className="font-display uppercase tracking-[0.16em]">Stats</span>
          </Link>
        </header>

        {/* hero */}
        <section className="mt-12 animate-glide-in sm:mt-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#22e6ff]" />
            <span className="font-display text-[10px] uppercase tracking-[0.28em] text-white/60">
              One button · infinite nerve
            </span>
          </div>

          <h1 className="font-display mt-5 text-[clamp(2.6rem,9vw,5.2rem)] font-bold uppercase leading-[0.92] tracking-[0.02em]">
            <span className="block text-white">Cube</span>
            <span className="mt-1 flex items-baseline gap-3">
              <span className="text-[#22e6ff] text-glow">Runner</span>
              <span
                className="rounded-2xl border px-3 py-1 text-[clamp(1rem,3vw,1.6rem)] font-semibold leading-none tracking-[0.16em]"
                style={{
                  color: hv(322, 100, 72),
                  borderColor: hv(322, 100, 70, 0.45),
                  background: hv(322, 100, 60, 0.12),
                  boxShadow: `0 0 34px ${hv(322, 100, 60, 0.32)}`,
                }}
              >
                2D
              </span>
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/60 sm:text-base">
            A side-scrolling synthwave gauntlet. You are a square head on two small legs — jump the spikes, land on
            the blocks, slip under the floating pods — five levels, rising speed, a brand-new synth track for every
            level, instant retry. The grid does not negotiate.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link
              to={`/play/${LEVELS[0].id}/classic`}
              className="group inline-flex h-12 items-center gap-2.5 rounded-2xl bg-[#22e6ff] px-5 font-display text-sm font-bold uppercase tracking-[0.18em] text-[#05030f] transition hover:brightness-110"
              style={{ boxShadow: "0 0 38px hsl(186 100% 57% / 0.4)" }}
            >
              <Play className="h-4 w-4" />
              Start running
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to={`/play/${LEVELS[LEVELS.length - 1].id}/classic`}
              className="inline-flex h-12 items-center gap-2.5 rounded-2xl border border-white/14 bg-white/[0.04] px-5 font-display text-sm font-semibold uppercase tracking-[0.16em] text-white/75 backdrop-blur-md transition hover:border-white/28 hover:text-white"
            >
              <Gauge className="h-4 w-4" />
              Last level
            </Link>
          </div>

          <div className="mt-9 grid max-w-lg grid-cols-3 gap-2.5">
            <MiniStat label="Best overall" value={`${overall}%`} icon={<Trophy className="h-3.5 w-3.5" />} />
            <MiniStat label="Clears" value={String(totalCompletions)} icon={<Flag className="h-3.5 w-3.5" />} />
            <MiniStat label="Attempts" value={String(stats.attempts)} icon={<Zap className="h-3.5 w-3.5" />} />
          </div>
        </section>

        {/* levels */}
        <section className="mt-14 sm:mt-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-[0.22em] text-white">Level select</h2>
              <p className="mt-1 text-sm text-white/45">Pick a track. Practice mode unlocks checkpoints.</p>
            </div>
            <span className="font-display hidden text-[10px] uppercase tracking-[0.3em] text-white/30 sm:block">
              {LEVELS.length} tracks
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
            {LEVELS.map((level, index) => {
              const accent = levelAccent(level.hue);
              const record = stats.levels[level.id];
              const best = record?.bestPercent ?? 0;
              const attempts = record?.attempts ?? 0;
              const cleared = best >= 100;

              return (
                <article
                  key={level.id}
                  className="group relative overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.035] p-5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.06]"
                  style={{ boxShadow: "0 24px 60px -40px rgba(0,0,0,0.9)" }}
                >
                  <span
                    className="absolute inset-x-0 top-0 h-px opacity-70 transition-opacity group-hover:opacity-100"
                    style={{ background: `linear-gradient(90deg, transparent, ${accent.solid}, transparent)` }}
                  />
                  <span
                    className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                    style={{ background: accent.soft }}
                  />

                  <Link
                    to={`/play/${level.id}/classic`}
                    className="absolute inset-0 z-0 rounded-[28px]"
                    aria-label={`Play ${level.name}`}
                  />

                  <div className="pointer-events-none relative z-10">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-[10px] uppercase tracking-[0.34em] text-white/35">
                          Level {String(index + 1).padStart(2, "0")}
                        </p>
                        <h3 className="font-display mt-1 text-xl font-bold uppercase tracking-[0.04em] text-white">
                          {level.name}
                        </h3>
                      </div>
                      <span
                        className="shrink-0 rounded-lg border px-2 py-1 font-display text-[9px] font-semibold uppercase tracking-[0.18em]"
                        style={{ color: accent.bright, borderColor: accent.line, background: accent.soft }}
                      >
                        {level.difficulty}
                      </span>
                    </div>

                    {/* pattern strip */}
                    <div className="relative mt-4 h-7 overflow-hidden rounded-xl border border-white/5 bg-black/40">
                      {level.obstacles.map((obstacle, i) => {
                        const isSpike = obstacle.kind === "spike" || obstacle.kind === "double";
                        return (
                          <span
                            key={`${obstacle.z}-${i}`}
                            className="absolute bottom-0"
                            style={{
                              left: `${(obstacle.z / level.length) * 92 + 4}%`,
                              width: isSpike ? 4 : 6,
                              height: isSpike ? 11 : 9,
                              background: isSpike ? hv((level.hue + 152) % 360, 100, 66) : accent.solid,
                              clipPath: isSpike ? "polygon(50% 0, 100% 100%, 0 100%)" : undefined,
                              borderRadius: isSpike ? 1 : 2,
                              opacity: 0.85,
                            }}
                          />
                        );
                      })}
                      <span className="absolute inset-y-0 right-1.5 my-auto h-3 w-px bg-white/25" />
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 font-display text-[10px] uppercase tracking-[0.18em] text-white/35">
                      <Music2 className="h-3 w-3 shrink-0" style={{ color: accent.bright }} />
                      <span className="truncate">{level.music.title}</span>
                      <span className="text-white/20">·</span>
                      <span className="shrink-0">{level.music.bpm} bpm</span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between font-display text-[10px] uppercase tracking-[0.2em] text-white/40">
                      <span>{level.speed.toFixed(1)} u/s</span>
                      <span>{attempts} attempts</span>
                    </div>

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(best, 2)}%`,
                          background: `linear-gradient(90deg, ${accent.solid}, ${hv((level.hue + 60) % 360, 100, 70)})`,
                          boxShadow: `0 0 14px ${hv(level.hue, 100, 60, 0.6)}`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="relative z-10 mt-4 flex items-center justify-between gap-2">
                    <span
                      className="font-display flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em]"
                      style={{ color: cleared ? "#5ef2b0" : "rgba(255,255,255,0.55)" }}
                    >
                      {cleared ? <Trophy className="h-3.5 w-3.5" /> : null}
                      {cleared ? "Cleared" : `Best ${best}%`}
                    </span>
                    <Link
                      to={`/play/${level.id}/practice`}
                      className="pointer-events-auto relative z-20 inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-black/30 px-2.5 py-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60 transition hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      <Flag className="h-3 w-3" />
                      Practice
                    </Link>
                  </div>
                </article>
              );
            })}

            {/* how to play card */}
            <article className="relative overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.02] p-5 backdrop-blur-md">
              <h3 className="font-display text-[10px] uppercase tracking-[0.34em] text-white/35">How to play</h3>
              <p className="font-display mt-1 text-lg font-bold uppercase tracking-[0.04em] text-white">
                One button. That's it.
              </p>
              <div className="mt-4">
                <JumpDiagram />
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-white/55">
                <li className="flex items-start gap-2.5">
                  <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#22e6ff]" />
                  Tap, click, or press Space to jump. You run automatically.
                </li>
                <li className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-300" />
                  Spikes kill on contact. Blocks are solid — land on top and keep running, or clear them in one jump.
                </li>
                <li className="flex items-start gap-2.5">
                  <Flag className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  Practice mode respawns you at the last checkpoint instead of the start.
                </li>
              </ul>
            </article>
          </div>
        </section>

        <footer className="mt-14 flex flex-col gap-3 border-t border-white/8 pt-6 font-display text-[10px] uppercase tracking-[0.28em] text-white/25 sm:flex-row sm:items-center sm:justify-between">
          <span>Space · ↑ · W jump &nbsp;|&nbsp; R restart &nbsp;|&nbsp; Esc pause &nbsp;|&nbsp; M mute</span>
          <span>Built on the grid</span>
        </footer>
      </div>
      <MadeWithDyad />
    </div>
  );
};

const MiniStat = ({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) => (
  <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3 backdrop-blur-md">
    <div className="flex items-center gap-1.5 text-white/35">{icon}</div>
    <p className="font-display mt-1.5 text-xl font-bold tabular-nums text-white">{value}</p>
    <p className="font-display text-[9px] uppercase tracking-[0.18em] text-white/35">{label}</p>
  </div>
);

/** Tiny SVG of the square head arcing over a spike, side view. */
const JumpDiagram = () => (
  <svg viewBox="0 0 260 96" className="w-full" aria-hidden="true">
    <defs>
      <linearGradient id="jump-floor" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="hsl(186 100% 57% / 0)" />
        <stop offset="50%" stopColor="hsl(186 100% 57% / 0.55)" />
        <stop offset="100%" stopColor="hsl(186 100% 57% / 0)" />
      </linearGradient>
      <linearGradient id="jump-head" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="hsl(188 100% 78%)" />
        <stop offset="100%" stopColor="hsl(198 96% 46%)" />
      </linearGradient>
    </defs>
    <line x1="6" y1="78" x2="254" y2="78" stroke="url(#jump-floor)" strokeWidth="2" />
    <path
      d="M42 74 Q 130 -8 218 74"
      fill="none"
      stroke="hsl(322 100% 66% / 0.5)"
      strokeWidth="2"
      strokeDasharray="5 7"
      strokeLinecap="round"
    />
    <path d="M128 76 L146 40 L164 76 Z" fill="hsl(322 100% 66% / 0.85)" />
    <path d="M146 48 L146 72" stroke="hsl(322 100% 96% / 0.45)" strokeWidth="1.6" />
    {/* runner: square head + legs, mid-jump */}
    <g transform="translate(30 26) rotate(-10)">
      <rect x="0" y="4" width="26" height="26" rx="7" fill="url(#jump-head)" stroke="hsl(190 100% 94%)" strokeWidth="1.4" />
      <rect x="6" y="13" width="4.5" height="7" rx="2" fill="rgba(250,253,255,0.95)" />
      <rect x="16" y="13" width="4.5" height="7" rx="2" fill="rgba(250,253,255,0.95)" />
      <rect x="7.4" y="14.2" width="2.2" height="4.2" rx="1" fill="rgba(9,6,24,0.9)" />
      <rect x="17.4" y="14.2" width="2.2" height="4.2" rx="1" fill="rgba(9,6,24,0.9)" />
      <rect x="10" y="24" width="3" height="3.4" rx="1.2" fill="rgba(9,6,24,0.55)" />
      <rect x="4" y="30" width="5" height="13" rx="2.4" fill="hsl(188 90% 56%)" />
      <rect x="17" y="30" width="5" height="13" rx="2.4" fill="hsl(198 90% 46%)" />
    </g>
    <circle cx="130" cy="20" r="3" fill="hsl(186 100% 80%)" />
  </svg>
);

export default Index;
