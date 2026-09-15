# Language Atlas

[Language Atlas](https://languageatlas.pages.dev) is a dependency-free, offline-friendly field guide to **83 programming languages**. Explore the dataset by kind, paradigm, typing, execution mode, platform, and runtime, then open a crawlable detail page for any language.

The project is intentionally small and static. It has no application backend, accounts, in-app advertising, framework runtime, or package-install step. The deployed site does use **Cloudflare Web Analytics**, enabled through the Cloudflare dashboard, to measure aggregate performance and usage metrics. The in-app **Privacy & analytics** note documents that beacon and links to Cloudflare’s official collection and privacy documentation.

## Live site

Visit the production site at [languageatlas.pages.dev](https://languageatlas.pages.dev). The public repository is [c0k0n/languageatlas](https://github.com/c0k0n/languageatlas).

## What the atlas does

Language Atlas presents a curated dataset through filters that answer practical questions such as “What runs on the JVM and is not Java?” or “Which options produce standalone executables?” Choices within a filter section broaden the result set; active sections combine to narrow it. Search matches language names and traits, match counts update beneath the other active filters, and sort order can be switched between A–Z and Z–A.

Click an option to include it. Every option also has an explicit **NOT** control for keyboard and touch users; right-click on desktop and long-press on touch devices remain available as shortcuts. Exclusions are represented in the URL and in the active-filter list, so a filtered view can be bookmarked or shared. A group's **Clear** button removes just that group's choices, and **Clear all** resets the whole view.

## Scope and classification policy

This is a curated field guide, not a ranking, popularity contest, or complete encyclopedia. The dataset is a reviewed snapshot dated **23 August 2026**. Labels describe a documented implementation, common usage, or established first-class target; they do not claim that every theoretical implementation or third-party port supports the same capability.

Typing is separated into **Typing**—static, dynamic, or gradual—and **Typing strength**—strong or weak—because those are different questions. “Strong” and “weak” are inherently less formal than static and dynamic typing and should be treated as useful orientation rather than universal verdicts. Compiled and interpreted may both apply where a language has a standard interpreter, VM, bytecode path, JIT, or ahead-of-time workflow.

Platform labels are conservative. A browser or mobile label is retained when the language has an established implementation, SDK, or first-class target there; a label is removed when it would primarily describe a separate transpiler, experimental port, embedded interpreter, or third-party toolchain. WebAssembly is treated as a portable bytecode format with a distinct **WebAssembly runtime** category rather than as a language-specific runtime.

Every entry in `dist/data.json` includes its review date, an HTTPS source URL, a `sources` array, and optional notes for implementation-specific caveats. The source-review policy and current decisions are documented in [`data-sources.md`](data-sources.md). When a source URL has moved, the maintenance pass uses the current first-party destination where one is available and records any limitation rather than inventing a more specific claim.

## Run locally

The application loads `data.json` through `fetch`, so serve the `dist/` directory over HTTP rather than opening `index.html` directly with `file://`:

```sh
cd dist
python3 -m http.server 8000
# Open http://localhost:8000
```

The repository has no dependency installation requirement. The checked-in `dist/` directory is the publish root and can be served by any static host.

## Data and generation workflow

Edit `dist/data.json` when adding or correcting a language. Keep all values inside the taxonomy vocabulary in `dist/index.js`, use an HTTPS authoritative source, update the `reviewed` date, add a `sources` entry, and write a short `notes` explanation when a claim depends on a specific implementation or toolchain.

Use the following commands after data or template changes:

```sh
# Apply the maintained source replacements and conservative taxonomy rules
node tools/update-data.mjs

# Validate schema, taxonomy, uniqueness, HTTPS sources, and review dates
node tools/validate-data.mjs

# Regenerate detail pages, 404.html, robots.txt, sitemap.xml, and sw.js
node tools/generate-pages.mjs

# Regenerate the small PWA icon set if the visual identity changes
python3 tools/generate-icons.py

# Run the dependency-free regression suite and syntax checks
node --test test/*.test.mjs
node --check dist/index.js
node --check dist/sw.js

git diff --check
```

`tools/generate-pages.mjs` is the source of truth for derived language pages, the branded noindex 404 page, the enriched sitemap, the crawler rules, and the release-derived service-worker cache. Generated output is checked into the repository so the static site can deploy without a build service.

## Project layout

```text
dist/index.html       Semantic homepage shell, metadata, dialogs, comparison panel, and privacy note
dist/index.css        Theme, filter alignment, cards, comparison, responsive, print, and accessibility styles
dist/index.js         Filtering, exclusion state, comparison, focus management, theme, and offline updates
dist/data.json        Reviewed source dataset for 83 languages
dist/languages/       Generated crawlable detail page for every language
dist/404.html         Branded noindex not-found page
dist/manifest.json    PWA identity, install metadata, and icon declarations
dist/sw.js            Release-versioned service worker with offline precache and update handling
dist/icon.svg         Vector favicon and app icon
dist/icon-192.png     Standard 192px PWA icon
dist/icon-512.png     Standard 512px PWA icon
dist/icon-maskable.png Maskable PWA icon
dist/robots.txt       Public crawl policy and sitemap location
dist/sitemap.xml      Homepage plus all generated language URLs with review dates
dist/llms.txt         Machine-readable site brief
dist/_headers         Cloudflare Pages security, crawler, and Analytics-compatible headers
tools/core.mjs        Pure URL, slug, comparison, and contrast helpers
tools/update-data.mjs Maintained source replacements and conservative taxonomy corrections
tools/validate-data.mjs Dataset validation used locally and in CI
tools/generate-pages.mjs Derived-page, crawler, 404, and service-worker generator
tools/generate-icons.py Deterministic PWA icon generator
test/atlas.test.mjs  Dependency-free regression suite
data-sources.md       Source-review and data-governance policy
CONTRIBUTING.md       Contribution, accessibility, validation, and release guidance
SECURITY.md           Security reporting policy
.github/workflows/deploy.yml Validation gate and Cloudflare Pages deployment workflow
```

## Accessibility and interaction quality

The homepage uses semantic `main`, `header`, `aside`, `section`, `form`, `ul`, and `li` structures. Language cards are list items with one primary detail anchor, a separate official-source anchor, and a comparison button, avoiding nested interactive elements. Generated detail pages use semantic `article`, `header`, `section`, `dl`, `dt`, `dd`, `time`, and `footer` elements.

The interface includes a skip link, visible `:focus-visible` states, labelled controls, pressed states for filters and comparisons, live result and interaction announcements, focus management for dialogs, focus trapping inside dialogs, keyboard search via `/`, arrow-key movement within filter groups, focus restoration after every sidebar re-render, reduced-motion handling, high-contrast preferences, and touch-sized controls. Every interactive target meets the WCAG 2.2 24-pixel minimum, and both themes meet the WCAG AA text-contrast targets. The filter rows use a stable two-column layout so the option fills the available width and the `NOT`/`Include` control stays aligned at the right edge.

The app supports light and dark themes, remembers the selected theme and collapsed filter groups locally, preserves filter/search/sort/comparison state in the URL, and shows a visible service-worker update prompt when a newer release is available. Adding languages to the comparison keeps a live chip bar with a **View comparison** action; closing the comparison view keeps the selection, and **Clear all** removes it. The comparison table uses scoped header cells and highlights differing values.

## SEO, PWA, and crawler surfaces

The homepage and generated detail pages include descriptive titles, meta descriptions, canonical URLs, English hreflang declarations, Open Graph and Twitter metadata with a preview image, an apple-touch icon, and JSON-LD. The detail pages include review dates, source links, classification facts, and implementation caveats so they remain useful when reached directly from search.

The sitemap contains the homepage and all 83 language pages, each with its review-date `lastmod`, yearly or monthly change frequency, and a priority. `robots.txt` allows the public atlas and generated language pages, points crawlers to the sitemap, and excludes the 404 page, which is marked `noindex` both in its markup and in the `_headers` rule that serves it. The manifest declares the standard and maskable icons. The service worker precaches the app shell, data, manifest, icon set, custom 404 page, and generated detail pages, removes old Language Atlas caches, and falls back to the cached homepage for offline navigation failures.

Cloudflare Web Analytics remains enabled. The strict Cloudflare Pages CSP allows only the specific Cloudflare beacon script in addition to same-origin scripts and same-origin connections; the site does not disable or remove dashboard-enabled Analytics.

## Deployment

Pushes to `master` trigger [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The workflow runs on Node.js 22 and performs the following release gate before deployment:

```text
validate dataset → regenerate derived files → verify generated files are committed
→ run regression tests → check JavaScript syntax → deploy dist/ to Cloudflare Pages
```

The deployment job uses the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets and publishes the complete `dist/` directory to the `languageatlas` Cloudflare Pages project. Pull requests run the validation job but do not deploy production.

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request. In particular, use first-party or standards-body sources, keep classifications conservative, update provenance and review dates, preserve keyboard and touch access, regenerate derived files, and run the complete validation commands above. Do not commit credentials, analytics tokens, private information, or temporary audit artifacts.

## License

MIT — see [`LICENSE`](LICENSE). Use it, fork it, learn from it, and make it better.
