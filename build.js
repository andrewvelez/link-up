#!/usr/bin/env bun
/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Builds Link-up with Bun.
 */

import { readFileSync, rmSync, writeFileSync } from "node:fs";

const executableFile = "./bin/link-up";

const assets = {
  "components/login/login.css": "./src/components/login/login.css",
  "js/appInit.js": "./src/appInit.js",
  "js/profiles.js": "./src/profiles/profiles.js",
  "styles/global.css": "./src/global.css",
  "manifest.json": "./src/manifest.json",
  "external/open-props.min.css": Bun.resolveSync("open-props/style", import.meta.dir),
  "third-party-notices.txt": "./THIRD-PARTY-NOTICES.txt",
};

/**
 * Bundles the service worker with revisions for each public URL.
 *
 * @param {{defaultPage: string, profilesPage: string}} clientPages
 */
async function bundleClientJs(clientPages) {
  const manifest = [
    { revision: Bun.CryptoHasher.hash("md5", clientPages.defaultPage, "hex"), url: "/" },
    { revision: Bun.CryptoHasher.hash("md5", clientPages.profilesPage, "hex"), url: "/Profiles" },
  ];
  for (const [url, path] of Object.entries(assets)) {
    manifest.push({ revision: Bun.CryptoHasher.hash("md5", readFileSync(path), "hex"), url });
  }
  for (const icon of new Bun.Glob("**/*.{svg,png}").scanSync("./src/images")) {
    const content = readFileSync(`./src/images/${icon}`);
    manifest.push({ revision: Bun.CryptoHasher.hash("md5", content, "hex"), url: `icons/${icon}` });
  }

  const result = await Bun.build({
    entrypoints: ["./src/sw.js"],
    banner: `self.__WB_MANIFEST = ${JSON.stringify(manifest)};`,
    target: "browser",
    minify: true,
  });

  if (!result.success) {
    throw new Error(result.logs.join("\n") || "Service-worker build failed.");
  }
  return result.outputs[0];
}

/**
 * Embeds static files directly and includes the generated pages and worker.
 * @param {{defaultPage: string, profilesPage: string}} clientPages
 * @param {Blob} worker The bundled service worker.
 */
async function bundleServerExecutable(clientPages, worker) {
  // Use the file loader for the worker while Bun compiles server-side .js.
  const files = {
    "default.html": clientPages.defaultPage,
    "profiles.html": clientPages.profilesPage,
    "sw.min.mjs": worker,
  };
  const result = await Bun.build({
    entrypoints: ["./src/server.js", ...Object.keys(files)],
    files,
    loader: { ".html": "file", ".mjs": "file" },
    naming: { entry: "[name]-[hash].[ext]", asset: "[name].[ext]" },
    compile: {
      outfile: executableFile,
      assets: [...Object.values(assets), "./src/images"],
    },
  });

  if (!result.success) {
    throw new Error(result.logs.join("\n") || "Build failed.");
  }
}

/** Composes the login page and removes HTML comments from both pages. */
function transformClientPages() {
  let defaultPage = readFileSync("./src/home/default.html", "utf8");
  const profilesPage = readFileSync("./src/profiles/profiles.html", "utf8");
  const loginComponent = readFileSync("./src/components/login/login.html", "utf8");

  defaultPage = new HTMLRewriter().on("link-up-login", {
    element(element) {
      element.setInnerContent(loginComponent, { html: true });
    },
  }).transform(defaultPage);

  return {
    defaultPage: stripHtmlComments(defaultPage),
    profilesPage: stripHtmlComments(profilesPage),
  };
}

/**
 * Removes HTML comments while preserving markup and script contents.
 * @param {string} html The HTML to transform.
 * @returns {string} The HTML with comments removed.
 */
function stripHtmlComments(html) {
  return new HTMLRewriter().onDocument({
    comments(comment) {
      comment.remove();
    },
  }).transform(html);
}

function updateBuildVersion() {
  const packageJson = JSON.parse(readFileSync("./package.json", "utf8"));
  const [version] = packageJson.version.split("+");
  const date = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).replaceAll("-", "");

  packageJson.version = `${version}+${date}`;
  writeFileSync("./package.json", `${JSON.stringify(packageJson, null, 2)}\n`);
}

/**
 * Clears and sets up directories for the build.
 */
export function clean() {
  rmSync(executableFile, { force: true });
  console.log("Clean completed successfully.");
}

async function buildBundles() {
  const clientPages = transformClientPages();
  const worker = await bundleClientJs(clientPages);
  await bundleServerExecutable(clientPages, worker);
  updateBuildVersion();

  console.log("Build completed successfully.");
}

/**
 * Bundles client/server js and builds full stack executable
 *
 * @calls {@link clean}
 */
export async function build() {
  clean();
  await buildBundles();
}

async function runTests() {
  const { exitCode } = await Bun.$`bun test ./test`.nothrow();

  if (exitCode !== 0) {
    process.exit(exitCode);
  }

  console.log("Test completed successfully.");
}

/**
 * Runs tests.
 *
 * @calls {@link clean}
 * @calls {@link buildBundles}
 */
export async function test() {
  clean();
  await buildBundles();
  await runTests();
}

/**
 * Using a clean build and bypassing tests, the full-stack executable file is run.
 *
 * @calls {@link clean}
 * @calls {@link buildBundles}
 *
 */
export async function start() {
  clean();
  await buildBundles();

  console.log("Launching the full stack executable file.");
  await Bun.$`${executableFile}`;
  console.log("Dev server terminated.");
}

async function runAcceptanceTests() {
  const { exitCode } = await Bun.$`bun check -p jsconfig.json && cucumber-js`.nothrow();

  if (exitCode !== 0) {
    process.exit(exitCode);
  }

  console.log("Acceptance tests completed successfully.");
}

/**
 * Pre-deployment step where all unit tests and acceptance tests are run.
 *
 * @calls {@link clean}
 * @calls {@link buildBundles}
 * @calls {@link runTests}
 */
export async function acceptance() {
  clean();
  await buildBundles();
  await runTests();
  await runAcceptanceTests();
}

/**
 * Deploys the application to a production server, not implemented yet.
 *
 * @calls {@link clean}
 * @calls {@link buildBundles}
 * @calls {@link runTests}
 * @calls {@link runAcceptanceTests}
 */
export async function deploy() {
  clean();
  await buildBundles();
  await runTests();
  await runAcceptanceTests();
  throw new Error("deploy script command not implemented yet");
}

async function main() {
  process.chdir(import.meta.dir);

  const buildCommands = [clean, build, test, start, acceptance, deploy];
  const argvCommand = process.argv[2];
  const cmdFunc = buildCommands.find(cmdFunc => cmdFunc.name === argvCommand);

  if (cmdFunc) {
    await cmdFunc();
  } else {
    throw new Error(`Usage: bun build.js <${buildCommands.map(cmd => cmd.name).join("|")}>`);
  }
}

// Keep the CLI from running when tests import the build functions.
if (import.meta.main) {
  await main();
}

