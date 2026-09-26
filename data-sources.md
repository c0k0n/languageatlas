# Data sources and review policy

Every entry is reviewed against the language's official project site, official documentation, standards organization, or official vendor documentation. Search snippets, unsourced comparison articles, and casual community lists are never the sole basis for a classification.

- `url` — the primary source shown to users.
- `sources` — the URLs actually consulted for the entry.
- `reviewed` — the ISO date of the last review.
- `notes` — implementation caveats, removed platform claims, moved links: anything that would otherwise make a label misleading.

## The one question behind every platform label

```mermaid
flowchart TD
    Q[Does the core distribution ship it?] -->|Documented implementation, SDK, or first-class target| Y[Label it]
    Q -->|Emscripten, ClojureScript, Fable, GHCJS, SwiftWasm, community port| N[Do not label it]
    Y --> S[Cite the official source in `sources`]
    N --> R[Record the reason in `notes`]
    S --> D[Bump `reviewed`]
    R --> D
```

Field rules:

| Field | Rule |
|---|---|
| Kind | Family or artifact type: language, assembly language, shell language, query language, portable bytecode. |
| Paradigm | A paradigm the language is commonly used for or officially presented as — not every construct it can emulate. |
| Typing | Static, dynamic, or gradual: *when* checking happens. |
| Typing strength | Strong or weak: a practical coercion label, and inherently less formal than static/dynamic. |
| Execution | Compiled covers a compiler, bytecode, or transpilation workflow. Interpreted covers an interpreter or VM path. Both may apply. |
| Platform | A documented implementation, SDK, or first-class target. Third-party ports and experimental targets do not qualify. |
| Runtime | The main execution ecosystem: standalone executable, language-specific runtime, WebAssembly, JavaScript, .NET, JVM, or BEAM. |

## What the 2026-08-23 review changed

The decisions themselves live in [`tools/review.mjs`](tools/review.mjs) — the source replacements, the withdrawn platform labels, and the caveat notes. `tools/update-data.mjs` applies them to the dataset without overwriting anything you set by hand, and the regression suite fails if the record and the dataset ever disagree.

![Platform labels removed in the August 2026 review, with caveat-note counts](docs/img/review-impact.svg)

Twenty-four languages lost a browser or mobile label because the claim depended on a separate toolchain — Emscripten, ClojureScript, Fable, GHCJS, RubyMotion, SwiftWasm, gomobile, community Android toolchains — rather than the core implementation. TypeScript moved to "compiles to JavaScript, runs in a JavaScript runtime". WebAssembly gained its own runtime category. The broken 8th repository URL became the official manual, and MIPS now points at the current organization site with an explicit caveat that it is not an ISA reference.

Nothing was deleted quietly: each decision is preserved as a `notes` entry and surfaced on that language's detail page.

## Before you change the data

Bring an official source link, the implementation or version where it matters, and one sentence on why the classification is broad enough for a general field guide. Then run the checks in [`CONTRIBUTING.md`](CONTRIBUTING.md).
