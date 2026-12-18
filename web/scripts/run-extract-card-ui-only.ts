import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { openPck } from "godot-pck-reader";
import { extractCardUiAssets } from "./extract-card-ui";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "../..");
const ctexTool = join(repoRoot, "scripts/bcdec/ctex2png");
const pckPath =
  process.env.STS2_PCK_PATH ??
  join(
    process.env.HOME ?? "",
    "Library/Application Support/Steam/steamapps/common/Slay the Spire 2/SlayTheSpire2.app/Contents/Resources/Slay the Spire 2.pck",
  );

if (!existsSync(ctexTool)) {
  spawnSync(
    "clang",
    ["-O2", "-std=c11", "-o", ctexTool, join(repoRoot, "scripts/bcdec/ctex2png.c")],
    { stdio: "inherit" },
  );
}

const pythonBin = existsSync(join(repoRoot, ".venv-icons/bin/python3"))
  ? join(repoRoot, ".venv-icons/bin/python3")
  : "python3";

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
      pythonBin,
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

const tmpDir = join(__dirname, ".icon-extract-tmp");
rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(tmpDir, { recursive: true });

const pck = await openPck(pckPath);
const result = await extractCardUiAssets(pck, tmpDir, ctexToPng);
console.log(result);
await pck.close();