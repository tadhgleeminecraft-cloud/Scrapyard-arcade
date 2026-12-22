import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Check,
  Crown,
  Play,
  Skull,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import BrandMark from "@/components/BrandMark";
import HeroPortrait from "@/components/HeroPortrait";
import { MadeWithDyad } from "@/components/made-with-dyad";
import { CLASS_LIST, getClass, type ClassId } from "@/lib/classes";
import { formatNumber } from "@/lib/palette";
import { loadRecords, type Records } from "@/lib/records";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    title: "Loot that rolls itself",
    body: "Sidearms to thumpers, common to legendary, with stackable modifiers and elemental ammo — fire, shock, cryo and acid. Swap mid-fight and your old iron stays on the ground.",
    color: "#3b9dff",
    icon: Sparkles,
  },
  {
    title: "One loud trick each",
    body: "Arc turret, phase dash, rampage or aegis pulse. Every hero also carries a passive that quietly bends the rules.",
    color: "#f5a524",
    icon: Zap,
  },
  {
    title: "FOREMAN every 5th wave",
    body: "A walking wrecking machine with bullet rings, adds and ground slams. Chip him to half health and he stops being polite.",
    color: "#f2543d",
    icon: Crown,
  },
  {
    title: "It only gets meaner",
    body: "Every wave hits harder and pays better. Level up mid-fight to patch your health and crank your damage.",
    color: "#2fbf71",
    icon: TrendingUp,
  },
];

const DESKTOP_KEYS: { keys: string[]; label: string }[] = [
  { keys: ["W", "A", "S", "D"], label: "Move (arrows work too)" },
  { keys: ["Mouse"], label: "Aim — hold left button to fire" },
  { keys: ["Space"], label: "Hero ability" },
  { keys: ["R"], label: "Reload" },
  { keys: ["Q"], label: "Swap weapon slot" },
  { keys: ["E"], label: "Swap with loot on the ground" },
  { keys: ["1", "2"], label: "Pick a weapon slot" },
  { keys: ["Esc"], label: "Pause · M mutes" },
];

const Index = () => {
  const records = useMemo<Records>(() => loadRecords(), []);
  const [selected, setSelected] = useState<ClassId>("bolt");
  const active = getClass(selected);

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-paper font-body text-ink">
      {/* decorative shapes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="halftone absolute -right-24 top-20 h-80 w-80 rounded-full opacity-60" />
        <div className="absolute -left-28 top-[34rem] h-72 w-72 rotate-12 rounded-[3rem] border-[3px] border-ink/10 bg-cream/80" />
        <div className="absolute -right-20 top-[74rem] h-64 w-64 -rotate-12 rounded-[2.5rem] bg-teal/10" />
        <div className="absolute -left-16 bottom-24 h-56 w-56 rotate-6 rounded-full bg-amber/20" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        {/* ------------------------------------------------ header */}
        <header className="flex items-center justify-between gap-3 py-4 sm:py-5">
          <BrandMark />
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border-2 border-ink/15 px-3 py-1.5 font-display text-[9px] font-bold uppercase tracking-[0.18em] text-ink/60 md:block">
              Free · in-browser · local saves
            </span>
            <Link
              to="/stats"
              className="inline-flex h-10 items-center gap-2 rounded-xl ink-border bg-paper px-3.5 font-display text-[11px] font-bold uppercase tracking-[0.16em] ink-shadow-sm transition-transform hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <BarChart3 className="h-4 w-4" strokeWidth={2.8} /> Records
            </Link>
          </div>
        </header>

        {/* ------------------------------------------------ hero */}
        <section className="mt-6 grid items-center gap-10 lg:mt-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
          <div className="animate-glide-in">
            <div className="inline-flex items-center gap-2 rounded-full ink-border bg-paper px-3 py-1.5 ink-shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-coral" strokeWidth={2.8} />
              <span className="font-display text-[9px] font-bold uppercase tracking-[0.2em] sm:text-[10px]">
                3D arena looter-shooter
              </span>
            </div>

            <h1 className="mt-4 font-bang text-[clamp(3.4rem,13vw,6.6rem)] leading-[0.86] tracking-tight">
              <span className="block text-ink" style={{ textShadow: "5px 5px 0 #f5a524" }}>
                RUST
              </span>
              <span
                className="block text-coral"
                style={{
                  WebkitTextStroke: "2px #1b1a2e",
                  paintOrder: "stroke fill",
                  textShadow: "6px 6px 0 #1b1a2e",
                }}
              >
                LINE
              </span>
            </h1>

            <p className="mt-3 font-display text-xl font-bold uppercase leading-tight tracking-wide sm:text-2xl">
              Loot. Shoot. <span className="bg-amber px-1.5">Survive the scrapyard.</span>
            </p>

            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink/75 sm:text-base">
              Endless waves of scrap-born machines, procedurally rolled guns that completely change how you fight,
              and a very large boss called FOREMAN who kicks the gate down every fifth wave. Pick a hero and drop
              straight into the yard.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to={`/play/${selected}`}
                className="group inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl ink-border bg-amber px-6 py-3 font-bang text-lg uppercase tracking-wide ink-shadow transition-transform hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
              >
                <Play className="h-5 w-5" strokeWidth={3} fill="currentColor" />
                Play as {active.name}
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" strokeWidth={3} />
              </Link>
              <a
                href="#crew"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl ink-border bg-paper px-5 font-display text-xs font-bold uppercase tracking-[0.16em] ink-shadow-sm transition-transform hover:-translate-y-0.5"
              >
                <Users className="h-4 w-4" strokeWidth={2.8} /> Meet the crew
              </a>
            </div>

            <div className="mt-7 grid max-w-md grid-cols-3 gap-2.5">
              <MiniStat
                label="Best score"
                value={records.bestScore > 0 ? formatNumber(records.bestScore) : "—"}
                color="#f5a524"
              />
              <MiniStat
                label="Best wave"
                value={records.bestWave > 0 ? String(records.bestWave) : "—"}
                color="#14b8a6"
              />
              <MiniStat label="Runs" value={String(records.totalRuns)} color="#f2543d" />
            </div>
          </div>

          {/* poster */}
          <div className="relative mx-auto w-full max-w-[22rem] animate-glide-in sm:max-w-sm lg:max-w-[26rem]">
            <div
              className="absolute inset-0 rotate-3 rounded-[2rem] ink-border"
              style={{ background: active.color }}
              aria-hidden="true"
            />
            <div
              className="halftone absolute inset-0 -rotate-1 rounded-[2rem] border-[3px] border-ink/20 bg-cream/70"
              aria-hidden="true"
            />
            <div className="relative -rotate-1 rounded-[2rem] ink-border bg-paper p-3 ink-shadow-lg">
              <div className="flex items-center justify-between gap-2 px-1 pb-2">
                <span
                  className="rounded-lg ink-border px-2 py-1 font-display text-[9px] font-bold uppercase leading-none tracking-[0.16em] transition-colors"
                  style={{ background: active.color }}
                >
                  {active.role}
                </span>
                <span className="font-bang text-xl leading-none">{active.name}</span>
              </div>
              <HeroPortrait classId={selected} className="w-full" />
              <div className="mt-3 flex items-end justify-between gap-2 px-1 pb-1">
                <p className="font-display text-[10px] font-bold uppercase leading-snug tracking-[0.12em] text-ink/65">
                  {active.tagline}
                </p>
                <span className="shrink-0 rounded-full ink-border bg-ink px-2.5 py-1.5 font-display text-[9px] font-bold uppercase leading-none tracking-[0.12em] text-amber">
                  {active.ability.name}
                </span>
              </div>
            </div>

            <div className="absolute -left-3 top-14 -rotate-6 rounded-xl ink-border bg-coral px-3 py-1.5 font-bang text-xs uppercase leading-none text-paper ink-shadow-sm sm:text-sm">
              Boss every 5 waves
            </div>
            <div className="absolute -right-2 bottom-24 rotate-3 rounded-xl ink-border bg-teal px-3 py-1.5 font-bang text-xs uppercase leading-none ink-shadow-sm sm:text-sm">
              5 rarities · 6 mods
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ hero picker */}
        <section id="crew" className="mt-16 scroll-mt-4 sm:mt-24">
          <div className="max-w-2xl">
            <p className="font-display text-[10px] font-bold uppercase tracking-[0.28em] text-ink/50">
              Choose your mechanic
            </p>
            <h2 className="mt-1.5 font-bang text-3xl leading-[0.95] sm:text-5xl">
              FOUR HEROES.
              <br />
              <span className="text-coral">FOUR WAYS TO MAKE A MESS.</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/70 sm:text-base">
              Hover or tap a card to preview them in the poster. Every hero starts with the same trusty Scrap Rook
              and a backup repeater — what you turn them into is between you and the loot gods.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {CLASS_LIST.map((hero) => {
              const isSelected = selected === hero.id;
              const rec = records.perClass[hero.id];
              return (
                <div
                  key={hero.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`Preview ${hero.name}`}
                  onMouseEnter={() => setSelected(hero.id)}
                  onFocus={() => setSelected(hero.id)}
                  onClick={() => setSelected(hero.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelected(hero.id);
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer flex-col rounded-3xl ink-border bg-paper p-3 text-left outline-none transition-all duration-200 focus-visible:ring-4 focus-visible:ring-amber",
                    isSelected ? "-translate-y-1.5 ink-shadow-lg" : "ink-shadow-sm hover:-translate-y-1",
                  )}
                >
                  <div className="relative">
                    <HeroPortrait classId={hero.id} className="w-full" />
                    {isSelected && (
                      <span className="absolute -right-2 -top-2 grid h-8 w-8 -rotate-6 place-items-center rounded-full ink-border bg-amber ink-shadow-sm">
                        <Check className="h-4 w-4" strokeWidth={4} />
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-2">
                    <h3 className="font-bang text-2xl leading-none">{hero.name}</h3>
                    <span
                      className="shrink-0 rounded-lg ink-border px-2 py-1 font-display text-[9px] font-bold uppercase leading-none tracking-[0.12em]"
                      style={{ background: hero.color }}
                    >
                      {hero.role}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-snug text-ink/75">{hero.tagline}</p>

                  <div className="mt-3 space-y-1.5">
                    <StatPips label="Power" value={hero.stats.power} color={hero.color} />
                    <StatPips label="Speed" value={hero.stats.speed} color={hero.color} />
                    <StatPips label="Armor" value={hero.stats.armor} color={hero.color} />
                  </div>

                  <div className="mt-3 rounded-xl border-2 border-ink bg-cream px-2.5 py-2">
                    <p className="font-display text-[8px] font-bold uppercase tracking-[0.18em] text-ink/55">Ability</p>
                    <p className="font-display text-xs font-bold uppercase tracking-wide">{hero.ability.name}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink/70">{hero.ability.desc}</p>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <p className="font-display text-[9px] font-bold uppercase leading-tight tracking-[0.1em] text-ink/55">
                      {rec.bestWave > 0 ? (
                        <>
                          Best: wave {rec.bestWave}
                          <br />
                          {formatNumber(rec.bestScore)} pts
                        </>
                      ) : (
                        "No runs yet"
                      )}
                    </p>
                    <Link
                      to={`/play/${hero.id}`}
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl ink-border bg-ink px-3 py-2 font-display text-[10px] font-bold uppercase tracking-[0.14em] text-paper ink-shadow-sm transition-transform hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                    >
                      <Play className="h-3 w-3" strokeWidth={3} fill="currentColor" /> Deploy
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ------------------------------------------------ the loop */}
        <section className="mt-16 sm:mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-display text-[10px] font-bold uppercase tracking-[0.28em] text-ink/50">The loop</p>
              <h2 className="mt-1.5 font-bang text-3xl leading-none sm:text-4xl">SCRAP. LOOT. REPEAT.</h2>
            </div>
            <p className="max-w-sm text-sm text-ink/65">
              No menus between waves, no loadouts to fuss over. Everything you need is lying on the arena floor.
            </p>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="rounded-3xl ink-border bg-paper p-4 ink-shadow-sm">
                  <span
                    className="grid h-11 w-11 -rotate-3 place-items-center rounded-xl ink-border ink-shadow-sm"
                    style={{ background: feature.color }}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.8} />
                  </span>
                  <h3 className="mt-3 font-bang text-xl leading-none">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-snug text-ink/70">{feature.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ------------------------------------------------ how to play */}
        <section id="how" className="mt-16 scroll-mt-4 sm:mt-24">
          <div className="relative overflow-hidden rounded-[2rem] ink-border bg-ink p-5 text-paper ink-shadow-lg sm:p-7">
            <div className="halftone-light pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
            <div className="relative grid gap-7 md:grid-cols-2">
              <div>
                <p className="font-display text-[10px] font-bold uppercase tracking-[0.28em] text-amber">
                  Keyboard + mouse
                </p>
                <h2 className="mt-1.5 font-bang text-3xl leading-none sm:text-4xl">HOW TO STAY UNSCRAPPED</h2>
                <div className="mt-4">
                  {DESKTOP_KEYS.map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-paper/10 py-2 first:pt-0 last:border-b-0"
                    >
                      <span className="font-display text-xs font-semibold text-paper/80">{row.label}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        {row.keys.map((key) => (
                          <kbd
                            key={key}
                            className="inline-grid h-7 min-w-7 place-items-center rounded-lg border-2 border-paper bg-paper px-1.5 font-display text-[10px] font-bold uppercase leading-none text-ink"
                          >
                            {key}
                          </kbd>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div className="rounded-2xl border-2 border-paper/25 bg-paper/10 p-4">
                  <p className="font-display text-[10px] font-bold uppercase tracking-[0.24em] text-amber">
                    On a phone or tablet
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-paper/85">
                    Put your left thumb on the pad to move. Aim and fire are automatic — just keep your distance and
                    keep moving. Tap the big button for your hero ability, and the smaller ones to reload or swap.
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-paper/25 bg-paper/10 p-4">
                  <p className="font-display text-[10px] font-bold uppercase tracking-[0.24em] text-amber">
                    Three things that keep you alive
                  </p>
                  <ul className="mt-2 space-y-2 text-sm leading-snug text-paper/85">
                    <li className="flex gap-2.5">
                      <Skull className="mt-0.5 h-4 w-4 shrink-0 text-coral" strokeWidth={2.8} />
                      Red circles on the floor mean a slam is coming. Walk out before it lands.
                    </li>
                    <li className="flex gap-2.5">
                      <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber" strokeWidth={2.8} />
                      Health and shield pickups are walk-over. Weapons are not — stand on one and press Swap.
                    </li>
                    <li className="flex gap-2.5">
                      <Crown className="mt-0.5 h-4 w-4 shrink-0 text-coral" strokeWidth={2.8} />
                      Every fifth wave is FOREMAN. He drops rare loot — and swings harder below half health.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ final CTA */}
        <section className="relative mt-10 overflow-hidden rounded-[2rem] ink-border bg-[#ffd166] p-5 ink-shadow-lg sm:mt-14 sm:p-8">
          <div className="halftone pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-[10px] font-bold uppercase tracking-[0.24em] text-ink/60">
                Scrap's waiting
              </p>
              <h2 className="mt-1 font-bang text-3xl leading-[0.95] sm:text-5xl">
                READY TO
                <br />
                DROP IN?
              </h2>
            </div>
            <Link
              to={`/play/${selected}`}
              className="group inline-flex min-h-14 shrink-0 items-center justify-center gap-2.5 rounded-2xl ink-border bg-ink px-6 py-3 font-bang text-lg uppercase tracking-wide text-paper ink-shadow transition-transform hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
            >
              <Play className="h-5 w-5" strokeWidth={3} fill="currentColor" />
              {active.name} · Deploy
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" strokeWidth={3} />
            </Link>
          </div>
        </section>

        <footer className="mt-10 flex flex-col gap-2 border-t-[3px] border-ink/15 pt-5 font-display text-[10px] font-bold uppercase tracking-[0.18em] text-ink/50 sm:flex-row sm:items-center sm:justify-between">
          <span>RUSTLINE · an original 3D arena shooter</span>
          <span>Runs in your browser · records stay on this device</span>
        </footer>
        <MadeWithDyad />
      </div>
    </div>
  );
};

const MiniStat = ({ label, value, color }: { label: string; value: string; color: string }) => (
  <div className="relative overflow-hidden rounded-2xl ink-border bg-paper px-3 pb-2.5 pt-3 ink-shadow-sm">
    <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: color }} />
    <p className="font-bang text-xl leading-none tabular sm:text-2xl">{value}</p>
    <p className="mt-1 font-display text-[9px] font-bold uppercase tracking-[0.16em] text-ink/55">{label}</p>
  </div>
);

const StatPips = ({ label, value, color }: { label: string; value: number; color: string }) => (
  <div className="flex items-center gap-2">
    <span className="w-11 font-display text-[9px] font-bold uppercase tracking-[0.12em] text-ink/55">{label}</span>
    <span className="flex gap-1">
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn("h-2.5 w-4 rounded-[3px] border-2 border-ink", i >= value && "bg-paper")}
          style={i < value ? { background: color } : undefined}
        />
      ))}
    </span>
  </div>
);

export default Index;
