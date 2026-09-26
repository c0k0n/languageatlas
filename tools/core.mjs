/**
 * The atlas's shared vocabulary and pure helpers.
 *
 * This file is the single source of truth for two things:
 *   - FILTER_GROUPS, which drives the filter UI, and
 *   - TAXONOMY, which dist/data.json is validated against.
 *
 * Because the two used to live in separate files, adding a value to one without
 * the other would pass validation and then blank the whole site at runtime.
 *
 * tools/generate-pages.mjs copies this file verbatim to dist/core.js, so the
 * browser and the Node tools run the same code. Everything exported here is used
 * by the browser; test-only helpers live in tools/contrast.mjs instead.
 */

/** How many languages the comparison view can hold at once. */
export const COMPARE_MAX = 5;

/**
 * The filter sections, in display order. `field` says which dataset array a group
 * filters, which is how "Typing" and "Typing strength" both read `typing`.
 */
export const FILTER_GROUPS = [
  {key: 'kind', title: 'Kind', field: 'kind', options: ['language', 'assembly language', 'shell language', 'query language', 'portable bytecode']},
  {key: 'paradigms', title: 'Paradigm', field: 'paradigms', options: ['Declarative', 'Functional', 'Imperative', 'Logic', 'Object-oriented', 'Procedural']},
  {key: 'typing', title: 'Typing', field: 'typing', options: ['Static', 'Dynamic', 'Gradual']},
  {key: 'strength', title: 'Typing strength', field: 'typing', options: ['Strong', 'Weak']},
  {key: 'execution', title: 'Execution mode', field: 'execution', options: ['Compiled', 'Interpreted']},
  {key: 'platforms', title: 'Platform', field: 'platforms', options: ['Windows', 'macOS', 'Linux', 'iOS', 'Android', 'Web Browser']},
  {key: 'runtimes', title: 'Runtime', field: 'runtimes', options: ['Standalone executable', 'Language-specific runtime', 'WebAssembly runtime', 'JavaScript runtime', 'Common Language Runtime (.NET)', 'JVM (Java)', 'BEAM (Erlang)']}
];

/** Dataset fields whose values are validated against TAXONOMY. */
export const FIELDS = ['kind', 'paradigms', 'typing', 'execution', 'platforms', 'runtimes'];

/** Allowed value per dataset field, derived from FILTER_GROUPS so it cannot drift. */
export const TAXONOMY = Object.fromEntries(FIELDS.map((field) => [
  field,
  [...new Set(FILTER_GROUPS.filter((group) => group.field === field).flatMap((group) => group.options))]
]));

export function normalizeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export function slugify(name) {
  return name.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\+\+/g, '-plus-plus').replace(/#/g, '-sharp').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Turns the view into a URL fragment. Round-trips with parseState, which the
 * regression suite covers so the two can never drift apart.
 */
export function serializeState({selected = new Map(), excluded = new Map(), search = '', sort = 'az', comparedLanguages = new Set()} = {}) {
  const params = [];
  for (const [group, values] of selected) if (values.size) params.push(`${encodeURIComponent(group)}=${[...values].map(encodeURIComponent).join(',')}`);
  for (const [group, values] of excluded) if (values.size) params.push(`exclude_${encodeURIComponent(group)}=${[...values].map(encodeURIComponent).join(',')}`);
  if (search) params.push(`search=${encodeURIComponent(search)}`);
  if (sort !== 'az') params.push(`sort=${encodeURIComponent(sort)}`);
  if (comparedLanguages.size) params.push(`compare=${[...comparedLanguages].slice(0, COMPARE_MAX).map(encodeURIComponent).join(',')}`);
  return params.length ? `#${params.join('&')}` : '#';
}

/**
 * Reads a URL fragment back into view state. Unknown groups, unknown options, and
 * languages that are not in the dataset are dropped rather than trusted, so a
 * hand-edited link can never produce a state the UI cannot express.
 */
export function parseState(fragment, validNames = []) {
  const params = new URLSearchParams(String(fragment ?? '').replace(/^#/, ''));
  const names = new Set(validNames);
  const known = new Map(FILTER_GROUPS.map((group) => [group.key, new Set(group.options)]));
  const selected = new Map();
  const excluded = new Map();
  const comparedLanguages = new Set();
  let search = '';
  let sort = 'az';

  for (const [key, raw] of params) {
    if (key === 'search') { search = raw; continue; }
    if (key === 'sort') { sort = raw === 'za' ? 'za' : 'az'; continue; }
    if (key === 'compare') {
      for (const name of raw.split(',').map((item) => item.trim())) {
        if (names.has(name) && comparedLanguages.size < COMPARE_MAX) comparedLanguages.add(name);
      }
      continue;
    }
    const isExclude = key.startsWith('exclude_');
    const group = isExclude ? key.slice('exclude_'.length) : key;
    const allowed = known.get(group);
    if (!allowed) continue;
    const values = new Set(raw.split(',').filter((value) => allowed.has(value)));
    if (values.size) (isExclude ? excluded : selected).set(group, values);
  }

  return {selected, excluded, search, sort, comparedLanguages};
}

const asList = (value) => (Array.isArray(value) ? value : [value]);

/** Group key -> dataset field. Mirrors FILTER_GROUPS without recomputing it. */
const GROUP_FIELD = new Map(FILTER_GROUPS.map(({key, field}) => [key, field]));

/** Options a group accepts, for validating a URL or a hand-built state object. */
const GROUP_OPTIONS = new Map(FILTER_GROUPS.map(({key, options}) => [key, new Set(options)]));

/** Lowercased haystack per entry, so repeated filtering does not rebuild it. */
const searchIndex = new WeakMap();

function haystack(entry) {
  let text = searchIndex.get(entry);
  if (text === undefined) {
    text = [entry.name, entry.kind, ...asList(entry.paradigms), ...asList(entry.typing),
      ...asList(entry.execution), ...asList(entry.platforms), ...asList(entry.runtimes),
      entry.notes || ''].join(' ').toLocaleLowerCase();
    searchIndex.set(entry, text);
  }
  return text;
}

const matchesAny = (values, wanted) => asList(values).some((value) => wanted.has(value));

/**
 * The filter rule, in one place: choices inside a section widen the result, two
 * sections narrow it, and NOT removes. This is the behaviour the sidebar, the
 * card grid, and every option count are derived from, so testing it here tests
 * all three at once.
 */
export function matchesFilter(entry, {selected = new Map(), excluded = new Map(), search = ''} = {}) {
  const query = String(search).trim().toLocaleLowerCase();
  if (query && !haystack(entry).includes(query)) return false;
  for (const [group, values] of selected) {
    if (values.size && !matchesAny(entry[GROUP_FIELD.get(group)], values)) return false;
  }
  for (const [group, values] of excluded) {
    if (values.size && matchesAny(entry[GROUP_FIELD.get(group)], values)) return false;
  }
  return true;
}

/**
 * How many entries would match if `option` were toggled in `group`, ignoring that
 * group's own state.
 *
 * The copies below must be deep: a shallow `new Map(state.selected)` shares the
 * very Set objects the live view holds, and deleting from those would silently
 * empty the user's own filter every time the sidebar re-renders.
 */
export function countForOption(entries, state, group, option) {
  const copy = (source) => new Map([...source].map(([key, values]) => [key, new Set(values)]));
  const selected = copy(state.selected);
  const excluded = copy(state.excluded);
  selected.get(group)?.delete(option);
  return entries.filter((entry) => {
    if (!matchesFilter(entry, {search: state.search})) return false;
    for (const [other, values] of selected) {
      if (other !== group && values.size && !matchesAny(entry[GROUP_FIELD.get(other)], values)) return false;
    }
    for (const [other, values] of excluded) {
      if (other !== group && values.size && matchesAny(entry[GROUP_FIELD.get(other)], values)) return false;
    }
    return asList(entry[GROUP_FIELD.get(group)]).includes(option);
  }).length;
}

/** The entries that survive the current view, in sort order. */
export function selectEntries(entries, state) {
  const byName = (first, second) => state.sort === 'za'
    ? second.name.localeCompare(first.name)
    : first.name.localeCompare(second.name);
  return entries.filter((entry) => matchesFilter(entry, state)).sort(byName);
}

export {GROUP_FIELD, GROUP_OPTIONS};
