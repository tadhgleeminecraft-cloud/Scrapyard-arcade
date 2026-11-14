import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Flame, Footprints, RotateCcw, Skull, Timer, Trophy, Zap } from "lucide-react";
import SynthBackdrop from "@/components/SynthBackdrop";
import SquareHeadMark from "@/components/SquareHeadMark";
import { LEVELS } from "@/lib/levels";
import { formatDuration, formatMs, hv, levelAccent } from "@/lib/palette";
import { loadStats, resetStats, totalBest, type GameStats } from "@/lib/stats";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const Stats = () => {
  const [stats, setStats] = useState<GameStats>(() => loadStats());
  const overall = useMemo(() => totalBest(stats), [stats]);

  const totals = [
    { label: "Attempts", value: String(stats.attempts), icon: <Zap className="h-4 w-4" /> },
    { label: "Wipeouts", value: String(stats.deaths), icon: <Skull className="h-4 w-4" /> },
    { label: "Jumps", value: String(stats.jumps), icon: <Footprints className="h-4 w-4" /> },
    { label: "Clears", value: String(stats.completions), icon: <Trophy className="h-4 w-4" /> },
    { label: "Time on grid", value: formatDuration(stats.playTimeMs), icon: <Timer className="h-4 w-4" /> },
    { label: "Avg. best", value: `${overall}%`, icon: <Flame className="h-4 w-4" /> },
  ];

  return (
    <div className="relative min-h-[100dvh] bg-[#05030f] text-white">
      <SynthBackdrop hue={268} />
      <div className="scanlines pointer-events-none absolute inset-0" />

      <div className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">
        <header className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-sm text-white/70 backdrop-blur-md transition hover:border-white/25 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="font-display text-[11px] uppercase tracking-[0.16em]">Levels</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <SquareHeadMark size={34} hue={268} />
            <span className="font-display text-[10px] uppercase tracking-[0.34em] text-white/35">Runner stats</span>
          </div>
        </header>

        <section className="mt-10 animate-glide-in">
          <h1 className="font-display text-[clamp(2rem,6vw,3rem)] font-bold uppercase leading-none tracking-[0.04em] text-white">
            Your record
          </h1>
          <p className="mt-2 text-sm text-white/50">
            Everything is stored locally in this browser — wipe it whenever you want a clean slate.
          </p>
        </section>

        <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {totals.map((item) => (
            <div
              key={item.label}
              className="rounded-3xl border border-white/10 bg-white/[0.035] p-4 backdrop-blur-md"
            >
              <div className="flex items-center gap-2 text-[#22e6ff]">{item.icon}</div>
              <p className="font-display mt-2.5 text-2xl font-bold tabular-nums text-white">{item.value}</p>
              <p className="font-display mt-0.5 text-[9px] uppercase tracking-[0.2em] text-white/35">{item.label}</p>
            </div>
          ))}
        </section>

        <section className="mt-10">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.26em] text-white/80">Per level</h2>
          <div className="mt-4 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.025] backdrop-blur-md">
            {LEVELS.map((level, index) => {
              const record = stats.levels[level.id];
              const best = record?.bestPercent ?? 0;
              const accent = levelAccent(level.hue);
              return (
                <div
                  key={level.id}
                  className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5 ${
                    index > 0 ? "border-t border-white/8" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: accent.solid, boxShadow: `0 0 10px ${accent.solid}` }}
                      />
                      <p className="font-display truncate text-sm font-semibold uppercase tracking-[0.08em] text-white">
                        {level.name}
                      </p>
                      <span className="font-display shrink-0 text-[9px] uppercase tracking-[0.16em] text-white/30">
                        {level.difficulty}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(best, 1.5)}%`,
                          background: `linear-gradient(90deg, ${accent.solid}, ${hv((level.hue + 60) % 360, 100, 70)})`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-4 font-display text-[11px] tabular-nums text-white/55">
                    <Metric label="Best" value={`${best}%`} highlight={best >= 100} />
                    <Metric label="Tries" value={String(record?.attempts ?? 0)} />
                    <Metric label="Time" value={formatMs(record?.bestTimeMs ?? null)} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-10 flex flex-col gap-3 rounded-3xl border border-white/10 bg-white/[0.025] p-5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-white/80">Reset progress</p>
            <p className="mt-1 text-xs text-white/40">Clears best scores, attempts and totals for every level.</p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="h-11 rounded-2xl border-red-400/30 bg-red-400/10 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-red-200 hover:bg-red-400/20 hover:text-red-100"
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" />
                Reset all
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-3xl border-white/12 bg-[#0b0720] text-white">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-display uppercase tracking-[0.1em]">
                  Wipe every record?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-white/55">
                  Your best percentages, attempt counts and totals will be permanently deleted from this browser.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-xl border-white/15 bg-transparent text-white/70 hover:bg-white/10 hover:text-white">
                  Keep it
                </AlertDialogCancel>
                <AlertDialogAction
                  className="rounded-xl bg-red-500 text-white hover:bg-red-400"
                  onClick={() => setStats(resetStats())}
                >
                  Wipe records
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      </div>
    </div>
  );
};

const Metric = ({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) => (
  <div className="text-right">
    <p className="text-[9px] uppercase tracking-[0.16em] text-white/30">{label}</p>
    <p className={`mt-0.5 font-semibold ${highlight ? "text-emerald-300" : "text-white/80"}`}>{value}</p>
  </div>
);

export default Stats;
