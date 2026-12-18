/**
 * Resolve Steam persona names for every Steam id in local run history.
 * Writes web/shared/steamPlayerNames.json (shipped with the site).
 *
 *   npm run fetch-steam-names
 * Optional: STEAM_WEB_API_KEY for Web API instead of community XML.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  inferProfilePlayerIds,
  steamIdFromHistoryPath,
  uniqueSteamIdsFromRuns,
} from "../shared/inferProfilePlayer";
import { isRunHistoryFilename } from "../shared/parseRun";
import {
  isLikelySteamId,
  quoteSteamIdsInRunJson,
} from "../shared/steamIdString";
import { defaultHistoryPath, ingestRuns } from "./ingest-core";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname, "../shared/steamPlayerNames.json");

async function fetchViaWebApi(
  steamIds: string[],
  apiKey: string,
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (let i = 0; i < steamIds.length; i += 100) {
    const chunk = steamIds.slice(i, i + 100);
    const url = new URL(
      "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/",
    );
    url.searchParams.set("key", apiKey);
    url.searchParams.set("steamids", chunk.join(","));
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Steam API HTTP ${res.status}: ${await res.text()}`);
    }
    const data = (await res.json()) as {
      response?: { players?: Array<{ steamid?: string; personaname?: string }> };
    };
    for (const p of data.response?.players ?? []) {
      if (p.steamid && p.personaname) out[p.steamid] = p.personaname;
    }
  }
  return out;
}

async function fetchViaCommunityXml(steamId: string): Promise<string | null> {
  const res = await fetch(
    `https://steamcommunity.com/profiles/${steamId}/?xml=1`,
  );
  if (!res.ok) return null;
  const xml = await res.text();
  const m = xml.match(/<steamID><!\[CDATA\[([\s\S]*?)\]\]><\/steamID>/);
  const name = m?.[1]?.trim();
  return name || null;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

function loadRunSnapshots(
  historyPath: string,
): { players?: { id?: string | number }[] }[] {
  if (!existsSync(historyPath)) return [];
  const out: { players?: { id?: string | number }[] }[] = [];
  for (const f of readdirSync(historyPath).filter(isRunHistoryFilename)) {
    try {
      const text = readFileSync(join(historyPath, f), "utf8");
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

async function main(): Promise<void> {
  const apiKey = process.env.STEAM_WEB_API_KEY?.trim();
  const historyPath =
    process.env.STS2_HISTORY_PATH ?? defaultHistoryPath();
  const snapshots = loadRunSnapshots(historyPath);
  const pathSteam = steamIdFromHistoryPath(historyPath);
  const profileIds = inferProfilePlayerIds(
    snapshots,
    pathSteam != null ? [pathSteam] : [],
  );

  ingestRuns(historyPath);

  const allIds = uniqueSteamIdsFromRuns(snapshots);
  for (const id of profileIds) {
    if (isLikelySteamId(id) && !allIds.includes(id)) allIds.push(id);
  }
  allIds.sort();

  console.log(`History: ${historyPath}`);
  console.log(`Profile ids: ${profileIds.join(", ")}`);
  console.log(`Fetching ${allIds.length} Steam id(s)…`);

  let names: Record<string, string> = {};
  if (apiKey) {
    names = await fetchViaWebApi(allIds, apiKey);
  } else {
    console.log(
      "No STEAM_WEB_API_KEY — using public steamcommunity.com profile XML",
    );
    for (const id of allIds) {
      const persona = await fetchViaCommunityXml(id);
      if (persona) names[id] = persona;
      await sleep(400);
    }
  }

  const missing = allIds.filter((id) => !names[id]);
  if (missing.length) {
    console.warn("No persona returned for:", missing.join(", "));
  }

  const payload = {
    fetchedAt: new Date().toISOString(),
    source: historyPath,
    names,
  };

  writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Wrote ${Object.keys(names).length} name(s) → ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});