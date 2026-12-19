#!/usr/bin/env bun
/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Builds Link-up with Bun.
 */

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { injectManifest } from "workbox-build";

/**
 * Injects the precache manifest and returns Workbox's build result.
 * @param {Object} [options]
 * @param {string} [options.globDirectory="./dist"] Directory to precache.
 * @param {string} [options.swSrc="./src/sw.js"] Service worker template.
 * @param {string} [options.swDest="./dist/sw.js"] Injected service worker.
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
 * Writes dist/sw.min.js and removes the intermediate service worker on success.
 * @throws {Error} If manifest injection or client bundling fails.
 */
async function bundleClientJs() {
  await injectPrecacheManifest();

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
 * Compiles the server and staged assets into dist/link-up.
 * @throws {Error} If Bun cannot compile the server executable.
 */
async function bundleServerExecutable() {
  const result = await Bun.build({
    entrypoints: ["./src/server.js"],
    compile: { outfile: "./dist/link-up", assets: ["./dist"] },
  });

  if (!result.success) {
    throw new Error(result.logs.join("\n") || "Build failed.");
  }

}

function writeThirdPartyNotices() {
  const packages = [
    "open-props", "workbox-core", "workbox-precaching",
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
 * Stages the client files in dist and regenerates THIRD-PARTY-NOTICES.txt.
 */
function copyBuildFiles() {
  mkdirSync("./dist/js", { recursive: true });
  mkdirSync("./dist/styles", { recursive: true });
  const home = readFileSync("./src/home/default.html", "utf8");
  const login = readFileSync("./src/components/login/login.html", "utf8");
  const page = new HTMLRewriter().on("link-up-login", {
    element(element) {
      element.setInnerContent(login, { html: true });
    },
  }).transform(home);
  writeFileSync("./dist/default.html", page);

  cpSync("./src/profiles/profiles.html", "./dist/profiles.html");
  cpSync("./src/components/login/login.css", "./dist/components/login/login.css");
  cpSync("./src/appInit.js", "./dist/js/appInit.js");
  cpSync("./src/profiles/profiles.js", "./dist/js/profiles.js");
  cpSync("./src/global.css", "./dist/styles/global.css");
  cpSync("./src/images", "./dist/icons", { recursive: true });
  cpSync("./src/manifest.json", "./dist/manifest.json");
  cpSync("./src/sw.js", "./dist/sw.js");

  mkdirSync("./dist/external", { recursive: true });
  cpSync(Bun.resolveSync("open-props/style", import.meta.dir), "./dist/external/open-props.min.css");
  writeThirdPartyNotices();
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

/**
 * Strips comments from HTML files in dist, overwriting each file.
 */
function removeComments() {
  for (const file of new Bun.Glob("**/*.html").scanSync("./dist")) {
    const path = `./dist/${file}`;
    const html = readFileSync(path, "utf8");
    writeFileSync(path, stripHtmlComments(html));
  }
}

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
 * Removes dist and all its contents, including the server executable.
 */
function clean() {
  rmSync("./dist", { recursive: true, force: true });

  console.log("Clean completed successfully.");
}

/** Clears all of dist before staging client files. */
async function bundleClientFiles() {
  clean();
  copyBuildFiles();
  removeComments();
  await bundleClientJs();
}

/**
 * Rebuilds dist from scratch and records the build date in package.json.
 * @throws {Error} If any part of the build fails.
 */
async function build() {
  await bundleClientFiles();
  await bundleServerExecutable();
  updateBuildVersion();

  console.log("Build completed successfully.");
}

async function test() {
  const { exitCode } = await Bun.$`bun test ./test`.nothrow();

  if (exitCode !== 0) {
    process.exit(exitCode);
  }

  console.log("Test completed successfully.");
}

async function start() {
  await build();
  await test();
  await Bun.$`./dist/link-up`;
}

async function acceptance() {
  await build();
  await test();
  const { exitCode } = await Bun.$`bun check -p jsconfig.json && cucumber-js`.nothrow();

  if (exitCode !== 0) {
    process.exit(exitCode);
  }

  console.log("Acceptance completed successfully.");
}

async function deploy() {
  await acceptance();
  throw new Error("deploy script command not implemented yet");

  console.log("Deploy completed successfully.");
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

export { build, bundleClientJs, bundleServerExecutable, clean, copyBuildFiles, injectPrecacheManifest, removeComments, stripHtmlComments };
