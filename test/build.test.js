/**
 * @author Andrew Velez 2026
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @desc Tests application bundling and cleanup.
 */

import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import * as fs from "node:fs";
import {
  build,
  bundleClientJs,
  bundleServerExecutable,
  clean,
  clientPages,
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
  const pages = { home: "home", profiles: "profiles" };
  const compile = mock(originalBuild);
  const worker = Object.assign(new Blob(["bundled worker"]), Object.freeze({
    path: "sw.js", loader: "js", hash: null, kind: "entry-point", sourcemap: null,
  }));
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
    spyOn(fs, "readFileSync").mockReturnValue(JSON.stringify({ version: "1.0.0" }));
    spyOn(Bun.Glob.prototype, "scanSync").mockImplementation(function* () {
      yield "icon.png";
    });
    Bun.build = compile.mockResolvedValue({ success: true, logs: [], outputs: [worker] });
  });

  afterEach(() => {
    Bun.build = originalBuild;
    Object.assign(globalThis, { HTMLRewriter: originalRewriter });
    compile.mockClear();
    transform.mockClear();
    removeComment.mockClear();
    mock.restore();
  });

  test("assembles both pages in memory and removes HTML comments", async () => {
    const home = await Bun.file("./src/home/default.html").text();
    const login = await Bun.file("./src/components/login/login.html").text();
    const profiles = await Bun.file("./src/profiles/profiles.html").text();
    spyOn(fs, "readFileSync").mockReturnValueOnce(home).mockReturnValueOnce(login).mockReturnValueOnce(profiles);

    const processed = clientPages();

    expect(processed.home).toContain(login);
    expect(processed.home).not.toContain("SPDX-License-Identifier");
    expect(processed.profiles).toBe(stripHtmlComments(profiles));
    expect(fs.mkdirSync).not.toHaveBeenCalled();
    expect(fs.cpSync).not.toHaveBeenCalled();
    expect(fs.writeFileSync).not.toHaveBeenCalled();
  });

  test("precaches the processed pages and static files by content revision", async () => {
    spyOn(fs, "readFileSync").mockReturnValue(Buffer.from([1, 2]));
    const output = await bundleClientJs({ home: "test", profiles: "profiles" });

    expect(output).toBe(worker);
    const [options] = compile.mock.calls[0];
    expect(options.entrypoints).toEqual(["./src/sw.js"]);
    expect(options.outdir).toBeUndefined();
    expect(options.target).toBe("browser");
    expect(options.minify).toBe(true);
    const manifest = JSON.parse(options.banner?.replace(/^self\.__WB_MANIFEST = |;$/g, "") ?? "");
    expect(manifest).toContainEqual({ revision: "098f6bcd4621d373cade4e832627b4f6", url: "/" });
    expect(manifest).toContainEqual({ revision: expect.any(String), url: "profiles.html" });
    for (const url of [
      "js/appInit.js", "js/profiles.js", "components/login/login.css", "styles/global.css",
      "manifest.json", "external/open-props.min.css", "third-party-notices.txt", "icons/icon.png",
    ]) {
      expect(manifest).toContainEqual({ revision: "0cb988d042a7f28dd5fe2b55b3f5ac7a", url });
    }
  });

  test("reports service-worker compilation errors", async () => {
    compile.mockResolvedValue(buildFailure("Service-worker syntax error"));

    await expect(bundleClientJs(pages)).rejects.toThrow("Service-worker syntax error");

    expect(fs.rmSync).not.toHaveBeenCalled();
  });

  test("reports a service-worker compilation failure when no logs are available", async () => {
    compile.mockResolvedValue(buildFailure());

    await expect(bundleClientJs(pages)).rejects.toThrow("Service-worker build failed.");
  });

  test("embeds static sources directly and supplies only generated files in memory", async () => {
    await bundleServerExecutable(pages, worker);

    const [options] = compile.mock.calls[0];
    expect(options.entrypoints).toEqual(["./src/server.js", "default.html", "profiles.html", "sw.min.mjs"]);
    expect(options.files).toEqual({ "default.html": pages.home, "profiles.html": pages.profiles, "sw.min.mjs": worker });
    expect(options.loader).toEqual({ ".html": "file", ".mjs": "file" });
    expect(options.compile).toEqual({
      outfile: "./bin/link-up",
      assets: [
        "./src/components/login/login.css", "./src/appInit.js", "./src/profiles/profiles.js",
        "./src/global.css", "./src/manifest.json", Bun.resolveSync("open-props/style", import.meta.dir),
        "./THIRD-PARTY-NOTICES.txt", "./src/images",
      ],
    });
  });

  test("reports server compilation errors", async () => {
    compile.mockResolvedValue(buildFailure("Server syntax error"));

    await expect(bundleServerExecutable(pages, worker)).rejects.toThrow("Server syntax error");
  });

  test("reports a server compilation failure when no logs are available", async () => {
    compile.mockResolvedValue(buildFailure());

    await expect(bundleServerExecutable(pages, worker)).rejects.toThrow("Build failed.");
  });

  test("embeds the bundled worker and only writes the version outside the executable", async () => {
    await build();

    expect(fs.cpSync).not.toHaveBeenCalled();
    expect(fs.writeFileSync).toHaveBeenCalledTimes(1);
    expect(fs.writeFileSync).toHaveBeenCalledWith("./package.json", expect.stringContaining("1.0.0+"));
    expect(compile.mock.calls.map(([options]) => options.entrypoints)).toEqual([
      ["./src/sw.js"],
      ["./src/server.js", "default.html", "profiles.html", "sw.min.mjs"],
    ]);
    const [client, server] = compile.mock.calls;
    expect(client[0].banner).not.toContain("sw.min.js");
    expect(server[0].files?.["sw.min.mjs"]).toBe(worker);
  });

  test("stops the build if service-worker compilation fails", async () => {
    compile.mockResolvedValue(buildFailure("Service-worker syntax error"));

    await expect(build()).rejects.toThrow("Service-worker syntax error");

    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile.mock.calls[0][0].entrypoints).toEqual(["./src/sw.js"]);
    expect(fs.writeFileSync).not.toHaveBeenCalledWith("./package.json", expect.anything());
  });

  test("clean removes only the executable and tolerates a missing file", () => {
    clean();

    expect(fs.rmSync).toHaveBeenCalledTimes(1);
    expect(fs.rmSync).toHaveBeenCalledWith("./bin/link-up", { force: true });
  });

  test("build removes stale output before compilation", async () => {
    const cleanup = spyOn(fs, "rmSync");

    await build();

    expect(cleanup.mock.calls[0][0]).toBe("./bin/link-up");
    expect(cleanup.mock.invocationCallOrder[0]).toBeLessThan(compile.mock.invocationCallOrder[0]);
  });

  test("registers a comment removal handler and returns the transformed page", () => {
    Object.assign(globalThis, { HTMLRewriter: MockRewriter });
    expect(stripHtmlComments("original page")).toBe("rewritten page");
    expect(removeComment).toHaveBeenCalledTimes(1);
    expect(transform).toHaveBeenCalledWith("original page");
  });
});
