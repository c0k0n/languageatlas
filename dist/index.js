import {COMPARE_MAX, FILTER_GROUPS, GROUP_OPTIONS, TAXONOMY, countForOption,
  normalizeHttpsUrl, parseState, selectEntries, serializeState, slugify} from './core.js';

const asList = (value) => (Array.isArray(value) ? value : [value]);
const THEME_KEY = 'language-atlas-theme';
const COLLAPSED_KEY = 'language-atlas-collapsed';
// The vocabulary and the filter rule live in core.js, which the validator and the
// tests also read, so the page and the dataset cannot drift into disagreeing.
const FIELDS = Object.keys(TAXONOMY);
const FILTERS = FILTER_GROUPS.map(({key, title, options}) => [key, title, options]);
const FILTER_TITLES = new Map(FILTERS.map(([key, title]) => [key, title]));
const GROUP_VALUES = GROUP_OPTIONS;
const FIELD = new Map(FILTER_GROUPS.map(({key, field}) => [key, field]));
const FIELD_VALUES = new Map(FIELDS.map((field) => [field, new Set(TAXONOMY[field])]));
const TYPING_WHEN = GROUP_VALUES.get('typing');

const state = {
  languages: [],
  selected: new Map(),
  excluded: new Map(),
  collapsed: new Set(),
  search: '',
  sort: 'az',
  comparedLanguages: new Set(),
  comparePanelOpen: false
};

const elements = {
  groups: document.querySelector('#filter-groups'),
  grid: document.querySelector('#language-grid'),
  active: document.querySelector('#active-filters'),
  count: document.querySelector('#result-count'),
  kicker: document.querySelector('#result-kicker'),
  clear: document.querySelector('#clear-filters'),
  empty: document.querySelector('#empty-state'),
  emptyClear: document.querySelector('#empty-clear'),
  search: document.querySelector('#search-input'),
  sort: document.querySelector('#sort-select'),
  dialog: document.querySelector('#method-dialog'),
  privacy: document.querySelector('#privacy-dialog'),
  heroCount: document.querySelector('#hero-count'),
  reviewStamp: document.querySelector('#review-stamp'),
  theme: document.querySelector('#theme-toggle'),
  comparePanel: document.querySelector('#compare-panel'),
  compareClose: document.querySelector('#compare-close'),
  compareEmpty: document.querySelector('#compare-empty'),
  compareTableWrap: document.querySelector('#compare-table-wrap'),
  compareHeadRow: document.querySelector('#compare-head-row'),
  compareBody: document.querySelector('#compare-body'),
  compareTitle: document.querySelector('#compare-title'),
  compareBar: document.querySelector('#compare-bar'),
  compareBarCount: document.querySelector('#compare-bar-count'),
  compareChips: document.querySelector('#compare-chips'),
  compareDone: document.querySelector('#compare-done'),
  compareBarClear: document.querySelector('#compare-bar-clear'),
  announcement: document.querySelector('#filter-announcement'),
  updateBanner: document.querySelector('#update-banner'),
  updateReload: document.querySelector('#update-reload')
};

const storage = {
  get(key) { try { return window.localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { window.localStorage.setItem(key, value); } catch { /* storage unavailable */ } }
};

const safe = (text) => String(text).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
const dialogTriggers = new WeakMap();
function highlight(text, query) {
  if (!query) return safe(text);
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe(text).replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
}

function card(language) {
  // Lead with the "when" of typing so the card matches the two filter sections.
  // Derived from the data, never from array position: ordering by position
  // silently dropped a trait for every entry carrying two "when" values.
  const typingWhen = language.typing.filter((value) => TYPING_WHEN.has(value));
  const allTags = [...new Set([
    ...language.paradigms,
    ...(typingWhen.length ? typingWhen : language.typing),
    ...language.execution
  ])];
  const visibleTags = allTags.slice(0, 3);
  const moreCount = allTags.length - visibleTags.length;
  const query = state.search.trim();
  const homeLink = normalizeHttpsUrl(language.url)
    ? `<a class="card-link" href="${safe(language.url)}" target="_blank" rel="noopener noreferrer" aria-label="${safe(language.name)} official homepage">Official site ↗</a>`
    : '';
  const isCompared = state.comparedLanguages.has(language.name);
  return `<li class="language-card${isCompared ? ' compare-selected' : ''}">
      <button class="compare-toggle${isCompared ? ' selected' : ''}" type="button" data-compare="${safe(language.name)}" aria-label="${isCompared ? 'Remove' : 'Add'} ${safe(language.name)} ${isCompared ? 'from' : 'to'} comparison" aria-pressed="${isCompared}">${isCompared ? '✓' : '+'}</button>
      <a class="card-main-link" href="languages/${slugify(language.name)}/" aria-label="Open ${safe(language.name)} detail page">
        <span class="card-top"><span class="card-title">${highlight(language.name, query)}</span><span class="card-arrow" aria-hidden="true">↗</span></span>
        <span class="kind">${highlight(language.kind, query)}</span>
        <span class="tag-row">${visibleTags.map((tag) => `<span class="tag">${highlight(tag, query)}</span>`).join('')}${moreCount ? `<span class="tag tag-more">+${moreCount} more traits</span>` : ''}</span>
      </a>
      ${homeLink}
    </li>`;
}

/** Options ordered by how many entries they would match, then alphabetically. */
function sortedOptions(group, options) {
  const count = (option) => countForOption(state.languages, state, group, option);
  return [...options].sort((first, second) => count(second) - count(first) || first.localeCompare(second));
}

function renderOption(group, option, selected, excluded) {
  const count = countForOption(state.languages, state, group, option);
  const isExcluded = excluded?.has(option);
  const isSelected = selected?.has(option);
  const stateClass = isExcluded ? 'excluded' : isSelected ? 'included' : '';
  return `<div class="option-control">
      <button class="option ${stateClass}" type="button" data-group="${safe(group)}" data-option="${safe(option)}" aria-pressed="${isSelected ? 'true' : 'false'}" aria-label="${safe(option)}, ${count} matching languages${isExcluded ? ', excluded' : ''}">
        <span>${safe(option)}</span><span class="option-count">${count}</span>
      </button>
      <button class="exclude-toggle${isExcluded ? ' active' : ''}" type="button" data-exclude-group="${safe(group)}" data-exclude-option="${safe(option)}" aria-pressed="${isExcluded ? 'true' : 'false'}" aria-label="${isExcluded ? 'Include' : 'Exclude'} ${safe(option)}">${isExcluded ? 'Include' : 'NOT'}</button>
    </div>`;
}

function focusKey() {
  const control = document.activeElement?.closest?.('[data-group], [data-exclude-group], [data-collapse], [data-group-clear]');
  if (!control) return null;
  const { group, option, excludeGroup, excludeOption, collapse, groupClear } = control.dataset;
  if (group !== undefined) return { selector: `.option[data-group="${group}"][data-option="${option}"]` };
  if (excludeGroup !== undefined) return { selector: `[data-exclude-group="${excludeGroup}"][data-exclude-option="${excludeOption}"]` };
  if (collapse !== undefined) return { selector: `[data-collapse="${collapse}"]` };
  if (groupClear !== undefined) return { selector: `[data-collapse="${groupClear}"]` };
  return null;
}

function restoreFocus(key) {
  if (!key) return;
  const target = elements.groups.querySelector(key.selector);
  if (target && !target.hidden) target.focus();
}

function paintCards(visible) {
  elements.grid.innerHTML = visible.map(card).join('');
  elements.grid.hidden = !visible.length;
  elements.empty.hidden = Boolean(visible.length);
}

function render({ preserveFocus = false } = {}) {
  const keyToRestore = preserveFocus ? focusKey() : null;
  const visible = selectEntries(state.languages, state);
  const active = [
    ...[...state.selected].flatMap(([group, values]) => [...values].map((value) => ({ group, value, type: 'include' }))),
    ...[...state.excluded].flatMap(([group, values]) => [...values].map((value) => ({ group, value, type: 'exclude' })))
  ];

  elements.groups.innerHTML = FILTERS.map(([key, title, options]) => {
    const selected = state.selected.get(key);
    const excluded = state.excluded.get(key);
    const isCollapsed = state.collapsed.has(key);
    const sorted = sortedOptions(key, options);
    return `
      <section class="filter-group${isCollapsed ? ' collapsed' : ''}" aria-labelledby="${safe(key)}-heading">
        <div class="filter-group-head">
          <button class="collapse-toggle" type="button" data-collapse="${safe(key)}" aria-expanded="${isCollapsed ? 'false' : 'true'}" aria-controls="${safe(key)}-options">
            <span id="${safe(key)}-heading" class="filter-group-title">${safe(title)}</span>
            <span class="chevron" aria-hidden="true"></span>
          </button>
          <button class="group-clear" type="button" data-group-clear="${safe(key)}" ${(selected?.size || excluded?.size) ? '' : 'hidden'}>Clear</button>
        </div>
        <div class="option-list" id="${safe(key)}-options">${sorted.map((option) => renderOption(key, option, selected, excluded)).join('')}</div>
      </section>`;
  }).join('');

  paintCards(visible);
  elements.count.textContent = `${visible.length} ${visible.length === 1 ? 'language' : 'languages'}`;
  elements.kicker.textContent = active.length || state.search ? 'MATCHING YOUR VIEW' : 'ALL LANGUAGES';
  elements.clear.hidden = !active.length && !state.search;
  elements.active.innerHTML = active.map(({ group, value, type }) => {
    const label = type === 'exclude' ? `NOT ${safe(FILTER_TITLES.get(group))}: ${safe(value)}` : `${safe(FILTER_TITLES.get(group))}: ${safe(value)}`;
    return `<li class="filter-pill ${type === 'exclude' ? 'excluded' : ''}">${label}<button type="button" data-remove="${safe(group)}" data-value="${safe(value)}" aria-label="Remove ${safe(value)}">×</button></li>`;
  }).join('');
  elements.sort.value = state.sort;
  elements.comparePanel.hidden = !state.comparePanelOpen;
  renderComparison();
  renderCompareBar();
  syncUrl();
  restoreFocus(keyToRestore);
}

// Comparison changes only repaint the cards and the comparison surfaces; the
// sidebar, the counts, and the URL are already correct.
function renderCards() {
  paintCards(selectEntries(state.languages, state));
}

function toggle(group, option) {
  const values = state.selected.get(group) || new Set();
  const wasSelected = values.has(option);
  if (wasSelected) values.delete(option); else values.add(option);
  if (values.size) state.selected.set(group, values); else state.selected.delete(group);
  const excluded = state.excluded.get(group);
  if (excluded?.has(option)) {
    excluded.delete(option);
    if (!excluded.size) state.excluded.delete(group);
  }
  announce(`${wasSelected ? 'Deselected' : 'Selected'} ${FILTER_TITLES.get(group)}: ${option}`);
  render({ preserveFocus: true });
}

function toggleExcluded(group, option) {
  const values = state.excluded.get(group) || new Set();
  const wasExcluded = values.has(option);
  if (wasExcluded) values.delete(option); else values.add(option);
  if (values.size) state.excluded.set(group, values); else state.excluded.delete(group);
  const selected = state.selected.get(group);
  if (selected?.has(option)) {
    selected.delete(option);
    if (!selected.size) state.selected.delete(group);
  }
  announce(`${wasExcluded ? 'Removed exclusion' : 'Excluded'} ${FILTER_TITLES.get(group)}: ${option}`);
  render({ preserveFocus: true });
}

function clearGroup(group) {
  state.selected.delete(group);
  state.excluded.delete(group);
  announce(`Cleared ${FILTER_TITLES.get(group)} filters.`);
  render({ preserveFocus: true });
}

function clear() {
  state.selected.clear();
  state.excluded.clear();
  state.search = '';
  elements.search.value = '';
  announce('All filters and search cleared.');
  render();
}

function setSort(value) {
  state.sort = value === 'za' ? 'za' : 'az';
  announce(`Sorted ${state.sort === 'az' ? 'A to Z' : 'Z to A'}.`);
  render();
}

function toggleCollapse(group) {
  if (state.collapsed.has(group)) state.collapsed.delete(group); else state.collapsed.add(group);
  storage.set(COLLAPSED_KEY, JSON.stringify([...state.collapsed]));
  render({ preserveFocus: true });
}

/** Pulls the view out of the URL fragment, dropping anything the dataset cannot express. */
function readUrl() {
  const names = state.languages.map((language) => language.name);
  const parsed = parseState(window.location.hash, names);
  state.selected = parsed.selected;
  state.excluded = parsed.excluded;
  state.search = parsed.search;
  state.sort = parsed.sort;
  state.comparedLanguages = parsed.comparedLanguages;
}

function syncUrl() {
  try {
    const next = serializeState(state);
    if (window.location.hash !== next) history.replaceState(null, '', next);
  } catch { /* hash sync is a nicety, never a blocker */ }
}

function openDialog(dialog, trigger) {
  if (!dialog) return;
  dialogTriggers.set(dialog, trigger || document.activeElement);
  if (!dialog.open) dialog.showModal();
  requestAnimationFrame(() => {
    const target = dialog.querySelector('[data-dialog-title], h2[tabindex="-1"]') || dialog.querySelector('.close-dialog') || dialog.querySelector('.dialog-done');
    target?.focus();
  });
}

function setTheme(theme) {
  const isLight = theme === 'light';
  document.body.classList.toggle('light', isLight);
  elements.theme.setAttribute('aria-pressed', String(isLight));
  elements.theme.setAttribute('aria-label', `Use ${isLight ? 'dark' : 'light'} color theme`);
  storage.set(THEME_KEY, theme);
}

function announce(message) {
  elements.announcement.textContent = '';
  requestAnimationFrame(() => { elements.announcement.textContent = message; });
}

function toggleCompareLanguage(name) {
  if (state.comparedLanguages.has(name)) {
    state.comparedLanguages.delete(name);
    announce(`${name} removed from comparison; ${state.comparedLanguages.size} of ${COMPARE_MAX} selected.`);
  } else if (state.comparedLanguages.size < COMPARE_MAX) {
    state.comparedLanguages.add(name);
    announce(`${name} added to comparison; ${state.comparedLanguages.size} of ${COMPARE_MAX} selected.`);
  } else {
    announce(`Maximum ${COMPARE_MAX} languages for comparison.`);
    return;
  }
  if (state.comparedLanguages.size === 0) state.comparePanelOpen = false;
  renderCards();
  renderComparison();
  renderCompareBar();
  syncUrl();
}

function clearComparison() {
  state.comparedLanguages.clear();
  state.comparePanelOpen = false;
  announce('Comparison cleared.');
  renderCards();
  renderComparison();
  renderCompareBar();
  elements.comparePanel.hidden = true;
  syncUrl();
}

// Comparison rows mirror the filter sections: typing is shown both ways, because
// "when" and "how strictly" are separate questions readers easily conflate.
const COMPARISON_ROWS = [
  {label: 'Kind', pick: (language) => language.kind},
  {label: 'Paradigm', pick: (language) => language.paradigms},
  {label: 'Typing', pick: (language) => language.typing.filter((value) => TYPING_WHEN.has(value))},
  {label: 'Typing strength', pick: (language) => language.typing.filter((value) => !TYPING_WHEN.has(value))},
  {label: 'Execution mode', pick: (language) => language.execution},
  {label: 'Platform', pick: (language) => language.platforms},
  {label: 'Runtime', pick: (language) => language.runtimes}
];

function renderComparison() {
  const names = [...state.comparedLanguages];
  const count = names.length;
  elements.compareTitle.textContent = count ? `${count} of ${COMPARE_MAX} selected` : `Select up to ${COMPARE_MAX} languages to compare`;
  elements.compareEmpty.hidden = count > 0;
  elements.compareTableWrap.hidden = count === 0;
  if (count === 0) return;
  const languages = names.map((name) => state.languages.find((language) => language.name === name)).filter(Boolean);
  elements.compareHeadRow.innerHTML = '<th scope="col" class="compare-label-col"></th>' + languages.map((language) =>
    `<th scope="col" class="compare-lang-col"><button type="button" data-compare-remove="${safe(language.name)}" aria-label="Remove ${safe(language.name)} from comparison"><span class="compare-th-name">${safe(language.name)}</span><span class="compare-th-remove" aria-hidden="true">&times;</span></button></th>`
  ).join('');
  elements.compareBody.innerHTML = COMPARISON_ROWS.map(({label, pick}) => {
    const cellValues = languages.map((language) => asList(pick(language)).join(', '));
    const isDifferent = new Set(cellValues).size > 1;
    const values = cellValues.map((value) => `<td class="${isDifferent ? 'compare-diff' : 'compare-same'}">${safe(value)}</td>`).join('');
    return `<tr><th scope="row" class="compare-row-label">${safe(label)}</th>${values}</tr>`;
  }).join('') + (languages.some((language) => normalizeHttpsUrl(language.url)) ? `<tr><th scope="row" class="compare-row-label">Home</th>${languages.map((language) => `<td>${normalizeHttpsUrl(language.url) ? `<a href="${safe(language.url)}" target="_blank" rel="noopener noreferrer">${safe(language.url)}</a>` : '—'}</td>`).join('')}</tr>` : '');
}

function renderCompareBar() {
  const names = [...state.comparedLanguages];
  const count = names.length;
  elements.compareBar.hidden = count === 0;
  elements.compareBarCount.textContent = `${count}/${COMPARE_MAX}`;
  elements.compareChips.innerHTML = names.map((name) =>
    `<span class="compare-chip"><span class="compare-chip-name">${safe(name)}</span><button type="button" class="compare-chip-remove" data-compare-remove="${safe(name)}" aria-label="Remove ${safe(name)}">&times;</button></span>`
  ).join('') + (count < COMPARE_MAX ? `<span class="compare-chip compare-chip-hint">Use + on cards to add (${COMPARE_MAX - count} left)</span>` : '<span class="compare-chip compare-chip-hint compare-chip-full">Maximum reached</span>');
}

// <dialog>.showModal() already contains Tab focus and makes the rest of the page
// inert. What it does not do is hand focus back to whatever opened it, which is
// what keeps keyboard users from being dumped at the top of the document.
function restoreFocusOnClose(dialog) {
  dialog.addEventListener('close', () => {
    const trigger = dialogTriggers.get(dialog);
    if (trigger && document.contains(trigger)) trigger.focus();
    dialogTriggers.delete(dialog);
  });
}

let longPressTimer = null;
let longPressTarget = null;

function cancelLongPress() {
  clearTimeout(longPressTimer);
  longPressTimer = null;
  longPressTarget = null;
}

function setupEvents() {
  document.addEventListener('click', (event) => {
    const excludeControl = event.target.closest('[data-exclude-group]');
    if (excludeControl) return toggleExcluded(excludeControl.dataset.excludeGroup, excludeControl.dataset.excludeOption);
    const collapse = event.target.closest('[data-collapse]');
    if (collapse) { toggleCollapse(collapse.dataset.collapse); return; }
    const option = event.target.closest('.option');
    if (option) { toggle(option.dataset.group, option.dataset.option); return; }
    const groupClear = event.target.closest('[data-group-clear]');
    if (groupClear) { clearGroup(groupClear.dataset.groupClear); return; }
    const remove = event.target.closest('[data-remove]');
    if (remove) { toggle(remove.dataset.remove, remove.dataset.value); return; }
    const compareRemove = event.target.closest('[data-compare-remove]');
    if (compareRemove) { toggleCompareLanguage(compareRemove.dataset.compareRemove); return; }
    const compareLang = event.target.closest('[data-compare]');
    if (compareLang) { event.stopPropagation(); toggleCompareLanguage(compareLang.dataset.compare); return; }
  });

  document.addEventListener('contextmenu', (event) => {
    const option = event.target.closest('.option');
    if (option) {
      event.preventDefault();
      toggleExcluded(option.dataset.group, option.dataset.option);
    }
  });

  document.addEventListener('pointerdown', (event) => {
    const option = event.target.closest('.option');
    if (!option || event.pointerType !== 'touch' || event.button !== 0) return;
    longPressTarget = option;
    longPressTimer = setTimeout(() => {
      if (longPressTarget === option) toggleExcluded(option.dataset.group, option.dataset.option);
      cancelLongPress();
    }, 600);
  });
  document.addEventListener('pointerup', cancelLongPress);
  document.addEventListener('pointercancel', cancelLongPress);
  document.addEventListener('pointermove', (event) => {
    if (longPressTimer && event.target.closest('.option') === longPressTarget) return;
    cancelLongPress();
  });

  elements.search.addEventListener('input', () => { state.search = elements.search.value; render(); });
  elements.sort.addEventListener('change', () => setSort(elements.sort.value));
  elements.clear.addEventListener('click', clear);
  elements.emptyClear.addEventListener('click', clear);
  window.addEventListener('hashchange', () => { readUrl(); elements.search.value = state.search; render(); });
  document.querySelectorAll('#method-button, #footer-method').forEach((button) => button.addEventListener('click', () => openDialog(elements.dialog, button)));
  document.querySelector('#footer-privacy')?.addEventListener('click', (event) => openDialog(elements.privacy, event.currentTarget));
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.querySelector('.close-dialog')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); dialog.close(); });
    restoreFocusOnClose(dialog);
  });
  elements.theme.addEventListener('click', () => setTheme(document.body.classList.contains('light') ? 'dark' : 'light'));
  elements.compareClose.addEventListener('click', () => {
    state.comparePanelOpen = false;
    announce('Comparison view closed. Selection kept.');
    elements.comparePanel.hidden = true;
  });
  elements.compareDone.addEventListener('click', () => {
    if (state.comparedLanguages.size > 0) {
      state.comparePanelOpen = true;
      elements.comparePanel.hidden = false;
      elements.comparePanel.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
  });
  elements.compareBarClear.addEventListener('click', clearComparison);
  elements.updateReload?.addEventListener('click', () => window.location.reload());
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement !== elements.search) { event.preventDefault(); elements.search.focus(); }
    if (event.key === 'Escape' && document.activeElement === elements.search) elements.search.blur();
    if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && event.target.classList.contains('option')) {
      const options = [...event.target.closest('.option-list').querySelectorAll('.option')];
      const index = options.indexOf(event.target);
      const next = event.key === 'ArrowRight' ? options[index + 1] || options[0] : options[index - 1] || options[options.length - 1];
      next.focus();
      event.preventDefault();
    }
  });
}

function isValidLanguage(language) {
  if (typeof language?.name !== 'string' || language.name.trim().length === 0) return false;
  if (normalizeHttpsUrl(language.url) === null) return false;
  if (typeof language.reviewed !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(language.reviewed)) return false;
  if (!Array.isArray(language.sources) || language.sources.length === 0 || language.sources.some((source) => normalizeHttpsUrl(source) === null)) return false;
  if (language.notes !== undefined && typeof language.notes !== 'string') return false;
  return FIELDS.every((field) => {
    const values = asList(language[field]);
    return values.length > 0 && values.every((value) => typeof value === 'string' && FIELD_VALUES.get(field).has(value));
  });
}

function validate(languages) {
  if (!Array.isArray(languages)) throw new Error('The language dataset is malformed.');
  const names = new Set();
  languages.forEach((language) => {
    if (!isValidLanguage(language)) throw new Error(`Invalid entry: ${typeof language?.name === 'string' ? language.name : 'unnamed'}.`);
    if (names.has(language.name)) throw new Error(`Duplicate entry: ${language.name}.`);
    names.add(language.name);
  });
}

function showUpdateBanner() {
  if (elements.updateBanner) elements.updateBanner.hidden = false;
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register(new URL('sw.js', document.baseURI), { scope: new URL('./', document.baseURI).pathname })
    .then((registration) => {
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner();
        });
      });
    })
    .catch(() => { /* offline mode remains usable without a service worker */ });
}

// The footer's "reviewed" stamp is a claim about the data, so it is derived from
// the data rather than hand-maintained.
function renderReviewStamp(languages) {
  if (!elements.reviewStamp) return;
  const latest = languages.reduce((newest, entry) => (entry.reviewed > newest ? entry.reviewed : newest), '0000-00-00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(latest)) return;
  elements.reviewStamp.dateTime = latest;
  elements.reviewStamp.textContent = new Date(`${latest}T00:00:00Z`)
    .toLocaleDateString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'}).toUpperCase();
}

async function init() {
  try {
    const response = await fetch(new URL('data.json', document.baseURI));
    if (!response.ok) throw new Error(`Could not load data (${response.status})`);
    const languages = await response.json();
    validate(languages);
    state.languages = languages;
    const savedCollapsed = storage.get(COLLAPSED_KEY);
    if (savedCollapsed) {
      try { state.collapsed = new Set(JSON.parse(savedCollapsed)); } catch { /* ignore malformed preference */ }
    }
    readUrl();
    elements.search.value = state.search;
    elements.heroCount.textContent = languages.length;
    renderReviewStamp(languages);
    setTheme(storage.get(THEME_KEY) || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
    setupEvents();
    render();
  } catch (error) {
    elements.grid.innerHTML = `<p class="load-error">Unable to load the offline atlas: ${safe(error.message)}. Open this folder through a local web server so the browser can read <code>data.json</code>.</p>`;
  }
}

init();
registerServiceWorker();
