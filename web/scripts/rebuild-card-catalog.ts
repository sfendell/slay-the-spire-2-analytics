/**
 * Refresh shared/cardCategories.json portrait folders from the game .pck.
 *   cd web && npx tsx scripts/rebuild-card-catalog.ts
 */
import { existsSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openPck } from "godot-pck-reader";
import { buildCardCategoryCatalog } from "../shared/buildCardCategoryCatalog";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_MAC_PCK = join(
  process.env.HOME ?? "",
  "Library/Application Support/Steam/steamapps/common/Slay the Spire 2/SlayTheSpire2.app/Contents/Resources/Slay the Spire 2.pck",
);

function resolvePckPath(): string {
  if (process.env.STS2_PCK_PATH) return resolve(process.env.STS2_PCK_PATH);
  const base = process.env.STS2_GAME_PATH;
  if (base) {
    for (const p of [
      join(base, "Slay the Spire 2.pck"),
      join(base, "SlayTheSpire2.app/Contents/Resources/Slay the Spire 2.pck"),
    ]) {
      if (existsSync(p)) return p;
    }
  }
  if (existsSync(DEFAULT_MAC_PCK)) return DEFAULT_MAC_PCK;
  throw new Error("Set STS2_GAME_PATH or STS2_PCK_PATH");
}

async function main(): Promise<void> {
  const pckPath = resolvePckPath();
  const pck = await openPck(pckPath);
  const catalog = buildCardCategoryCatalog(pck, pckPath);
  await pck.close();
  const out = join(__dirname, "../shared/cardCategories.json");
  writeFileSync(out, JSON.stringify(catalog, null, 2));
  console.log("Wrote", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});