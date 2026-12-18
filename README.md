# Slay the Spire 2 Analytics

Win/loss analytics for [Slay the Spire 2](https://store.steampowered.com/app/2868840/) run history.

## Live site (GitHub Pages)

**https://sfendell.github.io/slay-the-spire-2-analytics/**

Upload your own `.run` files (or a zip / folder of `saves/history`) in the browser. Parsing stays on your machine; optional summaries are cached in `localStorage` only.

### Where to find `.run` files

**Not** in `SteamApps/common` — saves live in Godot user data:

| OS | Path |
|----|------|
| **Windows** | `%AppData%\SlayTheSpire2\steam\<Steam ID>\profile1\saves\history\` (Win+R → `%appdata%`) |
| **macOS** | `~/Library/Application Support/SlayTheSpire2/steam/<Steam ID>/profile1/saves/history/` |
| **Linux / Deck** | `~/.local/share/SlayTheSpire2/steam/<Steam ID>/profile1/saves/history/` |

Use `profile2` / `profile3` for other save slots. The `<Steam ID>` folder is the long numeric id under `steam\`, not the short id in `Steam\userdata\`.

Each `.run` file is JSON (`RunHistory` v12). Ignore `*.run.backup` duplicates.

## Local development

```bash
cd web && npm install && npm run dev
```

[http://localhost:5173](http://localhost:5173) — in dev, the Vite server can also read your Mac save folder directly (`STS2_HISTORY_PATH`, `STS2_STEAM_ID`).

**Steam display names** (multiplayer tab): ids are baked into `web/shared/steamPlayerNames.json`. Refresh from your local history:

```bash
cd web && npm run fetch-steam-names
```

Uses public Steam community XML by default, or `STEAM_WEB_API_KEY` when set. The catalog is bundled into the site so any upload that references those ids shows the same names.

Redeploy after changes:

```bash
cd web && npm run build:pages && npx gh-pages -d dist
```

### Relic & boss icons (Insights UI)

Icons are decoded from the game’s `Slay the Spire 2.pck` (not from save files) and shipped under `web/public/assets/`. The repo includes a extracted set so GitHub Pages works without a local install. To refresh after a game patch:

```bash
cd web && npm run extract-icons
# optional: STS2_GAME_PATH="/path/to/Slay the Spire 2"
```

Requires **clang** (builds `scripts/bcdec/ctex2png` once) and **Pillow** in `../.venv-icons` (or system `python3` with Pillow) for WebP payloads and top-bar compositing. Boss portraits are the same `images/ui/run_history/*_boss` assets as the combat top bar (`NTopBarBossIcon`); elite/normal death rows have no per-enemy icons in the shipped data.

**Card portraits** (Insights hover tooltips) live under `web/public/assets/cards/` (gitignored). `npm run extract-icons` pulls them from the `.pck`; `npm run compress-cards` resizes to 200px and writes opaque WebP (~4 MB total). `npm run build:pages` runs compression automatically before deploy.