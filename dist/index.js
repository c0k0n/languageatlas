(() => {
  'use strict';

  const THEME_KEY = 'language-atlas-theme';
  const COLLAPSED_KEY = 'language-atlas-collapsed';
  const FIELDS = ['paradigms', 'typing', 'execution', 'platforms', 'runtimes', 'kind'];

  const FILTERS = [
    ['kind', 'Kind', ['language', 'assembly language', 'shell language', 'query language', 'portable bytecode']],
    ['paradigms', 'Paradigm', ['Declarative', 'Functional', 'Imperative', 'Logic', 'Object-oriented', 'Procedural']],
    ['typing', 'Typing', ['Static', 'Dynamic', 'Gradual']],
    ['strength', 'Typing strength', ['Strong', 'Weak']],
    ['execution', 'Execution mode', ['Compiled', 'Interpreted']],
    ['platforms', 'Platform', ['Windows', 'macOS', 'Linux', 'iOS', 'Android', 'Web Browser']],
    ['runtimes', 'Runtime', ['Standalone executable', 'Language-specific runtime', 'WebAssembly runtime', 'JavaScript runtime', 'Common Language Runtime (.NET)', 'JVM (Java)', 'BEAM (Erlang)']]
  ];

  const FIELD = new Map(FILTERS.map(([key]) => [key, key === 'strength' ? 'typing' : key]));
  const FILTER_TITLES = new Map(FILTERS.map(([key, title]) => [key, title]));
  const GROUP_VALUES = new Map(FILTERS.map(([key, , options]) => [key, new Set(options)]));
  const FIELD_VALUES = new Map();
  FIELDS.forEach((field) => {
    const values = new Set();
    FILTERS.forEach(([key, , options]) => {
      if (FIELD.get(key) === field) options.forEach((option) => values.add(option));
    });
    FIELD_VALUES.set(field, values);
  });

  const FIELD_TITLES = {
    paradigms: 'Paradigm',
    typing: 'Typing',
    execution: 'Execution mode',
    platforms: 'Platform',
    runtimes: 'Runtime',
    kind: 'Kind'
  };

  const state = {
    languages: [],
    selected: new Map(),
    excluded: new Map(),
    collapsed: new Set(),
    search: '',
    sort: 'az',
    comparedLanguages: new Set()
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
    details: document.querySelector('#details-dialog'),
    privacy: document.querySelector('#privacy-dialog'),
    detailsTitle: document.querySelector('#details-title'),
    detailsKind: document.querySelector('#details-kind'),
    detailsList: document.querySelector('#details-list'),
    heroCount: document.querySelector('#hero-count'),
    theme: document.querySelector('#theme-toggle'),
    comparePanel: document.querySelector('#compare-panel'),
    compareClose: document.querySelector('#compare-close'),
    compareEmpty: document.querySelector('#compare-empty'),
    compareTableWrap: document.querySelector('#compare-table-wrap'),
    compareHeadRow: document.querySelector('#compare-head-row'),
    compareBody: document.querySelector('#compare-body'),
    compareTitle: document.querySelector('#compare-title'),
    announcement: document.querySelector('#filter-announcement'),
    updateBanner: document.querySelector('#update-banner'),
    updateReload: document.querySelector('#update-reload')
  };

  const storage = {
    get(key) { try { return window.localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { window.localStorage.setItem(key, value); } catch { /* storage unavailable */ } }
  };

  const safe = (text) => String(text).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
  const asList = (value) => (Array.isArray(value) ? value : [value]);
  const slugify = (name) => name.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\+\+/g, '-plus-plus').replace(/#/g, '-sharp').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const searchCache = new WeakMap();
  const dialogTriggers = new WeakMap();
  const comparators = {
    az: (first, second) => first.name.localeCompare(second.name),
    za: (first, second) => second.name.localeCompare(first.name)
  };
  const COMPARE_MAX = 5;

  function normalizeUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
  }

  function hasSelectedValue(values, selected) {
    return asList(values).some((value) => selected.has(value));
  }

  function searchableText(language) {
    let text = searchCache.get(language);
    if (text === undefined) {
      text = [language.name, language.kind, ...language.paradigms, ...language.typing, ...language.execution, ...language.platforms, ...language.runtimes, language.notes || ''].join(' ').toLocaleLowerCase();
      searchCache.set(language, text);
    }
    return text;
  }

  function highlight(text, query) {
    if (!query) return safe(text);
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe(text).replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
  }

  function matches(language) {
    const query = state.search.trim().toLocaleLowerCase();
    if (query && !searchableText(language).includes(query)) return false;
    for (const [group, values] of state.selected) {
      if (values.size && !hasSelectedValue(language[FIELD.get(group)], values)) return false;
    }
    for (const [group, values] of state.excluded) {
      if (values.size && hasSelectedValue(language[FIELD.get(group)], values)) return false;
    }
    return true;
  }

  function countFor(group, option) {
    const query = state.search.trim().toLocaleLowerCase();
    return state.languages.filter((language) => {
      if (query && !searchableText(language).includes(query)) return false;
      for (const [currentGroup, values] of state.selected) {
        if (currentGroup !== group && values.size && !hasSelectedValue(language[FIELD.get(currentGroup)], values)) return false;
      }
      for (const [currentGroup, values] of state.excluded) {
        if (currentGroup !== group && values.size && hasSelectedValue(language[FIELD.get(currentGroup)], values)) return false;
      }
      return asList(language[FIELD.get(group)]).includes(option);
    }).length;
  }

  function card(language) {
    const allTags = [...new Set([
      language.paradigms[0],
      language.typing.includes('Gradual') ? 'Gradual' : language.typing[0],
      language.execution[0],
      ...language.paradigms.slice(1),
      ...language.typing.filter((value) => value !== language.typing[0]),
      ...language.execution.slice(1)
    ].filter(Boolean))];
    const visibleTags = allTags.slice(0, 3);
    const moreCount = allTags.length - visibleTags.length;
    const query = state.search.trim();
    const link = normalizeUrl(language.url)
      ? `<a class="card-link" href="${safe(language.url)}" target="_blank" rel="noopener noreferrer" aria-label="${safe(language.name)} homepage">↗</a>`
      : '';
    const isCompared = state.comparedLanguages.has(language.name);
    const detailLink = `<a class="card-detail-link" href="languages/${slugify(language.name)}/" aria-label="Open ${safe(language.name)} detail page">Details</a>`;
    return `<article class="language-card${isCompared ? ' compare-selected' : ''}" data-language="${safe(language.name)}">
      <button class="compare-toggle${isCompared ? ' selected' : ''}" type="button" data-compare="${safe(language.name)}" aria-label="${isCompared ? 'Remove' : 'Add'} ${safe(language.name)} ${isCompared ? 'from' : 'to'} comparison" aria-pressed="${isCompared}">${isCompared ? '✓' : '+'}</button>
      <span class="card-top"><button type="button" class="card-title" aria-label="Show traits for ${safe(language.name)}">${highlight(language.name, query)}</button>${detailLink}${link}<span class="card-arrow" aria-hidden="true">↗</span></span>
      <span class="kind">${highlight(language.kind, query)}</span>
      <span class="tag-row">${visibleTags.map((tag) => `<span class="tag">${highlight(tag, query)}</span>`).join('')}${moreCount ? `<span class="tag tag-more">+${moreCount} more traits</span>` : ''}</span>
    </article>`;
  }

  function sortedOptions(group, options) {
    return [...options].sort((first, second) => countFor(group, second) - countFor(group, first) || first.localeCompare(second));
  }

  function renderOption(group, option, selected, excluded) {
    const count = countFor(group, option);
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
    const option = document.activeElement?.closest?.('.option');
    if (!option) return null;
    return { group: option.dataset.group, option: option.dataset.option };
  }

  function restoreFocus(key) {
    if (!key) return;
    const target = [...elements.groups.querySelectorAll('.option')].find((item) => item.dataset.group === key.group && item.dataset.option === key.option);
    target?.focus();
  }

  function render({ preserveFocus = false } = {}) {
    const keyToRestore = preserveFocus ? focusKey() : null;
    const visible = state.languages.filter(matches).sort(comparators[state.sort]);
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

    elements.grid.innerHTML = visible.map(card).join('');
    elements.grid.hidden = !visible.length;
    elements.empty.hidden = Boolean(visible.length);
    elements.count.textContent = `${visible.length} ${visible.length === 1 ? 'language' : 'languages'}`;
    elements.kicker.textContent = active.length || state.search ? 'MATCHING YOUR VIEW' : 'ALL LANGUAGES';
    elements.clear.hidden = !active.length && !state.search;
    elements.active.innerHTML = active.map(({ group, value, type }) => {
      const label = type === 'exclude' ? `NOT ${safe(FILTER_TITLES.get(group))}: ${safe(value)}` : `${safe(FILTER_TITLES.get(group))}: ${safe(value)}`;
      return `<li class="filter-pill ${type === 'exclude' ? 'excluded' : ''}">${label}<button type="button" data-remove="${safe(group)}" data-value="${safe(value)}" aria-label="Remove ${safe(value)}">×</button></li>`;
    }).join('');
    elements.sort.value = state.sort;
    elements.comparePanel.hidden = state.comparedLanguages.size === 0;
    renderComparison();
    renderCompareBar();
    syncUrl();
    restoreFocus(keyToRestore);
  }

  function renderCards() {
    const visible = state.languages.filter(matches).sort(comparators[state.sort]);
    elements.grid.innerHTML = visible.map(card).join('');
    elements.grid.hidden = !visible.length;
    elements.empty.hidden = Boolean(visible.length);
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
    render();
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
    render();
  }

  function serializeState() {
    const params = [];
    [...state.selected].forEach(([group, values]) => {
      if (values.size) params.push(`${encodeURIComponent(group)}=${[...values].map(encodeURIComponent).join(',')}`);
    });
    [...state.excluded].forEach(([group, values]) => {
      if (values.size) params.push(`exclude_${encodeURIComponent(group)}=${[...values].map(encodeURIComponent).join(',')}`);
    });
    if (state.search) params.push(`search=${encodeURIComponent(state.search)}`);
    if (state.sort !== 'az') params.push(`sort=${encodeURIComponent(state.sort)}`);
    if (state.comparedLanguages.size) params.push(`compare=${[...state.comparedLanguages].map(encodeURIComponent).join(',')}`);
    return params.length ? `#${params.join('&')}` : '#';
  }

  function parseState() {
    const params = new URLSearchParams(window.location.hash.slice(1));
    state.selected = new Map();
    state.excluded = new Map();
    state.comparedLanguages = new Set();
    params.forEach((value, key) => {
      if (key === 'search') { state.search = value; return; }
      if (key === 'sort') { state.sort = value === 'za' ? 'za' : 'az'; return; }
      if (key === 'compare') {
        const validNames = new Set(state.languages.map((language) => language.name));
        value.split(',').map((item) => item.trim()).filter((item) => validNames.has(item)).slice(0, COMPARE_MAX).forEach((name) => state.comparedLanguages.add(name));
        return;
      }
      const isExclude = key.startsWith('exclude_');
      const groupKey = isExclude ? key.slice(8) : key;
      if (!FIELD.has(groupKey)) return;
      const target = isExclude ? state.excluded : state.selected;
      const values = new Set(value.split(',').filter(Boolean));
      values.forEach((item) => { if (!GROUP_VALUES.get(groupKey).has(item)) values.delete(item); });
      if (values.size) target.set(groupKey, values);
    });
    if (!params.has('search')) state.search = '';
    if (!params.has('sort')) state.sort = 'az';
  }

  function syncUrl() {
    try {
      const next = serializeState();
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

  function showDetails(name, trigger) {
    const language = state.languages.find((item) => item.name === name);
    if (!language) return;
    elements.detailsTitle.textContent = language.name;
    elements.detailsKind.textContent = language.kind.toUpperCase();
    const rows = FIELDS.map((field) => {
      const row = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = FIELD_TITLES[field];
      const values = document.createElement('span');
      values.textContent = asList(language[field]).join(' · ');
      row.append(label, values);
      return row;
    });
    if (language.url) {
      const row = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = 'Home';
      const link = document.createElement('span');
      const a = document.createElement('a');
      a.href = normalizeUrl(language.url) || '#';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = language.url;
      link.append(a);
      row.append(label, link);
      rows.push(row);
    }
    if (language.reviewed) {
      const row = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = 'Reviewed';
      const values = document.createElement('span');
      values.textContent = language.reviewed;
      row.append(label, values);
      rows.push(row);
    }
    if (language.notes) {
      const row = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = 'Note';
      const values = document.createElement('span');
      values.textContent = language.notes;
      row.append(label, values);
      rows.push(row);
    }
    if (Array.isArray(language.sources) && language.sources.length) {
      const row = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = 'Sources';
      const values = document.createElement('span');
      language.sources.forEach((source, index) => {
        if (index) values.append(' · ');
        const a = document.createElement('a');
        a.href = normalizeUrl(source) || '#';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = source;
        values.append(a);
      });
      row.append(label, values);
      rows.push(row);
    }
    elements.detailsList.replaceChildren(...rows);
    openDialog(elements.details, trigger);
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
    renderCards();
    renderComparison();
    renderCompareBar();
    syncUrl();
  }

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
    elements.compareBody.innerHTML = FIELDS.map((field) => {
      const label = FIELD_TITLES[field];
      const cellValues = languages.map((language) => asList(language[field]).join(', '));
      const isDifferent = new Set(cellValues).size > 1;
      const values = cellValues.map((value) => `<td class="${isDifferent ? 'compare-diff' : 'compare-same'}">${safe(value)}</td>`).join('');
      return `<tr><th scope="row" class="compare-row-label">${safe(label)}</th>${values}</tr>`;
    }).join('') + (languages.some((language) => normalizeUrl(language.url)) ? `<tr><th scope="row" class="compare-row-label">Home</th>${languages.map((language) => `<td>${normalizeUrl(language.url) ? `<a href="${safe(language.url)}" target="_blank" rel="noopener noreferrer">${safe(language.url)}</a>` : '—'}</td>`).join('')}</tr>` : '');
  }

  function renderCompareBar() {
    const bar = document.getElementById('compare-bar');
    const chips = document.getElementById('compare-chips');
    const countLabel = document.getElementById('compare-bar-count');
    if (!bar || !chips || !countLabel) return;
    const names = [...state.comparedLanguages];
    const count = names.length;
    bar.hidden = count === 0;
    countLabel.textContent = `${count}/${COMPARE_MAX}`;
    chips.innerHTML = names.map((name) =>
      `<span class="compare-chip"><span class="compare-chip-name">${safe(name)}</span><button type="button" class="compare-chip-remove" data-compare-remove="${safe(name)}" aria-label="Remove ${safe(name)}">&times;</button></span>`
    ).join('') + (count < COMPARE_MAX ? `<span class="compare-chip compare-chip-hint">Click cards to add (${COMPARE_MAX - count} left)</span>` : '<span class="compare-chip compare-chip-hint compare-chip-full">Maximum reached</span>');
  }

  function trapFocus(dialog) {
    dialog.addEventListener('keydown', (event) => {
      if (!dialog.open || event.key !== 'Tab') return;
      const focusable = [...dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((item) => !item.disabled && item.getAttribute('aria-hidden') !== 'true');
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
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
      if (event.target.closest('.card-link, .card-detail-link')) return;
      const language = event.target.closest('[data-language]');
      if (language) showDetails(language.dataset.language, event.target.closest('.card-title') || language);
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
    window.addEventListener('hashchange', () => { parseState(); elements.search.value = state.search; render(); });
    document.querySelectorAll('#method-button, #footer-method').forEach((button) => button.addEventListener('click', () => openDialog(elements.dialog, button)));
    document.querySelector('#footer-privacy')?.addEventListener('click', (event) => openDialog(elements.privacy, event.currentTarget));
    document.querySelectorAll('dialog').forEach((dialog) => {
      dialog.querySelector('.close-dialog')?.addEventListener('click', () => dialog.close());
      dialog.addEventListener('cancel', (event) => { event.preventDefault(); dialog.close(); });
      trapFocus(dialog);
    });
    elements.theme.addEventListener('click', () => setTheme(document.body.classList.contains('light') ? 'dark' : 'light'));
    elements.compareClose.addEventListener('click', () => {
      state.comparedLanguages.clear();
      announce('Comparison cleared.');
      renderCards();
      renderComparison();
      renderCompareBar();
      elements.comparePanel.hidden = true;
      syncUrl();
    });
    document.getElementById('compare-done')?.addEventListener('click', () => {
      if (state.comparedLanguages.size > 0) {
        elements.comparePanel.hidden = false;
        elements.comparePanel.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
    });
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
    if (normalizeUrl(language.url) === null) return false;
    if (typeof language.reviewed !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(language.reviewed)) return false;
    if (!Array.isArray(language.sources) || language.sources.length === 0 || language.sources.some((source) => normalizeUrl(source) === null)) return false;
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
      parseState();
      elements.search.value = state.search;
      elements.heroCount.textContent = languages.length;
      setTheme(storage.get(THEME_KEY) || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
      setupEvents();
      render();
    } catch (error) {
      elements.grid.innerHTML = `<p class="load-error">Unable to load the offline atlas: ${safe(error.message)}. Open this folder through a local web server so the browser can read <code>data.json</code>.</p>`;
    }
  }

  init();
  registerServiceWorker();
})();
