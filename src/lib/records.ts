import type { ClassId } from "./classes";
import { CLASS_LIST } from "./classes";

export interface RunRecord {
  id: string;
  classId: ClassId;
  wave: number;
  score: number;
  kills: number;
  time: number;
  date: string;
}

export interface ClassRecord {
  bestScore: number;
  bestWave: number;
  runs: number;
}

export interface Records {
  bestScore: number;
  bestWave: number;
  totalRuns: number;
  totalKills: number;
  perClass: Record<ClassId, ClassRecord>;
  recent: RunRecord[];
}

const KEY = "rustline/records/v1";
const MAX_RECENT = 12;

function emptyPerClass(): Record<ClassId, ClassRecord> {
  return CLASS_LIST.reduce(
    (acc, c) => {
      acc[c.id] = { bestScore: 0, bestWave: 0, runs: 0 };
      return acc;
    },
    {} as Record<ClassId, ClassRecord>,
  );
}

export function emptyRecords(): Records {
  return {
    bestScore: 0,
    bestWave: 0,
    totalRuns: 0,
    totalKills: 0,
    perClass: emptyPerClass(),
    recent: [],
  };
}

export function loadRecords(): Records {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyRecords();
    const parsed = JSON.parse(raw) as Partial<Records>;
    const base = emptyRecords();
    const perClass = emptyPerClass();
    for (const c of CLASS_LIST) {
      const src = parsed.perClass?.[c.id];
      if (src) {
        perClass[c.id] = {
          bestScore: Number(src.bestScore) || 0,
          bestWave: Number(src.bestWave) || 0,
          runs: Number(src.runs) || 0,
        };
      }
    }
    return {
      bestScore: Number(parsed.bestScore) || 0,
      bestWave: Number(parsed.bestWave) || 0,
      totalRuns: Number(parsed.totalRuns) || 0,
      totalKills: Number(parsed.totalKills) || 0,
      perClass,
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, MAX_RECENT) : [],
    };
  } catch {
    return emptyRecords();
  }
}

export function saveRecords(records: Records): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    /* storage unavailable */
  }
}

export interface SaveResult {
  records: Records;
  newBestScore: boolean;
  newBestWave: boolean;
}

export function saveRun(run: RunRecord): SaveResult {
  const records = loadRecords();
  const prev = records.perClass[run.classId] ?? { bestScore: 0, bestWave: 0, runs: 0 };
  const newBestScore = run.score > records.bestScore;
  const newBestWave = run.wave > records.bestWave;

  const next: Records = {
    bestScore: Math.max(records.bestScore, run.score),
    bestWave: Math.max(records.bestWave, run.wave),
    totalRuns: records.totalRuns + 1,
    totalKills: records.totalKills + run.kills,
    perClass: {
      ...records.perClass,
      [run.classId]: {
        bestScore: Math.max(prev.bestScore, run.score),
        bestWave: Math.max(prev.bestWave, run.wave),
        runs: prev.runs + 1,
      },
    },
    recent: [run, ...records.recent].slice(0, MAX_RECENT),
  };
  saveRecords(next);
  return { records: next, newBestScore, newBestWave };
}

export function resetRecords(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

export function classBest(records: Records, classId: ClassId): ClassRecord {
  return records.perClass[classId] ?? { bestScore: 0, bestWave: 0, runs: 0 };
}

export function makeRunId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
