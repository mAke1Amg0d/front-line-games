// Keep preview and production on one public asset list.
import { readdirSync } from "node:fs";

export const files = [
  "index.html",
  "share.jpg",
  "styles.css",
  "games.js",
  "script.js",
  "catalog.mjs",
  "assets/day.webp",
  "assets/night.webp",
  "assets/motion/motion.js",
  "assets/motion/motion.css",
  "assets/moments/moments.js",
  "assets/moments/lib.js",
  "assets/moments/counter-rolls/moment.js",
  "assets/moments/counter-rolls/moment.css",
  "assets/fonts/anybody.woff2",
  "assets/fonts/onest.woff2",
  "motion.js",
  "assets/squad.webp",
  "favicon.svg",
  "brand-icon.png",
  "founder-magzhan.webp",
  ...readdirSync(new URL("../assets/compact/", import.meta.url))
    .filter(name => /^[a-z-]+\.webp$/.test(name))
    .map(name => "assets/compact/" + name),
  ...readdirSync(new URL("../assets/games/", import.meta.url))
    .filter(name => /^[a-z-]+\.(webp|json)$/.test(name))
    .map(name => "assets/games/" + name),
];
export const optionalFiles = ["assets/fonts/anton.woff2", "assets/fonts/inter.woff2", "og.png", "og-studio.png", "logo-wide.png"];
export const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
};
