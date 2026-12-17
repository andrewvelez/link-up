/**
 * @author Andrew Velez
 * SPDX-License-Identifier: MIT OR Apache-2.0
 * @module
 * @description Switches between the public profile views.
 */


const viewSelector = /** @type {HTMLFieldSetElement} */ (document.querySelector("#profile-view"));
const app = /** @type {HTMLElement} */ (document.querySelector("#app"));
const map = /** @type {HTMLDivElement} */ (document.querySelector("#profiles-map"));

viewSelector.addEventListener("change", (event) => {
  if (!(event.target instanceof HTMLInputElement)) return;
  app.dataset.view = event.target.value;
  map.hidden = event.target.value !== "map";
});

const columnSelector = /** @type {HTMLSelectElement} */ (document.querySelector("#profile-columns"));
const profiles = /** @type {HTMLUListElement} */ (document.querySelector("#profiles-results"));

columnSelector.addEventListener("change", () => {
  profiles.style.setProperty("--profile-columns", columnSelector.value);
});
