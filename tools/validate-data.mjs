import fs from 'node:fs';

const dataPath = new URL('../dist/data.json', import.meta.url);
const entries = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const fieldOptions = {
  kind: ['language', 'assembly language', 'shell language', 'query language', 'portable bytecode'],
  paradigms: ['Declarative', 'Functional', 'Imperative', 'Logic', 'Object-oriented', 'Procedural'],
  typing: ['Static', 'Dynamic', 'Gradual', 'Strong', 'Weak'],
  execution: ['Compiled', 'Interpreted'],
  platforms: ['Windows', 'macOS', 'Linux', 'iOS', 'Android', 'Web Browser'],
  runtimes: ['Standalone executable', 'Language-specific runtime', 'WebAssembly runtime', 'JavaScript runtime', 'Common Language Runtime (.NET)', 'JVM (Java)', 'BEAM (Erlang)']
};
const arrayFields = ['paradigms', 'typing', 'execution', 'platforms', 'runtimes'];
const requiredFields = ['name', 'kind', ...arrayFields, 'url', 'reviewed', 'sources'];
const today = new Date('2026-08-23T00:00:00Z');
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
  if (!fieldOptions.kind.includes(entry.kind)) errors.push(`${entry.name}: invalid kind ${entry.kind}.`);
  for (const field of arrayFields) {
    if (!Array.isArray(entry[field]) || entry[field].length === 0) {
      errors.push(`${entry.name}: ${field} must be a non-empty array.`);
      continue;
    }
    for (const value of entry[field]) if (!fieldOptions[field].includes(value)) errors.push(`${entry.name}: invalid ${field} value ${value}.`);
  }
  if (!isHttpsUrl(entry.url)) errors.push(`${entry.name}: url must be HTTPS.`);
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(entry.reviewed || '')) errors.push(`${entry.name}: reviewed must use YYYY-MM-DD.`);
  else if (new Date(`${entry.reviewed}T00:00:00Z`) > today) errors.push(`${entry.name}: reviewed date is in the future.`);
  if (!Array.isArray(entry.sources) || entry.sources.length === 0 || entry.sources.some((source) => !isHttpsUrl(source))) errors.push(`${entry.name}: sources must contain HTTPS URLs.`);
  if (entry.notes !== undefined && typeof entry.notes !== 'string') errors.push(`${entry.name}: notes must be a string.`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`Validated ${entries.length} language entries, ${names.size} unique names, and ${Object.values(fieldOptions).flat().length} taxonomy values.`);
