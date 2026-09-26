import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {COMPARE_MAX, FILTER_GROUPS, TAXONOMY, countForOption, matchesFilter, normalizeHttpsUrl, parseState, selectEntries, serializeState, slugify} from '../tools/core.mjs';
import {contrastRatio} from '../tools/contrast.mjs';
import {REVIEW_DATE, removedPlatforms, removalSummary, reviewNotes, sourceReplacements} from '../tools/review.mjs';

const data = JSON.parse(fs.readFileSync(new URL('../dist/data.json', import.meta.url), 'utf8'));
const asArray = (value) => (Array.isArray(value) ? value : [value]);

test('dataset has the reviewed 2026 shape', () => {
  assert.equal(data.length, 83);
  assert.equal(new Set(data.map((entry) => entry.name)).size, 83);
  for (const entry of data) {
    assert.match(entry.reviewed, /^2026-08-23$/);
    assert.ok(normalizeHttpsUrl(entry.url));
    assert.ok(entry.sources.length >= 1);
    assert.ok(entry.sources.every((source) => normalizeHttpsUrl(source)));
  }
});

test('unsafe and non-HTTPS URLs are rejected', () => {
  assert.equal(normalizeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(normalizeHttpsUrl('http://example.com'), null);
  assert.equal(normalizeHttpsUrl('not a URL'), null);
  assert.equal(normalizeHttpsUrl('https://example.com/docs'), 'https://example.com/docs');
});

test('filter state serializes inclusions, exclusions, search, sort, and comparison', () => {
  const state = {
    selected: new Map([['paradigms', new Set(['Functional'])]]),
    excluded: new Map([['platforms', new Set(['Android'])]]),
    search: 'jvm',
    sort: 'za',
    comparedLanguages: new Set(['Java', 'Kotlin'])
  };
  assert.equal(serializeState(state), '#paradigms=Functional&exclude_platforms=Android&search=jvm&sort=za&compare=Java,Kotlin');
});

test('a serialized view round-trips through parseState', () => {
  const names = data.map((entry) => entry.name);
  const original = {
    selected: new Map([['runtimes', new Set(['JVM (Java)', 'BEAM (Erlang)'])]]),
    excluded: new Map([['platforms', new Set(['iOS'])]]),
    search: 'jvm',
    sort: 'za',
    comparedLanguages: new Set(['Java', 'Kotlin'])
  };
  const parsed = parseState(serializeState(original), names);
  assert.deepEqual([...parsed.selected], [...original.selected]);
  assert.deepEqual([...parsed.excluded], [...original.excluded]);
  assert.equal(parsed.search, 'jvm');
  assert.equal(parsed.sort, 'za');
  assert.deepEqual([...parsed.comparedLanguages], ['Java', 'Kotlin']);
  assert.equal(serializeState(parsed), serializeState(original));
});

test('a hand-edited URL cannot put the view into an impossible state', () => {
  const names = data.map((entry) => entry.name);
  const parsed = parseState('#nonsense=1&runtimes=NotARuntime&search=x&sort=sideways&compare=Fictional,Java', names);
  assert.equal(parsed.selected.size, 0, 'unknown groups and unknown options must be dropped');
  assert.equal(parsed.excluded.size, 0);
  assert.equal(parsed.sort, 'az', 'an unknown sort must fall back');
  assert.deepEqual([...parsed.comparedLanguages], ['Java'], 'only real language names survive');
});

test('counting options never mutates the live filter state', () => {
  // A shallow Map copy shares the Set objects, so a delete inside the count would
  // empty the user's own selection on the very next render.
  const state = {selected: new Map([['runtimes', new Set(['JVM (Java)'])]]), excluded: new Map(), search: ''};
  for (const option of ['JVM (Java)', 'BEAM (Erlang)', 'Standalone executable']) {
    countForOption(data, state, 'runtimes', option);
  }
  assert.deepEqual([...state.selected.get('runtimes')], ['JVM (Java)'], 'selection must survive counting');
  assert.equal(selectEntries(data, state).length, 7, 'and the view must still be filtered to 7');
});

test('filtering widens within a section, narrows across sections, and NOT removes', () => {
  const az = {selected: new Map(), excluded: new Map(), search: '', sort: 'az'};
  const jvm = new Map([['runtimes', new Set(['JVM (Java)'])]]);
  const typing = new Map([['typing', new Set(['Static', 'Dynamic'])]]);

  assert.equal(selectEntries(data, az).length, data.length);
  // Two choices in one section are a union, not an intersection.
  assert.equal(selectEntries(data, {...az, selected: typing}).length, data.length, 'static OR dynamic covers every entry');
  // Two sections intersect.
  assert.equal(selectEntries(data, {...az, selected: jvm}).length, 7);
  assert.equal(selectEntries(data, {...az, selected: new Map([...jvm, ...typing])}).length, 7,
    'every JVM language is static or dynamic, so the intersection is still 7');
  // NOT removes.
  const notObjectOriented = new Map([['paradigms', new Set(['Object-oriented'])]]);
  const survivors = selectEntries(data, {...az, selected: jvm, excluded: notObjectOriented});
  assert.ok(survivors.length < 7 && survivors.length > 0, `NOT must narrow the set, got ${survivors.length}`);
  assert.ok(survivors.every((entry) => !entry.paradigms.includes('Object-oriented')));
  // Search composes with the filters.
  assert.ok(selectEntries(data, {...az, selected: jvm, search: 'kotlin'}).every((entry) => entry.name === 'Kotlin'));
});

test('the taxonomy is defined once and drives both the UI and the validator', () => {
  // The two used to be separate literal lists, so a value added to one but not the
  // other would pass validation and then blank the page at runtime.
  const client = fs.readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  const validator = fs.readFileSync(new URL('../tools/validate-data.mjs', import.meta.url), 'utf8');
  assert.match(client, /from '\.\/core\.js'/, 'the page must import the shared vocabulary');
  assert.doesNotMatch(client, /\['language', 'assembly language'/, 'the page must not restate the vocabulary');
  assert.match(validator, /import \{FIELDS, TAXONOMY\} from '\.\/core\.mjs'/);
  assert.doesNotMatch(validator, /const fieldOptions/);
  for (const [field, values] of Object.entries(TAXONOMY)) {
    for (const value of values) {
      assert.ok(data.some((entry) => asArray(entry[field]).includes(value)), `${value} (${field}) is declared but unused`);
    }
  }
  // 'strength' filters the typing array too, so the union must equal the field.
  const typing = new Set(TAXONOMY.typing);
  for (const group of FILTER_GROUPS.filter((g) => g.field === 'typing')) {
    for (const value of group.options) assert.ok(typing.has(value));
  }
});

test('the browser runs a verbatim copy of the shared module', () => {
  const core = fs.readFileSync(new URL('../tools/core.mjs', import.meta.url));
  const shipped = fs.readFileSync(new URL('../dist/core.js', import.meta.url));
  assert.deepEqual(shipped, core, 'dist/core.js must be an exact copy of tools/core.mjs');
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert.match(html, /<script type="module" src="index\.js"><\/script>/, 'index.js must load as a module to import core.js');
  const sw = fs.readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /"\/core\.js"/, 'core.js must be precached for offline use');
});


test('comparison serialization caps selections at five', () => {
  const names = new Set(['A', 'B', 'C', 'D', 'E', 'F']);
  const serialized = serializeState({comparedLanguages: names});
  assert.equal(serialized, '#compare=A,B,C,D,E');
  assert.equal(COMPARE_MAX, 5);
});

test('language slugs are stable and URL-safe', () => {
  assert.equal(slugify('C++'), 'c-plus-plus');
  assert.equal(slugify('Lisp Flavoured Erlang'), 'lisp-flavoured-erlang');
  assert.equal(slugify('F#'), 'f-sharp');
});

test('light-theme copy meets normal-text contrast target', () => {
  assert.ok(contrastRatio('#31443e', '#e5efe9') >= 4.5);
  assert.ok(contrastRatio('#3e514a', '#f5faf5') >= 4.5);
  assert.ok(contrastRatio('#4a5c55', '#f6f8f5') >= 4.5);
});

test('generated pages and sitemap cover every language', () => {
  const sitemap = fs.readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
  assert.equal((sitemap.match(/<url>/g) ?? []).length, data.length + 1);
  for (const entry of data) {
    const page = fs.readFileSync(new URL(`../dist/languages/${slugify(entry.name)}/index.html`, import.meta.url), 'utf8');
    assert.ok(page.includes(`<title>${entry.name} — Language Atlas</title>`));
    assert.match(page, /application\/ld\+json/);
  }
});

test('service worker precaches generated pages and PWA assets', () => {
  const sw = fs.readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /icon-192\.png/);
  assert.match(sw, /icon-maskable\.png/);
  assert.match(sw, /languages\/python\//);
});

test('Cloudflare Web Analytics is allowed by the deployed CSP', () => {
  const headers = fs.readFileSync(new URL('../dist/_headers', import.meta.url), 'utf8');
  assert.match(headers, /script-src[^\n]*static\.cloudflareinsights\.com\/beacon\.min\.js/);
});

test('cards use one semantic detail link without a duplicate modal trigger', () => {
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const client = fs.readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  assert.match(html, /<form id="filter-groups" class="filter-groups"/);
  assert.doesNotMatch(html, /details-dialog/);
  assert.match(client, /class="card-main-link"/);
  assert.doesNotMatch(client, /card-detail-link/);
  assert.doesNotMatch(client, /function showDetails/);
});

test('crawler metadata and custom 404 are present', () => {
  const robots = fs.readFileSync(new URL('../dist/robots.txt', import.meta.url), 'utf8');
  const notFound = fs.readFileSync(new URL('../dist/404.html', import.meta.url), 'utf8');
  const sitemap = fs.readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
  assert.match(robots, /Allow: \/\nDisallow: \/404\.html/);
  assert.match(robots, /Sitemap: https:\/\/languageatlas\.pages\.dev\/sitemap\.xml/);
  assert.match(notFound, /<meta name="robots" content="noindex, follow">/);
  assert.match(notFound, /Page not found — Language Atlas/);
  assert.equal((sitemap.match(/<lastmod>/g) ?? []).length, data.length + 1);
  assert.equal((sitemap.match(/<changefreq>/g) ?? []).length, data.length + 1);
});

test('the 404 page is crawlable-consistent and fully described', () => {
  const notFound = fs.readFileSync(new URL('../dist/404.html', import.meta.url), 'utf8');
  // A canonical on a noindex page asks two engines for contradictory things.
  assert.doesNotMatch(notFound, /rel="canonical"/, 'a noindex page should not declare a canonical URL');
  assert.match(notFound, /<meta property="og:url"/);
  assert.match(notFound, /<meta property="og:image"/);
  assert.match(notFound, /<meta name="twitter:card"/);
  assert.match(notFound, /<meta name="twitter:title"/);
  assert.match(notFound, /prefers-color-scheme: light/, '404 must offer a light theme colour');
  assert.match(notFound, /<html lang="en">/);
});

test('the service worker precaches every asset independently', () => {
  const sw = fs.readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8');
  // addAll() rejects as a unit, so one transient 404 across ~96 requests would
  // leave the whole site without offline support. Check the code, not the comment.
  assert.doesNotMatch(sw, /\.addAll\(/, 'precache must not be all-or-nothing');
  assert.match(sw, /Promise\.allSettled/);
  // A floating cache.put() can be lost when the worker is terminated.
  assert.match(sw, /await cache\.put\(/);
  // respondWith(undefined) throws and surfaces as a network error.
  assert.match(sw, /status: 503/);
  assert.doesNotMatch(sw, /cached \|\| \(event\.request\.mode/);
});

test('every precached asset actually exists in dist', () => {
  const sw = fs.readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8');
  const assets = JSON.parse(sw.match(/const PRECACHE_ASSETS = (\[[\s\S]*?\]);/)[1]);
  assert.ok(assets.length > data.length, 'the shell and every language page must be precached');
  const resolve = (asset) => {
    if (asset === '/') return 'dist/index.html';
    return `dist${asset.replace(/\/$/, '/index.html')}`;
  };
  const missing = assets.filter((asset) => !fs.existsSync(new URL(`../${resolve(asset)}`, import.meta.url)));
  assert.deepEqual(missing, [], `precached assets that do not exist: ${missing.join(', ')}`);
});

test('generated detail pages are semantic and avoid nested anchors', () => {
  const page = fs.readFileSync(new URL('../dist/languages/python/index.html', import.meta.url), 'utf8');
  assert.match(page, /<article[^>]+itemscope[^>]+itemtype="https:\/\/schema\.org\/TechArticle"/);
  assert.match(page, /<time datetime="2026-08-23">2026-08-23<\/time>/);
  assert.match(page, /<dl class="detail-facts">/);
  assert.doesNotMatch(page, /<a[^>]*>\s*<a/);
});

test('responsive alignment primitives are present', () => {
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  assert.match(css, /\.option-control\s*\{[^}]*display:\s*grid/);
  assert.match(css, /grid-template-columns:\s*minmax\(0, 1fr\) auto/);
  assert.match(css, /@media \(max-width:720px\)/);
  assert.match(css, /@media \(max-width:430px\)/);
});

test('comparison view closes without discarding the selection', () => {
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const client = fs.readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  assert.match(html, /id="compare-bar-clear"/);
  assert.match(client, /Selection kept/);
  assert.match(client, /comparePanelOpen = false/);
  assert.doesNotMatch(client, /compareClose[\s\S]{0,140}comparedLanguages\.clear/);
});

test('sidebar re-renders restore focus to the used control', () => {
  const client = fs.readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  assert.match(client, /\[data-exclude-group\], \[data-collapse\], \[data-group-clear\]/);
  assert.match(client, /function toggleCollapse[\s\S]*?preserveFocus: true/);
  assert.match(client, /function clearGroup[\s\S]*?preserveFocus: true/);
  assert.match(client, /target\.hidden/);
});

test('interactive targets meet the WCAG 2.2 minimum size', () => {
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  assert.match(css, /\.option\s*\{[^}]*min-height:\s*24px/);
  assert.match(css, /\.exclude-toggle\s*\{[^}]*min-height:\s*24px/);
  assert.match(css, /\.filter-pill button\s*\{[^}]*min-height:\s*24px/);
  assert.match(css, /\.page-shell > footer button\s*\{[^}]*min-height:\s*24px/);
});

test('both themes expose AA-contrast accent and copy colors', () => {
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  assert.match(css, /--accent:\s*#d8fa63/);
  assert.match(css, /--option-copy:\s*#b9c7c2/);
  assert.match(css, /body\.light\s*\{[^}]*--accent:\s*#3f6618/s);
  assert.match(css, /body\.light\s*\{[^}]*--muted:\s*#566561/s);
  assert.ok(contrastRatio('#3f6618', '#e5efe9') >= 4.5);
  assert.ok(contrastRatio('#566561', '#d9e6df') >= 4.5);
});

test('every custom property used in CSS is actually declared', () => {
  // An undefined var() silently falls back to inherited/initial, which is how a
  // selected filter ended up rendering 1.04:1 against its own background.
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const declared = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
  const used = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]));
  const undeclared = [...used].filter((name) => !declared.has(name));
  assert.deepEqual(undeclared, [], `CSS uses undeclared custom properties: ${undeclared.join(', ')}`);
});

test('selected filter options meet contrast in both themes', () => {
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const root = css.match(/:root\s*\{([^}]*)\}/)[1];
  const light = css.match(/body\.light\s*\{([^}]*)\}/)[1];
  const value = (block, name) => (block.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i')) || [])[1];
  for (const [label, block] of [['dark', root], ['light', light]]) {
    const ink = value(block, '--lime-ink');
    const lime = value(block, '--lime');
    assert.ok(ink, `${label} theme must declare --lime-ink`);
    assert.ok(contrastRatio(ink, lime) >= 4.5, `${label} selected option ${ink} on ${lime}`);
  }
});

test('light theme text colors clear AA on every light surface', () => {
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const light = css.match(/body\.light\s*\{([^}]*)\}/)[1];
  const value = (name) => (light.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i')) || [])[1];
  const surfaces = {filters: '#e5efe9', results: '#f6f8f5', raised: '#e6efea', footer: '#d9e6df'};
  for (const token of ['--blue', '--coral', '--accent', '--tag-copy', '--muted', '--option-copy']) {
    const color = value(token);
    assert.ok(color, `light theme must declare ${token}`);
    for (const [name, background] of Object.entries(surfaces)) {
      assert.ok(contrastRatio(color, background) >= 4.5, `light ${token} ${color} on ${name} ${background}`);
    }
  }
});

test('the hero restyles for the light theme', () => {
  // The hero paints with background-image, so a token-only light theme left dark
  // ink on the dark gradient: a 1.28:1 headline.
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const heroLight = css.match(/body\.light\s+\.hero\s*\{([^}]*)\}/);
  assert.ok(heroLight, 'light theme must override the hero background');
  const stops = [...heroLight[1].matchAll(/#[0-9a-f]{6}/gi)].map((match) => match[0]);
  assert.ok(stops.length >= 2, 'light hero override must be a gradient');
  for (const stop of stops) {
    assert.ok(contrastRatio('#152322', stop) >= 4.5, `light hero stop ${stop} is too dark for --ink`);
  }
});

test('prefers-contrast raises every copy token, not just the accents', () => {
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const block = css.match(/@media \(prefers-contrast: more\)\s*\{([\s\S]*?)\n\}\n/)[1];
  for (const token of ['--ink', '--muted', '--body-copy', '--secondary-copy', '--control-copy', '--tag-copy', '--option-copy', '--accent', '--coral-wash', '--coral-line']) {
    const declarations = block.match(new RegExp(`${token}:`, 'g')) || [];
    assert.equal(declarations.length, 2, `${token} must be restated in both high-contrast themes`);
  }
});

test('theme-dependent colours are tokens, not literals sprinkled through rules', () => {
  // A hardcoded rgba() cannot respond to a theme switch or to prefers-contrast.
  // The exceptions below are deliberate and are the only places a literal survives.
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const allowed = {
    '.not-found-shell': 'self-contained 404 backdrop; it has its own prefers-color-scheme block',
    '.not-found-card': 'self-contained 404 card',
    '.hero-orbit': 'aria-hidden decoration, overridden per theme where it is visible',
    '.update-banner button': 'always sits on the lime banner, never on a themed surface',
    '.option-count': 'count on the lime selected-option background',
    'mark': 'search highlight; has an explicit body.light override',
    '.language-card.compare-selected': 'selected-card wash; has a body.light override',
    '.compare-chip': 'comparison chip; has a body.light override',
    '.compare-table tbody td.compare-diff': 'supplementary wash; the inset bar carries the signal',
    '.compare-table tbody tr:hover': 'hover wash deliberately weaker than --line so hover does not shout'
  };
  const offenders = [];
  for (const match of css.matchAll(/(^|\n)([^{}@\n][^{}\n]*?)\s*\{([^}]*)\}/g)) {
    const selector = match[2].trim();
    const body = match[3];
    const declarations = body.split(';').map((d) => d.trim()).filter(Boolean);
    // ':root' and a bare 'body.light' are token scopes, not rules: a literal is
    // exactly what belongs there, and 'color-scheme' is not a custom property.
    if (selector === ':root' || selector === 'body.light') continue;
    if (declarations.length && declarations.every((d) => d.startsWith('--'))) continue;
    if (!/rgba\(/.test(body)) continue;
    const permitted = Object.keys(allowed).some((key) => selector.includes(key));
    if (!permitted) offenders.push(`${selector} -> ${body.replace(/\s+/g, ' ').trim().slice(0, 60)}`);
  }
  assert.deepEqual(offenders, [], `colours must come from tokens:\n  ${offenders.join('\n  ')}`);
  // Every permitted exception must still carry a stated reason.
  for (const [selector, reason] of Object.entries(allowed)) {
    assert.ok(reason && reason.length > 10, `${selector} needs a stated reason`);
  }
});

test('no per-theme override merely restates a token-resolved base rule', () => {
  // Tokenizing the palette makes most body.light overrides dead weight; each one
  // left behind is a rule that can silently disagree with its base.
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const declared = (body) => Object.fromEntries(
    body.split(';').map((d) => d.split(':')).filter((p) => p.length === 2)
      .map(([k, v]) => [k.trim(), v.trim()])
  );
  const rules = {};
  for (const match of css.matchAll(/(^|\n)([^{}@\n][^{}\n]*?)\s*\{([^}]*)\}/g)) {
    const selector = match[2].trim();
    if (selector.startsWith('body.light') || selector === 'body.light') continue;
    rules[selector] = declared(match[3]);
  }
  const redundant = [];
  for (const match of css.matchAll(/(^|\n)body\.light ([^{\n]+?)\s*\{([^}]*)\}/g)) {
    const base = rules[match[2].trim()];
    if (!base) continue;
    const overrides = declared(match[3]);
    const keys = Object.keys(overrides);
    if (keys.length && keys.every((key) => base[key] === overrides[key])) redundant.push(match[2].trim());
  }
  assert.deepEqual(redundant, [], `these body.light rules just restate their base:\n  ${redundant.join('\n  ')}`);
});

test('screen text never drops below 10px', () => {
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const screen = css.split('@media print')[0];
  const tiny = [];
  for (const match of screen.matchAll(/(^|\n)([^{}@\n][^{}\n]*?)\s*\{([^}]*)\}/g)) {
    const size = match[3].match(/font(?:-size)?:\s*[^;]*?(\d+(?:\.\d+)?)px/);
    if (size && Number(size[1]) < 10) tiny.push(`${match[2].trim()} @ ${size[1]}px`);
  }
  assert.deepEqual(tiny, [], `screen text below 10px:\n  ${tiny.join('\n  ')}`);
});

test('every theme foreground clears AA against its own background', () => {
  // The four themes restate the same token names, so one table covers all of them.
  // This is what catches "dark ink on a lime that a high-contrast theme darkened".
  const css = fs.readFileSync(new URL('../dist/index.css', import.meta.url), 'utf8');
  const rgba = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/;
  const resolve = (value, vars) => {
    const token = /^var\((--[\w-]+)\)$/.exec(value.trim());
    if (token) return resolve(vars[token[1]], vars);
    if (value.startsWith('#')) {
      let hex = value.slice(1);
      if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    }
    const m = rgba.exec(value.trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const composite = (fg, bg, alpha) => [0, 1, 2].map((i) => fg[i] * alpha + bg[i] * (1 - alpha));
  const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  const scopes = [
    ['dark', css.match(/:root\s*\{([^}]*)\}/)[1]],
    ['light', css.match(/body\.light\s*\{([^}]*)\}/)[1]],
    ['contrast-dark', (css.match(/@media \(prefers-contrast: more\)[\s\S]*?:root\s*\{([^}]*)\}/) || [])[1]],
    ['contrast-light', (css.match(/@media \(prefers-contrast: more\)[\s\S]*?body\.light\s*\{([^}]*)\}/) || [])[1]]
  ].filter(([, body]) => body);

  const pairs = [
    ['selected option label', '--lime-ink', '--lime'],
    ['selected option count', '--lime-ink-muted', '--lime'],
    ['hero chip', '--ink', '--hero-chip']
  ];
  for (const [label, block] of scopes) {
    const vars = Object.fromEntries(block.split(';').map((d) => d.split(':'))
      .filter((p) => p.length === 2 && p[0].trim().startsWith('--'))
      .map(([k, v]) => [k.trim(), v.trim()]));
    for (const [what, inkToken, bgToken] of pairs) {
      const inkRaw = vars[inkToken], bgRaw = vars[bgToken];
      assert.ok(inkRaw, `${label}: ${inkToken} must be declared`);
      assert.ok(bgRaw, `${label}: ${bgToken} must be declared`);
      const ink = resolve(inkRaw, vars);
      const bgRawMatch = rgba.exec(bgRaw.trim());
      const alpha = bgRawMatch ? Number(bgRawMatch[4]) : 1;
      const bg = resolve(bgRaw, vars);
      const surface = alpha < 1 ? composite(bg, [13, 25, 26], alpha) : bg;
      assert.ok(contrastRatio(toHex(ink), toHex(surface)) >= 4.5,
        `${label} ${what}: ${inkRaw} on ${bgRaw} is ${contrastRatio(toHex(ink), toHex(surface)).toFixed(2)}:1`);
    }
  }
});

test('the maskable icon is a real maskable asset, not a copy of the 512 icon', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../dist/manifest.json', import.meta.url), 'utf8'));
  const maskable = manifest.icons.filter((icon) => icon.purpose === 'maskable');
  assert.equal(maskable.length, 1);
  const read = (name) => fs.readFileSync(new URL(`../dist/${name}`, import.meta.url));
  assert.notDeepEqual(read(maskable[0].src), read('icon-512.png'), 'maskable icon must differ from the standard icon');
});

test('language page generation works from any working directory', () => {
  // path.resolve(new URL(..).pathname) yields "C:\\C:\\..." on Windows and made
  // the generator unrunnable for every contributor outside CI.
  const source = fs.readFileSync(new URL('../tools/generate-pages.mjs', import.meta.url), 'utf8');
  assert.match(source, /fileURLToPath/, 'generator must resolve its root with fileURLToPath');
  assert.doesNotMatch(source, /path\.resolve\(new URL\(/, 'generator must not resolve a URL pathname with path.resolve');
});

test('the dataset count in hand-written prose matches the dataset', () => {
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const manifest = fs.readFileSync(new URL('../dist/manifest.json', import.meta.url), 'utf8');
  const llms = fs.readFileSync(new URL('../dist/llms.txt', import.meta.url), 'utf8');
  for (const [label, text, pattern] of [
    ['index.html hero', html, /<span id="hero-count">(\d+)</],
    ['index.html heading', html, /<h2 id="result-count"[^>]*>(\d+) languages</],
    ['index.html JSON-LD', html, /"description": "[^"]*?(\d+) programming languages/],
    ['manifest.json', manifest, /"description": "[^"]*?(\d+) programming languages/],
    ['llms.txt', llms, /^> .*?(\d+) programming languages/m]
  ]) {
    const match = text.match(pattern);
    assert.ok(match, `${label}: no advertised count found`);
    assert.equal(Number(match[1]), data.length, `${label} advertises the wrong number of languages`);
  }
});

test('a language with several typing traits keeps them all on its card', () => {
  // Ordering by array position silently dropped a trait for the 7 entries whose
  // typing array carries more than one "when" value.
  const multi = data.filter((entry) => entry.typing.filter((value) => ['Static', 'Dynamic', 'Gradual'].includes(value)).length > 1);
  assert.ok(multi.length > 0, 'dataset should exercise the multi-typing case');
  const client = fs.readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(client, /language\.typing\[0\]/, 'card rendering must not depend on typing array order');
  assert.match(client, /TYPING_WHEN/);
});

test('update-data preserves provenance and review dates', () => {
  const source = fs.readFileSync(new URL('../tools/update-data.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /^\s*entry\.sources = \[entry\.url\];$/m, 'must not collapse curated sources');
  assert.doesNotMatch(source, /^\s*entry\.reviewed = reviewed;$/m, 'must not overwrite every review date');
  assert.match(source, /if \(!Array\.isArray\(entry\.sources\)/);
});

test('dead client-side hooks are gone', () => {
  const client = fs.readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(client, /data-language=/, 'unread data-language attribute');
  assert.doesNotMatch(client, /FIELD_TITLES/, 'map that duplicated the filter titles');
  assert.equal((client.match(/function renderCards\(\)/g) || []).length, 1);
  assert.match(client, /function paintCards\(visible\)/);
  for (const id of ['compareBar', 'compareBarCount', 'compareChips', 'compareDone', 'compareBarClear']) {
    assert.ok(client.includes(`${id}: document.querySelector(`), `${id} must be cached in the elements map`);
  }
});

test('dialog focus is handled without a hand-rolled trap', () => {
  const client = fs.readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');
  // showModal() already contains Tab focus; only focus restoration on close is ours.
  assert.doesNotMatch(client, /function trapFocus/);
  assert.match(client, /function restoreFocusOnClose\(dialog\)/);
  assert.match(client, /showModal\(\)/);
  assert.doesNotMatch(client, /getElementById\('(compare-done|compare-bar-clear|compare-chips|compare-bar-count)'\)/);
});

test('a strict site-wide CSP is declared and the app needs no inline allowances', () => {
  const headers = fs.readFileSync(new URL('../dist/_headers', import.meta.url), 'utf8');
  const siteWide = headers.split('/404.html')[0];
  assert.match(siteWide, /Content-Security-Policy:/, 'CSP must apply to the site, not only the 404');
  assert.doesNotMatch(siteWide, /unsafe-inline|unsafe-eval/, 'the app must not require inline script or style');
  assert.match(siteWide, /script-src[^;]*static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(siteWide, /frame-ancestors 'none'/);
  // Anything a strict policy would break has to be absent from the shipped markup.
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /\sstyle="/, 'inline style attributes need style-src unsafe-inline');
  assert.doesNotMatch(html, /\son(click|load|error|change|submit)=/, 'inline handlers need script-src unsafe-inline');
  const scripts = [...html.matchAll(/<script([^>]*)>/g)].map((match) => match[1]);
  for (const attrs of scripts) {
    assert.ok(attrs.includes('src=') || attrs.includes('application/ld+json'), `unexpected script tag: <script${attrs}>`);
  }
});

test('the review record still matches the dataset it produced', () => {
  // The record is transcribed by hand, so a one-word slip would silently rewrite
  // a note the moment anyone ran update-data.mjs.
  const names = new Set(data.map((entry) => entry.name));
  for (const [name, url] of Object.entries(sourceReplacements)) {
    assert.ok(names.has(name), `sourceReplacements names "${name}", which is not in the dataset`);
  }
  for (const [name, notes] of Object.entries(reviewNotes)) {
    assert.ok(names.has(name), `reviewNotes names "${name}", which is not in the dataset`);
    const entry = data.find((item) => item.name === name);
    assert.equal(entry.notes, notes, `tools/review.mjs has drifted from the dataset for ${name}`);
  }
  for (const [name, removals] of Object.entries(removedPlatforms)) {
    assert.ok(names.has(name), `removedPlatforms names "${name}", which is not in the dataset`);
    const entry = data.find((item) => item.name === name);
    for (const platform of removals) {
      assert.ok(!entry.platforms.includes(platform), `${name} still lists ${platform}, which the review removed`);
    }
  }
  assert.equal(removalSummary().languages, Object.keys(removedPlatforms).length);
});

test('the chart generator reads the record, not another tool\'s source text', () => {
  const charts = fs.readFileSync(new URL('../tools/generate-doc-charts.mjs', import.meta.url), 'utf8');
  assert.match(charts, /import \{ REVIEW_DATE, removalSummary \} from '\.\/review\.mjs'/);
  assert.doesNotMatch(charts, /update-data\.mjs/, 'the chart must not scrape the applier\'s source');
  assert.doesNotMatch(charts, /updateSource/, 'the chart must not read another script as text');
});

test('every review note the dataset carries exists in the record', () => {
  // Catches the other direction: a note added to the data and not the record
  // would vanish the next time the record was applied.
  for (const entry of data.filter((item) => item.notes)) {
    assert.ok(reviewNotes[entry.name], `${entry.name} has a note that tools/review.mjs does not know about`);
  }
});

test('social preview and apple-touch icons are declared', () => {
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const headers = fs.readFileSync(new URL('../dist/_headers', import.meta.url), 'utf8');
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /og:image/);
  assert.match(headers, /\/404\.html\n\s*X-Robots-Tag: noindex, follow/);
});
