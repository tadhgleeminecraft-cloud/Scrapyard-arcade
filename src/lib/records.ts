import type { ClassId } from "@/lib/classes";

const KEY = "rustline/records/v1";

export interface RunRecord {
  date: number;
  classId: ClassId;
  wave: number;
  score: number;
  kills: number;
  bossKills: number;
  timeMs: number;
  level: number;
}

export interface Records {
  runs: number;
  totalKills: number;
  totalBossKills: number;
  totalTimeMs: number;
  bestWave: number;
  bestScore: number;
  bestByClass: Partial<Record<ClassId, { bestWave: number; bestScore: number }>>;
  recent: RunRecord[];
}

const emptyRecords = (): Records => ({
  runs: 0,
  totalKills: 0,
  totalBossKills: 0,
  totalTimeMs: 0,
  bestWave: 0,
  bestScore: 0,
  bestByClass: {},
  recent: [],
});

export function loadRecords(): Records {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyRecords();
    const parsed = JSON.parse(raw) as Partial<Records>;
    return {
      ...emptyRecords(),
      ...parsed,
      bestByClass: parsed.bestByClass ?? {},
      recent: parsed.recent ?? [],
    };
  } catch {
    return emptyRecords();
  }
}

export function saveRun(run: RunRecord): { records: Records; newBestScore: boolean; newBestWave: boolean } {
  const records = loadRecords();
  const newBestScore = run.score > records.bestScore;
  const newBestWave = run.wave > records.bestWave;

  records.runs += 1;
  records.totalKills += run.kills;
  records.totalBossKills += run.bossKills;
  records.totalTimeMs += run.timeMs;
  records.bestScore = Math.max(records.bestScore, run.score);
  records.bestWave = Math.max(records.bestWave, run.wave);

  const prevClass = records.bestByClass[run.classId] ?? { bestWave: 0, bestScore: 0 };
  records.bestByClass[run.classId] = {
    bestWave: Math.max(prevClass.bestWave, run.wave),
    bestScore: Math.max(prevClass.bestScore, run.score),
  };

  records.recent = [run, ...records.recent].slice(0, 8);

  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    /* storage unavailable — keep playing */
  }

  return { records, newBestScore, newBestWave };
}

export function resetRecords(): Records {
  const fresh = emptyRecords();
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
  return fresh;
}
