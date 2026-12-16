#!/usr/bin/env bun
/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Builds Link-up with Bun.
 */

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { injectManifest } from "workbox-build";

/**
 * @description Injects the precache manifest into the service worker.
 * @returns {Promise} Resolves with the manifest injection result.
 */
async function injectPrecacheManifest({
    globDirectory = "./dist",
    swSrc = "./src/sw.js",
    swDest = "./dist/sw.js",
  } = {}) {
  const result = await injectManifest({
    globDirectory,
    globPatterns: ["**/*.{html,js,json,css,svg,png}", "third-party-notices.txt"],
    modifyURLPrefix: { "default.html": "/" },
    swSrc,
    swDest,
  });

  if (result.warnings.length > 0) {
    console.warn("Warnings encountered while injecting the manifest:", result.warnings.join("\n"));
  }

  return result;
}

/**
 * @description Injects the precache manifest and bundles the client service worker.
 * @returns {Promise} Resolves after the client bundle succeeds.
 * @throws {Error} If manifest injection or client bundling fails.
 */
async function bundleClientJs() {
  await injectPrecacheManifest();

  /** @type {Object} Bun compilation result containing success and logs properties. */
  const result = await Bun.build({
    entrypoints: ["./dist/sw.js"],
    outdir: "./dist",
    naming: { entry: "sw.min.js" },
    target: "browser",
    minify: true,
  });

  if (!result.success) {
    throw new Error(result.logs.join("\n") || "Service-worker build failed.");
  }

  rmSync("./dist/sw.js", { force: true });

}

/**
 * @description Compiles the server entry point into an executable.
 * @returns {Promise} Resolves after compilation succeeds.
 * @throws {Error} If Bun cannot compile the server executable.
 */
async function bundleServerExecutable() {

  /** @type {Object} Bun compilation result containing success and logs properties. */
  const result = await Bun.build({
    entrypoints: ["./src/server.js"],
    compile: { outfile: "./dist/link-up" },
    naming: {
      asset: "[name].[ext]",
      entry: "[name].[ext]",
    },
  });

  if (!result.success) {
    throw new Error(result.logs.join("\n") || "Build failed.");
  }

}

function writeThirdPartyNotices() {
  const packages = [
    "htmx.org", "open-props", "workbox-core", "workbox-precaching",
    "workbox-routing", "workbox-strategies",
  ];
  const notices = new Map();
  for (const name of packages) {
    const directory = `./node_modules/${name}`;
    const { version, license } = JSON.parse(readFileSync(`${directory}/package.json`, "utf8"));
    const text = readFileSync(`${directory}/LICENSE`, "utf8").trim();
    const identifier = license === "BSD-0-Clause" ? "0BSD" : license;
    if (!notices.has(text)) notices.set(text, []);
    notices.get(text).push(`${name} ${version} (${identifier})`);
  }

  const sections = ["Third-Party Software Notices"];
  for (const [text, names] of notices) {
    sections.push(names.join("\n"), text);
  }
  writeFileSync("THIRD-PARTY-NOTICES.txt", `${sections.join("\n\n")}\n`);
  cpSync("THIRD-PARTY-NOTICES.txt", "./dist/third-party-notices.txt");
}

/**
 * @description Copies directories for the build.
 */
function copyBuildFiles() {
  mkdirSync("./dist/js", { recursive: true });
  mkdirSync("./dist/styles", { recursive: true });
  cpSync("./src/home/default.html", "./dist/default.html");
  cpSync("./src/profiles/profiles.html", "./dist/profiles.html");
  cpSync("./src/components", "./dist/components", { recursive: true });
  cpSync("./src/appInit.js", "./dist/js/appInit.js");
  cpSync("./src/profiles/profiles.js", "./dist/js/profiles.js");
  cpSync("./src/global.css", "./dist/styles/global.css");
  cpSync("./src/images", "./dist/icons", { recursive: true });
  cpSync("./src/manifest.json", "./dist/manifest.json");
  cpSync("./src/sw.js", "./dist/sw.js");

  mkdirSync("./dist/external", { recursive: true });
  cpSync("./node_modules/htmx.org/dist/htmx.min.js", "./dist/external/htmx.min.js");
  cpSync("./node_modules/open-props/open-props.min.css", "./dist/external/open-props.min.css");
  writeThirdPartyNotices();
}

/**
 * @description Removes HTML comments from a string.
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

/**
 * @description Removes HTML comments from copied build pages.
 */
function removeComments() {
  for (const file of new Bun.Glob("**/*.html").scanSync("./dist")) {
    const path = `./dist/${file}`;
    const html = readFileSync(path, "utf8");
    writeFileSync(path, stripHtmlComments(html));
  }
}

/**
 * @description Updates package.json with the build date and incremented build number.
 */
function updateBuildVersion() {
  const packageJson = JSON.parse(readFileSync("./package.json", "utf8"));
  const [version, metadata] = packageJson.version.split("+");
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
 * @description Removes generated build output.
 * @returns {void}
 */
function clean() {
  rmSync("./dist", { recursive: true, force: true });

  console.log("Clean completed successfully.");
}

/**
 * @description After clean, then builds the Link-Up app.
 * @returns {Promise} Resolves after the build script command is complete.
 * @throws {Error} If any part of the build fails.
 */
async function build() {
  clean();
  copyBuildFiles();
  removeComments();
  await bundleClientJs();
  await bundleServerExecutable();
  updateBuildVersion();

  console.log("Build completed successfully.");
}

/**
 * @description After build, then runs tests for the Link-Up app.
 * @returns {Promise} Resolves after the test script command is complete.
 * @throws {Error} If any part of the build fails.
 */
async function test() {
  await build();
  const { exitCode } = await Bun.$`bun test ./test`.nothrow();

  if (exitCode !== 0) {
    process.exit(exitCode);
  }

  console.log("Test completed successfully.");
}

/**
 * @description After test, then runs acceptance tests for the Link-Up app.
 * @returns {Promise} Resolves after the acceptance script command is complete.
 * @throws {Error} If any part of the build fails.
 */
async function acceptance() {
  await test();
  const { exitCode } = await Bun.$`cucumber-js`.nothrow();

  if (exitCode !== 0) {
    process.exit(exitCode);
  }

  console.log("Acceptance completed successfully.");
}

/**
 * @description After acceptance, then deploys the Link-Up app.
 * @returns {Promise} Resolves after the deploy script command is complete.
 * @throws {Error} If any part of the build fails.
 */
async function deploy() {
  await acceptance();
  throw new Error("deploy script command not implemented yet");

  console.log("Deploy completed successfully.");
}

/**
 * @description entrypoint to module
 */
async function main() {
  process.chdir(import.meta.dir);

  const buildCommands = [clean, build, test, acceptance, deploy];
  const argvCommand = process.argv[2];
  const cmdFunc = buildCommands.find(cmdFunc => cmdFunc.name === argvCommand);

  if (cmdFunc) {
    await cmdFunc();
  } else {
    throw new Error(`Usage: bun build.js <${buildCommands.map(cmd => cmd.name).join("|")}>`);
  }
}

/**
 * @description DO NOT REMOVE
 */
if (import.meta.main) {
  await main();
}

export { build, bundleClientJs, bundleServerExecutable, clean, copyBuildFiles, injectPrecacheManifest, removeComments, stripHtmlComments };
