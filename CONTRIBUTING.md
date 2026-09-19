# Contributing to Language Atlas

Language Atlas is a small reference project, not a ranking of languages. Corrections and thoughtful improvements are welcome — but keep the dependency-free static architecture unless a change solves something the current approach genuinely cannot.

The README owns the tour of the project. **This document owns the commands.**

## The path a change takes

```mermaid
flowchart TD
    S[Spot a wrong label or a broken interaction] --> T{Which surface?}
    T -->|Dataset| D[Edit dist/data.json]
    T -->|Interface| C[Edit dist/index.html, index.css, index.js]
    D --> U[node tools/update-data.mjs]
    U --> V[node tools/validate-data.mjs]
    C --> V
    V --> G[node tools/generate-pages.mjs]
    G --> N[node tools/generate-doc-charts.mjs]
    N --> X[node --test test/*.test.mjs]
    X --> P[Open the pull request]
```

## Data changes

![Anatomy of a dataset entry: required fields and optional notes](docs/img/entry-anatomy.svg)

Cite the official language project, standards body, or vendor documentation behind every classification change. Search snippets, unsourced comparison articles, and casual community lists are not enough on their own. State the implementation or version when support depends on one, and say whether the label describes the language generally or a single toolchain.

Every entry keeps a valid HTTPS `url`, at least one HTTPS `sources` entry, an ISO `reviewed` date, all required trait arrays, and vocabulary values from `dist/index.js`. Use `notes` for caveats: third-party ports, experimental targets, moved documentation. Read [`data-sources.md`](data-sources.md) before touching the taxonomy.

## Code changes

Stay dependency-free. Preserve offline behaviour, keyboard and touch access, shareable filter URLs, generated detail pages, and the Cloudflare Web Analytics disclosure. New UI states need an accessible name, a visible focus treatment, and a 24-pixel minimum target. Changes to hidden elements, dialogs, pointer gestures, or live regions need a regression test or a documented manual check.

## Local checks

`data.json` is fetched, so serve the project over HTTP when testing:

```sh
python3 -m http.server 8000 --directory dist
```

Run the full gate before opening a pull request:

```sh
node tools/update-data.mjs          # apply maintained sources and taxonomy rules
node tools/validate-data.mjs        # schema, taxonomy, uniqueness, HTTPS, review dates
node tools/generate-pages.mjs       # detail pages, 404, robots.txt, sitemap.xml, sw.js
node tools/generate-doc-charts.mjs  # refresh docs/img charts from data.json
node --test test/*.test.mjs         # dependency-free regression suite
node --check dist/index.js
node --check dist/sw.js
git diff --check
python3 tools/generate-icons.py     # only if the visual identity changes — needs Pillow
```

Include the browser, device, URL, and checks you ran in the pull request description. Do not commit credentials, analytics tokens, private data, or temporary audit files.
