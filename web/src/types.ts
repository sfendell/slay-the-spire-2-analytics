export type FacedEncounter = { id: string; actIndex: number };

export type RunBadge = { id: string; rarity: string };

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
  /** Other human players in the same run (Steam ids), excluding your profile. */
  otherPlayerIds: string[];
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
  runBadges: RunBadge[];
  modifiers: string[];
  isCustomGame: boolean;
  dreadStreak: number | null;
  platformType: string | null;
};

export type RunsPayload = {
  loadedAt: string;
  source: string;
  /** Player ids used when attributing deck/relics (solo id 1 + your Steam id). */
  profilePlayerIds: string[];
  /** @deprecated first Steam profile id, if any */
  steamId: string | null;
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