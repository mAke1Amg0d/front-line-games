import { games } from "./games.js";

export const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

export function summarizeCatalog(catalog = games) {
  const categories = [...new Set(catalog.map(game => game.category))].sort();
  return {
    total: catalog.length,
    categories,
    counts: Object.fromEntries(categories.map(category => [category, catalog.filter(game => game.category === category).length])),
  };
}

// Place the studio's picks first, followed by releases in reverse catalog order.
export function displayOrder(catalog = games) {
  const featured = ["merge-squishy-balls", "clean-slimes", "defend-countryballs", "fart-destruction"];
  const rank = game => featured.includes(game.id) ? featured.indexOf(game.id) : featured.length;
  return [...catalog].reverse().sort((a, b) => rank(a) - rank(b));
}

export function renderGameCards(catalog = games, filter = "All") {
  return displayOrder(catalog).filter(game => filter === "All" || game.category === filter).map(game => `
    <article class="card game-card" data-category="${escapeHTML(game.category)}" data-game-id="${escapeHTML(game.id)}">
      <a href="${escapeHTML(game.url)}" target="_blank" rel="noopener noreferrer" class="game-media" aria-label="Play ${escapeHTML(game.title)} on Roblox (opens in a new tab)">
        <img src="${escapeHTML(game.image)}" srcset="assets/compact/${escapeHTML(game.id)}.webp 480w, ${escapeHTML(game.image)} ${game.imageWidth}w" sizes="(max-width: 640px) 90vw, (max-width: 1023px) 44vw, 22vw" alt="${escapeHTML(game.title)} Roblox thumbnail" width="${game.imageWidth}" height="${game.imageHeight}" loading="lazy" decoding="async">
        <span class="play-disc"><svg aria-hidden="true"><use href="#play"/></svg></span>
      </a>
      <div class="card-copy">
        <div><small>${escapeHTML(game.category)}</small><h3>${escapeHTML(game.title)}</h3></div>
        <button class="circle details" aria-label="About ${escapeHTML(game.title)}" aria-haspopup="dialog"><svg aria-hidden="true"><use href="#info"/></svg></button>
      </div>
      <p class="description">${escapeHTML(game.description)}</p>
    </article>`).join("\n");
}

export function renderFilters(catalog = games) {
  const summary = summarizeCatalog(catalog);
  return ["All", ...summary.categories].map(category => `
    <button type="button" data-filter="${escapeHTML(category)}" aria-pressed="${category === "All"}" aria-controls="games-grid">
      ${escapeHTML(category)} <span>${category === "All" ? summary.total : summary.counts[category]}</span>
    </button>`).join("\n");
}
