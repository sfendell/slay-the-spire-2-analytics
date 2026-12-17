import type { Plugin } from "vite";
import {
  clearIngestCache,
  defaultHistoryPath,
  ingestRunsCached,
} from "./ingest-core";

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