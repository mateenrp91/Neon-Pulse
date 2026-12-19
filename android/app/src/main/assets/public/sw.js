/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-2cde83c0'], (function (workbox) { 'use strict';

  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "ca92cd026634a1adfdbc608c7e8b659b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4299713b22766f8cb9fe6bf49d2dc6de"
  }, {
    "url": "pwa-192x192.png",
    "revision": "b0a0612ab0099af746c0bd3cb51a1324"
  }, {
    "url": "index.html",
    "revision": "465eff1020461869e4996c3d24a18bb0"
  }, {
    "url": "favicon.png",
    "revision": "afddbbd36830ede6be15e109bd79d6ee"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "7fb77d9a61085ea5b868121778b98810"
  }, {
    "url": "fonts/vazirmatn-latin-800-normal.woff2",
    "revision": "7cd09db949fc60cae0ec3726b99c6e89"
  }, {
    "url": "fonts/vazirmatn-latin-700-normal.woff2",
    "revision": "3e39c91b17cdfa3711b66684a381c480"
  }, {
    "url": "fonts/vazirmatn-latin-600-normal.woff2",
    "revision": "6d8a455c14ab0a8a5e0697643e44a7b5"
  }, {
    "url": "fonts/vazirmatn-latin-500-normal.woff2",
    "revision": "145eca13ab3c90df8b73d29efe103725"
  }, {
    "url": "fonts/vazirmatn-latin-400-normal.woff2",
    "revision": "274c040275195d24363203776baf343a"
  }, {
    "url": "fonts/vazirmatn-arabic-800-normal.woff2",
    "revision": "a21cf35d2db37574644049299a4d7a95"
  }, {
    "url": "fonts/vazirmatn-arabic-700-normal.woff2",
    "revision": "51265c214faf5b841ab1c9439f635b8c"
  }, {
    "url": "fonts/vazirmatn-arabic-600-normal.woff2",
    "revision": "6da23f69b4f7a4097d9ac816e4c8a062"
  }, {
    "url": "fonts/vazirmatn-arabic-500-normal.woff2",
    "revision": "b58020ccff5cc0b9522345b94f627e56"
  }, {
    "url": "fonts/vazirmatn-arabic-400-normal.woff2",
    "revision": "49c0cc0180089bc1a1ebd67abcb39e61"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-C99rKUAl.js",
    "revision": null
  }, {
    "url": "assets/web-C7I5CoNl.js",
    "revision": null
  }, {
    "url": "assets/web-B5wIi07r.js",
    "revision": null
  }, {
    "url": "assets/neon_pulse_splash_1796394300057-C-bJvwag.jpg",
    "revision": null
  }, {
    "url": "assets/neon_pulse_icon_1796394299681-CcyL19ga.jpg",
    "revision": null
  }, {
    "url": "assets/neon_arcade_void_1794585594641-Cj_vV_Gc.jpg",
    "revision": null
  }, {
    "url": "assets/mode_sudden_death_arena_1795459467337-B8MxZfbW.jpg",
    "revision": null
  }, {
    "url": "assets/mode_shadow_memory_1794515687537-DBgJ-cq0.jpg",
    "revision": null
  }, {
    "url": "assets/mode_rule_switch_1794515688927-CcfoEV4J.jpg",
    "revision": null
  }, {
    "url": "assets/mode_number_rush_1794515687357-hNKqXz2c.jpg",
    "revision": null
  }, {
    "url": "assets/mode_color_pulse_1794515687926-a1AYmJJs.jpg",
    "revision": null
  }, {
    "url": "assets/index-Ksa_inGW.js",
    "revision": null
  }, {
    "url": "assets/index-CXxF7IDQ.css",
    "revision": null
  }, {
    "url": "assets/hero_avatar_viper_1795459466653-C0ZAjIxF.jpg",
    "revision": null
  }, {
    "url": "assets/hero_avatar_valkyrie_1795459466327-Dfp71a-B.jpg",
    "revision": null
  }, {
    "url": "assets/hero_avatar_shinobi_1795459464653-BoXTY6on.jpg",
    "revision": null
  }, {
    "url": "assets/hero_avatar_mecha_1795459464420-JgAc9gAI.jpg",
    "revision": null
  }, {
    "url": "assets/hero_avatar_kitsune_1795459464949-APbYHxMp.jpg",
    "revision": null
  }, {
    "url": "assets/hero_avatar_ace_1795459465334-Cgr93DVw.jpg",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "7fb77d9a61085ea5b868121778b98810"
  }, {
    "url": "favicon.png",
    "revision": "afddbbd36830ede6be15e109bd79d6ee"
  }, {
    "url": "pwa-192x192.png",
    "revision": "b0a0612ab0099af746c0bd3cb51a1324"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4299713b22766f8cb9fe6bf49d2dc6de"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "ca92cd026634a1adfdbc608c7e8b659b"
  }, {
    "url": "manifest.webmanifest",
    "revision": "503c6ca5f50b0ea21ddf88b00349b359"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//]
  }));
  workbox.registerRoute(({
    url
  }) => url.pathname.startsWith("/api/"), new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(({
    url
  }) => url.hostname.includes("firebaseapp.com") || url.hostname.includes("googleapis.com") || url.hostname.includes("identitytoolkit.googleapis.com") || url.hostname.includes("securetoken.googleapis.com"), new workbox.NetworkOnly(), 'GET');

}));
