const CACHE_VERSION = 'v-ab738bbfdaa4a450';
const CACHE_NAME = `language-atlas-${CACHE_VERSION}`;
const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/index.css",
  "/index.js",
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
  "/languages/semaprax/",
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
