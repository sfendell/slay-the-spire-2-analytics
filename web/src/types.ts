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
  includeAbandoned: boolean;
  includeMultiplayer: boolean;
  outcome: "all" | "wins" | "losses";
  dateFrom: string;
  dateTo: string;
  buildIds: Set<string>;
  searchSeed: string;
};

export type CellStats = {
  wins: number;
  losses: number;
  abandoned: number;
  total: number;
};