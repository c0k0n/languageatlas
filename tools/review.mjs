/**
 * The 2026-08-23 review record.
 *
 * This is history, not behaviour: the decisions that review made, kept in one
 * place so the two things that need them read the same facts. `update-data.mjs`
 * applies them to the dataset; `generate-doc-charts.mjs` charts them. Neither
 * should have to reach into the other's source text to find out what happened.
 *
 * `removedPlatforms` lists labels the review took away, with the reason recorded
 * per language in the dataset's own `notes`.
 */

export const REVIEW_DATE = '2026-08-23';

/** Official sources that replaced an earlier or broken address. */
export const sourceReplacements = {
  '8th': 'https://8th-dev.com/manual.html',
  'ARM64 Assembly': 'https://support.arm.com/architectures/a-profile-architecture',
  'C': 'https://www.open-std.org/jtc1/sc22/wg14/',
  'CFML': 'https://helpx.adobe.com/coldfusion/developing-applications.html',
  'COBOL': 'https://www.ibm.com/products/cobol-compiler-zos',
  'MIPS Assembly': 'https://mips.com/products/',
  'Tcl': 'https://www.tcl-lang.org/about/language.html'
};

/**
 * Platform labels withdrawn because the claim depended on a separate toolchain
 * rather than the language's own core distribution.
 */
export const removedPlatforms = {
  'C': ['Web Browser'],
  'C++': ['Web Browser'],
  'Clojure': ['Android', 'Web Browser'],
  'D': ['Web Browser'],
  'F#': ['Web Browser'],
  'Fortran': ['Web Browser'],
  'Go': ['iOS', 'Android', 'Web Browser'],
  'Haskell': ['Web Browser'],
  'Java': ['iOS', 'Web Browser'],
  'Lean': ['Web Browser'],
  'Lua': ['iOS', 'Android', 'Web Browser'],
  'Nim': ['iOS', 'Android', 'Web Browser'],
  'Prolog': ['Web Browser'],
  'Python': ['iOS', 'Android', 'Web Browser'],
  'Racket': ['Web Browser'],
  'ReasonML': ['Web Browser'],
  'Roc': ['Web Browser'],
  'Ruby': ['iOS', 'Android'],
  'Scala': ['Android'],
  'Scheme': ['Web Browser'],
  'Swift': ['Web Browser'],
  'TypeScript': ['iOS', 'Android'],
  'V': ['iOS', 'Android', 'Web Browser'],
  'Zig': ['iOS', 'Android', 'Web Browser']
};

/** Caveat text the review attached to an entry, shown on its detail page. */
export const reviewNotes = {
  '8th': 'Official manual used as the source. The entry reflects the 8th implementation and its documented platform support, not every third-party port.',
  'ARM64 Assembly': 'Platform tags describe Arm A-profile targets and established toolchains; individual binaries still depend on the operating system and device.',
  'C': 'Browser support was removed from the default classification because it normally depends on Emscripten or a WebAssembly toolchain rather than the core C implementation.',
  'C++': 'Browser support was removed from the default classification because it normally depends on Emscripten or a WebAssembly toolchain rather than the core C++ implementation.',
  'Clojure': 'Android and browser support were removed from the default classification because those routes typically use ClojureDart, ClojureScript, or other distinct toolchains rather than the core Clojure/JVM implementation.',
  'D': 'Browser support was removed from the default classification because it normally depends on a separate WebAssembly or JavaScript backend rather than the core D toolchain.',
  'Elixir': 'Elixir is classified as dynamically typed; its BEAM ecosystem provides runtime checks and protocols but does not make Elixir a statically or gradually typed language.',
  'F#': 'Browser support was removed from the default classification because it commonly depends on Fable or another compiler/toolchain rather than the core .NET implementation.',
  'Go': 'Mobile and browser support was removed from the default classification because it commonly depends on gomobile, GopherJS, or WebAssembly-specific toolchains rather than the core Go distribution.',
  'Fortran': 'Browser support was removed from the default classification because it normally depends on a separate compiler-to-WebAssembly or JavaScript route rather than the core Fortran toolchain.',
  'Haskell': 'Browser support was removed from the default classification because GHCJS and similar browser toolchains are not the core Haskell implementation.',
  'Java': 'iOS and browser support was removed from the default classification because current Java SE does not provide those as ordinary first-class runtime targets; Android remains an established Java ecosystem.',
  'Lean': 'Browser support was removed from the default classification because current Lean 4 browser support is not treated as a universal first-class target here.',
  'Lua': 'Mobile and browser support was removed from the default classification because it usually depends on embedding or third-party Lua virtual machines compiled to JavaScript or WebAssembly.',
  'MIPS Assembly': 'The old architecture-documentation URL is no longer live. This links to the current official MIPS organization site and deliberately does not claim that it is an ISA reference manual.',
  'Nim': 'Mobile and browser targets were removed from the default classification because they depend on target-specific toolchains rather than a universal first-class runtime claim.',
  'Prolog': 'Browser support was removed from the default classification because browser execution usually depends on a separate JavaScript/WebAssembly port or a server-side Pengines deployment rather than the core SWI-Prolog runtime.',
  'Python': 'Mobile and browser support was removed from the default classification because it normally depends on third-party ports, embedded interpreters, or browser-specific runtimes rather than the standard CPython distribution.',
  'Racket': 'Browser support was removed from the default classification because it normally depends on RacketScript or another separate browser toolchain rather than the core Racket distribution.',
  'ReasonML': 'Browser support was removed from the default classification because Reason is a syntax/toolchain family commonly targeting JavaScript through separate OCaml tooling, not a universal core-runtime target.',
  'Roc': 'Browser support was removed from the default classification because a browser target is not treated as a universal first-class target in the reviewed Roc implementation.',
  'Ruby': 'RubyMotion-based mobile support was removed from the default classification because RubyMotion is a third-party commercial toolchain, not mainline Ruby.',
  'Scala': 'Android support was removed from the default classification because the route depends on community/toolchain support rather than the core Scala distribution.',
  'Scheme': 'Browser support was removed from the default classification because it varies by Scheme implementation and usually depends on a separate JavaScript or WebAssembly port.',
  'Swift': 'Browser support was removed from the default classification because SwiftWasm is a separate toolchain and not the core Swift platform target.',
  'TypeScript': 'TypeScript is classified as compiling to JavaScript and running in JavaScript runtimes; mobile platform tags were removed because the mobile host/runtime is not TypeScript itself.',
  'V': 'Mobile and browser targets were removed from the default classification to avoid presenting experimental or toolchain-dependent targets as universal platform support.',
  'Zig': 'Mobile and browser targets were removed from the default classification because they generally depend on target-specific toolchains or WebAssembly workflows rather than the core Zig target set.',
  'WebAssembly': 'WebAssembly is a portable bytecode format executed by WebAssembly runtimes; it is not classified as using a language-specific runtime.'
};

/** How many languages lost a label, and how often each platform was withdrawn. */
export function removalSummary() {
  const counts = new Map();
  for (const values of Object.values(removedPlatforms)) {
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return {
    languages: Object.keys(removedPlatforms).length,
    counts: [...counts.entries()].sort((a, b) => b[1] - a[1])
  };
}
