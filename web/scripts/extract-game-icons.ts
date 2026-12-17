/**
 * Extract relic + top-bar boss icons from STS2 .pck into public/assets/.
 * Boss portraits: map placeholders (white) + Godot HSV tint per act; boss_node PNGs for 3 bosses.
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
import {
  ACT_TOP_BAR_HSV,
  BOSS_ENCOUNTER_SLUG,
  BOSS_NODE_ONLY,
} from "../shared/bossTopBar";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../..");
const ctexTool = join(repoRoot, "scripts/bcdec/ctex2png");
const ctexSrc = join(repoRoot, "scripts/bcdec/ctex2png.c");
const hsvTint = join(repoRoot, "scripts/godot_hsv_tint.py");

const DEFAULT_MAC_PCK =
  join(
    process.env.HOME ?? "",
    "Library/Application Support/Steam/steamapps/common/Slay the Spire 2/SlayTheSpire2.app/Contents/Resources/Slay the Spire 2.pck",
  );

const BOSS_NODE_IMPORT: Record<string, string> = {
  ceremonial_beast: "animations/map/ceremonial_beast_boss/boss_node_ceremonial_beast.png.import",
  queen: "animations/map/queen_boss/boss_node_false_queen.png.import",
  the_insatiable:
    "animations/map/the_insatiable_boss/boss_node_the_insatiable.png.import",
};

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

function resizeTopBarIcon(src: string, dest: string): void {
  execFileSync(
    python(),
    [
      "-c",
      `from PIL import Image
src, dest = __import__('sys').argv[1:3]
im = Image.open(src).convert("RGBA")
w, h = im.size
side = min(w, h)
left = (w - side) // 2
top = (h - side) // 2
im = im.crop((left, top, left + side, top + side))
im = im.resize((44, 44), Image.Resampling.LANCZOS)
im.save(dest)`,
      src,
      dest,
    ],
    { stdio: "pipe" },
  );
}

function tintTopBar(src: string, dest: string, h: number, s: number, v: number): void {
  execFileSync(python(), [hsvTint, src, dest, String(h), String(s), String(v)], {
    stdio: "pipe",
  });
  resizeTopBarIcon(dest, dest);
}

async function main(): Promise<void> {
  ensureCtexTool();
  const pckPath = resolvePckPath();
  console.log("Reading", pckPath);

  const relicDir = join(__dirname, "../public/assets/relics");
  const bossDir = join(__dirname, "../public/assets/bosses");
  const tmpDir = join(__dirname, "../.icon-extract-tmp");
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });
  mkdirSync(relicDir, { recursive: true });
  mkdirSync(bossDir, { recursive: true });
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

  const placeholderWhite = new Map<string, string>();

  for (const entry of pck.getEntries()) {
    const path = entry.getPath();
    const m = path.match(
      /^images\/map\/placeholder\/([a-z0-9_]+)_boss_icon\.png\.import$/,
    );
    if (!m) continue;
    const slug = m[1];
    const importText = (await entry.getContent()).toString("utf8");
    const ctexPath = parseImportCtexPath(importText);
    if (!ctexPath) continue;
    const rawOut = join(tmpDir, `${slug}_raw.png`);
    if (!(await ctexToPng(pck, ctexPath, rawOut, tmpDir))) continue;
    placeholderWhite.set(slug, rawOut);
  }

  for (const slug of Object.values(BOSS_ENCOUNTER_SLUG)) {
    if (BOSS_NODE_ONLY.has(slug)) continue;
    const raw = placeholderWhite.get(slug);
    if (!raw) {
      console.warn(`Missing placeholder icon for ${slug}`);
      continue;
    }
    for (let act = 0; act < ACT_TOP_BAR_HSV.length; act++) {
      const { h, s, v } = ACT_TOP_BAR_HSV[act]!;
      const out = join(bossDir, `${slug}_act${act + 1}.png`);
      tintTopBar(raw, out, h, s, v);
    }
  }

  for (const [slug, importPath] of Object.entries(BOSS_NODE_IMPORT)) {
    const imp = pck.getEntryByPath(importPath);
    if (!imp) {
      console.warn(`Missing boss node import for ${slug}`);
      continue;
    }
    const importText = (await imp.getContent()).toString("utf8");
    const ctexPath = parseImportCtexPath(importText);
    if (!ctexPath) continue;
    const rawOut = join(tmpDir, `${slug}_node.png`);
    if (!(await ctexToPng(pck, ctexPath, rawOut, tmpDir))) continue;
    for (let act = 1; act <= 3; act++) {
      const out = join(bossDir, `${slug}_act${act}.png`);
      resizeTopBarIcon(rawOut, out);
    }
  }

  await pck.close();
  rmSync(tmpDir, { recursive: true, force: true });

  console.log(`Relics: ${relicOk} ok, ${relicFail} failed → public/assets/relics/`);
  console.log(
    `Boss top-bar icons → public/assets/bosses/ (${placeholderWhite.size} placeholders, ${Object.keys(BOSS_NODE_IMPORT).length} boss nodes)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});