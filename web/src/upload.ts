import JSZip from "jszip";
import {
  inferProfilePlayerIds,
  steamIdFromHistoryPath,
} from "../shared/inferProfilePlayer";
import {
  isRunHistoryFilename,
  parseRunFromText,
  type ParseRunOptions,
} from "../shared/parseRun";
import { quoteSteamIdsInRunJson } from "../shared/steamIdString";
import type { RunSummary } from "./types";

type RunFile = { name: string; text: string };

async function filesFromZip(file: File): Promise<RunFile[]> {
  const zip = await JSZip.loadAsync(file);
  const out: RunFile[] = [];
  const tasks: Promise<void>[] = [];

  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir || !isRunHistoryFilename(path)) continue;
    const name = path.split("/").pop() ?? path;
    tasks.push(
      entry.async("string").then((text) => {
        out.push({ name, text });
      }),
    );
  }

  await Promise.all(tasks);
  return out;
}

function pathHintsFromFileList(files: FileList | File[]): string[] {
  const hints = new Set<string>();
  for (const file of [...files]) {
    const rel = (file as File & { webkitRelativePath?: string })
      .webkitRelativePath;
    if (!rel) continue;
    const id = steamIdFromHistoryPath(rel);
    if (id != null) hints.add(id);
  }
  return [...hints];
}

async function collectRunFiles(
  files: FileList | File[],
): Promise<{ runFiles: RunFile[]; skipped: number }> {
  const list = [...files];
  const runFiles: RunFile[] = [];
  let skipped = 0;

  for (const file of list) {
    if (file.name.toLowerCase().endsWith(".zip")) {
      runFiles.push(...(await filesFromZip(file)));
      continue;
    }
    if (!isRunHistoryFilename(file.name)) {
      skipped += 1;
      continue;
    }
    runFiles.push({ name: file.name, text: await file.text() });
  }

  return { runFiles, skipped };
}

function snapshotsFromRunFiles(
  runFiles: RunFile[],
): { players?: { id?: string | number }[] }[] {
  const out: { players?: { id?: string | number }[] }[] = [];
  for (const { text } of runFiles) {
    try {
      out.push(
        JSON.parse(quoteSteamIdsInRunJson(text)) as {
          players?: { id?: string | number }[];
        },
      );
    } catch {
      /* skip */
    }
  }
  return out;
}

export async function parseUploadedFiles(
  files: FileList | File[],
  options?: ParseRunOptions,
): Promise<{
  runs: RunSummary[];
  skipped: number;
  profilePlayerIds: string[];
}> {
  const { runFiles, skipped } = await collectRunFiles(files);
  const snapshots = snapshotsFromRunFiles(runFiles);
  const pathHints = pathHintsFromFileList(files);
  const inferred = inferProfilePlayerIds(snapshots, [
    ...pathHints,
    ...(options?.profilePlayerIds ?? []),
  ]);
  const parseOpts: ParseRunOptions = {
    profilePlayerIds: inferred,
    ...options,
  };

  const runs: RunSummary[] = [];
  for (const { name, text } of runFiles) {
    const run = parseRunFromText(text, name, parseOpts);
    if (run) runs.push(run);
  }

  return { runs, skipped, profilePlayerIds: inferred };
}