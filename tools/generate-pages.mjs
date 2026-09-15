import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {slugify, normalizeHttpsUrl} from './core.mjs';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const data = JSON.parse(fs.readFileSync(path.join(root, 'dist/data.json'), 'utf8'));
const outputRoot = path.join(root, 'dist/languages');
fs.rmSync(outputRoot, {recursive: true, force: true});

const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[character]));
const escapeXml = (value) => escapeHtml(value);
const list = (values) => values.map((value) => `<li>${escapeHtml(value)}</li>`).join('');
const canonicalSource = (entry) => normalizeHttpsUrl(entry.url) || entry.url;
const siteUrl = 'https://languageatlas.pages.dev';
const reviewDate = data.reduce((latest, entry) => entry.reviewed > latest ? entry.reviewed : latest, '2000-01-01');

for (const entry of data) {
  const slug = slugify(entry.name);
  const pageDir = path.join(outputRoot, slug);
  fs.mkdirSync(pageDir, {recursive: true});
  const title = `${entry.name} — Language Atlas`;
  const description = `${entry.name}: ${entry.kind}, ${entry.typing.join(', ')} typing, ${entry.execution.join(' and ')} execution, and ${entry.runtimes.join(', ')}.`;
  const notes = entry.notes ? `      <aside class="detail-note" aria-label="Classification note"><strong>Note:</strong> ${escapeHtml(entry.notes)}</aside>\n` : '';
  const source = canonicalSource(entry);
  const pageUrl = `${siteUrl}/languages/${slug}/`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    name: entry.name,
    description,
    url: pageUrl,
    dateModified: entry.reviewed,
    inLanguage: 'en',
    isPartOf: {'@type': 'WebApplication', name: 'Language Atlas', url: `${siteUrl}/`},
    mainEntityOfPage: {'@type': 'WebPage', '@id': pageUrl},
    citation: entry.sources,
    about: {'@type': 'ComputerLanguage', name: entry.name}
  });
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#101c1d" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#edf3ef" media="(prefers-color-scheme: light)">
  <meta name="application-name" content="Language Atlas">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="referrer" content="no-referrer">
  <meta name="description" content="${escapeHtml(description)}">
  <meta property="og:site_name" content="Language Atlas">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="article:modified_time" content="${escapeHtml(entry.reviewed)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:image" content="${siteUrl}/icon-512.png">
  <meta property="og:image" content="${siteUrl}/icon-512.png">
  <link rel="canonical" href="${pageUrl}">
  <link rel="alternate" hreflang="en" href="${pageUrl}">
  <link rel="alternate" hreflang="x-default" href="${pageUrl}">
  <link rel="icon" type="image/svg+xml" href="../../icon.svg">
  <link rel="apple-touch-icon" href="../../icon-192.png">
  <link rel="stylesheet" href="../../index.css">
  <script type="application/ld+json">${jsonLd.replace(/</g, '\\u003c')}</script>
  <title>${escapeHtml(title)}</title>
</head>
<body>
  <main class="detail-page-shell">
    <article class="detail-page" itemscope itemtype="https://schema.org/TechArticle">
      <header class="detail-header">
        <a class="detail-back" href="../../">← Back to Language Atlas</a>
        <p class="eyebrow">${escapeHtml(entry.kind.toUpperCase())} / REVIEWED <time datetime="${escapeHtml(entry.reviewed)}">${escapeHtml(entry.reviewed)}</time></p>
        <h1 itemprop="headline">${escapeHtml(entry.name)}</h1>
        <p class="detail-lede" itemprop="description">${escapeHtml(description)}</p>
      </header>
      <section aria-labelledby="facts-title">
        <h2 class="sr-only" id="facts-title">${escapeHtml(entry.name)} classification facts</h2>
        <dl class="detail-facts">
          <div><dt>Paradigm</dt><dd><ul>${list(entry.paradigms)}</ul></dd></div>
          <div><dt>Typing</dt><dd><ul>${list(entry.typing)}</ul></dd></div>
          <div><dt>Execution</dt><dd><ul>${list(entry.execution)}</ul></dd></div>
          <div><dt>Platform</dt><dd><ul>${list(entry.platforms)}</ul></dd></div>
          <div><dt>Runtime</dt><dd><ul>${list(entry.runtimes)}</ul></dd></div>
        </dl>
      </section>
${notes}      <footer class="detail-footer">
        <p class="detail-source"><strong>Official source:</strong> <a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source)}</a></p>
        <p class="detail-disclaimer">Language Atlas is a curated field guide, not a ranking. Labels describe the documented implementation and common usage as reviewed on <time datetime="${escapeHtml(entry.reviewed)}">${escapeHtml(entry.reviewed)}</time>.</p>
      </footer>
    </article>
  </main>
</body>
</html>
`;
  fs.writeFileSync(path.join(pageDir, 'index.html'), html);
}

const notFound = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#101c1d">
  <meta name="robots" content="noindex, follow">
  <meta name="referrer" content="no-referrer">
  <meta name="description" content="The requested Language Atlas page could not be found.">
  <meta property="og:site_name" content="Language Atlas">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Page not found — Language Atlas">
  <meta property="og:description" content="The requested Language Atlas page could not be found.">
  <link rel="canonical" href="${siteUrl}/404.html">
  <link rel="icon" type="image/svg+xml" href="icon.svg">
  <link rel="manifest" href="manifest.json">
  <link rel="stylesheet" href="index.css">
  <title>Page not found — Language Atlas</title>
</head>
<body>
  <main class="not-found-shell">
    <article class="not-found-card" aria-labelledby="not-found-title">
      <p class="eyebrow">LANGUAGE ATLAS / 404</p>
      <h1 id="not-found-title">This page wandered off.</h1>
      <p>That address does not point to a language in the atlas. Return to the field guide and choose another path.</p>
      <a class="not-found-link" href="/">Back to the atlas <span aria-hidden="true">↗</span></a>
    </article>
  </main>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'dist/404.html'), notFound);

const sitemapEntries = [
  {loc: `${siteUrl}/`, lastmod: reviewDate, changefreq: 'monthly', priority: '1.0'},
  ...data.map((entry) => ({loc: `${siteUrl}/languages/${slugify(entry.name)}/`, lastmod: entry.reviewed, changefreq: 'yearly', priority: '0.6'}))
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries.map((entry) => `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(root, 'dist/sitemap.xml'), sitemap);

const appAssets = ['/','/index.html','/index.css','/index.js','/data.json','/manifest.json','/icon.svg','/icon-192.png','/icon-512.png','/icon-maskable.png','/404.html', ...data.map((entry) => `/languages/${slugify(entry.name)}/`)];
const hashInput = ['dist/index.html','dist/index.css','dist/index.js','dist/data.json','dist/manifest.json','dist/404.html'].map((asset) => fs.readFileSync(path.join(root, asset))).join('');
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

const robots = `# Language Atlas is a public static site. The atlas and generated language pages are crawlable.
User-agent: *
Allow: /
Disallow: /404.html

Sitemap: ${siteUrl}/sitemap.xml
`;
fs.writeFileSync(path.join(root, 'dist/robots.txt'), robots);

console.log(`Generated ${data.length} language pages, a custom 404 page, enriched sitemap entries, crawler rules, and a ${cacheVersion} service-worker cache.`);
