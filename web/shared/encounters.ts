import type { FacedEncounter } from "../src/types";
import { formatGameId } from "../src/utils";

export type { FacedEncounter };

export function encounterItemKey(id: string, actIndex: number): string {
  return actIndex >= 0 ? `${id}#${actIndex}` : id;
}

export function parseEncounterItemKey(key: string): {
  id: string;
  actIndex: number;
} {
  const hash = key.lastIndexOf("#");
  if (hash <= 0) return { id: key, actIndex: -1 };
  const actIndex = Number(key.slice(hash + 1));
  return {
    id: key.slice(0, hash),
    actIndex: Number.isFinite(actIndex) ? actIndex : -1,
  };
}

export function formatActLabel(
  acts: string[] | undefined,
  actIndex: number,
): string {
  if (actIndex < 0) return "";
  const slot = actIndex + 1;
  const actId = acts?.[actIndex];
  if (actId) return `Act ${slot} · ${formatGameId(actId)}`;
  return `Act ${slot}`;
}

export function formatEncounterWithAct(
  encounterId: string,
  actIndex: number,
  acts?: string[],
): string {
  const name = formatGameId(encounterId);
  if (actIndex < 0) return name;
  const act = formatActLabel(acts, actIndex);
  return act ? `${name} · ${act}` : name;
}

type MapHistory = unknown[][] | undefined;

export function actIndexOfEncounterInMap(
  map: MapHistory,
  encounterId: string,
): number | null {
  if (!encounterId || encounterId === "NONE.NONE") return null;
  for (let actIndex = 0; actIndex < (map?.length ?? 0); actIndex++) {
    const act = map![actIndex];
    if (!Array.isArray(act)) continue;
    for (const node of act) {
      if (!node || typeof node !== "object") continue;
      const rooms = (node as { rooms?: unknown[] }).rooms;
      for (const room of rooms ?? []) {
        if (!room || typeof room !== "object") continue;
        const mid = (room as { model_id?: string }).model_id;
        if (mid === encounterId) return actIndex;
      }
    }
  }
  return null;
}

export function extractFacedEncounters(map: MapHistory): {
  elites: FacedEncounter[];
  bosses: FacedEncounter[];
} {
  const eliteSet = new Set<string>();
  const bossSet = new Set<string>();
  const elites: FacedEncounter[] = [];
  const bosses: FacedEncounter[] = [];

  for (let actIndex = 0; actIndex < (map?.length ?? 0); actIndex++) {
    const act = map![actIndex];
    if (!Array.isArray(act)) continue;
    for (const node of act) {
      if (!node || typeof node !== "object") continue;
      const rooms = (node as { rooms?: unknown[] }).rooms;
      for (const room of rooms ?? []) {
        if (!room || typeof room !== "object") continue;
        const r = room as { model_id?: string; room_type?: string };
        const mid = r.model_id;
        if (!mid?.startsWith("ENCOUNTER.")) continue;
        if (r.room_type === "elite" || mid.endsWith("_ELITE")) {
          const key = encounterItemKey(mid, actIndex);
          if (!eliteSet.has(key)) {
            eliteSet.add(key);
            elites.push({ id: mid, actIndex });
          }
        }
        if (r.room_type === "boss" || mid.endsWith("_BOSS")) {
          const key = encounterItemKey(mid, actIndex);
          if (!bossSet.has(key)) {
            bossSet.add(key);
            bosses.push({ id: mid, actIndex });
          }
        }
      }
    }
  }

  return { elites, bosses };
}

export function facedEncounterKeys(
  list: FacedEncounter[] | undefined,
  actFilter: number | "all",
): string[] {
  if (!list?.length) return [];
  return list
    .filter((e) => actFilter === "all" || e.actIndex === actFilter)
    .map((e) => encounterItemKey(e.id, e.actIndex));
}

export function runReachedAct(run: { actsReached?: number }, actIndex: number): boolean {
  const n = run.actsReached ?? 0;
  return n > actIndex;
}

/** Stored runs still keyed without act (re-import .run files to fix). */
export function runsMissingActEncounterData(runs: {
  eliteEncounters?: FacedEncounter[];
  bossEncounters?: FacedEncounter[];
}[]): boolean {
  return runs.some((r) => {
    const list = [...(r.eliteEncounters ?? []), ...(r.bossEncounters ?? [])];
    return list.length > 0 && list.every((e) => e.actIndex < 0);
  });
}