const CACHE_VERSION = 'v-ffb25944d50d4601';
const CACHE_NAME = `language-atlas-${CACHE_VERSION}`;
const CACHE_PREFIX = 'language-atlas-';
const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/index.css",
  "/index.js",
  "/core.js",
  "/data.json",
  "/manifest.json",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable.png",
  "/404.html",
  "/languages/8th/",
  "/languages/abap/",
  "/languages/arm64-assembly/",
  "/languages/arturo/",
  "/languages/awk/",
  "/languages/ballerina/",
  "/languages/bash/",
  "/languages/batch-script/",
  "/languages/c/",
  "/languages/c-sharp/",
  "/languages/c-plus-plus/",
  "/languages/cairo/",
  "/languages/cfml/",
  "/languages/clojure/",
  "/languages/cobol/",
  "/languages/coffeescript/",
  "/languages/common-lisp/",
  "/languages/crystal/",
  "/languages/d/",
  "/languages/dart/",
  "/languages/delphi-pascal/",
  "/languages/elixir/",
  "/languages/elm/",
  "/languages/emacs-lisp/",
  "/languages/erlang/",
  "/languages/euphoria/",
  "/languages/f-sharp/",
  "/languages/factor/",
  "/languages/fortran/",
  "/languages/free-pascal/",
  "/languages/futhark/",
  "/languages/gleam/",
  "/languages/go/",
  "/languages/groovy/",
  "/languages/haskell/",
  "/languages/idris/",
  "/languages/java/",
  "/languages/javascript/",
  "/languages/jq/",
  "/languages/julia/",
  "/languages/kotlin/",
  "/languages/lean/",
  "/languages/lisp-flavoured-erlang/",
  "/languages/lua/",
  "/languages/mips-assembly/",
  "/languages/moonscript/",
  "/languages/nim/",
  "/languages/objective-c/",
  "/languages/ocaml/",
  "/languages/odin/",
  "/languages/perl/",
  "/languages/pharo/",
  "/languages/php/",
  "/languages/powershell/",
  "/languages/prolog/",
  "/languages/purescript/",
  "/languages/pyret/",
  "/languages/python/",
  "/languages/r/",
  "/languages/racket/",
  "/languages/raku/",
  "/languages/reasonml/",
  "/languages/red/",
  "/languages/roc/",
  "/languages/ruby/",
  "/languages/rust/",
  "/languages/scala/",
  "/languages/scheme/",
  "/languages/sqlite/",
  "/languages/standard-ml/",
  "/languages/swift/",
  "/languages/tcl/",
  "/languages/typescript/",
  "/languages/uiua/",
  "/languages/unison/",
  "/languages/v/",
  "/languages/vim-script/",
  "/languages/visual-basic/",
  "/languages/webassembly/",
  "/languages/wren/",
  "/languages/x86-64-assembly/",
  "/languages/yamlscript/",
  "/languages/zig/"
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache each asset on its own. addAll() is all-or-nothing, so a single
    // transient 404 across ~96 requests would leave the site with no offline
    // support at all; here a failure only costs that one page.
    const results = await Promise.allSettled(PRECACHE_ASSETS.map((asset) => cache.add(asset)));
    const failed = PRECACHE_ASSETS.filter((asset, index) => results[index].status === 'rejected');
    if (failed.length) console.warn('[sw] not precached:', failed);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(request);
    const network = fetch(request).then(async (response) => {
      if (response.ok) {
        // Awaited and handed to waitUntil, so the write survives worker shutdown.
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    }).catch(() => null);
    if (cached) {
      // Stale-while-revalidate: answer now, refresh for next time.
      event.waitUntil(network);
      return cached;
    }
    const response = await network;
    if (response) return response;
    if (request.mode === 'navigate') {
      const shell = await caches.match('/');
      if (shell) return shell;
    }
    // Never hand respondWith() undefined: that throws and surfaces as a
    // network error instead of an honest offline response.
    return new Response('Offline', {status: 503, statusText: 'Offline', headers: {'Content-Type': 'text/plain; charset=utf-8'}});
  })());
});
