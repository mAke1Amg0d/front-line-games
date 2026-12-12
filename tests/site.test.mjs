import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseHTML } from "linkedom";
import { files } from "../scripts/public-assets.mjs";
import { games } from "../games.js";
import { summarizeCatalog, displayOrder, renderGameCards, renderFilters } from "../catalog.mjs";

const root = new URL("../", import.meta.url);
const html = await readFile(new URL("index.html", root), "utf8");
const styles = await readFile(new URL("styles.css", root), "utf8");
const manifest = JSON.parse(await readFile(new URL("assets/games/manifest.json", root), "utf8"));
const { document } = parseHTML(html);
const worker = (await import("../dist/server/index.js")).default;

const placeIDs = ["98802908280535", "121890043855540", "113233262464001", "127946545657126", "72750913541724", "77168343527069", "103734458564998", "99354010363168", "139201277626845", "119248750585731", "101268290061141", "116576867673805", "86796403587009", "131195661378557", "129989199242755", "96243934349532", "135676329010950"];

test("the verified catalog contains each of the seventeen studio experiences exactly once", async () => {
  assert.equal(games.length, 17);
  assert.equal(new Set(games.map(game => game.id)).size, 17);
  assert.equal(new Set(games.map(game => game.universeId)).size, 17);
  assert.deepEqual(games.map(game => new URL(game.url).pathname.split("/")[2]), placeIDs);
  for (const game of games) {
    assert.ok(game.title && game.category && game.description && game.status);
    assert.match(game.accent, /^#[0-9a-f]{6}$/i);
    assert.match(game.image, /^assets\/games\/[a-z-]+\.webp$/);
    const official = manifest.games.find(item => item.id === game.id);
    assert.equal(official.universeId, game.universeId);
    assert.equal(official.placeId, new URL(game.url).pathname.split("/")[2]);
    assert.match(official.source, /^https:\/\/tr\.rbxcdn\.com\//);
    const image = await readFile(new URL(game.image, root));
    assert.equal(image.toString("ascii", 0, 4), "RIFF");
    assert.equal(image.toString("ascii", 8, 12), "WEBP");
    assert.ok(image.length > 1000 && image.length < 150000);
  }
  assert.equal(games.at(-1).title, "Fight For Squishies");
  assert.equal(games.at(-1).universeId, 10764527979);
});

test("category counts and all static page totals match the catalog without JavaScript", () => {
  const summary = summarizeCatalog();
  assert.deepEqual(summary.counts, { "Tap & Color": 2, "Tower Defense": 4, "Clean Up": 2, "Jumping": 2, "Merge & ASMR": 1, "Destruction": 2, "Fighting": 4 });
  assert.equal(document.querySelectorAll("[data-game-id]").length, summary.total);
  assert.equal(document.querySelector("[data-game-count]").textContent, "17");
  assert.equal(document.querySelector("[data-total-games]").textContent, "17");
  assert.equal(document.querySelectorAll("[data-filter]").length, summary.categories.length + 1);
  assert.deepEqual([...document.querySelectorAll("[data-game-id]")].map(card => card.dataset.gameId), displayOrder().map(game => game.id));
  for (const category of summary.categories) {
    const { document: filtered } = parseHTML(renderGameCards(games, category));
    assert.equal(filtered.querySelectorAll("article").length, summary.counts[category]);
    filtered.querySelectorAll("article").forEach(card => {
      assert.equal(card.dataset.category, category);
      const game = games.find(game => game.id === card.dataset.gameId);
      assert.equal(card.querySelector("h3").textContent, game.title);
    });
  }
});

test("new releases automatically update summaries and categories while keeping the featured titles first", () => {
  const future = { ...games.at(-1), id: "future-game", title: "A <new> & playful world", category: "Exploration", universeId: 999, artworkPending: false };
  const catalog = [...games, future];
  const summary = summarizeCatalog(catalog);
  assert.equal(summary.total, 18);
  assert.equal(summary.categories.length, 8);
  assert.equal(summary.counts.Exploration, 1);
  const picks = displayOrder(catalog);
  assert.equal(picks[0].id, "merge-squishy-balls");
  assert.equal(picks[4], future);
  assert.equal(new Set(picks).size, catalog.length);
  assert.match(renderFilters(catalog), /Exploration/);
  assert.match(renderGameCards(catalog), /A &lt;new&gt; &amp; playful world/);
  assert.deepEqual(displayOrder([]), []);
  assert.equal(displayOrder([future]).length, 1);
  assert.ok(displayOrder(games).every(game => !game.artworkPending));
});

test("every navigation target exists and every game card links directly to its matching experience", () => {
  document.querySelectorAll('a[href^="#"]').forEach(link => assert.ok(document.getElementById(link.getAttribute("href").slice(1))));
  document.querySelectorAll("[data-game-id]").forEach(card => {
    const game = games.find(game => game.id === card.dataset.gameId);
    card.querySelectorAll("a").forEach(link => assert.equal(link.getAttribute("href"), game.url));
    assert.equal(card.querySelector("img").getAttribute("width"), String(game.imageWidth));
    assert.equal(card.querySelector("img").getAttribute("height"), String(game.imageHeight));
  });
  document.querySelectorAll('a[target="_blank"]').forEach(link => assert.match(link.getAttribute("rel"), /noreferrer/));
  assert.ok(document.querySelector(".skip-link"));
  assert.equal(document.querySelectorAll("h1").length, 1);
  assert.equal(document.querySelector("html").lang, "en");
  assert.ok(document.querySelector("dialog [id=detail-title]"));
});

test("scroll effects support reduced motion and visitors can pause animations", () => {
  assert.ok(document.querySelector(".hero[data-enter]"));
  assert.ok(document.querySelector('[data-moment="counter-rolls"]'));
  assert.ok(document.querySelector("[data-motion-button]"));
  assert.match(styles, /motion-paused [^{}]+\{ animation:none !important/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});

test("social metadata is absolute and the founder stays separate from official studio links", () => {
  assert.equal(document.querySelector('link[rel="canonical"]').href, "https://make1amg0d.github.io/front-line-games/");
  for (const attribute of ["og:description", "twitter:description"]) {
    const meta = document.querySelector(`meta[property="${attribute}"],meta[name="${attribute}"]`);
    assert.match(meta.content, /^17 Roblox experiences/);
  }
  for (const attribute of ["og:image", "twitter:image"]) {
    const meta = document.querySelector(`meta[property="${attribute}"],meta[name="${attribute}"]`);
    assert.equal(meta.content, "https://make1amg0d.github.io/front-line-games/share.jpg");
  }
  const footer = document.querySelector("footer").innerHTML;
  assert.doesNotMatch(footer, /thisismagzhan|OneManArmySnappy|makesaidadvance/);
  for (const link of ["https://www.instagram.com/frontlinegamesofficial/", "https://www.tiktok.com/@frontlinegames", "https://t.me/frontlinegamesofficial", "https://x.com/FrontLineGamesR", "https://discord.gg/gZH5ahvqGe", "https://www.roblox.com/communities/246804689"]) assert.ok(footer.includes(link));
  assert.match(document.querySelector("#founder").textContent, /Magzhan Kydyrbek/);
  assert.ok(document.querySelector('#founder a[href="https://www.instagram.com/thisismagzhan/"]'));
  assert.ok(document.querySelector('#founder a[href="https://t.me/OneManArmySnappy"]'));
  const structuredData = JSON.parse(document.querySelector("#catalog-metadata").textContent);
  assert.equal(structuredData["@graph"].find(item => item["@type"] === "Organization").founder.name, "Magzhan Kydyrbek");
  assert.equal(document.querySelector("#founder img").alt, "Magzhan Kydyrbek");
  assert.match(document.querySelector("#doctrine p:not(.kicker)").textContent, /Magzhan Kydyrbek/);
  const list = structuredData["@graph"].find(item => item["@type"] === "ItemList");
  assert.equal(list.numberOfItems, games.length);
  assert.deepEqual(list.itemListElement.map(item => item.url), displayOrder().map(game => game.url));
});

test("the built site serves every local image, module, and stylesheet without missing assets", async () => {
  const assets = new Set([...files.map(file => "/" + file), "/", "/games.js", "/catalog.mjs", "/script.js", "/motion.js", "/styles.css", "/og-studio.png", "/brand-icon.png", "/favicon.svg", "/assets/fonts/anton.woff2", "/assets/fonts/inter.woff2", ...[...document.querySelectorAll("img[src]")].map(image => `/${image.getAttribute("src").split("?")[0]}`)]);
  for (const asset of assets) {
    const result = await worker.fetch(new Request(`https://front-line-games.test${asset}`));
    assert.equal(result.status, 200, asset);
    assert.ok((await result.arrayBuffer()).byteLength > 0, asset);
    if (/\.m?js$/.test(asset)) assert.match(result.headers.get("content-type"), /^text\/javascript/);
    if (/\.woff2$/.test(asset)) assert.equal(result.headers.get("content-type"), "font/woff2");
    if (/\.webp$/.test(asset)) assert.equal(result.headers.get("content-type"), "image/webp");
  }
  assert.equal((await worker.fetch(new Request("https://front-line-games.test/not-found"))).status, 404);
});

async function startRuntime() {
  const environment = parseHTML(html);
  let activeElement = environment.document.body;
  Object.defineProperty(environment.document, "activeElement", { configurable: true, get: () => activeElement });
  environment.window.HTMLElement.prototype.focus = function () { activeElement = this; };
  const media = new Map();
  const windowMock = {
    matchMedia(query) { if (!media.has(query)) media.set(query, { matches: false, addEventListener(_, listener) { this.listener = listener; } }); return media.get(query); },
    location: { origin: "https://make1amg0d.github.io" },
    scrollY: 0, innerHeight: 900,
    setInterval() {},
    requestAnimationFrame(callback) { callback(); },
    addEventListener() {},
  };
  const dialog = environment.document.querySelector("dialog");
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  globalThis.window = windowMock;
  globalThis.document = environment.document;
  await import(`../script.js?test=${Math.random()}`);
  return { ...environment, media };
}

test("filter controls update cards, counts, and pressed states for every category", async () => {
  const { document, window } = await startRuntime();
  document.querySelector(".expand").click();
  assert.equal(document.querySelector("#library").hidden, false);
  for (const button of document.querySelectorAll("[data-filter]")) {
    button.dispatchEvent(new window.Event("click", { bubbles: true }));
    const category = button.dataset.filter;
    const expected = category === "All" ? games.length : summarizeCatalog().counts[category];
    assert.equal(document.querySelectorAll("[data-game-id]:not([hidden])").length, expected, category);
    assert.equal(Number(document.querySelector("[data-game-count]").textContent), expected);
    assert.equal(document.querySelectorAll('[data-filter][aria-pressed="true"]').length, 1);
    assert.equal(button.getAttribute("aria-pressed"), "true");
  }
  document.querySelector('[data-filter="All"]').click();
  assert.equal(document.querySelectorAll("[data-game-id]:not([hidden])").length, 17);
});

test("search and filters combine and closing the library clears both", async () => {
  const { document, window } = await startRuntime();
  document.querySelector(".expand").click();
  const input = document.querySelector("#search");
  input.value = "  auRa ";
  input.dispatchEvent(new window.Event("input"));
  assert.equal(document.querySelector("[data-game-count]").textContent, "1");
  document.querySelector('[data-filter="Jumping"]').click();
  assert.equal(document.querySelector("[data-game-count]").textContent, "0");
  document.querySelector(".expand").click();
  assert.equal(input.value, "");
  assert.equal(document.querySelectorAll("article[hidden]").length, 0);
  assert.ok(document.querySelector("#games").classList.contains("shelf"));
});

test("each details button opens the right game, image, description and play link", async () => {
  const { document } = await startRuntime();
  const dialog = document.querySelector("dialog");
  for (const card of document.querySelectorAll("article")) {
    const game = games.find(game => game.id === card.dataset.gameId);
    card.querySelector(".details").click();
    assert.ok(dialog.open);
    assert.equal(dialog.querySelector("h3").textContent, game.title);
    assert.equal(dialog.querySelector("p").textContent, game.description);
    assert.equal(dialog.querySelector("img").src, game.image);
    assert.equal(dialog.querySelector("a").href, game.url);
    dialog.querySelector(".close").click();
    assert.equal(dialog.open, false);
  }
});

test("the mobile menu isolates background content and closes with Escape or desktop resize", async () => {
  const { document, window, media } = await startRuntime();
  const toggle = document.querySelector("[data-menu-button]");
  toggle.click();
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal(document.querySelector("main").inert, true);
  assert.equal(document.querySelector("footer").inert, true);
  const escape = new window.Event("keydown");
  escape.key = "Escape";
  document.dispatchEvent(escape);
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.equal(document.querySelector("main").inert, false);
  assert.equal(document.activeElement, toggle);
  toggle.click();
  media.get("(min-width: 821px)").listener({ matches: true });
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.equal(document.body.classList.contains("menu-open"), false);
});

test("players can pause animation and missing artwork falls back once without losing the play link", async () => {
  const { document, window } = await startRuntime();
  const toggle = document.querySelector("[data-motion-button]");
  toggle.click();
  assert.equal(document.body.classList.contains("motion-paused"), true);
  assert.equal(toggle.textContent, "Resume animations");
  toggle.click();
  assert.equal(document.body.classList.contains("motion-paused"), false);
  const image = document.querySelector(".game-media img");
  const link = image.closest("a").getAttribute("href");
  image.dispatchEvent(new window.Event("error", { bubbles: true }));
  assert.equal(image.src, "brand-icon.png");
  assert.equal(image.hasAttribute("srcset"), false);
  assert.match(image.alt, /artwork unavailable/);
  image.dispatchEvent(new window.Event("error", { bubbles: true }));
  assert.equal(image.src, "brand-icon.png");
  assert.equal(image.closest("a").getAttribute("href"), link);
});
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('the loopback preview serves the Pages path and excludes repository/private files', async () => {
  const processHandle = spawn(process.execPath, ['scripts/dev-server.mjs'], { cwd: fileURLToPath(root), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const port = await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error('Preview startup timed out')), 10000);
      processHandle.once('error', error => { clearTimeout(timer); reject(error); });
      processHandle.stdout.on('data', chunk => {
        output += chunk.toString();
        const match = output.match(/localhost:(\d+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
    });
    const address = `http://127.0.0.1:${port}`;
    assert.equal((await fetch(`${address}/front-line-games/`)).status, 200);
    for (const file of files) {
      const asset = await fetch(address + "/front-line-games/" + file, { method: "HEAD" });
      assert.equal(asset.status, 200, file);
    }
    const module = await fetch(`${address}/front-line-games/catalog.mjs`);
    assert.equal(module.status, 200);
    assert.match(module.headers.get('content-type'), /^text\/javascript/);
    assert.equal((await fetch(`${address}/.git/config`)).status, 403);
    assert.equal((await fetch(`${address}/.openai/hosting.json`)).status, 403);
    assert.equal((await fetch(`${address}/package.json`)).status, 403);
    assert.equal((await fetch(`${address}/`, { method: 'POST' })).status, 405);
    const head = await fetch(`${address}/styles.css`, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
  } finally {
    processHandle.kill();
  }
});
test("detail navigation and shuffle stay inside the chosen genre and wrap at the ends", async () => {
  const { document, window } = await startRuntime();
  document.querySelector(".expand").click();
  document.querySelector('[data-filter="Fighting"]').click();
  const results = [...document.querySelectorAll("article:not([hidden])")];
  const dialog = document.querySelector("dialog");
  const title = () => dialog.querySelector("h3").textContent;
  results[0].querySelector(".details").click();
  assert.equal(dialog.querySelector(".position").textContent, "1 / 4");
  dialog.querySelector(".back").click();
  assert.equal(dialog.querySelector(".position").textContent, "4 / 4");
  assert.equal(title(), results.at(-1).querySelector("h3").textContent);
  const event = new window.Event("keydown");
  event.key = "ArrowRight";
  dialog.dispatchEvent(event);
  assert.equal(title(), results[0].querySelector("h3").textContent);
  const before = title();
  dialog.querySelector(".random").click();
  assert.notEqual(title(), before);
  const selected = results.find(card => card.querySelector("h3").textContent === title());
  assert.equal(dialog.querySelector("a").href, selected.querySelector("a").href);
  assert.equal(dialog.querySelector("img").src, selected.querySelector("img").src);
});

test("single-result previews keep their Roblox destination and disable cycling", async () => {
  const { document, window } = await startRuntime();
  document.querySelector(".expand").click();
  document.querySelector('[data-filter="Merge & ASMR"]').click();
  document.querySelector("article:not([hidden]) .details").click();
  const dialog = document.querySelector("dialog");
  for (const selector of [".forward", ".back", ".random"]) assert.equal(dialog.querySelector(selector).disabled, true);
  const url = dialog.querySelector("a").href;
  const next = new window.Event("keydown");
  next.key = "ArrowRight";
  dialog.dispatchEvent(next);
  assert.equal(dialog.querySelector("a").href, url);
  dialog.dispatchEvent(new window.Event("cancel"));
  assert.equal(dialog.open, false);
});

test("the midnight illustration is nonblocking and matches the aspect ratio of the daytime scene", () => {
  const [day, night] = document.querySelectorAll(".sky img");
  assert.equal(day.getAttribute("fetchpriority"), "high");
  assert.equal(night.getAttribute("fetchpriority"), "low");
  assert.ok(Math.abs(day.width/day.height - night.width/night.height) < .005);
  assert.equal(document.querySelector(".scene-switch").getAttribute("aria-pressed"), "false");
});

test("search opens the full library and clear recovers from no matches", async () => {
  const { document, window } = await startRuntime();
  const search = document.querySelector("#search");
  const input = value => {
    search.value = value;
    search.dispatchEvent(new window.Event("input"));
  };
  input("defend your countryballs td");
  assert.equal(document.querySelector("#library").hidden, false);
  assert.equal(document.querySelector(".expand").getAttribute("aria-expanded"), "true");
  assert.equal(document.querySelector("article:not([hidden])").dataset.gameId, "defend-countryballs");
  input("нет такой игры");
  assert.equal(document.querySelector(".surprise").disabled, true);
  assert.equal(document.querySelector("[data-game-count]").textContent, "0");
  document.querySelector(".clear").click();
  assert.equal(document.activeElement, search);
  assert.equal(search.value, "");
  assert.equal(document.querySelector(".surprise").disabled, false);
  assert.equal(document.querySelectorAll("article:not([hidden])").length, games.length);
});

test("the random pick respects both genre and search", async () => {
  const { document, window } = await startRuntime();
  document.querySelector(".expand").click();
  document.querySelector('[data-filter="Fighting"]').click();
  const search = document.querySelector("#search");
  search.value = "squishies";
  search.dispatchEvent(new window.Event("input"));
  document.querySelector(".surprise").click();
  const dialog = document.querySelector("dialog");
  assert.ok(dialog.open);
  assert.equal(dialog.querySelector("a").href, games.find(game => game.id === "fight-for-squishies").url);
  assert.equal(dialog.querySelector(".position").textContent, "1 / 1");
});

test("day and night are reversible without relying on scroll or animation support", async () => {
  const { document } = await startRuntime();
  const button = document.querySelector(".scene-switch");
  button.click();
  assert.ok(document.body.classList.contains("night"));
  assert.equal(button.getAttribute("aria-pressed"), "true");
  assert.equal(button.querySelector("use").getAttribute("href"), "#sun");
  button.click();
  assert.equal(document.body.classList.contains("night"), false);
  assert.equal(button.getAttribute("aria-pressed"), "false");
});

test("all responsive image candidates ship with the site and preserve original game artwork", () => {
  for (const item of document.querySelectorAll("[srcset]")) {
    for (const candidate of item.getAttribute("srcset").split(",")) {
      const [src] = candidate.trim().split(/\s+/);
      assert.ok(files.includes(src), src);
    }
  }
  for (const game of games) {
    const image = document.querySelector('[data-game-id="' + game.id + '"] img');
    assert.equal(image.getAttribute("src"), game.image);
    assert.ok(image.getAttribute("srcset").includes("assets/compact/" + game.id + ".webp 480w"));
  }
  assert.equal(document.querySelectorAll(".sky source[media]").length, 2);
});
