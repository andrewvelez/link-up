/**
 * @author Andrew Velez 2026
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @desc Tests application bundling and cleanup.
 */

import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import * as fs from "node:fs";
import * as workbox from "workbox-build";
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

describe.serial("build", () => {
  const originalBuild = Bun.build;
  const compile = mock(originalBuild);
  const originalRewriter = HTMLRewriter;
  const transform = mock(() => "rewritten page");
  const removeComment = mock(() => {});

  class MockRewriter {
    /** @param {{comments: Function}} handlers */
    onDocument({ comments }) {
      comments({ remove: removeComment });
      return { transform };
    }
  }

  beforeEach(() => {
    spyOn(fs, "mkdirSync").mockReturnValue(undefined);
    spyOn(fs, "cpSync").mockReturnValue(undefined);
    spyOn(fs, "rmSync").mockReturnValue(undefined);
    spyOn(fs, "writeFileSync").mockReturnValue(undefined);
    spyOn(fs, "readFileSync").mockReturnValue(JSON.stringify({ version: "1.0.0", license: "MIT" }));
    spyOn(Bun.Glob.prototype, "scanSync").mockImplementation(function* () {
      yield "components/nested/example.html";
    });
    spyOn(workbox, "injectManifest").mockResolvedValue({
      count: 0, size: 0, warnings: [], filePaths: [],
    });
    Bun.build = compile.mockResolvedValue({ success: true, logs: [], outputs: [] });
  });

  afterEach(() => {
    Bun.build = originalBuild;
    Object.assign(globalThis, { HTMLRewriter: originalRewriter });
    compile.mockClear();
    transform.mockClear();
    removeComment.mockClear();
    mock.restore();
  });

  test("stages client files and generates third-party notices", async () => {
    const home = await Bun.file("./src/home/default.html").text();
    const login = await Bun.file("./src/components/login/login.html").text();
    spyOn(fs, "readFileSync").mockReturnValueOnce(home).mockReturnValueOnce(login);

    copyBuildFiles();

    expect(fs.writeFileSync).toHaveBeenCalledWith("./dist/default.html", expect.stringContaining(login));

    for (const directory of ["js", "styles", "external"]) {
      expect(fs.mkdirSync).toHaveBeenCalledWith(`./dist/${directory}`, { recursive: true });
    }
    for (const [source, output] of [
      ["./src/components/login/login.css", "./dist/components/login/login.css"],
      ["./src/profiles/profiles.html", "./dist/profiles.html"],
      ["./src/appInit.js", "./dist/js/appInit.js"],
      ["./src/profiles/profiles.js", "./dist/js/profiles.js"],
      ["./src/global.css", "./dist/styles/global.css"],
      ["./src/manifest.json", "./dist/manifest.json"],
      ["./src/sw.js", "./dist/sw.js"],
      [Bun.resolveSync("open-props/style", import.meta.dir), "./dist/external/open-props.min.css"],
      ["THIRD-PARTY-NOTICES.txt", "./dist/third-party-notices.txt"],
    ]) {
      expect(fs.cpSync).toHaveBeenCalledWith(source, output);
    }
    expect(fs.cpSync).toHaveBeenCalledWith("./src/images", "./dist/icons", { recursive: true });
    expect(fs.writeFileSync).toHaveBeenCalledWith(
      "THIRD-PARTY-NOTICES.txt",
      expect.stringContaining("open-props 1.0.0 (MIT)"),
    );
  });

  test("bundles the staged service worker and removes the intermediate file", async () => {
    await bundleClientJs();

    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile).toHaveBeenCalledWith({
      entrypoints: ["./dist/sw.js"],
      outdir: "./dist",
      naming: { entry: "sw.min.js" },
      target: "browser",
      minify: true,
    });
    expect(fs.rmSync).toHaveBeenCalledWith("./dist/sw.js", { force: true });
  });

  test("reports service-worker compilation errors and keeps the intermediate file", async () => {
    compile.mockResolvedValue(buildFailure("Service-worker syntax error"));

    await expect(bundleClientJs()).rejects.toThrow("Service-worker syntax error");

    expect(fs.rmSync).not.toHaveBeenCalled();
  });

  test("reports a service-worker compilation failure when no logs are available", async () => {
    compile.mockResolvedValue(buildFailure());

    await expect(bundleClientJs()).rejects.toThrow("Service-worker build failed.");
  });

  test("compiles the server entry point into the application executable", async () => {
    await bundleServerExecutable();

    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile).toHaveBeenCalledWith({
      entrypoints: ["./src/server.js"],
      compile: { outfile: "./dist/link-up", assets: ["./dist"] },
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

    expect(fs.cpSync).toHaveBeenCalled();
    expect(fs.writeFileSync).toHaveBeenCalledWith("./package.json", expect.stringContaining("1.0.0+"));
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
    expect(fs.writeFileSync).not.toHaveBeenCalledWith("./package.json", expect.anything());
  });

  test("clean only requests recursive, idempotent removal of dist", () => {
    clean();

    expect(fs.rmSync).toHaveBeenCalledTimes(1);
    expect(fs.rmSync).toHaveBeenCalledWith("./dist", { recursive: true, force: true });
  });

  test("build removes stale output before copying application files", async () => {
    const cleanup = spyOn(fs, "rmSync");
    const copy = spyOn(fs, "cpSync");

    await build();

    expect(cleanup.mock.calls[0][0]).toBe("./dist");
    expect(cleanup.mock.invocationCallOrder[0]).toBeLessThan(copy.mock.invocationCallOrder[0]);
  });

  test("registers a comment removal handler and returns the transformed page", () => {
    Object.assign(globalThis, { HTMLRewriter: MockRewriter });
    expect(stripHtmlComments("original page")).toBe("rewritten page");
    expect(removeComment).toHaveBeenCalledTimes(1);
    expect(transform).toHaveBeenCalledWith("original page");
  });

  test("only rewrites the HTML files returned by the scan", () => {
    Object.assign(globalThis, { HTMLRewriter: MockRewriter });
    spyOn(fs, "readFileSync").mockReturnValue("original page");
    removeComments();

    expect(Bun.Glob.prototype.scanSync).toHaveBeenCalledWith("./dist");
    expect(fs.readFileSync).toHaveBeenCalledWith("./dist/components/nested/example.html", "utf8");
    expect(transform).toHaveBeenCalledWith("original page");
    expect(fs.writeFileSync).toHaveBeenCalledTimes(1);
    expect(fs.writeFileSync).toHaveBeenCalledWith("./dist/components/nested/example.html", "rewritten page");
  });

  test("configures Workbox to precache the staged files and map the default page to /", async () => {
    await injectPrecacheManifest();

    expect(workbox.injectManifest).toHaveBeenCalledWith({
      globDirectory: "./dist",
      globPatterns: ["**/*.{html,js,json,css,svg,png}", "third-party-notices.txt"],
      modifyURLPrefix: { "default.html": "/" },
      swSrc: "./src/sw.js",
      swDest: "./dist/sw.js",
    });
  });

  test("passes custom paths to Workbox and reports its warnings", async () => {
    const warn = spyOn(console, "warn").mockReturnValue(undefined);
    const options = { globDirectory: "assets", swSrc: "input.js", swDest: "output.js" };
    const result = { count: 0, size: 0, warnings: ["empty", "missing"], filePaths: [] };
    spyOn(workbox, "injectManifest").mockResolvedValue(result);

    expect(await injectPrecacheManifest(options)).toBe(result);
    expect(workbox.injectManifest).toHaveBeenCalledWith(expect.objectContaining(options));
    expect(warn).toHaveBeenCalledWith("Warnings encountered while injecting the manifest:", "empty\nmissing");
  });

  test("stops before compilation if manifest injection fails", async () => {
    const error = new Error("Unable to find a place to inject the manifest.");
    spyOn(workbox, "injectManifest").mockRejectedValue(error);

    await expect(bundleClientJs()).rejects.toThrow(error);
    expect(compile).not.toHaveBeenCalled();
    expect(fs.rmSync).not.toHaveBeenCalled();
  });
});
