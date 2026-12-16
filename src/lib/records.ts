import { isClassId, type ClassId } from "@/lib/classes";

const KEY = "rustline/records/v1";

export interface RunRecord {
  id: string;
  classId: ClassId;
  wave: number;
  score: number;
  kills: number;
  level: number;
  timeSec: number;
  date: string;
}

export interface ClassRecord {
  bestWave: number;
  bestScore: number;
  runs: number;
}

export interface Records {
  bestScore: number;
  bestWave: number;
  bestTimeSec: number;
  totalKills: number;
  totalRuns: number;
  perClass: Record<ClassId, ClassRecord>;
  recent: RunRecord[];
}

const emptyClass = (): ClassRecord => ({ bestWave: 0, bestScore: 0, runs: 0 });

export function emptyRecords(): Records {
  return {
    bestScore: 0,
    bestWave: 0,
    bestTimeSec: 0,
    totalKills: 0,
    totalRuns: 0,
    perClass: {
      bolt: emptyClass(),
      vex: emptyClass(),
      bram: emptyClass(),
      sable: emptyClass(),
    },
    recent: [],
  };
}

function sanitize(raw: unknown): Records {
  const base = emptyRecords();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<Records>;
  base.bestScore = Number(r.bestScore) || 0;
  base.bestWave = Number(r.bestWave) || 0;
  base.bestTimeSec = Number(r.bestTimeSec) || 0;
  base.totalKills = Number(r.totalKills) || 0;
  base.totalRuns = Number(r.totalRuns) || 0;
  if (r.perClass && typeof r.perClass === "object") {
    (Object.keys(base.perClass) as ClassId[]).forEach((id) => {
      const c = (r.perClass as Record<string, Partial<ClassRecord>>)[id];
      if (c && typeof c === "object") {
        base.perClass[id] = {
          bestWave: Number(c.bestWave) || 0,
          bestScore: Number(c.bestScore) || 0,
          runs: Number(c.runs) || 0,
        };
      }
    });
  }
  if (Array.isArray(r.recent)) {
    base.recent = r.recent
      .filter(
        (run): run is RunRecord =>
          !!run &&
          typeof run === "object" &&
          typeof (run as RunRecord).id === "string" &&
          isClassId((run as RunRecord).classId),
      )
      .map((run) => ({
        id: run.id,
        classId: run.classId,
        wave: Number(run.wave) || 0,
        score: Number(run.score) || 0,
        kills: Number(run.kills) || 0,
        level: Number(run.level) || 1,
        timeSec: Number(run.timeSec) || 0,
        date: typeof run.date === "string" ? run.date : "",
      }))
      .slice(0, 12);
  }
  return base;
}

export function loadRecords(): Records {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyRecords();
    return sanitize(JSON.parse(raw));
  } catch {
    return emptyRecords();
  }
}

function persist(records: Records): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    /* storage unavailable — records are session-only */
  }
}

export interface SavedRunResult {
  records: Records;
  isBestScore: boolean;
  isBestWave: boolean;
  record: RunRecord;
}

export function saveRun(run: Omit<RunRecord, "id" | "date">): SavedRunResult {
  const records = loadRecords();
  const record: RunRecord = {
    ...run,
    id: `${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
    date: new Date().toISOString(),
  };
  const isBestScore = record.score > records.bestScore;
  const isBestWave = record.wave > records.bestWave;

  records.totalRuns += 1;
  records.totalKills += record.kills;
  records.bestScore = Math.max(records.bestScore, record.score);
  records.bestWave = Math.max(records.bestWave, record.wave);
  records.bestTimeSec = Math.max(records.bestTimeSec, record.timeSec);

  const per = records.perClass[record.classId];
  per.runs += 1;
  per.bestScore = Math.max(per.bestScore, record.score);
  per.bestWave = Math.max(per.bestWave, record.wave);

  records.recent = [record, ...records.recent].slice(0, 12);
  persist(records);
  return { records, isBestScore, isBestWave, record };
}

export function resetRecords(): Records {
  const fresh = emptyRecords();
  persist(fresh);
  return fresh;
}
