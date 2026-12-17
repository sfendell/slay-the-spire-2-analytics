export type FacedEncounter = { id: string; actIndex: number };

export type RunSummary = {
  id: string;
  startTime: number | null;
  runTimeSeconds: number | null;
  ascension: number;
  gameMode: string;
  win: boolean;
  wasAbandoned: boolean;
  character: string;
  buildId: string;
  killedByEncounter: string;
  killedByEvent: string;
  acts: string[];
  playerCount: number;
  seed: string | null;
  floorsVisited: number;
  deckSize: number;
  relicCount: number;
  relics: string[];
  deckCards: string[];
  /** @deprecated use eliteEncounters */
  elitesFaced: string[];
  /** @deprecated use bossEncounters */
  bossesFaced: string[];
  eliteEncounters: FacedEncounter[];
  bossEncounters: FacedEncounter[];
  /** Acts present in map history (1–3 typical). */
  actsReached: number;
  /** Act index where killed_by_encounter occurred, if known. */
  deathActIndex: number | null;
  badges: string[];
  modifiers: string[];
  isCustomGame: boolean;
  dreadStreak: number | null;
  platformType: string | null;
};

export type RunsPayload = {
  loadedAt: string;
  source: string;
  steamId: number | null;
  runs: RunSummary[];
};

export type Filters = {
  gameModes: Set<string>;
  characters: Set<string>;
  minAscension: number;
  maxAscension: number;
  includeMultiplayer: boolean;
  outcome: "all" | "wins" | "losses" | "abandoned";
  dateFrom: string;
  dateTo: string;
  buildIds: Set<string>;
  searchSeed: string;
};

export type CellStats = {
  wins: number;
  losses: number;
  total: number;
};

export type CellSelection = {
  character: string;
  ascension: number;
};