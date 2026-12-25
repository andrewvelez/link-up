#!/usr/bin/env bun
/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Builds Link-up with Bun.
 */

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import dotenvx from "@dotenvx/dotenvx";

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
 * @param {{defaultPage: string, profilesPage: string}} clientPages
 * @param {{url: string, content: Uint8Array}[]} resources
 * @returns {Bun.BuildConfig}
 */
function serviceWorkerConfig(clientPages, resources) {
  const manifest = [
    { url: "/", content: clientPages.defaultPage },
    { url: "/Profiles", content: clientPages.profilesPage },
    ...resources,
  ].map(({ url, content }) => ({
    revision: Bun.CryptoHasher.hash("md5", content, "hex"),
    url,
  }));

  return {
    entrypoints: ["./src/sw.js"],
    banner: `self.__WB_MANIFEST = ${JSON.stringify(manifest)};`,
    target: "browser",
    minify: true,
  };
}

/**
 * Embeds static files directly and includes the generated pages and worker.
 * @param {{defaultPage: string, profilesPage: string}} clientPages
 * @param {Blob} worker The bundled service worker.
 * @returns {Bun.BuildConfig}
 */
function appServerConfig(clientPages, worker) {
  // Use the file loader for the worker while Bun compiles server-side .js.
  const files = {
    "default.html": clientPages.defaultPage,
    "profiles.html": clientPages.profilesPage,
    "sw.min.mjs": worker,
  };

  return {
    entrypoints: ["./src/server.js", ...Object.keys(files)],
    files,
    loader: { ".html": "file", ".mjs": "file" },
    naming: { entry: "[name]-[hash].[ext]", asset: "[name].[ext]" },
    compile: {
      outfile: executableFile,
      assets: [...Object.values(assets), "./src/images"],
    },
  };
}

/** @param {{defaultPage: string, profilesPage: string, loginComponent: string}} sources */
function transformClientPages({ defaultPage, profilesPage, loginComponent }) {
  const home = new HTMLRewriter().on("link-up-login", {
    element(element) {
      element.setInnerContent(loginComponent, { html: true });
    },
  }).transform(defaultPage);

  return {
    defaultPage: stripHtmlComments(home),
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

/**
 * @param {string} version
 * @param {Date} now
 */
function buildVersion(version, now) {
  const [baseVersion] = version.split("+");
  const date = now.toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).replaceAll("-", "");

  return `${baseVersion}+${date}`;
}

function readClientPages() {
  return {
    defaultPage: readFileSync("./src/home/default.html", "utf8"),
    profilesPage: readFileSync("./src/profiles/profiles.html", "utf8"),
    loginComponent: readFileSync("./src/components/login/login.html", "utf8"),
  };
}

function readStaticResources() {
  const resources = Object.entries(assets).map(([url, path]) => ({
    url,
    content: readFileSync(path),
  }));
  for (const icon of new Bun.Glob("**/*.{svg,png}").scanSync("./src/images")) {
    const content = readFileSync(`./src/images/${icon}`);
    resources.push({ url: `icons/${icon}`, content });
  }
  return resources;
}

/**
 * @param {Bun.BuildConfig} config
 * @param {string} failureMessage
 */
async function bundle(config, failureMessage) {
  const result = await Bun.build(config);
  if (!result.success) {
    throw new Error(result.logs.join("\n") || failureMessage);
  }
  return result.outputs[0];
}

function updateBuildVersion() {
  const packageJson = JSON.parse(readFileSync("./package.json", "utf8"));
  const version = buildVersion(packageJson.version, new Date());
  writeFileSync("./package.json", `${JSON.stringify({ ...packageJson, version }, null, 2)}\n`);
}

/** Removes the compiled executable if present. */
export function clean() {
  rmSync(executableFile, { force: true });
  console.log("Clean completed successfully.");
}

/** Builds the executable from scratch and updates the package version. */
export async function build() {
  clean();
  const clientPages = transformClientPages(readClientPages());

  const sw_config = serviceWorkerConfig(clientPages, readStaticResources());
  const worker = await bundle(sw_config, "Service-worker build failed.");

  const as_config = appServerConfig(clientPages, worker);
  await bundle(as_config, "Build failed.");

  updateBuildVersion();

  console.log("Build completed successfully.");
}

/** Runs the unit tests after a clean build. */
export async function test() {
  await build();
  const { exitCode } = await Bun.$`bun test ./test`.nothrow();

  if (exitCode !== 0) {
    throw new Error("Exit code non-zero in build.js.test(): " + exitCode);
  }

  console.log("Test completed successfully.");
}

/** Launches a clean build without running tests. */
export async function start() {
  await build();
  console.log("Launching the full stack executable file.");
  await Bun.$`${executableFile}`;
  console.log("Dev server terminated.");
}

/** Runs the unit tests, type checks and acceptance tests in order. */
export async function acceptance() {
  await test();
  const { exitCode } = await Bun.$`bun check -p jsconfig.json && cucumber-js --config config/cucumber.json`.nothrow();

  if (exitCode !== 0) {
    throw new Error("Exit code non-zero in build.js.acceptance(): " + exitCode);
  }

  console.log("Acceptance tests completed successfully.");
}

/** Runs acceptance checks before reporting that deployment is unimplemented. */
export async function deploy() {
  await acceptance();
  throw new Error("deploy script command not implemented yet");
}

/** @param {string} profile */
function loadBuildConfig(profile) {
  const path = `./config/env/.env.${profile}`;
  const keyName = `DOTENV_PRIVATE_KEY_${profile.toUpperCase()}`;
  const privateKey = process.env[keyName];
  const processEnv = privateKey ? { [keyName]: privateKey } : {};
  const { parsed } = dotenvx.config({ path, processEnv, strict: true, quiet: true });
  delete process.env[keyName];

  const NODE_ENV = parsed?.NODE_ENV;
  if (!NODE_ENV) {
    throw new Error(`Missing NODE_ENV in ${path}`);
  }

  return { NODE_ENV, ENV: NODE_ENV, APP_ENV: NODE_ENV };
}

async function main() {
  process.chdir(dirname(import.meta.dir));

  const buildCommands = [clean, build, test, start, acceptance, deploy];
  const argvCommand = process.argv[2];
  const cmdFunc = buildCommands.find(cmdFunc => cmdFunc.name === argvCommand);

  if (!cmdFunc) {
    throw new Error(`Usage: bun config/build.js <${buildCommands.map(cmd => cmd.name).join("|")}>`);
  }

  const profile = cmdFunc === deploy ? "prod" : "dev";
  Object.assign(process.env, loadBuildConfig(profile));
  await cmdFunc();
}

// Keep the CLI from running when tests import the build functions.
if (import.meta.main) {
  await main();
}

