import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {COMPARE_MAX, contrastRatio, normalizeHttpsUrl, serializeState, slugify} from '../tools/core.mjs';

const data = JSON.parse(fs.readFileSync(new URL('../dist/data.json', import.meta.url), 'utf8'));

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

test('social preview and apple-touch icons are declared', () => {
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const headers = fs.readFileSync(new URL('../dist/_headers', import.meta.url), 'utf8');
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /og:image/);
  assert.match(headers, /\/404\.html\n\s*X-Robots-Tag: noindex, follow/);
});
