import JSZip from "jszip";
import { isRunHistoryFilename, parseRunFromText } from "../shared/parseRun";
import type { RunSummary } from "./types";

async function parseZip(file: File, steamId?: number): Promise<RunSummary[]> {
  const zip = await JSZip.loadAsync(file);
  const runs: RunSummary[] = [];
  const tasks: Promise<void>[] = [];

  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir || !isRunHistoryFilename(path)) continue;
    const name = path.split("/").pop() ?? path;
    tasks.push(
      entry.async("string").then((text) => {
        const run = parseRunFromText(text, name, steamId);
        if (run) runs.push(run);
      }),
    );
  }

  await Promise.all(tasks);
  return runs;
}

export async function parseUploadedFiles(
  files: FileList | File[],
  steamId?: number,
): Promise<{ runs: RunSummary[]; skipped: number }> {
  const list = [...files];
  const runs: RunSummary[] = [];
  let skipped = 0;

  for (const file of list) {
    if (file.name.toLowerCase().endsWith(".zip")) {
      runs.push(...(await parseZip(file, steamId)));
      continue;
    }
    if (!isRunHistoryFilename(file.name)) {
      skipped += 1;
      continue;
    }
    const run = parseRunFromText(await file.text(), file.name, steamId);
    if (run) runs.push(run);
    else skipped += 1;
  }

  return { runs, skipped };
}