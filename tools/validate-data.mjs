import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {FIELDS, TAXONOMY} from './core.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataPath = path.join(root, 'dist/data.json');
const entries = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const arrayFields = FIELDS.filter((field) => field !== 'kind');
const requiredFields = ['name', 'kind', ...arrayFields, 'url', 'reviewed', 'sources'];
// A review date in the future is always a mistake. This must be the real current
// date: pinning it to the last review would reject every future review outright.
const today = new Date();
const names = new Set();
const errors = [];

function isHttpsUrl(value) {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

if (!Array.isArray(entries)) errors.push('Dataset must be an array.');
for (const entry of entries) {
  if (!entry || typeof entry !== 'object') {
    errors.push('Every entry must be an object.');
    continue;
  }
  for (const field of requiredFields) if (!(field in entry)) errors.push(`${entry.name || 'unnamed'}: missing ${field}.`);
  if (typeof entry.name !== 'string' || !entry.name.trim()) errors.push('Entry has an empty name.');
  if (names.has(entry.name)) errors.push(`Duplicate language name: ${entry.name}.`);
  names.add(entry.name);
  if (!TAXONOMY.kind.includes(entry.kind)) errors.push(`${entry.name}: invalid kind ${entry.kind}.`);
  for (const field of arrayFields) {
    if (!Array.isArray(entry[field]) || entry[field].length === 0) {
      errors.push(`${entry.name}: ${field} must be a non-empty array.`);
      continue;
    }
    for (const value of entry[field]) if (!TAXONOMY[field].includes(value)) errors.push(`${entry.name}: invalid ${field} value ${value}.`);
  }
  if (!isHttpsUrl(entry.url)) errors.push(`${entry.name}: url must be HTTPS.`);
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(entry.reviewed || '')) errors.push(`${entry.name}: reviewed must use YYYY-MM-DD.`);
  else if (new Date(`${entry.reviewed}T00:00:00Z`) > today) errors.push(`${entry.name}: reviewed date is in the future.`);
  if (!Array.isArray(entry.sources) || entry.sources.length === 0 || entry.sources.some((source) => !isHttpsUrl(source))) errors.push(`${entry.name}: sources must contain HTTPS URLs.`);
  if (entry.notes !== undefined && typeof entry.notes !== 'string') errors.push(`${entry.name}: notes must be a string.`);
}

// The dataset count is repeated in hand-maintained prose. Those numbers are what a
// reader sees before any script runs, so a stale one is a false claim, not a nit.
const advertisedCount = [
  ['dist/index.html', /<span id="hero-count">(\d+)<\/span>/],
  ['dist/index.html', /<h2 id="result-count"[^>]*>(\d+) languages<\/h2>/],
  ['dist/index.html', /"description": "[^"]*?(\d+) programming languages/],
  ['dist/manifest.json', /"description": "[^"]*?(\d+) programming languages/],
  ['dist/llms.txt', /^> .*?(\d+) programming languages/m]
];
for (const [file, pattern] of advertisedCount) {
  const match = fs.readFileSync(path.join(root, file), 'utf8').match(pattern);
  if (!match) errors.push(`${file}: could not find the advertised language count to verify.`);
  else if (Number(match[1]) !== entries.length) errors.push(`${file}: says ${match[1]} languages but data.json has ${entries.length}.`);
}

// Same for the footer's review stamp: the browser re-derives it from the data, but
// the static fallback is what renders without JavaScript.
const latestReview = entries.reduce((newest, entry) => (entry.reviewed > newest ? entry.reviewed : newest), '0000-00-00');
const stamp = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').match(/<time id="review-stamp" datetime="([\d-]+)">([^<]+)<\/time>/);
if (!stamp) errors.push('dist/index.html: missing the <time id="review-stamp"> footer element.');
else {
  if (stamp[1] !== latestReview) errors.push(`dist/index.html: review stamp is dated ${stamp[1]} but the newest entry is ${latestReview}.`);
  const expected = new Date(`${latestReview}T00:00:00Z`).toLocaleDateString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'}).toUpperCase();
  if (stamp[2] !== expected) errors.push(`dist/index.html: review stamp reads "${stamp[2]}" but should read "${expected}".`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`Validated ${entries.length} language entries, ${names.size} unique names, and ${Object.values(TAXONOMY).flat().length} taxonomy values.`);
