import type { Plugin } from "vite";
import {
  clearIngestCache,
  defaultHistoryPath,
  ingestRunsCached,
} from "./ingest-core";
import { isLikelySteamId } from "../shared/steamIdString";

async function fetchSteamDisplayNames(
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
    if (!res.ok) throw new Error(`Steam API HTTP ${res.status}`);
    const data = (await res.json()) as {
      response?: { players?: Array<{ steamid?: string; personaname?: string }> };
    };
    for (const p of data.response?.players ?? []) {
      if (!p.steamid || !p.personaname) continue;
      out[p.steamid] = p.personaname;
    }
  }
  return out;
}

export function createApiPlugin(): Plugin {
  const historyPath = () =>
    process.env.STS2_HISTORY_PATH ?? defaultHistoryPath();
  const steamId = () =>
    process.env.STS2_STEAM_ID ? Number(process.env.STS2_STEAM_ID) : 76561197993307435;

  return {
    name: "sts2-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? "";
        if (url.startsWith("/api/steam-names") && req.method === "GET") {
          const apiKey = process.env.STEAM_WEB_API_KEY?.trim();
          if (!apiKey) {
            res.statusCode = 503;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                error:
                  "Set STEAM_WEB_API_KEY for Steam display names (https://steamcommunity.com/dev/apikey).",
              }),
            );
            return;
          }
          const parsed = new URL(url, "http://localhost");
          const idsParam = parsed.searchParams.get("ids") ?? "";
          const steamIds = [
            ...new Set(
              idsParam
                .split(",")
                .map((s) => s.trim())
                .filter((s) => isLikelySteamId(s)),
            ),
          ];
          void fetchSteamDisplayNames(steamIds, apiKey)
            .then((names) => {
              const payload: Record<string, string> = {};
              for (const [id, name] of Object.entries(names)) {
                payload[String(id)] = name;
              }
              res.setHeader("Content-Type", "application/json");
              res.setHeader("Access-Control-Allow-Origin", "*");
              res.end(JSON.stringify({ names: payload }));
            })
            .catch((err: unknown) => {
              res.statusCode = 502;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  error:
                    err instanceof Error ? err.message : "Steam API request failed",
                }),
              );
            });
          return;
        }
        if (url === "/api/runs" && req.method === "GET") {
          const data = ingestRunsCached(historyPath(), steamId());
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
          return;
        }
        if (url === "/api/reload" && req.method === "POST") {
          clearIngestCache();
          const data = ingestRunsCached(historyPath(), steamId());
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
          return;
        }
        next();
      });
    },
  };
}