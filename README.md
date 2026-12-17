# Slay the Spire 2 Analytics

Win/loss analytics for [Slay the Spire 2](https://store.steampowered.com/app/2868840/) run history.

## Live site (GitHub Pages)

**https://sfendell.github.io/slay-the-spire-2-analytics/**

Upload your own `.run` files (or a zip / folder of `saves/history`) in the browser. Parsing stays on your machine; optional summaries are cached in `localStorage` only.

### Where to find run files (macOS, Steam)

```
~/Library/Application Support/SlayTheSpire2/steam/<your_steam_id>/profile1/saves/history/*.run
```

On Windows, saves are typically under `%APPDATA%/../Local/SlayTheSpire2/` (same `steam/…/profile1/saves/history` layout).

Each `.run` file is JSON (`RunHistory` v12). Ignore `*.run.backup` duplicates.

## Local development

```bash
cd web && npm install && npm run dev
```

[http://localhost:5173](http://localhost:5173) — in dev, the Vite server can also read your Mac save folder directly (`STS2_HISTORY_PATH`, `STS2_STEAM_ID`).

Deploy to Pages happens automatically on push to `main` (`.github/workflows/deploy-pages.yml`).