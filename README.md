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

Redeploy after changes:

```bash
cd web && npm run build:pages && npx gh-pages -d dist
```