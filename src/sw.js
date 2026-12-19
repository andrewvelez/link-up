/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Precaches the PWA and serves each asset cache-first by revisioned URL.
 */

import { PrecacheFallbackPlugin, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { NetworkOnly } from "workbox-strategies";

// Keep Workbox's injection point on the service worker scope.
/** @type {WorkerGlobalScope} */
const worker = globalThis.self;
const self = /** @type {ServiceWorkerGlobalScope} */ (worker);

registerRoute(
  ({ request, url }) => request.mode === "navigate" && ["/", "/default", "/default.html"].includes(url.pathname),
  new NetworkOnly({
    plugins: [new PrecacheFallbackPlugin({ fallbackURL: "/" })],
  }),
);

precacheAndRoute(self.__WB_MANIFEST, { directoryIndex: "" });
