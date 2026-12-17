/**
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Tests route handlers without a server or build output.
 */

import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

const pages = new Map([["default.html", "/"], ["profiles.html", "/Profiles"]]);
const assets = [
  ...pages.keys(), "js/appInit.js", "js/profiles.js",
  "components/login/login.js", "components/login/login.html", "components/login/login.css",
  "manifest.json", "third-party-notices.txt", "sw.min.js", "external/htmx.min.js",
  "styles/global.css", "external/open-props.min.css", "icons/mockup.svg",
  "icons/24x24.png", "icons/48x48.png", "icons/192x192.png", "icons/512x512.png",
  "icons/icon_24.png", "icons/icon_48.png", "icons/icon_192.png", "icons/icon_512.png",
];

for (const asset of assets) {
  mock.module(`../dist/${asset}`, () => ({ default: asset }));
}

const { routes } = await import("../src/routes.js");

describe.serial("routes", () => {
  const originalFile = Bun.file;
  const file = mock(() => "mock file contents");

  beforeEach(() => {
    Object.assign(Bun, { file });
  });

  afterEach(() => {
    Bun.file = originalFile;
    file.mockClear();
  });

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

  test("maps GET and HEAD to the corresponding file without exposing POST", () => {
    for (const asset of assets) {
      const path = pages.get(asset) ?? `/${asset}`;
      const route = Reflect.get(routes, path);
      expect(route.POST).toBeUndefined();
      for (const method of ["GET", "HEAD"]) {
        expect(route[method]().status).toBe(200);
        expect(file).toHaveBeenLastCalledWith(asset);
      }
    }
    expect(file).toHaveBeenCalledTimes(assets.length * 2);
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
    expect(file).not.toHaveBeenCalled();
  });

  test("the fallback returns a 404 without opening a file", () => {
    expect(routes["/*"]().status).toBe(404);
    expect(file).not.toHaveBeenCalled();
  });
});
