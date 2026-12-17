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
  includeMultiplayer: boolean;
  /** losses = defeat in-run; abandoned = quit/surrender; all non-wins count as L in the matrix */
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