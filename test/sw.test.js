/**
 * @author Andrew Velez 2026
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Tests the service worker's Workbox precache configuration.
 */

import { afterEach, describe, expect, mock, test } from "bun:test";

const originalSelf = Object.getOwnPropertyDescriptor(globalThis, "self");
const precacheAndRoute = mock(() => {});

const registerRoute = mock((matches, strategy) => {});
const NetworkOnly = mock(function (options) { return { options }; });
const PrecacheFallbackPlugin = mock(function (options) { return { options }; });

mock.module("workbox-precaching", () => ({ precacheAndRoute, PrecacheFallbackPlugin }));
mock.module("workbox-routing", () => ({ registerRoute }));
mock.module("workbox-strategies", () => ({ NetworkOnly }));

/**
 * @description Restores the original global service-worker scope.
 * @returns {undefined}
 */
function restoreSelf() {
  if (originalSelf) {
    Object.defineProperty(globalThis, "self", originalSelf);
  } else {
    Reflect.deleteProperty(globalThis, "self");
  }
}

afterEach(() => {
  mock.clearAllMocks();
  restoreSelf();
});

describe("service worker", () => {
  test("passes the injected manifest to Workbox precaching", async () => {
    const manifest = [
      { revision: "app-revision", url: "js/appInit.js" },
      { revision: "profiles-revision", url: "profiles.html" },
      { revision: "login-revision", url: "/" },
    ];

    Object.assign(globalThis, { self: { __WB_MANIFEST: manifest } });

    await import(`../src/sw.js?test=${Date.now()}`);

    expect(precacheAndRoute).toHaveBeenCalledTimes(1);
    expect(precacheAndRoute).toHaveBeenCalledWith(manifest, {
      directoryIndex: "",
    });
    expect(registerRoute).toHaveBeenCalledTimes(1);
    expect(PrecacheFallbackPlugin).toHaveBeenCalledWith({ fallbackURL: "/" });
    const [matches, strategy] = registerRoute.mock.calls[0];
    expect(strategy.options.plugins).toHaveLength(1);
    expect(strategy.options.plugins[0].options.fallbackURL).toBe("/");
    const cases = [
      { path: "/", mode: "navigate", expected: true },
      { path: "/default", mode: "navigate", expected: true },
      { path: "/default.html", mode: "navigate", expected: true },
      { path: "/home.html", mode: "navigate", expected: false },
      { path: "/profiles.html", mode: "navigate", expected: false },
      { path: "/", mode: "cors", expected: false },
    ];
    for (const { path, mode, expected } of cases) {
      expect(matches({ request: { mode }, url: new URL(path, "https://example.test") })).toBe(expected);
    }
  });
});
