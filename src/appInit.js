/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Initializes Link-up pages with standard browser APIs.
 */

/** @type {HTMLButtonElement|null} */
const shareButton = document.querySelector("#share-button");

function shareLinkUp() {
  navigator.share({
    title: "Link-up",
    text: "Take a look at Link-up.",
    url: window.location.href.split("#")[0],
  }).catch((error) => {
    if (error.name !== "AbortError") {
      console.error("Unable to share Link-up.", error);
    }
  });
}

function registerServiceWorker() {
  navigator.serviceWorker.register("./sw.min.js").catch((error) => {
    console.error("Service-worker registration failed.", error);
  });
}

function addAppListeners() {
  if (shareButton && typeof navigator.share === "function") {
    shareButton.hidden = false;
    shareButton.addEventListener("click", shareLinkUp);
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", registerServiceWorker, { once: true });
  }
}

addAppListeners();
