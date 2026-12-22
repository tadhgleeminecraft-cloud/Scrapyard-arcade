import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  ChevronLeft,
  Crosshair,
  Crown,
  Flame,
  Hand,
  Pause,
  Repeat,
  RotateCw,
  Shield,
  Skull,
  Swords,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import type { HudAbility, HudDrop, HudSnapshot, HudWeapon } from "@/game/world";
import { getClass, type ClassId } from "@/lib/classes";
import { ARCHETYPES, ELEMENTS, MODS, RARITY } from "@/lib/loot";
import { formatClock, formatNumber } from "@/lib/palette";
import { cn } from "@/lib/utils";
import MiniRadar from "@/components/MiniRadar";

export interface GameHudProps {
  hud: HudSnapshot;
  classId: ClassId;
  isTouch: boolean;
  muted: boolean;
  flash: { key: number; shield: boolean } | null;
  onAbility: () => void;
  onJump: () => void;
  onReload: () => void;
  onSwap: () => void;
  onSelectSlot: (slot: number) => void;
  onInteract: () => void;
  onPause: () => void;
  onMute: () => void;
  onJoystick: (x: number, y: number) => void;
  onJoystickEnd: () => void;
}

const ABILITY_ICON = {
  turret: Crosshair,
  dash: Wind,
  rampage: Flame,
  aegis: Shield,
} as const;

const TONE_STYLES: Record<string, { box: string; sub: string }> = {
  info: { box: "bg-paper text-ink", sub: "text-ink/65" },
  good: { box: "bg-[#ffd166] text-ink", sub: "text-ink/70" },
  bad: { box: "bg-[#d93a26] text-paper", sub: "text-paper/85" },
  boss: { box: "bg-[#d93a26] text-paper", sub: "text-paper/85" },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const GameHud = ({
  hud,
  classId,
  isTouch,
  muted,
  flash,
  onAbility,
  onJump,
  onReload,
  onSwap,
  onSelectSlot,
  onInteract,
  onPause,
  onMute,
  onJoystick,
  onJoystickEnd,
}: GameHudProps) => {
  const cls = getClass(classId);
  const hpPct = clamp((hud.hp / Math.max(1, hud.maxHp)) * 100, 0, 100);
  const shieldPct = clamp((hud.shield / Math.max(1, hud.maxShield)) * 100, 0, 100);
  const xpPct = clamp((hud.xp / Math.max(1, hud.xpNext)) * 100, 0, 100);
  const lowHp = hud.alive && hud.hp / Math.max(1, hud.maxHp) <= 0.3;
  const AbilityIcon = ABILITY_ICON[cls.ability.id];
  const banner = hud.banner;
  const boss = hud.boss;

  let waveText: string;
  if (hud.waveState === "combat") {
    waveText = `WAVE ${String(hud.wave).padStart(2, "0")} · ${hud.enemiesLeft} LEFT`;
  } else if (hud.wave === 0) {
    waveText = `GET READY · ${Math.max(1, Math.ceil(hud.intermission))}`;
  } else {
    waveText = `WAVE ${String(hud.wave).padStart(2, "0")} CLEAR · NEXT ${Math.max(1, Math.ceil(hud.intermission))}`;
  }

  const cdFrac = hud.ability.cooldown > 0 ? clamp(hud.ability.cooldown / Math.max(0.01, hud.ability.cooldownMax), 0, 1) : 0;
  const abilityReady = cdFrac <= 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none font-body text-ink">
      {/* XP strip */}
      <div className="absolute inset-x-0 top-0 h-[7px] bg-ink/20">
        <div
          className="h-full transition-[width] duration-200 ease-out"
          style={{ width: `${xpPct}%`, background: cls.color, boxShadow: "inset 0 -2px 0 rgba(27,26,46,0.25)" }}
        />
      </div>

      {/* Low health vignette */}
      {lowHp && (
        <div
          className="absolute inset-0 animate-low-hp"
          style={{ background: "radial-gradient(ellipse at center, rgba(217,58,38,0) 52%, rgba(217,58,38,0.6) 100%)" }}
        />
      )}

      {/* Hit flash */}
      {flash && (
        <div
          key={flash.key}
          className={cn(
            "absolute inset-0 animate-hit-flash",
            flash.shield ? "bg-[#3b9dff]/45" : "bg-[#f2543d]/45",
          )}
        />
      )}

      {/* Top bar */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-2 sm:p-3">
        <div className="flex items-start gap-2">
          <Link
            to="/"
            aria-label="Back to base"
            className="pointer-events-auto hidden h-10 w-10 cursor-pointer place-items-center rounded-xl ink-border bg-paper ink-shadow-sm transition-transform active:translate-x-[2px] active:translate-y-[2px] sm:grid"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={3} />
          </Link>

          <div className="rounded-2xl ink-border bg-paper/95 p-2 ink-shadow-sm w-[10.4rem] sm:w-[15.5rem] sm:p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="grid h-6 min-w-6 shrink-0 place-items-center rounded-lg ink-border px-1 font-bang text-[11px] leading-none text-paper"
                  style={{ background: cls.color }}
                >
                  {hud.level}
                </span>
                <span className="truncate font-display text-[11px] font-bold uppercase tracking-[0.12em] sm:text-xs">
                  {cls.name}
                </span>
              </div>
              <span className="shrink-0 font-display text-[10px] font-bold tabular text-ink/70">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* HP */}
            <div className="mt-1.5 h-3.5 overflow-hidden rounded-full border-2 border-ink bg-cream sm:h-4">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${hpPct}%`,
                  background: lowHp ? "#f2543d" : "#ff6b4a",
                  boxShadow: "inset 0 -3px 0 rgba(27,26,46,0.22)",
                }}
              />
            </div>

            {/* Shield */}
            <div className="mt-1 flex items-center gap-1.5">
              <div className="h-2 flex-1 overflow-hidden rounded-full border-2 border-ink bg-cream">
                <div
                  className="h-full rounded-full transition-[width] duration-150"
                  style={{ width: `${shieldPct}%`, background: "#3b9dff" }}
                />
              </div>
              <span className="font-display text-[9px] font-bold tabular leading-none text-ink/60">
                {hud.shield}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-1.5">
          <div className="rounded-2xl ink-border bg-ink px-2.5 py-1.5 text-right ink-shadow-sm sm:px-3">
            <p className="font-display text-[8px] font-bold uppercase tracking-[0.24em] text-amber sm:text-[9px]">
              Score
            </p>
            <p className="font-bang text-lg leading-none tabular text-paper sm:text-2xl">
              {formatNumber(hud.score)}
            </p>
            <p className="mt-0.5 font-display text-[9px] font-semibold tabular text-paper/75 sm:text-[10px]">
              {hud.kills} kills · {formatClock(hud.time)}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onMute}
              aria-label={muted ? "Unmute audio" : "Mute audio"}
              aria-pressed={muted}
              className="pointer-events-auto grid h-9 w-9 cursor-pointer place-items-center rounded-xl ink-border bg-paper ink-shadow-sm transition-transform active:translate-x-[2px] active:translate-y-[2px]"
            >
              {muted ? <VolumeX className="h-4 w-4" strokeWidth={2.6} /> : <Volume2 className="h-4 w-4" strokeWidth={2.6} />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause"
              className="pointer-events-auto grid h-9 w-9 cursor-pointer place-items-center rounded-xl ink-border bg-paper ink-shadow-sm transition-transform active:translate-x-[2px] active:translate-y-[2px]"
            >
              <Pause className="h-4 w-4" strokeWidth={2.8} />
            </button>
          </div>
        </div>
      </div>

      {/* Wave chip + boss bar */}
      <div className="absolute left-1/2 top-[5.6rem] flex w-[min(92vw,26rem)] -translate-x-1/2 flex-col items-center gap-1.5 lg:top-3">
        <div className="flex items-center gap-2 rounded-full ink-border bg-ink px-3.5 py-1 ink-shadow-sm">
          {boss ? (
            <Crown className="h-4 w-4 text-coral" strokeWidth={2.8} />
          ) : (
            <Swords className="h-4 w-4 text-amber" strokeWidth={2.8} />
          )}
          <span className="font-bang text-[12px] leading-none tracking-wide text-paper sm:text-sm">{waveText}</span>
        </div>

        {boss && (
          <div className="w-[min(86vw,22rem)] rounded-2xl ink-border bg-ink/95 p-1.5 ink-shadow-sm">
            <div className="flex items-center justify-between gap-2 px-1 pb-1">
              <span className="font-bang text-[11px] leading-none tracking-wider text-paper sm:text-xs">
                {boss.name}
              </span>
              {boss.enraged && (
                <span className="animate-wiggle rounded-full bg-coral px-2 py-0.5 font-display text-[8px] font-bold uppercase leading-none tracking-[0.16em] text-paper">
                  Enraged
                </span>
              )}
              <span className="font-display text-[10px] font-bold tabular leading-none text-amber">
                {Math.ceil(boss.hp)}
              </span>
            </div>
            <div className="relative h-3 overflow-hidden rounded-full border-2 border-paper/25 bg-paper/10">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${clamp((boss.hp / Math.max(1, boss.maxHp)) * 100, 0, 100)}%`,
                  background: boss.enraged ? "#f5a524" : "#f2543d",
                }}
              />
              <div className="halftone-light pointer-events-none absolute inset-0 opacity-60" />
            </div>
          </div>
        )}
      </div>

      {/* Yard radar */}
      <MiniRadar hud={hud} />

      {/* Banner */}
      {banner && (
        <div
          key={banner.id}
          className="pointer-events-none absolute left-1/2 top-[27%] w-max max-w-[92vw] -translate-x-1/2 animate-banner-pop"
        >
          <div
            className={cn(
              "-rotate-1 rounded-2xl ink-border px-5 py-2.5 text-center ink-shadow-lg sm:px-8 sm:py-3",
              TONE_STYLES[banner.tone]?.box ?? TONE_STYLES.info.box,
            )}
          >
            <p className="font-bang text-2xl leading-none tracking-wide sm:text-4xl">{banner.title}</p>
            <p
              className={cn(
                "mt-1.5 font-display text-[11px] font-bold uppercase tracking-[0.14em] sm:text-sm",
                TONE_STYLES[banner.tone]?.sub ?? TONE_STYLES.info.sub,
              )}
            >
              {banner.sub}
            </p>
          </div>
        </div>
      )}

      {/* Weapon slots + nearby drop prompt */}
      <div
        className={cn(
          "pointer-events-none absolute z-30 flex flex-col gap-2",
          isTouch
            ? "bottom-[8.4rem] left-1/2 -translate-x-1/2 items-center"
            : "bottom-4 left-4 items-start sm:bottom-5 sm:left-5",
        )}
      >
        {hud.nearDrop && <DropPrompt drop={hud.nearDrop} slot={hud.slot} isTouch={isTouch} onInteract={onInteract} />}
        <div className="pointer-events-auto flex items-end gap-2">
          {hud.weapons.map((w, i) => (
            <WeaponCard
              key={i}
              weapon={w}
              index={i}
              active={hud.slot === i}
              isTouch={isTouch}
              onSelect={onSelectSlot}
            />
          ))}
        </div>
      </div>

      {/* Ability / reload / swap */}
      <div
        className={cn(
          "pointer-events-auto absolute z-30 flex items-end gap-2",
          isTouch
            ? "bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-3"
            : "bottom-4 right-4 sm:bottom-5 sm:right-5",
        )}
      >
        <div className="flex flex-col items-end gap-2">
          {hud.guaranteedCrit && (
            <span className="rounded-full ink-border bg-amber px-2 py-0.5 font-display text-[9px] font-bold uppercase tracking-[0.14em] ink-shadow-sm">
              Guaranteed crit
            </span>
          )}
          {hud.rampageTimer > 0 && (
            <span className="rounded-full ink-border bg-coral px-2 py-0.5 font-display text-[9px] font-bold uppercase tracking-[0.14em] text-paper ink-shadow-sm">
              Rampage {hud.rampageTimer.toFixed(1)}s
            </span>
          )}
          {hud.turretTime > 0 && (
            <span className="rounded-full ink-border bg-teal px-2 py-0.5 font-display text-[9px] font-bold uppercase tracking-[0.14em] ink-shadow-sm">
              Turret {Math.ceil(hud.turretTime)}s
            </span>
          )}
          <div className="flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <RoundButton
                label={isTouch ? "Jump" : "Jump [Space]"}
                size={isTouch ? "md" : "sm"}
                onClick={onJump}
                hint={isTouch ? undefined : "Space"}
              >
                <ArrowUp className={isTouch ? "h-5 w-5" : "h-4 w-4"} strokeWidth={2.8} />
              </RoundButton>
              <RoundButton
                label={isTouch ? "Reload" : "Reload [R]"}
                size={isTouch ? "md" : "sm"}
                onClick={onReload}
                hint={isTouch ? undefined : "R"}
              >
                <RotateCw className={isTouch ? "h-5 w-5" : "h-4 w-4"} strokeWidth={2.8} />
              </RoundButton>
              <RoundButton
                label={isTouch ? "Swap weapon" : "Swap weapon [Q]"}
                size={isTouch ? "md" : "sm"}
                onClick={onSwap}
                hint={isTouch ? undefined : "Q"}
              >
                <Repeat className={isTouch ? "h-5 w-5" : "h-4 w-4"} strokeWidth={2.8} />
              </RoundButton>
            </div>
            <AbilityButton
              ability={hud.ability}
              ready={abilityReady}
              cdFrac={cdFrac}
              color={cls.color}
              isTouch={isTouch}
              onAbility={onAbility}
            >
              <AbilityIcon className={isTouch ? "h-7 w-7" : "h-6 w-6"} strokeWidth={2.8} />
            </AbilityButton>
          </div>
        </div>
      </div>

      {/* Touch joystick */}
      {isTouch && <TouchJoystick onChange={onJoystick} onRelease={onJoystickEnd} />}

      {/* Desktop key hints */}
      {!isTouch && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-2 rounded-full ink-border bg-paper/90 px-3 py-1 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-ink/70 xl:flex">
          <span>WASD Move</span>
          <span className="text-ink/30">·</span>
          <span>Mouse Aim + Turn</span>
          <span className="text-ink/30">·</span>
          <span>Right-Click Power</span>
          <span className="text-ink/30">·</span>
          <span>Space Jump</span>
          <span className="text-ink/30">·</span>
          <span>E Swap Drop</span>
          <span className="text-ink/30">·</span>
          <span>Esc Pause</span>
        </div>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ weapon card

function WeaponCard({
  weapon,
  index,
  active,
  isTouch,
  onSelect,
}: {
  weapon: HudWeapon;
  index: number;
  active: boolean;
  isTouch: boolean;
  onSelect: (slot: number) => void;
}) {
  const rarity = RARITY[weapon.rarity];
  const element = ELEMENTS[weapon.element];
  const mods = weapon.mods.map((m) => MODS[m].short).join(" · ");
  return (
    <button
      type="button"
      onClick={() => onSelect(index)}
      aria-label={`Select ${weapon.name}`}
      aria-pressed={active}
      className={cn(
        "relative flex cursor-pointer flex-col rounded-2xl ink-border text-left transition-transform duration-150 active:translate-y-[1px]",
        isTouch ? "w-[6.4rem] p-1.5" : "w-40 p-2 sm:w-48",
        active ? "-translate-y-1.5 bg-paper ink-shadow" : "bg-cream/95 opacity-90 ink-shadow-sm hover:-translate-y-0.5",
      )}
    >
      <span
        className="absolute inset-x-2.5 top-0 h-1.5 rounded-b-full"
        style={{ background: rarity.color }}
      />
      <div className={cn("flex items-center justify-between gap-1", isTouch ? "mt-1" : "mt-1.5")}>
        <span
          className="rounded-md px-1.5 py-0.5 font-display text-[9px] font-bold uppercase leading-none tracking-wider"
          style={{
            background: active ? "#1b1a2e" : "rgba(27,26,46,0.1)",
            color: active ? "#fbf3e2" : "rgba(27,26,46,0.7)",
          }}
        >
          {isTouch ? `SLOT ${index + 1}` : `SLOT ${index + 1}`}
        </span>
        <span className="flex items-center gap-1 font-display text-[9px] font-bold uppercase leading-none tracking-wider text-ink/70">
          <span className="h-2 w-2 rounded-full border border-ink" style={{ background: rarity.color }} />
          {rarity.label}
        </span>
      </div>

      <p className={cn("mt-1 truncate font-display font-bold leading-tight", isTouch ? "text-[11px]" : "text-xs sm:text-sm")}>
        {weapon.name}
      </p>
      <div className={cn("flex items-center gap-1", isTouch ? "mt-0.5" : "mt-0.5")}>
        <span
          className="shrink-0 rounded px-1 py-0.5 font-display text-[8px] font-bold uppercase leading-none tracking-wider text-ink"
          style={{ background: element.color }}
        >
          {element.short}
        </span>
        {!isTouch && (
          <span className="truncate font-display text-[10px] font-semibold uppercase tracking-wider text-ink/55">
            {ARCHETYPES[weapon.archetype].label} · {Math.round(weapon.dps)} DPS
          </span>
        )}
      </div>

      <div className="mt-1 flex items-end justify-between gap-1">
        <span
          className={cn(
            "font-bang leading-none tabular",
            isTouch ? "text-sm" : "text-lg sm:text-xl",
            weapon.ammo === 0 ? "text-coral" : "text-ink",
          )}
        >
          {weapon.ammo}
          <span className="text-[0.62em] text-ink/50">/{weapon.magSize}</span>
        </span>
        {!isTouch && (
          <span className="max-w-[62%] truncate font-display text-[9px] font-bold uppercase leading-tight tracking-wide text-ink/60">
            {mods || ARCHETYPES[weapon.archetype].label}
          </span>
        )}
      </div>

      {weapon.reloading && (
        <span className="absolute inset-x-2 -bottom-2 h-2 overflow-hidden rounded-full border-2 border-ink bg-paper">
          <span
            className="block h-full bg-amber"
            style={{ width: `${Math.round(weapon.reloadProgress * 100)}%` }}
          />
        </span>
      )}
    </button>
  );
}

// ------------------------------------------------------------------ drop prompt

function DropPrompt({
  drop,
  slot,
  isTouch,
  onInteract,
}: {
  drop: HudDrop;
  slot: number;
  isTouch: boolean;
  onInteract: () => void;
}) {
  const rarity = RARITY[drop.rarity];
  const element = ELEMENTS[drop.element];
  const delta = Math.round(drop.compareDps * 10) / 10;
  return (
    <div className="pointer-events-auto w-[min(88vw,21rem)] animate-glide-in rounded-2xl ink-border bg-paper p-2 ink-shadow">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-ink" style={{ background: rarity.color }} />
            <span className="truncate font-display text-[9px] font-bold uppercase tracking-[0.16em] text-ink/65">
              {rarity.label} · {ARCHETYPES[drop.archetype].label}
            </span>
          </div>
          <p className="truncate font-bang text-base leading-tight">{drop.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1 font-display text-[10px] font-bold uppercase tracking-wide text-ink/65">
            <span
              className="rounded px-1 py-0.5 leading-none text-ink"
              style={{ background: element.color }}
            >
              {element.label}
            </span>
            <span>{Math.round(drop.dps)} DPS</span>
            <span
              className={cn(
                "rounded-md px-1 py-0.5 leading-none",
                delta >= 0 ? "bg-mint text-ink" : "bg-[#d93a26] text-paper",
              )}
            >
              {delta >= 0 ? "+" : ""}
              {delta} vs slot {slot + 1}
            </span>
          </p>
          {drop.element !== "kinetic" && (
            <p className="mt-0.5 truncate text-[10px] leading-snug text-ink/70">{element.desc}</p>
          )}
          {drop.mods.length > 0 && (
            <p className="mt-0.5 truncate font-display text-[9px] font-bold uppercase tracking-wide text-ink/55">
              {drop.mods.map((m) => MODS[m].label).join(" · ")}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onInteract}
          className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl ink-border bg-amber px-2.5 py-2 font-display text-[10px] font-bold uppercase tracking-wider ink-shadow-sm transition-transform active:translate-x-[2px] active:translate-y-[2px]"
        >
          <Hand className="h-3.5 w-3.5" strokeWidth={3} />
          {isTouch ? "Swap" : "Swap [E]"}
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ ability UI

function AbilityButton({
  ability,
  ready,
  cdFrac,
  color,
  isTouch,
  onAbility,
  children,
}: {
  ability: HudAbility;
  ready: boolean;
  cdFrac: number;
  color: string;
  isTouch: boolean;
  onAbility: () => void;
  children: React.ReactNode;
}) {
  const remain = ability.cooldown >= 3 ? Math.ceil(ability.cooldown) : ability.cooldown.toFixed(1);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onAbility}
        aria-label={`${ability.name}${ready ? "" : " (cooling down)"}`}
        className={cn(
          "relative grid cursor-pointer place-items-center overflow-hidden rounded-full ink-border ink-shadow transition-transform active:translate-x-[2px] active:translate-y-[2px]",
          isTouch ? "h-[4.7rem] w-[4.7rem]" : "h-[4.25rem] w-[4.25rem]",
          ready ? "text-ink" : "bg-cream text-paper",
          ability.active && "ring-4 ring-amber/80",
        )}
        style={ready ? { background: color } : undefined}
      >
        {!ready && (
          <span
            className="absolute inset-x-0 bottom-0 bg-cream"
            style={{ height: `${cdFrac * 100}%` }}
          />
        )}
        <span className="relative z-10 flex flex-col items-center justify-center gap-0.5">
          {ready ? (
            <>
              {children}
              {ability.active && (
                <span className="font-display text-[9px] font-bold uppercase leading-none tracking-wider">
                  {ability.timer.toFixed(1)}s
                </span>
              )}
            </>
          ) : (
            <span className="font-bang text-xl leading-none tabular">{remain}</span>
          )}
        </span>
        {!isTouch && ready && !ability.active && (
          <span className="absolute bottom-1 right-1.5 z-10 font-display text-[7px] font-bold uppercase leading-none tracking-wider text-ink/60">
            RMB
          </span>
        )}
      </button>
      {ability.active && ability.duration > 0 && (
        <span className="pointer-events-none absolute -right-1 -top-1 z-20 h-3.5 w-3.5 animate-pulse rounded-full border-2 border-ink bg-amber" />
      )}
    </div>
  );
}

function RoundButton({
  label,
  size,
  hint,
  onClick,
  children,
}: {
  label: string;
  size: "sm" | "md";
  hint?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "relative grid cursor-pointer place-items-center rounded-full ink-border bg-paper ink-shadow-sm transition-transform active:translate-x-[2px] active:translate-y-[2px]",
        size === "md" ? "h-[3.1rem] w-[3.1rem]" : "h-11 w-11",
      )}
    >
      {children}
      {hint && (
        <span className="absolute -right-1 -top-1.5 rounded-md border-2 border-ink bg-ink px-1 font-display text-[8px] font-bold uppercase leading-[1.35] text-paper">
          {hint}
        </span>
      )}
    </button>
  );
}

// --------------------------------------------------------------------- joystick

function TouchJoystick({
  onChange,
  onRelease,
}: {
  onChange: (x: number, y: number) => void;
  onRelease: () => void;
}) {
  const [joy, setJoy] = useState<{ active: boolean; ox: number; oy: number; dx: number; dy: number }>({
    active: false,
    ox: 0,
    oy: 0,
    dx: 0,
    dy: 0,
  });
  const pointerRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const MAX = 46;

  const handleDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== null) return;
    pointerRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture unavailable */
    }
    originRef.current = { x: event.clientX, y: event.clientY };
    setJoy({ active: true, ox: event.clientX, oy: event.clientY, dx: 0, dy: 0 });
  };

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    let dx = event.clientX - originRef.current.x;
    let dy = event.clientY - originRef.current.y;
    const len = Math.hypot(dx, dy);
    if (len > MAX) {
      dx = (dx / len) * MAX;
      dy = (dy / len) * MAX;
    }
    onChange(dx / MAX, dy / MAX);
    setJoy((prev) => ({ ...prev, dx, dy }));
  };

  const handleUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    pointerRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture already released */
    }
    setJoy((prev) => ({ ...prev, active: false, dx: 0, dy: 0 }));
    onRelease();
  };

  return (
    <div
      className="no-touch-callout pointer-events-auto absolute bottom-0 left-0 z-10 h-[46%] w-[44%] touch-none"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {!joy.active && (
        <div className="pointer-events-none absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 grid h-28 w-28 place-items-center rounded-full border-[3px] border-ink/40 bg-paper/35">
          <div className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-ink/40 bg-paper/60">
            <span className="font-display text-[8px] font-bold uppercase tracking-[0.14em] text-ink/60">Move</span>
          </div>
        </div>
      )}
      {joy.active && (
        <div
          className="pointer-events-none fixed z-20 grid h-28 w-28 place-items-center rounded-full border-[3px] border-ink bg-paper/55"
          style={{ left: joy.ox - 56, top: joy.oy - 56 }}
        >
          <div
            className="grid h-12 w-12 place-items-center rounded-full ink-border ink-shadow-sm"
            style={{ background: "#f5a524", transform: `translate(${joy.dx}px, ${joy.dy}px)` }}
          >
            <Skull className="h-4 w-4" strokeWidth={2.8} />
          </div>
        </div>
      )}
    </div>
  );
}

export default GameHud;
