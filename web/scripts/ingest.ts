import path from "node:path";
import {
  defaultHistoryPath,
  ingestRuns,
  writeRunsJson,
  type RunSummary,
} from "./ingest-core";

export { ingestRuns, writeRunsJson, type RunSummary };
export { defaultHistoryPath };

function main() {
  const historyPath = process.env.STS2_HISTORY_PATH ?? defaultHistoryPath();
  const steamId = process.env.STS2_STEAM_ID
    ? Number(process.env.STS2_STEAM_ID)
    : undefined;
  const out =
    process.env.STS2_RUNS_OUT ??
    path.join(process.cwd(), "public", "runs.json");

  const result = ingestRuns(historyPath, steamId);
  writeRunsJson(out, result);
  console.log(
    `Ingested ${result.runs.length} runs from ${historyPath} → ${out}`,
  );
}

main();