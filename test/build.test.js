/**
 * @author Andrew Velez 2026
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @desc Tests application bundling and cleanup.
 */

import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import {
  build,
  bundleClientJs,
  bundleServerExecutable,
  clean,
  copyBuildFiles,
  injectPrecacheManifest,
  removeComments,
  stripHtmlComments,
} from "../build.js";

const fixtures = fileURLToPath(new URL("./fixtures/build/", import.meta.url));

function buildFailure(message = "") {
  if (!message) return { success: false, outputs: [], logs: [] };
  const error = Object.freeze({
    name: "BuildMessage",
    level: "error",
    position: null,
    message,
    toString: () => message,
  });
  return { success: false, outputs: [], logs: [error] };
}

/** @returns {Array<{url: string, revision: string}>} */
function readPrecacheManifest() {
  return JSON.parse(readFileSync("dist/sw.js", "utf8"));
}

describe.serial("build", () => {
  const originalBuild = Bun.build;
  const compile = mock(originalBuild);

  beforeEach(() => {
    clean();
    Bun.build = compile.mockResolvedValue({ success: true, logs: [], outputs: [] });
  });

  afterEach(() => {
    Bun.build = originalBuild;
    compile.mockClear();
    clean();
  });

  test("rejects an unknown command", () => {
    const result = Bun.spawnSync([process.execPath, "build.js", "unknown"], {
      stdout: "pipe",
      stderr: "pipe",
    });

    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain("Usage: bun build.js <clean|build|test|start|acceptance|deploy>");
  });

  test("copies application files and dependencies into dist", () => {
    copyBuildFiles();

    for (const [source, output] of [
      ["THIRD-PARTY-NOTICES.txt", "dist/third-party-notices.txt"],
      ["src/home/default.html", "dist/default.html"],
      ["src/profiles/profiles.html", "dist/profiles.html"],
      ["src/components/login/login.js", "dist/components/login/login.js"],
      ["src/components/login/login.html", "dist/components/login/login.html"],
      ["src/components/login/login.css", "dist/components/login/login.css"],
      ["src/appInit.js", "dist/js/appInit.js"],
      ["src/profiles/profiles.js", "dist/js/profiles.js"],
      ["src/global.css", "dist/styles/global.css"],
      ["src/images/icon_192.png", "dist/icons/icon_192.png"],
      ["src/manifest.json", "dist/manifest.json"],
      ["src/sw.js", "dist/sw.js"],
      ["node_modules/htmx.org/dist/htmx.min.js", "dist/external/htmx.min.js"],
      ["node_modules/open-props/open-props.min.css", "dist/external/open-props.min.css"],
    ]) {
      expect(readFileSync(output)).toEqual(readFileSync(source));
    }
  });

  test("removes comments from copied pages without changing the source pages", () => {
    copyBuildFiles();
    const defaultPage = readFileSync("src/home/default.html", "utf8");
    const profilesPage = readFileSync("src/profiles/profiles.html", "utf8");
    expect(defaultPage).toContain("<!--");
    expect(profilesPage).toContain("<!--");

    removeComments();

    expect(readFileSync("dist/default.html", "utf8")).not.toContain("<!--");
    expect(readFileSync("dist/profiles.html", "utf8")).not.toContain("<!--");
    expect(readFileSync("src/home/default.html", "utf8")).toBe(defaultPage);
    expect(readFileSync("src/profiles/profiles.html", "utf8")).toBe(profilesPage);
  });

  test("bundles the staged service worker and removes the intermediate file", async () => {
    copyBuildFiles();

    await bundleClientJs();

    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile).toHaveBeenCalledWith({
      entrypoints: ["./dist/sw.js"],
      outdir: "./dist",
      naming: { entry: "sw.min.js" },
      target: "browser",
      minify: true,
    });
    expect(existsSync("dist/sw.js")).toBe(false);
  });

  test("reports service-worker compilation errors and keeps the intermediate file", async () => {
    copyBuildFiles();
    compile.mockResolvedValue(buildFailure("Service-worker syntax error"));

    await expect(bundleClientJs()).rejects.toThrow("Service-worker syntax error");

    expect(existsSync("dist/sw.js")).toBe(true);
  });

  test("reports a service-worker compilation failure when no logs are available", async () => {
    copyBuildFiles();
    compile.mockResolvedValue(buildFailure());

    await expect(bundleClientJs()).rejects.toThrow("Service-worker build failed.");
  });

  test("compiles the server entry point into the application executable", async () => {
    await bundleServerExecutable();

    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile).toHaveBeenCalledWith({
      entrypoints: ["./src/server.js"],
      compile: { outfile: "./dist/link-up" },
      naming: {
        asset: "[name].[ext]",
        entry: "[name].[ext]",
      },
    });
  });

  test("reports server compilation errors", async () => {
    compile.mockResolvedValue(buildFailure("Server syntax error"));

    await expect(bundleServerExecutable()).rejects.toThrow("Server syntax error");
  });

  test("reports a server compilation failure when no logs are available", async () => {
    compile.mockResolvedValue(buildFailure());

    await expect(bundleServerExecutable()).rejects.toThrow("Build failed.");
  });

  test("build stages the application and compiles the service worker before the server", async () => {
    await build();

    expect(existsSync("dist/default.html")).toBe(true);
    expect(existsSync("dist/profiles.html")).toBe(true);
    expect(compile.mock.calls.map(([options]) => options.entrypoints)).toEqual([
      ["./dist/sw.js"],
      ["./src/server.js"],
    ]);
  });

  test("stops the build if service-worker compilation fails", async () => {
    compile.mockResolvedValue(buildFailure("Service-worker syntax error"));

    await expect(build()).rejects.toThrow("Service-worker syntax error");

    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile.mock.calls[0][0].entrypoints).toEqual(["./dist/sw.js"]);
  });

  test("clean removes build output and is safe to repeat", () => {
    copyBuildFiles();
    expect(existsSync("dist")).toBe(true);

    clean();

    expect(existsSync("dist")).toBe(false);
    expect(existsSync("src/server.js")).toBe(true);
    expect(() => clean()).not.toThrow();
  });

  test("build removes stale output before copying application files", async () => {
    mkdirSync("dist");
    writeFileSync("dist/stale.txt", "stale output");

    await build();

    expect(existsSync("dist/stale.txt")).toBe(false);
    expect(existsSync("dist/default.html")).toBe(true);
  });

  test("strips HTML comments while preserving other markup and script literals", () => {
    const html = readFileSync(`${fixtures}/comments.html`, "utf8");
    const expected = readFileSync(`${fixtures}/comments.expected.html`, "utf8");

    expect(stripHtmlComments(html)).toBe(expected);
  });

  test("removes comments from nested HTML files and leaves other files unchanged", () => {
    copyBuildFiles();
    mkdirSync("dist/components/nested", { recursive: true });
    cpSync(`${fixtures}/comments.html`, "dist/components/nested/example.html");
    cpSync(`${fixtures}/comments.html`, "dist/components/nested/keep.txt");

    removeComments();

    expect(readFileSync("dist/components/nested/example.html", "utf8")).toBe(
      readFileSync(`${fixtures}/comments.expected.html`, "utf8"),
    );
    expect(readFileSync("dist/components/nested/keep.txt", "utf8")).toBe(
      readFileSync(`${fixtures}/comments.html`, "utf8"),
    );
  });

  test("injects the expected precache URLs and content revisions", async () => {
    copyBuildFiles();
    removeComments();

    await injectPrecacheManifest({ swSrc: `${fixtures}/manifest.js` });

    const manifest = readPrecacheManifest();
    for (const [path, url] of [
      ["dist/third-party-notices.txt", "third-party-notices.txt"],
      ["dist/default.html", "/"],
      ["dist/profiles.html", "profiles.html"],
      ["dist/components/login/login.html", "components/login/login.html"],
      ["dist/js/appInit.js", "js/appInit.js"],
      ["dist/external/open-props.min.css", "external/open-props.min.css"],
    ]) {
      const revision = createHash("md5").update(readFileSync(path)).digest("hex");
      expect(manifest).toContainEqual({ url, revision });
    }
    const urls = manifest.map(({ url }) => url);
    for (const excluded of ["default.html", "home.html", "about.html", "sw.js", "sw.min.js"]) {
      expect(urls).not.toContain(excluded);
    }
  });

  test("updates precache revisions when asset contents change", async () => {
    copyBuildFiles();
    await injectPrecacheManifest({ swSrc: `${fixtures}/manifest.js` });
    const before = readPrecacheManifest();
    const updated = JSON.stringify({ name: "Updated application" });
    writeFileSync("dist/manifest.json", updated);

    await injectPrecacheManifest({ swSrc: `${fixtures}/manifest.js` });

    const after = readPrecacheManifest();
    const revision = createHash("md5").update(updated).digest("hex");
    expect(after).toContainEqual({ url: "manifest.json", revision });
    const previous = before.find(({ url }) => url === "manifest.json");
    if (!previous) throw new Error("Missing manifest.json in the original precache.");
    expect(previous.revision).not.toBe(revision);
  });

  test("fails when the service worker has no manifest placeholder", async () => {
    copyBuildFiles();

    await expect(injectPrecacheManifest({
      swSrc: `${fixtures}/no-manifest.js`,
      swDest: "dist/invalid-sw.js",
    })).rejects.toThrow("Unable to find a place to inject the manifest.");

    expect(existsSync("dist/invalid-sw.js")).toBe(false);
  });
});

describe.serial("build integration", () => {
  afterEach(() => {
    clean();
  });

  test("build works from another working directory", () => {
    const result = Bun.spawnSync([process.execPath, resolve("build.js"), "build"], {
      cwd: tmpdir(),
      stdout: "pipe",
      stderr: "pipe",
    });

    expect(result.exitCode, result.stderr.toString()).toBe(0);
    expect(existsSync("dist/sw.min.js")).toBe(true);
    expect(existsSync("dist/link-up")).toBe(true);
  }, 15_000);

  test("the executable serves normal HTTP paths and rejects unsupported methods", async () => {
    await build();
    const server = Bun.spawn([resolve("dist/link-up")], {
      stdout: "pipe",
      stderr: "inherit",
    });
    const lines = createInterface({ input: Readable.from(server.stdout) });

    try {
      const [line] = await once(lines, "line", { signal: AbortSignal.timeout(5_000) });
      expect(line).toStartWith("Link-up running at http://");
      const url = line.slice("Link-up running at ".length);

      for (const [path, file] of [["/", "dist/default.html"], ["/Profiles", "dist/profiles.html"]]) {
        const response = await fetch(new URL(path, url));
        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toContain("text/html");
        expect(await response.text()).toBe(readFileSync(file, "utf8"));

        const head = await fetch(new URL(path, url), { method: "HEAD" });
        expect(head.status).toBe(200);
        expect(await head.text()).toBe("");
      }

      for (const path of ["styles/global.css", "sw.min.js", "components/login/login.html", "external/htmx.min.js", "third-party-notices.txt"]) {
        const response = await fetch(new URL(path, url));
        expect(response.status).toBe(200);
        expect(await response.text()).toBe(readFileSync(`dist/${path}`, "utf8"));
      }

      for (const [path, location] of [
        ["/default", "/"],
        ["/default.html", "/"],
        ["/index", "/"],
        ["/index.html", "/"],
        ["/profiles", "/Profiles"],
        ["/profiles.html", "/Profiles"],
      ]) {
        const response = await fetch(new URL(path, url), { redirect: "manual" });
        expect(response.status).toBe(302);
        expect(response.headers.get("Location")).toBe(location);
      }

      expect((await fetch(new URL("/missing", url))).status).toBe(404);
      expect((await fetch(url, { method: "POST" })).status).toBe(404);
    } finally {
      server.kill();
      lines.close();
      await server.exited;
    }
  }, 15_000);
});
