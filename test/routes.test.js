/**
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Tests route handlers without a server or build output.
 */

import { describe, expect, mock, spyOn, test } from "bun:test";

const assets = {
  "/": "default.html",
  "/Profiles": "profiles.html",
  "/js/appInit.js": "appInit.js",
  "/js/profiles.js": "profiles.js",
  "/components/login/login.css": "login.css",
  "/manifest.json": "manifest.json",
  "/third-party-notices.txt": "THIRD-PARTY-NOTICES.txt",
  "/sw.min.js": "sw.min.mjs",
  "/styles/global.css": "global.css",
  "/external/open-props.min.css": "open-props.min.css",
  "/icons/mockup.svg": "images/mockup.svg",
  "/icons/24x24.png": "images/24x24.png",
  "/icons/48x48.png": "images/48x48.png",
  "/icons/192x192.png": "images/192x192.png",
  "/icons/512x512.png": "images/512x512.png",
  "/icons/icon_24.png": "images/icon_24.png",
  "/icons/icon_48.png": "images/icon_48.png",
  "/icons/icon_192.png": "images/icon_192.png",
  "/icons/icon_512.png": "images/icon_512.png",
};

async function loadRoutes() {
  const originalFiles = Bun.embeddedFiles;
  const files = Object.values(assets).map(name => new File([name], name));
  try {
    Object.assign(Bun, { embeddedFiles: files });
    return await import("../src/routes.js");
  } finally {
    Object.assign(Bun, { embeddedFiles: originalFiles });
  }
}

const { routes } = await loadRoutes();

describe.serial("routes", () => {
  test("starts the server with the application routes on a local port", async () => {
    const originalServe = Bun.serve;
    const log = spyOn(console, "log").mockReturnValue(undefined);
    Object.assign(Bun, { serve: mock(() => ({ url: "http://127.0.0.1:1234/" })) });
    try {
      await import("../src/server.js");
      expect(Bun.serve).toHaveBeenCalledWith({ hostname: "127.0.0.1", port: 0, routes });
      expect(log).toHaveBeenCalledWith("Link-up running at http://127.0.0.1:1234/");
    } finally {
      Bun.serve = originalServe;
      log.mockRestore();
    }
  });

  test("maps GET and HEAD to the corresponding file without exposing POST", async () => {
    for (const [path, asset] of Object.entries(assets)) {
      const route = Reflect.get(routes, path);
      expect(route.POST).toBeUndefined();
      for (const method of ["GET", "HEAD"]) {
        const response = route[method]();
        expect(response.status).toBe(200);
        expect(await response.text()).toBe(asset);
      }
    }
  });

  test("redirects page aliases to their canonical paths", () => {
    for (const [path, location] of [
      ["/default", "/"],
      ["/default.html", "/"],
      ["/index", "/"],
      ["/index.html", "/"],
      ["/profiles", "/Profiles"],
      ["/profiles.html", "/Profiles"],
    ]) {
      const response = Reflect.get(routes, path).GET();
      expect(response.status).toBe(302);
      expect(response.headers.get("Location")).toBe(location);
    }
  });

  test("the fallback returns a 404", () => {
    expect(routes["/*"]().status).toBe(404);
  });
});
