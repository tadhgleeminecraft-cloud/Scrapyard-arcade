import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Home, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import GameHud from "@/components/GameHud";
import { Game, STEP, type HudSnapshot } from "@/game/world";
import { GameRenderer } from "@/game/renderer";
import { SfxEngine } from "@/game/sfx";
import { getClass, type ClassId } from "@/lib/classes";
import { ELEMENTAL_IDS, ELEMENTS } from "@/lib/loot";
import { formatClock, formatNumber } from "@/lib/palette";
import { saveRun, type SavedRunResult } from "@/lib/records";
import { loadMuted, saveMuted } from "@/lib/audioPrefs";
import { Button } from "@/components/ui/button";

type GamePhase = "ready" | "playing" | "paused" | "dead";

interface GameScreenProps {
  classId: ClassId;
}

const detectTouch = (): boolean => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(pointer: coarse)").matches;
};

/** Turn screen-space movement (y+ = down) into world space relative to the chase camera. */
const toWorldMove = (mx: number, mz: number, camYaw: number): { x: number; z: number } => {
  const fx = Math.sin(camYaw);
  const fz = Math.cos(camYaw);
  return { x: -fx * mz - fz * mx, z: -fz * mz + fx * mx };
};

const GameScreen = ({ classId }: GameScreenProps) => {
  const cls = getClass(classId);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const sfxRef = useRef<SfxEngine | null>(null);

  const phaseRef = useRef<GamePhase>("ready");
  const mutedRef = useRef(loadMuted());
  const savedRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef({ x: 0, y: 0, has: false, firing: false });
  const joyRef = useRef({ x: 0, y: 0 });
  const isTouchRef = useRef(detectTouch());

  const [phase, setPhase] = useState<GamePhase>("ready");
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState(loadMuted());
  const [isTouch, setIsTouch] = useState(detectTouch);
  const [flash, setFlash] = useState<{ key: number; shield: boolean } | null>(null);
  const [deathResult, setDeathResult] = useState<SavedRunResult | null>(null);
  const [glError, setGlError] = useState(false);

  const setPhaseState = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  // ------------------------------------------------------------- lifecycle

  useEffect(() => {
    isTouchRef.current = isTouch;
  }, [isTouch]);

  useEffect(() => {
    mutedRef.current = muted;
    saveMuted(muted);
    sfxRef.current?.setMuted(muted);
  }, [muted]);

  // Swap between touch and mouse/keyboard mode if the device proves what it is.
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") setIsTouch(true);
      else if (event.pointerType === "mouse") setIsTouch(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, []);

  // Main engine + render loop
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const game = new Game(classId);
    gameRef.current = game;
    setHud(game.getHud());
    savedRef.current = false;
    phaseRef.current = "ready";
    setPhase("ready");
    setDeathResult(null);
    setFlash(null);
    keysRef.current.clear();
    mouseRef.current.firing = false;
    joyRef.current = { x: 0, y: 0 };

    let renderer: GameRenderer;
    try {
      renderer = new GameRenderer(canvas, classId);
    } catch {
      setGlError(true);
      gameRef.current = null;
      return;
    }
    rendererRef.current = renderer;

    const sfx = new SfxEngine();
    sfx.setMuted(mutedRef.current);
    sfxRef.current = sfx;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      renderer.resize(Math.max(1, rect.width), Math.max(1, rect.height));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudAcc = 0;
    let flashSeq = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtReal = Math.min(Math.max((now - last) / 1000, 0), 0.05);
      last = now;
      const currentPhase = phaseRef.current;
      const isTouchNow = isTouchRef.current;
      const player = game.player;

      // ---- input
      const camYaw = renderer.getCamYaw();
      if (isTouchNow) {
        renderer.clearPointer();
        const hasTarget = game.waveState === "combat" && game.enemies.some((e) => !e.dead);
        const mv = toWorldMove(joyRef.current.x, joyRef.current.y, camYaw);
        game.setInput({
          moveX: mv.x,
          moveZ: mv.z,
          autoAim: true,
          firing: currentPhase === "playing" && hasTarget,
        });
      } else {
        const keys = keysRef.current;
        let mx = 0;
        let mz = 0;
        if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
        if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
        if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
        if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;
        const mv = toWorldMove(mx, mz, camYaw);

        let aimX = player.x + Math.sin(player.angle) * 8;
        let aimZ = player.z + Math.cos(player.angle) * 8;
        const m = mouseRef.current;
        if (m.has) {
          const ground = renderer.pointerToGround(m.x, m.y);
          if (ground) {
            aimX = ground.x;
            aimZ = ground.z;
          }
        } else {
          renderer.clearPointer();
        }
        game.setInput({
          moveX: mv.x,
          moveZ: mv.z,
          autoAim: false,
          firing: currentPhase === "playing" && m.firing,
          aimX,
          aimZ,
        });
      }

      // ---- simulate
      if (currentPhase === "playing") {
        acc += dtReal;
        let guard = 0;
        while (acc >= STEP && guard < 8) {
          game.step(STEP);
          acc -= STEP;
          guard += 1;
        }
        if (acc > STEP * 8) acc = 0;
      } else {
        acc = 0;
      }

      // ---- events
      const events = game.drainEvents();
      if (events.length > 0) {
        for (const ev of events) {
          if (ev.type === "hurt") {
            flashSeq += 1;
            setFlash({ key: flashSeq, shield: ev.shield });
          } else if (ev.type === "death" && !savedRef.current) {
            savedRef.current = true;
            const result = saveRun({
              classId,
              wave: game.wave,
              score: game.score,
              kills: game.kills,
              level: game.player.level,
              timeSec: game.time,
            });
            setDeathResult(result);
            sfx.stopMusic();
            phaseRef.current = "dead";
            setPhase("dead");
          }
        }
        sfx.handle(events);
      }

      // ---- render
      renderer.sync(game, events, currentPhase === "paused" ? 0 : dtReal, now / 1000);

      // ---- HUD polling
      hudAcc += dtReal;
      if (hudAcc >= 0.08) {
        hudAcc = 0;
        setHud(game.getHud());
      }
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      gameRef.current = null;
      rendererRef.current = null;
      sfxRef.current = null;
      renderer.dispose();
      sfx.dispose();
    };
  }, [classId]);

  // ------------------------------------------------------------- controls

  const start = useCallback(() => {
    if (phaseRef.current !== "ready") return;
    sfxRef.current?.unlock();
    sfxRef.current?.startMusic();
    savedRef.current = false;
    setPhaseState("playing");
  }, [setPhaseState]);

  const pause = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    sfxRef.current?.stopMusic();
    mouseRef.current.firing = false;
    keysRef.current.clear();
    setPhaseState("paused");
  }, [setPhaseState]);

  const resume = useCallback(() => {
    if (phaseRef.current !== "paused") return;
    sfxRef.current?.unlock();
    sfxRef.current?.startMusic();
    setPhaseState("playing");
  }, [setPhaseState]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") pause();
    else if (phaseRef.current === "paused") resume();
  }, [pause, resume]);

  const retry = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    keysRef.current.clear();
    mouseRef.current.firing = false;
    joyRef.current = { x: 0, y: 0 };
    game.reset();
    rendererRef.current?.resetView();
    game.setInput({ moveX: 0, moveZ: 0, firing: false });
    savedRef.current = false;
    setDeathResult(null);
    setFlash(null);
    setHud(game.getHud());
    sfxRef.current?.unlock();
    sfxRef.current?.startMusic();
    setPhaseState("playing");
  }, [setPhaseState]);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const handleAbility = useCallback(() => {
    sfxRef.current?.unlock();
    gameRef.current?.useAbility();
  }, []);
  const handleReload = useCallback(() => gameRef.current?.reload(), []);
  const handleJump = useCallback(() => {
    sfxRef.current?.unlock();
    gameRef.current?.jump();
  }, []);
  const handleSwap = useCallback(() => gameRef.current?.swapWeapon(), []);
  const handleSelectSlot = useCallback((slot: number) => gameRef.current?.selectSlot(slot), []);
  const handleInteract = useCallback(() => gameRef.current?.interact(), []);
  const handleJoystick = useCallback((x: number, y: number) => {
    joyRef.current.x = x;
    joyRef.current.y = y;
  }, []);
  const handleJoystickEnd = useCallback(() => {
    joyRef.current.x = 0;
    joyRef.current.y = 0;
  }, []);

  // Keyboard
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const code = event.code;
      if (code === "Escape" || code === "KeyP") {
        event.preventDefault();
        togglePause();
        return;
      }
      if (code === "KeyM") {
        toggleMute();
        return;
      }
      if (phaseRef.current !== "playing") return;

      if (
        code === "KeyW" ||
        code === "ArrowUp" ||
        code === "KeyS" ||
        code === "ArrowDown" ||
        code === "KeyA" ||
        code === "ArrowLeft" ||
        code === "KeyD" ||
        code === "ArrowRight"
      ) {
        keysRef.current.add(code);
        event.preventDefault();
        return;
      }
      if (event.repeat) return;

      if (code === "Space") {
        event.preventDefault();
        handleJump();
      } else if (code === "KeyR") {
        handleReload();
      } else if (code === "KeyQ" || code === "Tab") {
        event.preventDefault();
        handleSwap();
      } else if (code === "KeyE") {
        handleInteract();
      } else if (code === "Digit1") {
        handleSelectSlot(0);
      } else if (code === "Digit2") {
        handleSelectSlot(1);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
      mouseRef.current.firing = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [handleInteract, handleJump, handleReload, handleSelectSlot, handleSwap, toggleMute, togglePause]);

  // Release mouse fire anywhere, and auto-pause when the tab is hidden.
  useEffect(() => {
    const onUp = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button === 0) mouseRef.current.firing = false;
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (phaseRef.current === "playing") pause();
        keysRef.current.clear();
        mouseRef.current.firing = false;
      }
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pause]);

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType !== "mouse") return;
    if (event.button === 2) {
      event.preventDefault();
      handleAbility();
      return;
    }
    if (event.button !== 0) return;
    mouseRef.current.x = event.clientX;
    mouseRef.current.y = event.clientY;
    mouseRef.current.has = true;
    mouseRef.current.firing = true;
  };

  const handleCanvasPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType !== "mouse") return;
    mouseRef.current.x = event.clientX;
    mouseRef.current.y = event.clientY;
    mouseRef.current.has = true;
  };

  const handleCanvasPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType !== "mouse") return;
    mouseRef.current.firing = false;
  };

  const handleCanvasPointerLeave = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType !== "mouse") return;
    mouseRef.current.has = false;
  };

  // ------------------------------------------------------------------ ui

  return (
    <div ref={wrapRef} className="no-touch-callout relative h-[100dvh] w-full select-none overflow-hidden bg-ink">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-crosshair touch-none"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerLeave}
        onContextMenu={(e) => e.preventDefault()}
      />

      {glError && (
        <div className="absolute inset-0 z-50 grid place-items-center bg-paper p-6">
          <div className="w-full max-w-sm rounded-3xl ink-border bg-paper p-6 text-center ink-shadow-lg">
            <p className="font-bang text-3xl">NO SIGNAL</p>
            <p className="mt-2 text-sm text-ink/70">
              The 3D arena could not start on this device. WebGL may be disabled or unsupported.
            </p>
            <Button asChild className="mt-5 h-11 w-full rounded-2xl ink-border bg-amber font-display font-bold uppercase text-ink ink-shadow-sm hover:bg-amber">
              <Link to="/">Back to base</Link>
            </Button>
          </div>
        </div>
      )}

      {!glError && hud && (
        <GameHud
          hud={hud}
          classId={classId}
          isTouch={isTouch}
          muted={muted}
          flash={flash}
          onAbility={handleAbility}
          onJump={handleJump}
          onReload={handleReload}
          onSwap={handleSwap}
          onSelectSlot={handleSelectSlot}
          onInteract={handleInteract}
          onPause={pause}
          onMute={toggleMute}
          onJoystick={handleJoystick}
          onJoystickEnd={handleJoystickEnd}
        />
      )}

      {/* ---- Ready overlay */}
      {!glError && phase === "ready" && (
        <Overlay>
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.32em] text-ink/55">
            {cls.role}
          </p>
          <h1
            className="mx-auto mt-2 inline-block -rotate-2 rounded-2xl ink-border px-4 py-1.5 font-bang text-4xl leading-none text-ink ink-shadow-sm sm:text-5xl"
            style={{ background: cls.color }}
          >
            {cls.name}
          </h1>
          <p className="mt-4 font-display text-lg font-bold leading-tight text-ink sm:text-xl">
            {cls.tagline}
          </p>

          <div className="mt-4 grid gap-2 text-left">
            <div className="rounded-xl border-2 border-ink bg-cream px-3 py-2">
              <p className="font-display text-[9px] font-bold uppercase tracking-[0.2em] text-ink/55">
                Ability · {cls.ability.name}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-ink/80">{cls.ability.desc}</p>
            </div>
            <div className="rounded-xl border-2 border-ink bg-cream px-3 py-2">
              <p className="font-display text-[9px] font-bold uppercase tracking-[0.2em] text-ink/55">
                Passive · {cls.passive.name}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-ink/80">{cls.passive.desc}</p>
            </div>
            <div className="rounded-xl border-2 border-ink bg-cream px-3 py-2">
              <p className="font-display text-[9px] font-bold uppercase tracking-[0.2em] text-ink/55">
                Elemental ammo
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {ELEMENTAL_IDS.map((id) => (
                  <span
                    key={id}
                    className="rounded-md px-1.5 py-0.5 font-display text-[9px] font-bold uppercase leading-none tracking-wider text-ink"
                    style={{ background: ELEMENTS[id].color }}
                  >
                    {ELEMENTS[id].label}
                  </span>
                ))}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-ink/75">
                Rarer guns roll with status effects: burn, chain-stun, chill and brittle, or stacking acid.
                The starter Rook is kinetic; your backup Chatterbox already arcs shock.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border-2 border-dashed border-ink/40 px-3 py-2 text-left font-display text-[10px] font-semibold uppercase leading-relaxed tracking-wide text-ink/65">
            {isTouch ? (
              <>
                Left thumb <span className="text-ink">move</span> · aim + fire are{" "}
                <span className="text-ink">automatic</span> and turn your view onto the nearest target ·
                buttons for jump, ability, reload, swap · walk over health and shield pickups ·{" "}
                <span className="text-ink">cover blocks shots</span> · radar pings{" "}
                <span className="text-ink">amber caches</span> before they time out
              </>
            ) : (
              <>
                <span className="text-ink">WASD</span> move · <span className="text-ink">mouse</span> aim,
                hold to fire · push the cursor toward the <span className="text-ink">edges</span> to turn
                your view · <span className="text-ink">right-click</span> ability ·{" "}
                <span className="text-ink">Space</span> jump ·{" "}
                <span className="text-ink">R</span> reload · <span className="text-ink">Q</span> swap ·{" "}
                <span className="text-ink">E</span> grab loot · <span className="text-ink">cover blocks shots</span>{" "}
                · radar pings <span className="text-ink">amber caches</span> before they time out
              </>
            )}
          </div>

          <Button
            onClick={start}
            className="mt-5 min-h-14 w-full cursor-pointer rounded-2xl border-[3px] border-ink bg-amber px-6 py-3 font-bang text-lg uppercase tracking-wide text-ink shadow-[5px_5px_0_0_#1b1a2e] transition-transform hover:bg-[#ffb937] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
          >
            <Play className="mr-2 h-5 w-5" strokeWidth={3} /> Drop in
          </Button>

          <div className="mt-3 flex items-center justify-center gap-4 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-ink/55">
            <Link to="/" className="cursor-pointer underline decoration-2 underline-offset-4 hover:text-ink">
              Change hero
            </Link>
            <button
              type="button"
              onClick={toggleMute}
              className="flex cursor-pointer items-center gap-1 underline decoration-2 underline-offset-4 hover:text-ink"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {muted ? "Unmute" : "Mute"}
            </button>
          </div>
        </Overlay>
      )}

      {/* ---- Paused overlay */}
      {!glError && phase === "paused" && (
        <Overlay>
          <h2 className="text-ink-stroke font-bang text-5xl leading-none text-paper sm:text-6xl">PAUSED</h2>
          <p className="mt-3 font-display text-[11px] font-bold uppercase tracking-[0.24em] text-ink/55">
            The scrap can wait
          </p>

          {hud && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Stat label="Score" value={formatNumber(hud.score)} />
              <Stat label="Wave" value={String(hud.wave)} />
              <Stat label="Kills" value={String(hud.kills)} />
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5">
            <Button
              onClick={resume}
              className="h-12 w-full cursor-pointer rounded-2xl border-[3px] border-ink bg-amber px-5 font-bang text-base uppercase tracking-wide text-ink shadow-[4px_4px_0_0_#1b1a2e] transition-transform hover:bg-[#ffb937] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
            >
              <Play className="mr-2 h-4 w-4" strokeWidth={3} /> Resume
            </Button>
            <Button
              onClick={retry}
              className="h-11 w-full cursor-pointer rounded-2xl border-[3px] border-ink bg-paper px-5 font-display text-xs font-bold uppercase tracking-[0.16em] text-ink shadow-[4px_4px_0_0_#1b1a2e] transition-transform hover:bg-cream active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
            >
              <RotateCcw className="mr-2 h-4 w-4" strokeWidth={3} /> Restart run
            </Button>
            <div className="mt-1 flex items-center justify-center gap-3 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">
              <Link to="/" className="flex cursor-pointer items-center gap-1 hover:text-ink">
                <Home className="h-3.5 w-3.5" /> Base
              </Link>
              <span className="text-ink/25">·</span>
              <Link to="/stats" className="flex cursor-pointer items-center gap-1 hover:text-ink">
                <BarChart3 className="h-3.5 w-3.5" /> Records
              </Link>
              <span className="text-ink/25">·</span>
              <button
                type="button"
                onClick={toggleMute}
                className="flex cursor-pointer items-center gap-1 hover:text-ink"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {muted ? "Unmute" : "Mute"}
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {/* ---- Death overlay */}
      {!glError && phase === "dead" && deathResult && (
        <Overlay>
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.32em] text-ink/55">
            {cls.name} · run over
          </p>
          <h2 className="text-ink-stroke mt-1 font-bang text-5xl leading-none text-[#d93a26] sm:text-6xl">
            SCRAPPED
          </h2>

          {(deathResult.isBestScore || deathResult.isBestWave) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              {deathResult.isBestScore && (
                <span className="animate-banner-pop rounded-full ink-border bg-amber px-2.5 py-1 font-display text-[9px] font-bold uppercase tracking-[0.14em] ink-shadow-sm">
                  New best score
                </span>
              )}
              {deathResult.isBestWave && (
                <span className="animate-banner-pop rounded-full ink-border bg-mint px-2.5 py-1 font-display text-[9px] font-bold uppercase tracking-[0.14em] ink-shadow-sm">
                  New best wave
                </span>
              )}
            </div>
          )}

          <div className="mt-4 rounded-2xl ink-border bg-ink p-3 text-paper ink-shadow-sm">
            <p className="font-display text-[9px] font-bold uppercase tracking-[0.24em] text-amber">Final score</p>
            <p className="font-bang text-4xl leading-tight tabular sm:text-5xl">
              {formatNumber(deathResult.record.score)}
            </p>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2">
            <Stat label="Wave" value={String(deathResult.record.wave)} />
            <Stat label="Kills" value={String(deathResult.record.kills)} />
            <Stat label="Level" value={String(deathResult.record.level)} />
            <Stat label="Time" value={formatClock(deathResult.record.timeSec)} />
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <Button
              onClick={retry}
              className="h-12 w-full cursor-pointer rounded-2xl border-[3px] border-ink bg-amber px-5 font-bang text-base uppercase tracking-wide text-ink shadow-[4px_4px_0_0_#1b1a2e] transition-transform hover:bg-[#ffb937] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
            >
              <RotateCcw className="mr-2 h-4 w-4" strokeWidth={3} /> Retry
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button asChild className="h-11 cursor-pointer rounded-2xl border-[3px] border-ink bg-paper font-display text-xs font-bold uppercase tracking-[0.14em] text-ink shadow-[4px_4px_0_0_#1b1a2e] transition-transform hover:bg-cream active:translate-x-[3px] active:translate-y-[3px] active:shadow-none">
                <Link to="/">
                  <Home className="mr-1.5 h-4 w-4" /> Base
                </Link>
              </Button>
              <Button asChild className="h-11 cursor-pointer rounded-2xl border-[3px] border-ink bg-paper font-display text-xs font-bold uppercase tracking-[0.14em] text-ink shadow-[4px_4px_0_0_#1b1a2e] transition-transform hover:bg-cream active:translate-x-[3px] active:translate-y-[3px] active:shadow-none">
                <Link to="/stats">
                  <BarChart3 className="mr-1.5 h-4 w-4" /> Records
                </Link>
              </Button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
};

const Overlay = ({ children }: { children: React.ReactNode }) => (
  <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-ink/65 px-4 py-5 backdrop-blur-[3px]">
    <div className="relative my-auto w-full max-w-sm animate-glide-in rounded-3xl ink-border bg-paper p-5 text-center ink-shadow-lg sm:p-6">
      {children}
    </div>
  </div>
);

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border-2 border-ink bg-cream px-1.5 py-2">
    <p className="font-display text-[8px] font-bold uppercase tracking-[0.16em] text-ink/55">{label}</p>
    <p className="mt-0.5 font-bang text-base leading-none tabular sm:text-lg">{value}</p>
  </div>
);

export default GameScreen;
