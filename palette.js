/* SPDX-License-Identifier: AGPL-3.0-or-later */
// The main colors of an image: count pixels in coarse color bins, then keep the most common bins
// that are clearly different from each other. Input is RGBA bytes, as from canvas getImageData.
(function (root) {
  'use strict';
  function dominantColors(rgba, count = 10) {
    const bins = new Map();
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] < 128) continue; // ignore transparent pixels
      const key = (rgba[i] >> 3) << 10 | (rgba[i + 1] >> 3) << 5 | rgba[i + 2] >> 3;
      const bin = bins.get(key) || [0, 0, 0, 0];
      bin[0] += rgba[i]; bin[1] += rgba[i + 1]; bin[2] += rgba[i + 2]; bin[3]++;
      bins.set(key, bin);
    }
    const ranked = [...bins.values()].sort((a, b) => b[3] - a[3]).map(([r, g, b, n]) => [r / n, g / n, b / n]);
    const picked = [];
    for (const color of ranked) {
      if (picked.every(other => Math.hypot(color[0] - other[0], color[1] - other[1], color[2] - other[2]) > 48)) picked.push(color);
      if (picked.length === count) break;
    }
    return picked.map(color => color.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase());
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = dominantColors;
  else root.ratwoodPalette = dominantColors;
})(globalThis);
