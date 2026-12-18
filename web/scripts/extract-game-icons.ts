/**
 * Extract relic + top-bar boss icons from STS2 .pck into public/assets/.
 * Boss portraits: ui/run_history/{encounter}_boss + outline (same as combat top bar).
 *
 *   STS2_GAME_PATH="…" npm run extract-icons
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openPck } from "godot-pck-reader";
import { buildCardCategoryCatalog } from "../shared/buildCardCategoryCatalog";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../..");
const ctexTool = join(repoRoot, "scripts/bcdec/ctex2png");
const ctexSrc = join(repoRoot, "scripts/bcdec/ctex2png.c");
const DEFAULT_MAC_PCK =
  join(
    process.env.HOME ?? "",
    "Library/Application Support/Steam/steamapps/common/Slay the Spire 2/SlayTheSpire2.app/Contents/Resources/Slay the Spire 2.pck",
  );

const compositeTopBar = join(repoRoot, "scripts/composite_top_bar_boss.py");

function resolvePckPath(): string {
  if (process.env.STS2_PCK_PATH) return resolve(process.env.STS2_PCK_PATH);
  const base = process.env.STS2_GAME_PATH;
  if (base) {
    const direct = join(base, "Slay the Spire 2.pck");
    if (existsSync(direct)) return direct;
    const mac = join(
      base,
      "SlayTheSpire2.app/Contents/Resources/Slay the Spire 2.pck",
    );
    if (existsSync(mac)) return mac;
  }
  if (existsSync(DEFAULT_MAC_PCK)) return DEFAULT_MAC_PCK;
  throw new Error(
    "Set STS2_GAME_PATH or STS2_PCK_PATH to your Slay the Spire 2 install (needs Slay the Spire 2.pck).",
  );
}

function ensureCtexTool(): void {
  if (existsSync(ctexTool) && statSync(ctexTool).isFile()) return;
  console.log("Building ctex2png…");
  const r = spawnSync(
    "clang",
    ["-O2", "-std=c11", "-o", ctexTool, ctexSrc],
    { stdio: "inherit" },
  );
  if (r.status !== 0) throw new Error("Failed to compile ctex2png (need clang)");
}

function python(): string {
  const venv = join(repoRoot, ".venv-icons/bin/python3");
  return existsSync(venv) ? venv : "python3";
}

function parseImportCtexPath(importText: string): string | null {
  const m = importText.match(/^path(?:\.[a-z0-9]+)?="res:\/\/(.+?)"/m);
  return m ? m[1] : null;
}

async function ctexToPng(
  pck: Awaited<ReturnType<typeof openPck>>,
  ctexPath: string,
  outPng: string,
  tmpDir: string,
): Promise<boolean> {
  const entry = pck.getEntryByPath(ctexPath);
  if (!entry) return false;
  const tmpCtex = join(tmpDir, "in.ctex");
  const tmpOut = join(tmpDir, "out.bin");
  writeFileSync(tmpCtex, await entry.getContent());
  try {
    execFileSync(ctexTool, [tmpCtex, tmpOut], { stdio: "pipe" });
  } catch {
    return false;
  }
  const raw = readFileSync(tmpOut);
  if (raw.length >= 12 && raw.subarray(0, 4).toString() === "RIFF") {
    const tmpWebp = join(tmpDir, "out.webp");
    writeFileSync(tmpWebp, raw);
    execFileSync(
      python(),
      [
        "-c",
        "from PIL import Image; import sys; im=Image.open(sys.argv[1]); im.save(sys.argv[2])",
        tmpWebp,
        outPng,
      ],
      { stdio: "pipe" },
    );
    return true;
  }
  writeFileSync(outPng, raw);
  return (
    raw.length > 8 &&
    raw[0] === 0x89 &&
    raw[1] === 0x50 &&
    raw[2] === 0x4e &&
    raw[3] === 0x47
  );
}

function compositeRunHistoryBoss(
  fill: string,
  outline: string,
  dest: string,
): void {
  execFileSync(python(), [compositeTopBar, fill, outline, dest], {
    stdio: "pipe",
  });
}

async function main(): Promise<void> {
  ensureCtexTool();
  const pckPath = resolvePckPath();
  console.log("Reading", pckPath);

  const relicDir = join(__dirname, "../public/assets/relics");
  const bossDir = join(__dirname, "../public/assets/bosses");
  const cardDir = join(__dirname, "../public/assets/cards");
  const badgeDir = join(__dirname, "../public/assets/badges");
  const tmpDir = join(__dirname, "../.icon-extract-tmp");
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });
  mkdirSync(relicDir, { recursive: true });
  mkdirSync(bossDir, { recursive: true });
  mkdirSync(cardDir, { recursive: true });
  mkdirSync(badgeDir, { recursive: true });
  rmSync(bossDir, { recursive: true, force: true });
  mkdirSync(bossDir, { recursive: true });

  const pck = await openPck(pckPath);
  let relicOk = 0;
  let relicFail = 0;

  for (const entry of pck.getEntries()) {
    const path = entry.getPath();
    const m = path.match(/^images\/relics\/([a-z0-9_]+)\.png\.import$/);
    if (!m) continue;
    const slug = m[1];
    const importText = (await entry.getContent()).toString("utf8");
    const ctexPath = parseImportCtexPath(importText);
    if (!ctexPath) {
      relicFail += 1;
      continue;
    }
    const out = join(relicDir, `${slug}.png`);
    if (await ctexToPng(pck, ctexPath, out, tmpDir)) relicOk += 1;
    else relicFail += 1;
  }

  let cardOk = 0;
  let cardFail = 0;

  for (const entry of pck.getEntries()) {
    const path = entry.getPath();
    const m = path.match(
      /^images\/packed\/card_portraits\/([a-z0-9_]+)\/(?:beta\/)?([a-z0-9_]+)\.png\.import$/,
    );
    if (!m) continue;
    const folder = m[1]!;
    const slug = m[2]!;
    const importText = (await entry.getContent()).toString("utf8");
    const ctexPath = parseImportCtexPath(importText);
    if (!ctexPath) {
      cardFail += 1;
      continue;
    }
    const outDir = join(cardDir, folder);
    mkdirSync(outDir, { recursive: true });
    const out = join(outDir, `${slug}.png`);
    if (await ctexToPng(pck, ctexPath, out, tmpDir)) cardOk += 1;
    else cardFail += 1;
  }

  const skipBadgeSlugs = new Set(["bronze", "silver", "gold", "tablet"]);
  let badgeOk = 0;
  let badgeFail = 0;

  for (const entry of pck.getEntries()) {
    const path = entry.getPath();
    const m = path.match(
      /^images\/ui\/game_over_screen\/badge_([a-z0-9_]+)\.png\.import$/,
    );
    if (m) {
      const slug = m[1]!;
      if (skipBadgeSlugs.has(slug)) continue;
      const importText = (await entry.getContent()).toString("utf8");
      const ctexPath = parseImportCtexPath(importText);
      if (!ctexPath) {
        badgeFail += 1;
        continue;
      }
      const out = join(badgeDir, `${slug}.png`);
      if (await ctexToPng(pck, ctexPath, out, tmpDir)) badgeOk += 1;
      else badgeFail += 1;
      continue;
    }
  }

  let bossOk = 0;
  let bossFail = 0;

  for (const entry of pck.getEntries()) {
    const path = entry.getPath();
    const m = path.match(
      /^images\/ui\/run_history\/([a-z0-9_]+_boss)\.png\.import$/,
    );
    if (!m) continue;
    const slug = m[1]!;
    const outlineImportPath = `images/ui/run_history/${slug}_outline.png.import`;
    const outlineImp = pck.getEntryByPath(outlineImportPath);
    if (!outlineImp) {
      bossFail += 1;
      console.warn(`Missing outline for ${slug}`);
      continue;
    }
    const importText = (await entry.getContent()).toString("utf8");
    const ctexPath = parseImportCtexPath(importText);
    const outlineText = (await outlineImp.getContent()).toString("utf8");
    const outlineCtex = parseImportCtexPath(outlineText);
    if (!ctexPath || !outlineCtex) {
      bossFail += 1;
      continue;
    }
    const fillRaw = join(tmpDir, `${slug}_fill.png`);
    const outlineRaw = join(tmpDir, `${slug}_outline.png`);
    if (!(await ctexToPng(pck, ctexPath, fillRaw, tmpDir))) {
      bossFail += 1;
      continue;
    }
    if (!(await ctexToPng(pck, outlineCtex, outlineRaw, tmpDir))) {
      bossFail += 1;
      continue;
    }
    const out = join(bossDir, `${slug}.png`);
    compositeRunHistoryBoss(fillRaw, outlineRaw, out);
    bossOk += 1;
  }

  const cardCatalog = buildCardCategoryCatalog(pck, pckPath);
  const catalogPath = join(__dirname, "../shared/cardCategories.json");
  writeFileSync(catalogPath, JSON.stringify(cardCatalog, null, 2));

  await pck.close();
  rmSync(tmpDir, { recursive: true, force: true });

  console.log(`Relics: ${relicOk} ok, ${relicFail} failed → public/assets/relics/`);
  console.log(
    `Card portraits → public/assets/cards/ (${cardOk} ok, ${cardFail} failed)`,
  );
  console.log(`Card pool catalog → shared/cardCategories.json`);
  console.log(
    `Co-op badges → public/assets/badges/ (${badgeOk} ok, ${badgeFail} failed)`,
  );
  console.log(
    `Boss top-bar icons → public/assets/bosses/ (${bossOk} ok, ${bossFail} failed, run_history composite)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});