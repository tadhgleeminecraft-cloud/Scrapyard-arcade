const KEY = "cube-runner-3d/stats/v1";

export interface LevelStats {
  bestPercent: number;
  attempts: number;
  completions: number;
  bestTimeMs: number | null;
}

export interface GameStats {
  levels: Record<string, LevelStats>;
  attempts: number;
  deaths: number;
  jumps: number;
  completions: number;
  playTimeMs: number;
}

const emptyLevel = (): LevelStats => ({
  bestPercent: 0,
  attempts: 0,
  completions: 0,
  bestTimeMs: null,
});

const emptyStats = (): GameStats => ({
  levels: {},
  attempts: 0,
  deaths: 0,
  jumps: 0,
  completions: 0,
  playTimeMs: 0,
});

export function loadStats(): GameStats {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyStats();
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    return {
      ...emptyStats(),
      ...parsed,
      levels: parsed.levels ?? {},
    };
  } catch {
    return emptyStats();
  }
}

function saveStats(stats: GameStats) {
  try {
    localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    /* storage unavailable — keep playing */
  }
}

function update(fn: (stats: GameStats) => void): GameStats {
  const stats = loadStats();
  fn(stats);
  saveStats(stats);
  return stats;
}

function levelOf(stats: GameStats, levelId: string): LevelStats {
  const existing = stats.levels[levelId];
  if (existing) {
    return {
      ...emptyLevel(),
      ...existing,
    };
  }
  const fresh = emptyLevel();
  stats.levels[levelId] = fresh;
  return fresh;
}

export function recordAttempt(levelId: string): GameStats {
  return update((stats) => {
    stats.attempts += 1;
    levelOf(stats, levelId).attempts += 1;
  });
}

export function recordDeath(levelId: string, percent: number, jumps: number, runMs: number): GameStats {
  return update((stats) => {
    stats.deaths += 1;
    stats.jumps += jumps;
    stats.playTimeMs += runMs;
    const lvl = levelOf(stats, levelId);
    lvl.bestPercent = Math.max(lvl.bestPercent, Math.min(99, Math.round(percent)));
  });
}

export function recordWin(levelId: string, jumps: number, runMs: number): GameStats {
  return update((stats) => {
    stats.completions += 1;
    stats.jumps += jumps;
    stats.playTimeMs += runMs;
    const lvl = levelOf(stats, levelId);
    lvl.bestPercent = 100;
    lvl.completions += 1;
    lvl.bestTimeMs = lvl.bestTimeMs === null ? Math.round(runMs) : Math.min(lvl.bestTimeMs, Math.round(runMs));
  });
}

export function resetStats(): GameStats {
  const fresh = emptyStats();
  saveStats(fresh);
  return fresh;
}

export function totalBest(stats: GameStats): number {
  const values = Object.values(stats.levels);
  if (!values.length) return 0;
  const sum = values.reduce((acc, l) => acc + l.bestPercent, 0);
  return Math.round(sum / values.length);
}
