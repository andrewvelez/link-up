/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Defines routes for the PWA files embedded in the executable.
 */

// Bun embeds individual files by name and preserves directories such as images/.
const files = new Map(Bun.embeddedFiles.map(file => {
  if (!("name" in file) || typeof file.name !== "string") {
    throw new Error("Expected a named embedded file.");
  }
  return [file.name, file];
}));

/** @param {string} path The embedded file name. */
function asset(path) {
  const file = files.get(path);
  if (!file) throw new Error(`Missing embedded asset: ${path}`);
  const handler = () => new Response(file);
  return { GET: handler, HEAD: handler };
}

/** @param {string} path The redirect destination. */
function redirect(path) {
  const handler = () => new Response(null, { status: 302, headers: { Location: path } });
  return { GET: handler, HEAD: handler };
}

export const routes = {
  "/": asset("default.html"),
  "/default": redirect("/"),
  "/default.html": redirect("/"),
  "/index": redirect("/"),
  "/index.html": redirect("/"),
  "/Profiles": asset("profiles.html"),
  "/profiles": redirect("/Profiles"),
  "/profiles.html": redirect("/Profiles"),
  "/components/login/login.css": asset("login.css"),
  "/js/profiles.js": asset("profiles.js"),
  "/js/appInit.js": asset("appInit.js"),
  "/manifest.json": asset("manifest.json"),
  "/third-party-notices.txt": asset("THIRD-PARTY-NOTICES.txt"),
  "/icons/mockup.svg": asset("images/mockup.svg"),
  "/icons/192x192.png": asset("images/192x192.png"),
  "/icons/24x24.png": asset("images/24x24.png"),
  "/icons/48x48.png": asset("images/48x48.png"),
  "/icons/512x512.png": asset("images/512x512.png"),
  "/icons/icon_192.png": asset("images/icon_192.png"),
  "/icons/icon_24.png": asset("images/icon_24.png"),
  "/icons/icon_48.png": asset("images/icon_48.png"),
  "/icons/icon_512.png": asset("images/icon_512.png"),
  "/styles/global.css": asset("global.css"),
  "/external/open-props.min.css": asset("open-props.min.css"),
  "/sw.min.js": asset("sw.min.mjs"),
  "/*": () => new Response("Not found", { status: 404 }),
};
