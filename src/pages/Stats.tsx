import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Crown, Play, RotateCcw, Skull, Swords, Timer, Trophy } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import HeroPortrait from "@/components/HeroPortrait";
import { MadeWithDyad } from "@/components/made-with-dyad";
import { CLASS_LIST, getClass } from "@/lib/classes";
import { formatClock, formatNumber } from "@/lib/palette";
import { loadRecords, resetRecords, type Records } from "@/lib/records";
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
import { cn } from "@/lib/utils";

const formatRunDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const Stats = () => {
  const [records, setRecords] = useState<Records>(() => loadRecords());

  const totals = [
    {
      label: "Best score",
      value: records.bestScore > 0 ? formatNumber(records.bestScore) : "—",
      icon: Trophy,
      color: "#f5a524",
    },
    {
      label: "Best wave",
      value: records.bestWave > 0 ? String(records.bestWave) : "—",
      icon: Crown,
      color: "#f2543d",
    },
    { label: "Total kills", value: formatNumber(records.totalKills), icon: Skull, color: "#f2543d" },
    { label: "Runs", value: String(records.totalRuns), icon: Swords, color: "#6c5ce7" },
    {
      label: "Longest run",
      value: records.bestTimeSec > 0 ? formatClock(records.bestTimeSec) : "—",
      icon: Timer,
      color: "#14b8a6",
    },
  ];

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-paper font-body text-ink">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="halftone absolute -right-24 -top-16 h-80 w-80 rounded-full opacity-60" />
        <div className="absolute -left-24 top-[30rem] h-64 w-64 rotate-12 rounded-[3rem] border-[3px] border-ink/10 bg-cream/80" />
        <div className="absolute -right-16 bottom-10 h-56 w-56 -rotate-12 rounded-full bg-amber/20" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-8 pt-4 sm:px-6 sm:pt-5">
        <header className="flex items-center justify-between gap-3">
          <BrandMark />
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl ink-border bg-paper px-3.5 font-display text-[11px] font-bold uppercase tracking-[0.16em] ink-shadow-sm transition-transform hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={3} /> Base
          </Link>
        </header>

        <section className="mt-8 animate-glide-in sm:mt-10">
          <p className="font-display text-[10px] font-bold uppercase tracking-[0.28em] text-ink/50">
            Local scrapbook
          </p>
          <h1 className="mt-1.5 font-bang text-4xl leading-[0.9] sm:text-6xl">
            YOUR <span className="text-coral">RECORD</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink/70 sm:text-base">
            Every run is saved in this browser, not on a server. Hit reset whenever you want a clean slate.
          </p>
        </section>

        {/* totals */}
        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {totals.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="relative overflow-hidden rounded-2xl ink-border bg-paper p-3 pt-4 ink-shadow-sm">
                <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: item.color }} />
                <div className="flex items-center gap-2">
                  <span
                    className="grid h-8 w-8 shrink-0 -rotate-3 place-items-center rounded-lg ink-border"
                    style={{ background: item.color }}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2.8} />
                  </span>
                  <p className="font-display text-[9px] font-bold uppercase leading-tight tracking-[0.16em] text-ink/55">
                    {item.label}
                  </p>
                </div>
                <p className="mt-2 font-bang text-2xl leading-none tabular">{item.value}</p>
              </div>
            );
          })}
        </section>

        {/* per hero */}
        <section className="mt-10">
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-bang text-2xl leading-none sm:text-3xl">BY HERO</h2>
            <span className="hidden font-display text-[10px] font-bold uppercase tracking-[0.2em] text-ink/45 sm:block">
              4 mechanics · 1 scrapyard
            </span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CLASS_LIST.map((hero) => {
              const rec = records.perClass[hero.id];
              return (
                <article key={hero.id} className="flex flex-col rounded-3xl ink-border bg-paper p-3 ink-shadow-sm">
                  <div className="flex items-center gap-3">
                    <HeroPortrait classId={hero.id} className="h-20 w-auto shrink-0 -rotate-2" />
                    <div className="min-w-0">
                      <h3 className="font-bang text-2xl leading-none">{hero.name}</h3>
                      <p className="mt-1 font-display text-[9px] font-bold uppercase tracking-[0.16em] text-ink/55">
                        {hero.role}
                      </p>
                      <p className="mt-1.5 font-display text-[10px] font-semibold text-ink/65">
                        {rec.runs} {rec.runs === 1 ? "run" : "runs"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border-2 border-ink bg-cream px-2 py-1.5">
                      <p className="font-display text-[8px] font-bold uppercase tracking-[0.16em] text-ink/55">
                        Best wave
                      </p>
                      <p className="font-bang text-lg leading-tight tabular">{rec.bestWave > 0 ? rec.bestWave : "—"}</p>
                    </div>
                    <div className="rounded-xl border-2 border-ink bg-cream px-2 py-1.5">
                      <p className="font-display text-[8px] font-bold uppercase tracking-[0.16em] text-ink/55">
                        Best score
                      </p>
                      <p className="font-bang text-lg leading-tight tabular">
                        {rec.bestScore > 0 ? formatNumber(rec.bestScore) : "—"}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={`/play/${hero.id}`}
                    className="mt-3 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl ink-border bg-ink font-display text-[10px] font-bold uppercase tracking-[0.14em] text-paper ink-shadow-sm transition-transform hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    <Play className="h-3 w-3" strokeWidth={3} fill="currentColor" /> Deploy {hero.name}
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        {/* recent runs */}
        <section className="mt-10">
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-bang text-2xl leading-none sm:text-3xl">RECENT RUNS</h2>
            <span className="hidden font-display text-[10px] font-bold uppercase tracking-[0.2em] text-ink/45 sm:block">
              Last {records.recent.length || 0} of 12
            </span>
          </div>

          {records.recent.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-3xl border-[3px] border-dashed border-ink/30 bg-cream/60 px-5 py-9 text-center">
              <span className="grid h-14 w-14 -rotate-6 place-items-center rounded-2xl ink-border bg-amber ink-shadow-sm">
                <Skull className="h-7 w-7" strokeWidth={2.8} />
              </span>
              <p className="font-bang text-2xl leading-none">NOTHING SCRAPPED YET</p>
              <p className="max-w-xs text-sm text-ink/65">
                Survive a few waves and your runs will show up here.
              </p>
              <Button
                asChild
                className="mt-1 h-11 cursor-pointer rounded-xl border-[3px] border-ink bg-amber px-5 font-display text-xs font-bold uppercase tracking-[0.14em] text-ink ink-shadow-sm hover:bg-[#ffb937]"
              >
                <Link to="/">
                  <Play className="h-3.5 w-3.5" strokeWidth={3} fill="currentColor" /> Pick a hero
                </Link>
              </Button>
            </div>
          ) : (
            <div className="mt-4 overflow-hidden rounded-3xl ink-border bg-paper ink-shadow-sm">
              {records.recent.map((run, index) => {
                const cls = getClass(run.classId);
                return (
                  <div
                    key={run.id}
                    className={cn(
                      "flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-3 sm:flex-nowrap sm:px-4",
                      index > 0 && "border-t-2 border-ink/10",
                    )}
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 -rotate-3 place-items-center rounded-lg ink-border font-bang text-sm leading-none"
                      style={{ background: cls.color }}
                    >
                      {cls.name.slice(0, 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-xs font-bold uppercase tracking-[0.12em]">{cls.name}</span>
                        <span className="rounded-md bg-ink px-1.5 py-0.5 font-display text-[8px] font-bold uppercase leading-none tracking-[0.12em] text-amber">
                          Wave {run.wave}
                        </span>
                      </div>
                      <p className="mt-1 font-display text-[9px] font-bold uppercase tracking-[0.1em] text-ink/55">
                        {run.kills} kills · lvl {run.level} · {formatClock(run.timeSec)} · {formatRunDate(run.date)}
                      </p>
                    </div>
                    <p className="shrink-0 font-bang text-xl leading-none tabular">{formatNumber(run.score)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* reset */}
        <section className="mt-10 flex flex-col gap-3 rounded-3xl ink-border bg-paper p-4 ink-shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-[0.14em]">Reset records</p>
            <p className="mt-1 text-xs text-ink/65">
              Wipes best scores, wave records, totals and recent runs from this browser.
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="h-11 shrink-0 cursor-pointer rounded-xl border-[3px] border-ink bg-paper px-4 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-ink ink-shadow-sm hover:bg-cream hover:text-ink"
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" strokeWidth={3} /> Reset all
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-3xl border-[3px] border-ink bg-paper text-ink shadow-[8px_8px_0_0_#1b1a2e]">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-bang text-2xl uppercase leading-none">
                  Wipe every record?
                </AlertDialogTitle>
                <AlertDialogDescription className="font-body text-sm text-ink/70">
                  Every best score, best wave and recent run will be permanently deleted from this browser.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-xl border-2 border-ink bg-paper font-display text-xs font-bold uppercase tracking-[0.12em] text-ink hover:bg-cream hover:text-ink">
                  Keep it
                </AlertDialogCancel>
                <AlertDialogAction
                  className="rounded-xl border-2 border-ink bg-[#d93a26] font-display text-xs font-bold uppercase tracking-[0.12em] text-paper hover:bg-[#c5321f]"
                  onClick={() => setRecords(resetRecords())}
                >
                  Wipe records
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>

        <footer className="mt-10 flex flex-col gap-2 border-t-[3px] border-ink/15 pt-5 font-display text-[10px] font-bold uppercase tracking-[0.18em] text-ink/50 sm:flex-row sm:items-center sm:justify-between">
          <span>RUSTLINE · local scrapbook</span>
          <span>Records never leave this device</span>
        </footer>
        <MadeWithDyad />
      </div>
    </div>
  );
};

export default Stats;
