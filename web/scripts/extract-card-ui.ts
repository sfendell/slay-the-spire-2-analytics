/**
 * Extract card frame / UI slices from ui_atlas for in-browser full-card previews.
 * Run via `npm run extract-icons` (called from extract-game-icons.ts).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { openPck } from "godot-pck-reader";
import { parseAtlasRegion } from "../shared/parseAtlasTres";

const __dirname = dirname(fileURLToPath(import.meta.url));

const UI_SPRITE_PREFIX = "images/atlases/ui_atlas.sprites/card/";

const UI_SLUGS = [
  "card_frame_attack_s",
  "card_frame_skill_s",
  "card_frame_power_s",
  "card_frame_quest_s",
  "card_frame_ancient_s",
  "card_portrait_border_attack_s",
  "card_portrait_border_skill_s",
  "card_portrait_border_power_s",
  "card_portrait_border_plaque_s",
  "card_banner",
  "ancient_banner",
  "energy_colorless",
  "energy_defect",
  "energy_ironclad",
  "energy_silent",
  "energy_necrobinder",
  "energy_regent",
  "energy_quest",
] as const;

function parseImportCtexPath(importText: string): string | null {
  const m = importText.match(/^path(?:\.[a-z0-9]+)?="res:\/\/(.+?)"/m);
  return m ? m[1] : null;
}

function python(): string {
  const repoRoot = join(__dirname, "../..");
  const venv = join(repoRoot, ".venv-icons/bin/python3");
  return existsSync(venv) ? venv : "python3";
}

function cropAtlasPng(
  atlasPng: string,
  region: { x: number; y: number; w: number; h: number },
  outPng: string,
): void {
  execFileSync(
    python(),
    [
      "-c",
      "from PIL import Image; import sys; im=Image.open(sys.argv[1]); x,y,w,h=map(int,sys.argv[2:6]); im.crop((x,y,x+w,y+h)).save(sys.argv[6])",
      atlasPng,
      String(region.x),
      String(region.y),
      String(region.w),
      String(region.h),
      outPng,
    ],
    { stdio: "pipe" },
  );
}

export async function extractCardUiAssets(
  pck: Awaited<ReturnType<typeof openPck>>,
  tmpDir: string,
  ctexToPng: (
    pck: Awaited<ReturnType<typeof openPck>>,
    ctexPath: string,
    outPng: string,
    tmpDir: string,
  ) => Promise<boolean>,
): Promise<{ ok: number; fail: number }> {
  const outDir = join(__dirname, "../public/assets/card-ui");
  mkdirSync(outDir, { recursive: true });

  const importEntry = pck.getEntryByPath("images/atlases/ui_atlas.png.import");
  if (!importEntry) return { ok: 0, fail: UI_SLUGS.length };
  const ctexPath = parseImportCtexPath(
    (await importEntry.getContent()).toString("utf8"),
  );
  if (!ctexPath) return { ok: 0, fail: UI_SLUGS.length };

  const atlasPng = join(tmpDir, "ui_atlas.png");
  const atlasOk = await ctexToPng(pck, ctexPath, atlasPng, tmpDir);
  if (!atlasOk) {
    console.warn("Card UI: failed to decode ui_atlas.ctex");
    return { ok: 0, fail: UI_SLUGS.length };
  }

  let ok = 0;
  let fail = 0;
  for (const slug of UI_SLUGS) {
    const tresPath = `${UI_SPRITE_PREFIX}${slug}.tres`;
    const entry = pck.getEntryByPath(tresPath);
    if (!entry) {
      fail += 1;
      continue;
    }
    const region = parseAtlasRegion((await entry.getContent()).toString("utf8"));
    if (!region) {
      fail += 1;
      continue;
    }
    try {
      cropAtlasPng(atlasPng, region, join(outDir, `${slug}.png`));
      ok += 1;
    } catch (err) {
      if (fail === 0) {
        console.warn(
          `Card UI crop failed for ${slug}:`,
          err instanceof Error ? err.message : err,
        );
      }
      fail += 1;
    }
  }

  const locEntry = pck.getEntryByPath("localization/eng/cards.json");
  if (locEntry) {
    writeFileSync(
      join(__dirname, "../shared/cardLocalizationEng.json"),
      await locEntry.getContent(),
    );
  }

  const badgeLocEntry = pck.getEntryByPath("localization/eng/badges.json");
  if (badgeLocEntry) {
    writeFileSync(
      join(__dirname, "../shared/badgeLocalizationEng.json"),
      await badgeLocEntry.getContent(),
    );
  }

  return { ok, fail };
}