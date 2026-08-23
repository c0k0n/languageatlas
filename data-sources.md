# Data sources and review policy

Language Atlas is a curated field guide, not a language-ranking system. Each entry is reviewed against the language’s official project site, official documentation, standards organization, or official vendor documentation. Search snippets, unsourced comparison articles, and casual community lists are not accepted as the sole basis for a classification.

The `url` field is the primary source link shown to users. The `sources` array records the source URLs consulted for the entry. `reviewed` is an ISO date for the last review. `notes` records implementation-specific caveats, removed platform claims, moved documentation links, or other context that would otherwise make a label misleading.

## Classification rules

| Field | Rule |
|---|---|
| Kind | The language family or artifact type: language, assembly language, shell language, query language, or portable bytecode. |
| Paradigm | A paradigm for which the language is commonly used or officially presented, not every construct the language can technically emulate. |
| Typing | Static, dynamic, or gradual describes when type checking is performed. |
| Typing strength | Strong or weak is a practical coercion/conversion label and remains inherently less formal than static/dynamic typing. |
| Execution | Compiled means an established compiler, bytecode, or transpilation workflow exists. Interpreted means an established interpreter or VM execution path exists. Both may apply. |
| Platform | A documented implementation, SDK, or first-class target exists for that platform. Third-party ports, experimental targets, and one-off transpilers do not automatically qualify. |
| Runtime | The main execution ecosystem is identified, including standalone executables, language-specific runtimes, WebAssembly, JavaScript, .NET, JVM, and BEAM. |

## Review notes for the August 2026 update

The August 2026 review replaced the broken 8th repository URL with the official 8th manual, moved several links to current first-party documentation, added the current official MIPS organization site with an explicit caveat, and removed platform labels that depended on separate or third-party toolchains rather than the core implementation. WebAssembly now uses its own runtime category instead of the misleading language-specific-runtime label. TypeScript is represented as compiling to JavaScript and running in a JavaScript runtime.

The review also removed broad browser/mobile claims for C, C++, Clojure, D, F#, Fortran, Go, Haskell, Java, Lean, Lua, Nim, Prolog, Python, Racket, ReasonML, Roc, Ruby, Scala, Scheme, Swift, TypeScript, V, and Zig where those claims were dependent on Emscripten, ClojureScript, Fable, GHCJS, separate ports, RubyMotion, community Android toolchains, SwiftWasm, or other implementation-specific routes. The detail pages preserve these decisions as notes rather than presenting them as universal facts.

A future data change should include an official source link, the relevant implementation or version where applicable, and a short explanation of why the classification is universal enough for the atlas. Run `node tools/validate-data.mjs` and `node --test test/*.test.mjs` before opening a pull request.
