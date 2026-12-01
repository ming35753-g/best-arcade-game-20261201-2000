// ORE RUSH — hand-in program (make.fun entrypoint).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output. Node 22+, standard library only.
import { cp, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The dossier caps are the competition's own limits: the source text is
// capped at 160 KiB, and at most 4 screenshots of at most 256 KiB each.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
};

await mkdir(outDir, { recursive: true });
await cp(path.join(repoRoot, "game"), path.join(outDir, "game"), { recursive: true });
await cp(path.join(repoRoot, "screenshots"), path.join(outDir, "screenshots"), {
  recursive: true,
});

const dossier = await buildDossier(repoRoot, DOSSIER_CAPS);
await writeFile(path.join(outDir, "dossier.json"), dossier);
console.log("ORE RUSH handed in: game/ + screenshots/ + dossier.json -> " + outDir);
