/**
 * Applies the 2026-08-23 review record to dist/data.json.
 *
 * The decisions live in tools/review.mjs; this file only applies them, and does
 * so non-destructively: an entry that already carries a valid `reviewed` date
 * keeps it, and `sources` is only filled in when empty, so this never discards
 * provenance a contributor added by hand. Running it against the committed
 * dataset is a no-op; it exists so the same rules can be re-applied deliberately
 * and audited.
 */
import fs from 'node:fs';

import {REVIEW_DATE, removedPlatforms, reviewNotes, sourceReplacements} from './review.mjs';

const path = new URL('../dist/data.json', import.meta.url);
const entries = JSON.parse(fs.readFileSync(path, 'utf8'));

/** Corrections that are neither a source change nor a platform withdrawal. */
const typingCorrections = {Elixir: (values) => values.filter((value) => value !== 'Gradual')};
const runtimeCorrections = {WebAssembly: () => ['WebAssembly runtime'], TypeScript: () => ['JavaScript runtime']};

let changed = 0;
const set = (entry, field, after) => {
  if (JSON.stringify(entry[field]) === JSON.stringify(after)) return;
  entry[field] = after;
  changed += 1;
};

for (const entry of entries) {
  if (sourceReplacements[entry.name]) set(entry, 'url', sourceReplacements[entry.name]);
  if (removedPlatforms[entry.name]) {
    const removals = removedPlatforms[entry.name];
    set(entry, 'platforms', entry.platforms.filter((platform) => !removals.includes(platform)));
  }
  if (typingCorrections[entry.name]) set(entry, 'typing', typingCorrections[entry.name](entry.typing));
  if (runtimeCorrections[entry.name]) set(entry, 'runtimes', runtimeCorrections[entry.name]());
  // Preserve hand-set review dates; only backfill an entry that has none.
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(entry.reviewed ?? '')) set(entry, 'reviewed', REVIEW_DATE);
  // Preserve hand-curated provenance; only guarantee at least one source.
  if (!Array.isArray(entry.sources) || !entry.sources.length) set(entry, 'sources', [entry.url]);
  if (reviewNotes[entry.name] && entry.notes !== reviewNotes[entry.name]) set(entry, 'notes', reviewNotes[entry.name]);
}

fs.writeFileSync(path, `${JSON.stringify(entries, null, 2)}\n`);
console.log(`${changed} field${changed === 1 ? '' : 's'} updated across ${entries.length} entries.`);
