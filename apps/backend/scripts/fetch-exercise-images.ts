/**
 * Разовый: скачивает фото из free-exercise-db для CATALOG_MEDIA, уменьшает
 * до 480 px (macOS `sips`) и кладёт в apps/web/public/exercise-images/<slug>/.
 * Запуск из apps/backend: npx ts-node scripts/fetch-exercise-images.ts
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG_MEDIA } from '../src/program/catalog-media';

const COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5';
const BASE = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${COMMIT}/exercises`;
const OUT = join(__dirname, '../../web/public/exercise-images');

async function main() {
  let saved = 0;
  for (const [slug, { source, reversed }] of Object.entries(CATALOG_MEDIA)) {
    if (!source) continue;
    const dir = join(OUT, slug);
    mkdirSync(dir, { recursive: true });
    for (const n of [0, 1]) {
      const file = join(dir, `${n}.jpg`);
      if (existsSync(file)) continue;
      // reversed: в базе снимки «конец → начало», у нас 0 — всегда начало.
      const from = reversed ? 1 - n : n;
      const res = await fetch(
        `${BASE}/${encodeURIComponent(source)}/${from}.jpg`,
      );
      if (!res.ok)
        throw new Error(`${slug}: ${source}/${from}.jpg → ${res.status}`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      execFileSync('sips', ['-Z', '480', file], { stdio: 'ignore' });
      saved++;
    }
  }
  console.log(`saved ${saved} images to ${OUT}`);
}

void main();
