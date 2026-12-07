/**
 * @author Andrew Velez 2026
 * @license SPDX-License-Identifier: MIT
 * @desc Tests application bundling, cleanup, and acceptance orchestration.
 */

import { afterEach, describe, expect, test } from "bun:test";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectDirectory = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const fixtureDirectories = [];

function createFixture() {
  const fixtureDirectory = mkdtempSync(join(tmpdir(), "link-up-build-test-"));

  for (const path of ["build.js", "package.json", ".env.test", "src"]) {
    cpSync(join(projectDirectory, path), join(fixtureDirectory, path), {
      recursive: true,
    });
  }

  symlinkSync(
    join(projectDirectory, "node_modules"),
    join(fixtureDirectory, "node_modules"),
    "dir",
  );
  fixtureDirectories.push(fixtureDirectory);
  mkdirSync(join(fixtureDirectory, "test", "unit"), { recursive: true });
  writeFileSync(join(fixtureDirectory, "test", "unit", "regression.test.js"), `
import { expect, test } from "bun:test";

test("build does not run this failing test", () => {
  throw new Error("Build must not invoke unit tests implicitly.");
});
`);

  return fixtureDirectory;
}

async function runBuildScript(directory, ...arguments_) {
  const child = Bun.spawn([process.execPath, "build.js", ...arguments_], {
    cwd: directory,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);

  return { exitCode, stderr, stdout };
}

async function readServerUrl(stream, stderr) {
  const decoder = new TextDecoder();
  const reader = stream.getReader();
  let output = "";

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      throw new Error(`The development server exited before startup:\n${output}\n${await stderr}`);
    }

    output += decoder.decode(value, { stream: true });

    const match = output.match(/Link-up running at (http:\/\/\S+)/);
    if (match) {
      await reader.cancel();
      return match[1];
    }
  }
}

afterEach(() => {
  for (const directory of fixtureDirectories.splice(0)) {
    rmSync(directory, { force: true, recursive: true });
  }
});

describe("build", () => {
  test("rejects an unknown command", async () => {
    const result = await runBuildScript(createFixture(), "unknown");

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Usage: bun build.js <build|acceptance|clean>");
  });

  test("rejects importing the build script as a module", async () => {
    const fixtureDirectory = createFixture();
    const buildScriptUrl = pathToFileURL(
      join(fixtureDirectory, "build.js"),
    ).href;
    const child = Bun.spawn([
      process.execPath,
      "-e",
      `await import(${JSON.stringify(buildScriptUrl)})`,
    ], {
      cwd: fixtureDirectory,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stderr, exitCode] = await Promise.all([
      new Response(child.stderr).text(),
      child.exited,
    ]);

    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("build.js must be run directly, not imported.");
  });

  test("build creates the complete application without invoking unit tests", async () => {
    const fixtureDirectory = createFixture();
    const outputDirectory = join(fixtureDirectory, "dist");
    const staleOutputPath = join(outputDirectory, "stale.txt");

    mkdirSync(outputDirectory);
    writeFileSync(staleOutputPath, "stale output");

    const result = await runBuildScript(fixtureDirectory, "build");

    expect(result.exitCode).toBe(0);
    expect(existsSync(staleOutputPath)).toBe(false);

    for (const path of [
      "js/appInit.js",
      "default.html",
      "profiles.html",
      "manifest.json",
      "styles/global.css",
      "external/open-props.min.css",
      "external/htmx.min.js",
      "sw.min.js",
      "link-up",
    ]) {
      expect(existsSync(join(fixtureDirectory, "dist", path))).toBe(true);
    }

    const serviceWorker = readFileSync(
      join(fixtureDirectory, "dist", "sw.min.js"),
      "utf8",
    );

    expect(serviceWorker).toMatch(/"?url"?:"external\/open-props\.min\.css"/);
    expect(serviceWorker).not.toContain("self.__WB_MANIFEST");
    expect(serviceWorker).not.toContain("storage.googleapis.com");
    expect(serviceWorker).not.toContain("importScripts(");
    expect(serviceWorker).not.toContain('from"workbox-precaching"');
    expect(serviceWorker).not.toContain('from "workbox-precaching"');
    expect(serviceWorker).toMatch(
      /"?revision"?:"[a-f0-9]{32}","?url"?:"\/"/,
    );
    expect(serviceWorker).not.toContain("about.html");
    expect(existsSync(join(outputDirectory, "about.html"))).toBe(false);
    const manifest = JSON.parse(readFileSync(join(outputDirectory, "manifest.json"), "utf8"));
    expect(manifest.start_url).toBe("/");
    expect(manifest.shortcuts).toBeUndefined();
    expect(serviceWorker).not.toMatch(/"?url"?:"home\.html"/);
    expect(serviceWorker).toMatch(/"?revision"?:"[a-f0-9]{32}","?url"?:"profiles\.html"/);
    expect(serviceWorker).not.toMatch(/"?url"?:"default\.html"/);
    expect(serviceWorker).not.toMatch(/"?url"?:"sw(?:\.min)?\.js"/);
    expect(existsSync(join(outputDirectory, "Default.html"))).toBe(false);
    expect(existsSync(join(outputDirectory, "js/clerk.js"))).toBe(false);
    expect(existsSync(join(outputDirectory, "sw.js"))).toBe(false);
  });

  test("removes only HTML comments before precaching copied pages", async () => {
    const fixtureDirectory = createFixture();
    const sourceDirectory = join(fixtureDirectory, "src");
    const outputDirectory = join(fixtureDirectory, "dist");
    const expected = `<html>
  <body>
    <p>Hello</p>
    <script>const value = "<!-- literal -->";</script>
  </body>
</html>
`;
    const html = `<!-- Header
comment -->${expected.replace("<p>", "<!-- Inside body --><p>")}`;
    const pages = [
      ["profiles/profiles.html", "profiles.html"],
      ["components/nested/extra.html", "components/nested/extra.html"],
    ];

    mkdirSync(join(sourceDirectory, "components", "nested"), { recursive: true });
    for (const [source] of pages) {
      writeFileSync(join(sourceDirectory, source), html);
    }
    writeFileSync(join(sourceDirectory, "components", "keep.txt"), html);

    const result = await runBuildScript(fixtureDirectory, "build");

    expect(result.exitCode).toBe(0);
    for (const [source, output] of pages) {
      expect(readFileSync(join(outputDirectory, output), "utf8")).toBe(expected);
      expect(readFileSync(join(sourceDirectory, source), "utf8")).toBe(html);
    }
    expect(readFileSync(join(outputDirectory, "components", "keep.txt"), "utf8")).toBe(html);

    const revision = createHash("md5").update(expected).digest("hex");
    expect(readFileSync(join(outputDirectory, "sw.min.js"), "utf8")).toMatch(
      new RegExp(`"?revision"?:"${revision}","?url"?:"profiles\\.html"`),
    );
  });

  test("updates precache revisions when asset contents change", async () => {
    const fixtureDirectory = createFixture();
    const profilesPath = join(fixtureDirectory, "src", "profiles", "profiles.html");
    const workerPath = join(fixtureDirectory, "dist", "sw.min.js");

    for (const content of ["<p>Initial content</p>", "<p>Changed content</p>"]) {
      writeFileSync(profilesPath, content);

      const result = await runBuildScript(fixtureDirectory, "build");

      expect(result.exitCode).toBe(0);
      const revision = createHash("md5").update(content).digest("hex");
      expect(readFileSync(workerPath, "utf8")).toMatch(
        new RegExp(`"?revision"?:"${revision}","?url"?:"profiles\\.html"`),
      );
    }
  });

  test("fails when the service worker has no manifest placeholder", async () => {
    const fixtureDirectory = createFixture();
    const serviceWorkerPath = join(fixtureDirectory, "src", "sw.js");

    writeFileSync(serviceWorkerPath, "export {};\n");

    const result = await runBuildScript(fixtureDirectory, "build");

    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain("Unable to find a place to inject the manifest.");
    expect(existsSync(join(fixtureDirectory, "dist", "sw.min.js"))).toBe(false);
    expect(existsSync(join(fixtureDirectory, "dist", "link-up"))).toBe(false);
  });

  test("fails when the service worker cannot compile", async () => {
    const fixtureDirectory = createFixture();
    const serviceWorkerPath = join(fixtureDirectory, "src", "sw.js");

    writeFileSync(serviceWorkerPath, "self.__WB_MANIFEST;\nexport const =;\n");

    const result = await runBuildScript(fixtureDirectory, "build");

    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain('Expected identifier but found "="');
    expect(result.stderr).toContain("dist/sw.js");
    expect(existsSync(join(fixtureDirectory, "dist", "sw.min.js"))).toBe(false);
    expect(existsSync(join(fixtureDirectory, "dist", "link-up"))).toBe(false);
  });

  test("fails when the server bundle cannot compile", async () => {
    const fixtureDirectory = createFixture();
    const serverPath = join(fixtureDirectory, "src", "server.js");

    writeFileSync(serverPath, "export const =;\n");

    const result = await runBuildScript(fixtureDirectory, "build");

    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain('Expected identifier but found "="');
    expect(result.stderr).toContain("src/server.js");
    expect(existsSync(join(fixtureDirectory, "dist", "sw.min.js"))).toBe(true);
    expect(existsSync(join(fixtureDirectory, "dist", "sw.js"))).toBe(false);
    expect(existsSync(join(fixtureDirectory, "dist", "link-up"))).toBe(false);
  });

  test("clean removes build output and is safe to repeat", async () => {
    const fixtureDirectory = createFixture();
    const outputDirectory = join(fixtureDirectory, "dist");
    mkdirSync(outputDirectory);
    writeFileSync(join(outputDirectory, "stale.txt"), "stale output");

    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await runBuildScript(fixtureDirectory, "clean");
      expect(result.exitCode).toBe(0);
      expect(existsSync(outputDirectory)).toBe(false);
      expect(existsSync(join(fixtureDirectory, "src", "server.js"))).toBe(true);
    }
  });

  test("the unit script propagates a failing test", async () => {
    const fixtureDirectory = createFixture();
    const result = Bun.spawnSync([process.execPath, "run", "unit"], {
      cwd: fixtureDirectory,
      env: { ...process.env, NODE_ENV: undefined },
      stdout: "pipe",
      stderr: "pipe",
    });

    expect(result.exitCode).toBe(1);
    expect(new TextDecoder().decode(result.stderr)).toContain(
      "Build must not invoke unit tests implicitly.",
    );
  });

  test("the unit script sets the test environment even when NODE_ENV is inherited", () => {
    const fixtureDirectory = createFixture();
    writeFileSync(join(fixtureDirectory, "test", "unit", "regression.test.js"), `
import { expect, test } from "bun:test";

test("unit environment", () => {
  expect(process.env.NODE_ENV).toBe("test");
});
`);
    const result = Bun.spawnSync([process.execPath, "run", "unit"], {
      cwd: fixtureDirectory,
      env: { ...process.env, NODE_ENV: "prod" },
      stdout: "pipe",
      stderr: "pipe",
    });

    expect(result.exitCode).toBe(0);
    expect(new TextDecoder().decode(result.stderr)).toContain("unit environment");
  });

  test("acceptance builds first and propagates a failing Playwright test", async () => {
    const fixtureDirectory = createFixture();
    mkdirSync(join(fixtureDirectory, "acceptance"));
    writeFileSync(join(fixtureDirectory, "playwright.config.js"), `
export default { testDir: "./acceptance", testMatch: "**/*.acceptance.js" };
`);
    writeFileSync(join(fixtureDirectory, "acceptance", "failure.acceptance.js"), `
import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";

test("acceptance failure fixture", () => {
  expect(existsSync("dist/link-up")).toBe(true);
  throw new Error("Deliberate browser-runner failure.");
});
`);

    const result = await runBuildScript(fixtureDirectory, "acceptance");

    expect(result.exitCode).toBe(1);
    expect(existsSync(join(fixtureDirectory, "dist", "link-up"))).toBe(true);
    expect(result.stdout + result.stderr).toContain("Deliberate browser-runner failure.");
    expect(result.stdout + result.stderr).not.toContain(
      "Build must not invoke unit tests implicitly.",
    );
  }, 15_000);

  test("acceptance stops before Playwright if bundling fails", async () => {
    const fixtureDirectory = createFixture();
    writeFileSync(join(fixtureDirectory, "src", "sw.js"), "export {};\n");
    writeFileSync(join(fixtureDirectory, "playwright.config.js"),
      'throw new Error("Playwright must not start after a build failure.");\n');

    const result = await runBuildScript(fixtureDirectory, "acceptance");

    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain("Unable to find a place to inject the manifest.");
    expect(result.stdout + result.stderr).not.toContain(
      "Playwright must not start after a build failure.",
    );
  });

  test("build works from another working directory", async () => {
    const fixtureDirectory = createFixture();
    const child = Bun.spawn([
      process.execPath,
      join(fixtureDirectory, "build.js"),
      "build",
    ], {
      cwd: tmpdir(),
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);

    expect(exitCode).toBe(0);
    expect(stdout + stderr).not.toContain("Build must not invoke unit tests implicitly.");
    expect(existsSync(join(fixtureDirectory, "dist", "link-up"))).toBe(true);
  }, 15_000);

  test("the executable serves normal HTTP paths and rejects unsupported methods", async () => {
    const fixtureDirectory = createFixture();
    const buildResult = await runBuildScript(fixtureDirectory, "build");
    expect(buildResult.exitCode).toBe(0);

    const child = Bun.spawn([join(fixtureDirectory, "dist", "link-up")], {
      cwd: fixtureDirectory,
      stdout: "pipe",
      stderr: "pipe",
    });
    const stderr = new Response(child.stderr).text();

    try {
      const serverUrl = await readServerUrl(child.stdout, stderr);
      const pageResponse = await fetch(serverUrl);
      const headResponse = await fetch(
        new URL("styles/global.css", serverUrl),
        { method: "HEAD" },
      );
      const postResponse = await fetch(serverUrl, { method: "POST" });
      const missingResponse = await fetch(new URL("missing", serverUrl));
      const serviceWorkerResponse = await fetch(new URL("sw.min.js", serverUrl));

      expect(serviceWorkerResponse.status).toBe(200);
      expect(await serviceWorkerResponse.text()).toBe(
        readFileSync(join(fixtureDirectory, "dist", "sw.min.js"), "utf8"),
      );

      expect(pageResponse.status).toBe(200);
      expect(pageResponse.headers.get("Content-Type")).toContain("text/html");
      expect(await pageResponse.text()).toBe(
        readFileSync(join(fixtureDirectory, "dist", "default.html"), "utf8"),
      );
      expect(headResponse.status).toBe(200);
      expect(postResponse.status).toBe(404);
      expect(missingResponse.status).toBe(404);

      for (const [path, filename] of [
        ["/", "default.html"],
        ["/default", "default.html"],
        ["/default.html", "default.html"],
        ["/profiles", "profiles.html"],
        ["/profiles.html", "profiles.html"],
      ]) {
        const response = await fetch(new URL(path, serverUrl));

        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toContain("text/html");
        expect(await response.text()).toBe(
          readFileSync(join(fixtureDirectory, "dist", filename), "utf8"),
        );
        const html = readFileSync(join(fixtureDirectory, "dist", filename), "utf8");
        for (const [, resource] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
          expect((await fetch(new URL(resource, serverUrl))).status).toBe(200);
        }
        const head = await fetch(new URL(path, serverUrl), { method: "HEAD" });
        expect(head.status).toBe(200);
        expect(await head.text()).toBe("");
      }

      for (const path of ["/About", "/about", "/about.html", "/search", "/search.html", "/Default.html", "/js/clerk.js", "/auth/config"]) {
        expect((await fetch(new URL(path, serverUrl))).status).toBe(404);
      }
    } finally {
      child.kill();
      await child.exited;
      await stderr;
    }
  }, 15_000);

});
