import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {slugify, normalizeHttpsUrl} from './core.mjs';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const data = JSON.parse(fs.readFileSync(path.join(root, 'dist/data.json'), 'utf8'));
const outputRoot = path.join(root, 'dist/languages');
fs.rmSync(outputRoot, {recursive: true, force: true});

const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[character]));
const list = (values) => values.map((value) => `<li>${escapeHtml(value)}</li>`).join('');
const canonicalSource = (entry) => normalizeHttpsUrl(entry.url) || entry.url;

for (const entry of data) {
  const slug = slugify(entry.name);
  const pageDir = path.join(outputRoot, slug);
  fs.mkdirSync(pageDir, {recursive: true});
  const title = `${entry.name} — Language Atlas`;
  const description = `${entry.name}: ${entry.kind}, ${entry.typing.join(', ')} typing, ${entry.execution.join(' and ')} execution, and ${entry.runtimes.join(', ')}.`;
  const notes = entry.notes ? `<p class="detail-note"><strong>Note:</strong> ${escapeHtml(entry.notes)}</p>` : '';
  const source = canonicalSource(entry);
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    name: title,
    description,
    url: `https://languageatlas.pages.dev/languages/${slug}/`,
    dateModified: entry.reviewed,
    isPartOf: {'@type': 'WebApplication', name: 'Language Atlas', url: 'https://languageatlas.pages.dev/'},
    citation: entry.sources
  });
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">
  <meta name="referrer" content="no-referrer">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="https://languageatlas.pages.dev/languages/${slug}/">
  <link rel="canonical" href="https://languageatlas.pages.dev/languages/${slug}/">
  <link rel="icon" type="image/svg+xml" href="../../icon.svg">
  <link rel="manifest" href="../../manifest.json">
  <link rel="stylesheet" href="../../index.css">
  <script type="application/ld+json">${jsonLd.replace(/</g, '\\u003c')}</script>
  <title>${escapeHtml(title)}</title>
</head>
<body class="detail-page-shell">
  <main class="detail-page">
    <a class="detail-back" href="../../">← Back to Language Atlas</a>
    <p class="eyebrow">${escapeHtml(entry.kind.toUpperCase())} / REVIEWED ${escapeHtml(entry.reviewed)}</p>
    <h1>${escapeHtml(entry.name)}</h1>
    <p class="detail-lede">${escapeHtml(description)}</p>
    <dl class="detail-facts">
      <div><dt>Paradigm</dt><dd><ul>${list(entry.paradigms)}</ul></dd></div>
      <div><dt>Typing</dt><dd><ul>${list(entry.typing)}</ul></dd></div>
      <div><dt>Execution</dt><dd><ul>${list(entry.execution)}</ul></dd></div>
      <div><dt>Platform</dt><dd><ul>${list(entry.platforms)}</ul></dd></div>
      <div><dt>Runtime</dt><dd><ul>${list(entry.runtimes)}</ul></dd></div>
    </dl>
    ${notes}
    <p class="detail-source"><strong>Official source:</strong> <a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source)}</a></p>
    <p class="detail-disclaimer">Language Atlas is a curated field guide, not a ranking. Labels describe the documented implementation and common usage as reviewed on ${escapeHtml(entry.reviewed)}.</p>
  </main>
</body>
</html>
`;
  fs.writeFileSync(path.join(pageDir, 'index.html'), html);
}

const sitemapEntries = [
  {loc: 'https://languageatlas.pages.dev/', lastmod: '2026-08-23', changefreq: 'monthly', priority: '1.0'},
  ...data.map((entry) => ({loc: `https://languageatlas.pages.dev/languages/${slugify(entry.name)}/`, lastmod: entry.reviewed, changefreq: 'yearly', priority: '0.6'}))
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map((entry) => `  <url><loc>${entry.loc}</loc><lastmod>${entry.lastmod}</lastmod><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(root, 'dist/sitemap.xml'), sitemap);

const appAssets = ['/', '/index.html', '/index.css', '/index.js', '/data.json', '/manifest.json', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable.png', ...data.map((entry) => `/languages/${slugify(entry.name)}/`)];
const hashInput = ['dist/index.html', 'dist/index.css', 'dist/index.js', 'dist/data.json', 'dist/manifest.json'].map((asset) => fs.readFileSync(path.join(root, asset))).join('');
const cacheVersion = crypto.createHash('sha256').update(hashInput).digest('hex').slice(0, 16);
const sw = `const CACHE_VERSION = 'v-${cacheVersion}';
const CACHE_NAME = \`language-atlas-\${CACHE_VERSION}\`;
const PRECACHE_ASSETS = ${JSON.stringify(appAssets, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('language-atlas-') && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  event.respondWith(caches.match(event.request).then((cached) => {
    const fetched = fetch(event.request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone()));
      return response;
    }).catch(() => cached || (event.request.mode === 'navigate' ? caches.match('/') : undefined));
    return cached || fetched;
  }));
});
`;
fs.writeFileSync(path.join(root, 'dist/sw.js'), sw);
console.log(`Generated ${data.length} language pages, sitemap entries, and a ${cacheVersion} service-worker cache.`);
