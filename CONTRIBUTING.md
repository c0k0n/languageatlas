# Contributing to Language Atlas

Language Atlas is a small reference project, not a ranking of languages. Corrections and thoughtful improvements are welcome. Preserve the dependency-free static architecture unless a change solves a clear user problem that cannot be solved with the current approach.

## Data changes

Please cite the official language project, standards body, or vendor documentation behind every classification change. Search snippets, unsourced comparison articles, and casual community lists are not sufficient as the sole source. Include the relevant implementation or version when support depends on one, and explain whether the label applies to the language generally or only to a toolchain.

Every entry must retain a valid HTTPS `url`, at least one HTTPS `sources` entry, an ISO `reviewed` date, all required trait arrays, and values from the vocabulary in `dist/index.js`. Use `notes` for caveats such as third-party ports, experimental targets, or documentation links that have moved. Read `data-sources.md` before making taxonomy changes.

## Code changes

Keep the app dependency-free. Preserve offline behavior, keyboard access, responsive layout, shareable filter URLs, generated detail pages, and the privacy disclosure for Cloudflare Web Analytics. New UI states must have an accessible name, a visible focus treatment, and a target size of at least 24 pixels in both dimensions. Any change to hidden elements, dialogs, pointer gestures, or live regions should include a regression test or a clearly documented manual check.

## Local checks

Because the page loads `data.json`, serve the project over HTTP when testing locally:

```sh
python3 -m http.server 8000 --directory dist
```

Before opening a pull request, run:

```sh
node tools/validate-data.mjs
node tools/generate-pages.mjs
node --test test/*.test.mjs
node --check dist/index.js
```

Please include the browser, device, URL, and checks performed in the pull request description. Do not commit credentials, analytics tokens, private data, or generated temporary audit files.
