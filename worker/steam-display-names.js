/**
 * Optional Cloudflare Worker: Steam display names for GitHub Pages.
 *
 * Deploy: wrangler deploy (set STEAM_WEB_API_KEY secret)
 * Build: VITE_STEAM_NAMES_URL=https://your-worker.workers.dev npm run build:pages
 */
export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }
    const url = new URL(request.url);
    if (url.pathname !== "/" && !url.pathname.endsWith("/steam-names")) {
      return new Response("Not found", { status: 404, headers: corsHeaders() });
    }
    const key = env.STEAM_WEB_API_KEY;
    if (!key) {
      return json({ error: "STEAM_WEB_API_KEY not configured" }, 503);
    }
    const ids = (url.searchParams.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^\d{11,}$/.test(s));
    if (!ids.length) return json({ names: {} });

    const names = {};
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      const api = new URL(
        "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/",
      );
      api.searchParams.set("key", key);
      api.searchParams.set("steamids", chunk.join(","));
      const res = await fetch(api);
      if (!res.ok) return json({ error: `Steam API ${res.status}` }, 502);
      const data = await res.json();
      for (const p of data.response?.players ?? []) {
        if (p.steamid && p.personaname) names[p.steamid] = p.personaname;
      }
    }
    return json({ names });
  },
};

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}