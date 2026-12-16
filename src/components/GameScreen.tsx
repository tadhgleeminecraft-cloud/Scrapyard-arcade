import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  Flag,
  Footprints,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Game, STEP, type Status } from "@/game/engine";
import { LevelMusic } from "@/game/music";
import { drawScene } from "@/game/renderer2d";
import SquareHeadMark from "@/components/SquareHeadMark";
import { loadMuted, saveMuted } from "@/lib/audioPrefs";
import { LEVELS, type Level } from "@/lib/levels";
import { hv, levelAccent } from "@/lib/palette";
import { recordAttempt, recordDeath, recordWin } from "@/lib/stats";
import { Button } from "@/components/ui/button";

interface Props {
  level: Level;
  practice: boolean;
}

interface UiState {
  status: Status;
  progress: number;
  attempts: number;
  jumps: number;
  runMs: number;
  checkpointZ: number;
}

const GameScreen = ({ level, practice }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const musicRef = useRef<LevelMusic | null>(null);
  const deathAtRef = useRef(-1);
  const pausedRef = useRef(false);

  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(loadMuted);
  const mutedRef = useRef(muted);
  const [ui, setUi] = useState<UiState>({
    status: "ready",
    progress: 0,
    attempts: 1,
    jumps: 0,
    runMs: 0,
    checkpointZ: 0,
  });

  const accent = levelAccent(level.hue);
  const spikeColor = hv((level.hue + 152) % 360, 100, 62);
  const nextLevel = LEVELS[LEVELS.findIndex((l) => l.id === level.id) + 1];

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    mutedRef.current = muted;
    musicRef.current?.setMuted(muted);
    saveMuted(muted);
  }, [muted]);

  // Each level owns its own generated track.
  useEffect(() => {
    const music = new LevelMusic(level);
    music.setMuted(mutedRef.current);
    musicRef.current = music;
    return () => {
      music.dispose();
      musicRef.current = null;
    };
  }, [level]);

  useEffect(() => {
    const music = musicRef.current;
    if (!music) return;
    if (paused) music.stop();
    else if (gameRef.current?.status === "running") music.play();
  }, [paused]);

  const restart = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    recordAttempt(level.id);
    deathAtRef.current = -1;
    game.restart(practice);
    if (!pausedRef.current) musicRef.current?.play();
    setUi((prev) => ({ ...prev, status: "running", attempts: game.attempts }));
  }, [level.id, practice]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const game = new Game(level, practice);
    gameRef.current = game;
    deathAtRef.current = -1;
    recordAttempt(level.id);
    setUi({
      status: game.status,
      progress: 0,
      attempts: game.attempts,
      jumps: 0,
      runMs: 0,
      checkpointZ: 0,
    });

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let prevStatus: Status = game.status;
    let width = 0;
    let height = 0;
    let pubProgress = -1;
    let pubStatus: Status | null = null;
    let pubAttempts = -1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = wrap.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    const loop = (now: number) => {
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
      last = now;

      if (!pausedRef.current && game.status === "running") {
        acc += dt;
        let guard = 0;
        while (acc >= STEP && guard < 12) {
          game.step(STEP);
          acc -= STEP;
          guard += 1;
        }
        if (game.status !== "running") acc = 0;
      }

      if (game.status !== prevStatus) {
        if (game.status === "dead") {
          deathAtRef.current = now;
          musicRef.current?.stop(0.12);
          recordDeath(level.id, game.progress * 100, game.jumps, game.runMs);
        } else if (game.status === "won") {
          recordWin(level.id, game.jumps, game.runMs);
        }
        prevStatus = game.status;
      }

      const rounded = Math.round(game.progress * 400) / 4;
      if (rounded !== pubProgress || game.status !== pubStatus || game.attempts !== pubAttempts) {
        pubProgress = rounded;
        pubStatus = game.status;
        pubAttempts = game.attempts;
        setUi({
          status: game.status,
          progress: game.progress,
          attempts: game.attempts,
          jumps: game.jumps,
          runMs: game.runMs,
          checkpointZ: game.checkpointZ,
        });
      }

      drawScene(ctx, width, height, {
        level,
        z: game.z,
        y: game.y,
        vy: game.vy,
        deathAge: deathAtRef.current >= 0 ? (now - deathAtRef.current) / 1000 : -1,
        time: now / 1000,
        practice,
        checkpointZ: game.checkpointZ,
      });

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      gameRef.current = null;
    };
  }, [level, practice]);

  const handleAction = useCallback(() => {
    const game = gameRef.current;
    if (!game || pausedRef.current) return;
    if (game.status === "ready") {
      game.start();
      musicRef.current?.play();
      return;
    }
    if (game.status === "running") {
      game.jump();
      return;
    }
    if (game.status === "dead" && performance.now() - deathAtRef.current > 260) {
      restart();
    }
  }, [restart]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") {
        event.preventDefault();
        handleAction();
      }
      if (event.code === "KeyR") {
        restart();
      }
      if (event.code === "KeyM") {
        setMuted((m) => !m);
      }
      if (event.code === "Escape") {
        const game = gameRef.current;
        if (game && (game.status === "running" || game.status === "ready")) {
          setPaused((p) => !p);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleAction, restart]);

  const percent = Math.round(ui.progress * 100);
  const isNewBest = ui.status === "won" || percent >= 100;

  return (
    <div
      ref={wrapRef}
      className="no-touch-callout relative h-[100dvh] w-full overflow-hidden bg-[#05030f] select-none"
      onPointerDown={(event) => {
        if (event.button !== 0 && event.pointerType === "mouse") return;
        handleAction();
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
      <div className="scanlines pointer-events-none absolute inset-0" />

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="pointer-events-auto flex items-center gap-2">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-2xl border border-white/15 bg-black/40 text-white/80 backdrop-blur-md hover:bg-white/10 hover:text-white"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Link to="/" aria-label="Back to levels">
              <ChevronLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="rounded-2xl border border-white/12 bg-black/40 px-3 py-1.5 backdrop-blur-md">
            <p className="font-display text-[11px] uppercase tracking-[0.22em] text-white/45">
              {level.difficulty}
            </p>
            <p className="font-display text-sm font-semibold leading-tight text-white">{level.name}</p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {practice && (
            <div
              className="flex items-center gap-1.5 rounded-2xl border px-3 py-2 backdrop-blur-md"
              style={{ borderColor: "hsl(150 90% 60% / 0.5)", background: "hsl(150 90% 40% / 0.16)" }}
            >
              <Flag className="h-3.5 w-3.5" style={{ color: "hsl(150 90% 68%)" }} />
              <span className="font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">
                Practice
              </span>
            </div>
          )}
          <div className="hidden items-center gap-1.5 rounded-2xl border border-white/12 bg-black/40 px-3 py-2 backdrop-blur-md sm:flex">
            <RotateCcw className="h-3.5 w-3.5 text-white/50" />
            <span className="font-display text-xs font-semibold text-white/80">{ui.attempts}</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-2xl border border-white/15 bg-black/40 text-white/80 backdrop-blur-md hover:bg-white/10 hover:text-white"
            onClick={() => setMuted((m) => !m)}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={muted ? "Unmute music" : "Mute music"}
            aria-pressed={muted}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-white/45" />
            ) : (
              <Volume2 className="h-4 w-4" style={{ color: accent.bright }} />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-2xl border border-white/15 bg-black/40 text-white/80 backdrop-blur-md hover:bg-white/10 hover:text-white"
            onClick={() => {
              const game = gameRef.current;
              if (game && (game.status === "running" || game.status === "ready")) {
                setPaused((p) => !p);
              }
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label="Pause"
          >
            <Pause className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* progress bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3 sm:p-5">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <span className="font-display text-xs font-semibold tabular-nums text-white/60">
            {percent.toString().padStart(2, "0")}%
          </span>
          <div className="relative h-2.5 flex-1 overflow-hidden rounded-full border border-white/12 bg-black/50 backdrop-blur">
            <div
              className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-100 ease-linear"
              style={{
                width: `${Math.max(percent, 1.5)}%`,
                background: `linear-gradient(90deg, ${hv(level.hue, 100, 55)} 0%, ${hv((level.hue + 60) % 360, 100, 68)} 100%)`,
                boxShadow: accent.glow,
              }}
            />
            {practice &&
              level.checkpoints.map((cp) => (
                <span
                  key={cp}
                  className="absolute top-0 h-full w-px"
                  style={{
                    left: `${Math.min(100, (cp / level.length) * 100)}%`,
                    background: "hsl(150 90% 70% / 0.7)",
                  }}
                />
              ))}
          </div>
          <span className="hidden font-display text-[11px] uppercase tracking-[0.2em] text-white/40 sm:block">
            {level.speed.toFixed(1)} u/s
          </span>
        </div>
      </div>

      {/* overlays */}
      {paused && (
        <Overlay>
          <p className="font-display text-xs uppercase tracking-[0.4em] text-white/45">System hold</p>
          <h2 className="font-display mt-2 text-4xl font-bold text-white text-glow">PAUSED</h2>
          <div className="mt-7 flex flex-col gap-2.5">
            <Button
              className="h-12 rounded-2xl font-display text-sm font-semibold uppercase tracking-[0.18em]"
              style={{ background: accent.solid, color: "#05030f" }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setPaused(false)}
            >
              <Play className="mr-2 h-4 w-4" /> Resume
            </Button>
            <Button
              variant="outline"
              className="h-12 rounded-2xl border-white/15 bg-white/5 font-display text-sm font-semibold uppercase tracking-[0.18em] text-white/85 hover:bg-white/10"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setPaused(false);
                restart();
              }}
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Restart run
            </Button>
            <Button
              asChild
              variant="ghost"
              className="h-11 rounded-2xl font-display text-xs font-semibold uppercase tracking-[0.18em] text-white/50 hover:bg-white/5 hover:text-white/80"
            >
              <Link to="/" onPointerDown={(e) => e.stopPropagation()}>
                Quit to levels
              </Link>
            </Button>
          </div>
        </Overlay>
      )}

      {!paused && ui.status === "ready" && (
        <Overlay>
          <div
            className="mx-auto mb-5 flex h-14 w-14 animate-float-slow items-center justify-center rounded-2xl border"
            style={{ borderColor: accent.line, background: accent.soft, boxShadow: accent.glow }}
          >
            <SquareHeadMark size={34} hue={level.hue} />
          </div>
          <h2 className="font-display text-3xl font-bold uppercase tracking-[0.14em] text-white text-glow sm:text-4xl">
            {level.name}
          </h2>
          <p className="mt-2 max-w-xs text-sm text-white/55">
            {practice ? "Practice run — checkpoints will catch you." : level.blurb}
          </p>
          <p className="font-display mt-3 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.24em] text-white/35">
            <Music2 className="h-3 w-3" style={{ color: accent.bright }} />
            {level.music.title}
            <span className="text-white/20">·</span>
            {level.music.bpm} bpm
            {muted && <span className="text-white/25">· muted</span>}
          </p>
          <div className="mt-6 flex items-center justify-center gap-2 font-display text-xs uppercase tracking-[0.28em] text-white/70">
            <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1">Space</span>
            <span className="text-white/35">/</span>
            <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1">Tap</span>
            <span className="text-white/35">to launch</span>
          </div>
          <Button
            className="mt-7 h-12 w-full max-w-[16rem] rounded-2xl font-display text-sm font-semibold uppercase tracking-[0.2em]"
            style={{ background: accent.solid, color: "#05030f", boxShadow: accent.glow }}
            onPointerDown={(e) => {
              e.stopPropagation();
              handleAction();
            }}
          >
            <Play className="mr-2 h-4 w-4" /> Start run
          </Button>
        </Overlay>
      )}

      {!paused && ui.status === "dead" && (
        <Overlay>
          <p className="font-display text-xs uppercase tracking-[0.4em]" style={{ color: spikeColor }}>
            Run terminated
          </p>
          <h2
            className="font-display mt-2 text-4xl font-bold uppercase tracking-[0.1em]"
            style={{ color: spikeColor, textShadow: `0 0 26px ${hv((level.hue + 152) % 360, 100, 60, 0.55)}` }}
          >
            Wipeout
          </h2>
          <div className="mt-6 grid grid-cols-3 gap-2 text-center">
            <Stat label="Progress" value={`${percent}%`} />
            <Stat label="Jumps" value={String(ui.jumps)} />
            <Stat label="Attempt" value={String(ui.attempts)} />
          </div>
          <Button
            className="mt-6 h-12 w-full rounded-2xl font-display text-sm font-semibold uppercase tracking-[0.2em]"
            style={{ background: accent.solid, color: "#05030f" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              restart();
            }}
          >
            <RotateCcw className="mr-2 h-4 w-4" /> {practice ? "Retry checkpoint" : "Retry"}
          </Button>
          <p className="mt-3 font-display text-[10px] uppercase tracking-[0.3em] text-white/35">
            Tap anywhere · Space · R
          </p>
          <p className="font-display mt-1.5 text-[10px] uppercase tracking-[0.3em] text-white/20">
            {level.music.title} · M to mute
          </p>
        </Overlay>
      )}

      {!paused && ui.status === "won" && (
        <Overlay>
          <div
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border"
            style={{ borderColor: "hsl(150 90% 60% / 0.6)", background: "hsl(150 90% 40% / 0.18)" }}
          >
            <Trophy className="h-6 w-6 text-emerald-300" />
          </div>
          <h2 className="font-display text-3xl font-bold uppercase tracking-[0.14em] text-white text-glow sm:text-4xl">
            Level clear
          </h2>
          <div className="mt-6 grid grid-cols-3 gap-2 text-center">
            <Stat label="Time" value={`${(ui.runMs / 1000).toFixed(1)}s`} />
            <Stat label="Attempts" value={String(ui.attempts)} />
            <Stat label="Jumps" value={String(ui.jumps)} />
          </div>
          <div className="mt-6 flex flex-col gap-2.5">
            {nextLevel ? (
              <Button
                asChild
                className="h-12 rounded-2xl font-display text-sm font-semibold uppercase tracking-[0.2em]"
                style={{ background: accent.solid, color: "#05030f" }}
              >
                <Link to={`/play/${nextLevel.id}/classic`} onPointerDown={(e) => e.stopPropagation()}>
                  Next: {nextLevel.name}
                </Link>
              </Button>
            ) : (
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-center text-sm text-emerald-200">
                All levels cleared. You are the grid.
              </div>
            )}
            <div className="flex gap-2.5">
              <Button
                variant="outline"
                className="h-11 flex-1 rounded-2xl border-white/15 bg-white/5 font-display text-xs font-semibold uppercase tracking-[0.16em] text-white/85 hover:bg-white/10"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  restart();
                }}
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" /> Replay
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-11 flex-1 rounded-2xl border-white/15 bg-white/5 font-display text-xs font-semibold uppercase tracking-[0.16em] text-white/85 hover:bg-white/10"
              >
                <Link to="/" onPointerDown={(e) => e.stopPropagation()}>
                  Levels
                </Link>
              </Button>
            </div>
          </div>
        </Overlay>
      )}

      {!isNewBest && !practice && ui.status === "running" && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 z-10 -translate-x-1/2">
          <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-3 py-1 backdrop-blur-sm">
            <Footprints className="h-3 w-3 text-white/40" />
            <span className="font-display text-[10px] uppercase tracking-[0.24em] text-white/40">
              {ui.jumps} jumps
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

const Overlay = ({ children }: { children: React.ReactNode }) => (
  <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05030f]/72 px-5 backdrop-blur-sm">
    <div className="animate-glide-in w-full max-w-sm rounded-3xl border border-white/12 bg-[#0b0720]/85 p-6 text-center shadow-[0_30px_90px_-20px_rgba(0,0,0,0.9)] sm:p-8">
      {children}
    </div>
  </div>
);

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
    <p className="font-display text-[10px] uppercase tracking-[0.18em] text-white/40">{label}</p>
    <p className="font-display mt-1 text-lg font-semibold tabular-nums text-white">{value}</p>
  </div>
);

export default GameScreen;
