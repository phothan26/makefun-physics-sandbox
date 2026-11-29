// TOPPLE TOWN — the hand-in program (Node 22, standard library only).
//
// The game itself is plain static files under game/: index.html plus its ES
// modules, no library and no network request, so it opens in a desktop
// browser and plays offline. This program's only job is to hand it in: copy
// game/ and screenshots/ from beside this file into the output directory
// and write /output/dossier.json, the summary the judge reads, using the
// vendored make.fun library. It does not run the game, render anything, or
// need a browser — the screenshots in screenshots/ are already real renders
// of the game's own code, taken while play-testing.
//
// Run it locally with MAKEFUN_OUTPUT_DIR standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: at most 4 screenshots, each at
// most 256 KiB; game/ at most 993 files and 48 MiB in all, no path over
// 1000 bytes. buildDossier enforces them and refuses the entry if any is
// over; the checks below print the same numbers in plain language first,
// so a local run says what is wrong before the grader ever sees it.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Count the files under a directory, recursively, and sum their bytes. */
function measureTree(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (d: string): void => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const path = join(d, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(path).size;
      }
    }
  };
  walk(dir);
  return { files, bytes };
}

/** One line per cap the staged output is over, so a refused entry is fixable. */
function capReport(dir: string): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const game = measureTree(join(dir, 'game'));
  if (game.files > (caps.game_max_files ?? Infinity)) {
    found.push(`game/ has ${n(game.files)} files (max ${n(caps.game_max_files!)})`);
  }
  if (game.bytes > (caps.game_max_bytes ?? Infinity)) {
    found.push(`game/'s files come to ${n(game.bytes)} bytes (max ${n(caps.game_max_bytes!)})`);
  }
  if (!existsSync(join(dir, 'game', 'index.html'))) {
    found.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
  }
  const shotsDir = join(dir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (shots.length === 0) found.push('screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    found.push(`screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > maxShotBytes) {
      found.push(`screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
    }
  }
  return found;
}

// Stage the entry: game/ and screenshots/ copied whole, nothing renamed.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every cap problem found
  // above as well, then its own words, so the fix is visible in one run.
  const found = capReport(out);
  const lines = [
    'main.ts: no dossier.json written: buildDossier refuses this entry.',
    ...found.map((line) => `  ${line}`),
    `  (buildDossier stopped at the first it met: ${err.message})`,
  ];
  console.error(lines.join('\n'));
  process.exitCode = 1;
}
