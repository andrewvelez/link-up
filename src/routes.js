/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Defines routes for the PWA files embedded in the executable.
 */

// Bun preserves the top-level asset directory in each embedded file name.
const files = new Map(Bun.embeddedFiles.map(file => {
  if (!("name" in file) || typeof file.name !== "string") {
    throw new Error("Expected a named embedded file.");
  }
  return [file.name.slice(file.name.indexOf("/") + 1), file];
}));

/** @param {string} path The path relative to the embedded asset directory. */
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
  "/components/login/login.css": asset("components/login/login.css"),
  "/js/profiles.js": asset("js/profiles.js"),
  "/js/appInit.js": asset("js/appInit.js"),
  "/manifest.json": asset("manifest.json"),
  "/third-party-notices.txt": asset("third-party-notices.txt"),
  "/icons/mockup.svg": asset("icons/mockup.svg"),
  "/icons/192x192.png": asset("icons/192x192.png"),
  "/icons/24x24.png": asset("icons/24x24.png"),
  "/icons/48x48.png": asset("icons/48x48.png"),
  "/icons/512x512.png": asset("icons/512x512.png"),
  "/icons/icon_192.png": asset("icons/icon_192.png"),
  "/icons/icon_24.png": asset("icons/icon_24.png"),
  "/icons/icon_48.png": asset("icons/icon_48.png"),
  "/icons/icon_512.png": asset("icons/icon_512.png"),
  "/styles/global.css": asset("styles/global.css"),
  "/external/open-props.min.css": asset("external/open-props.min.css"),
  "/sw.min.js": asset("sw.min.js"),
  "/*": () => new Response("Not found", { status: 404 }),
};
