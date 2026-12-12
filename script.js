import { mountMotion, animateLayout, flyCard, swapArtwork } from "./motion.js?v=7";

const $ = selector => document.querySelector(selector);
const grid = $("[data-games-grid]");
const cards = [...grid.querySelectorAll("article")];
const filters = $("[data-filters]");
const count = $("[data-game-count]");
const library = $("#library");
const search = $("#search");
const expand = $(".expand");
const games = $("#games");
const menuButton = $("[data-menu-button]");
const mobileMenu = $("[data-mobile-menu]");
const header = $("[data-header]");
const motionButton = $("[data-motion-button]");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const hero = $(".hero");
const sections = [hero, games, $("#doctrine"), $("#community")];
let activeFilter = "All";

function fallback(image) {
  if (image.dataset.fallback) return;
  image.dataset.fallback = "true";
  image.alt = image.alt.replace(" Roblox thumbnail", "") + " — artwork unavailable";
  image.removeAttribute("srcset");
  image.src = "brand-icon.png";
}
for (const card of cards) {
  const image = card.querySelector("img");
  image.addEventListener("error", () => fallback(image));
  if (image.complete && !image.naturalWidth) fallback(image);
}

// Enhance the existing links in place, preserving loaded images and tab order.
function filterCards(skipAnimation = false) {
  const animate = skipAnimation !== true && canMove() && !library.hidden && animateLayout(cards);
  const query = normalize(search.value);
  let matches = 0;
  for (const card of cards) {
    const name = normalize(card.querySelector("h3").textContent);
    card.hidden = (activeFilter !== "All" && activeFilter !== card.dataset.category) || !name.includes(query);
    if (!card.hidden) matches++;
  }
  if (animate) animate();
  count.textContent = String(matches);
  $(".clear").hidden = !search.value && activeFilter === "All";
  $(".surprise").disabled = matches === 0;
  scheduleScroll();
  $("#result-unit").textContent = matches === 0 ? "games found. Try a different title or genre." : matches === 1 ? "game" : "games";
}

function selectFilter(category, instant = false) {
  activeFilter = category;
  for (const button of filters.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
  }
  filterCards(instant);
}
filters.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button) selectFilter(button.dataset.filter);
});
// Match punctuation-free queries such as "clean the slimes".
function normalize(value) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function setLibrary(open) {
  library.hidden = !open;
  expand.setAttribute("aria-expanded", String(open));
  expand.querySelector("span").textContent = open ? "Show featured" : "View all games";
  games.classList.toggle("shelf", !open);
}
function clearFilters() {
  search.value = "";
  selectFilter("All", true);
}
search.addEventListener("input", () => {
  if (library.hidden) setLibrary(true);
  filterCards();
});
$(".clear").addEventListener("click", () => {
  clearFilters();
  search.focus();
});
expand.addEventListener("click", () => {
  setLibrary(library.hidden);
  if (library.hidden) clearFilters();
  if (games.getBoundingClientRect().top < 0) games.scrollIntoView();
});

const dialog = $("dialog");
let selection;
let origin;
let closing = false;

function showGame(card, direction = 0) {
  const previous = selection;
  selection = card;
  const visible = cards.filter(item => !item.hidden);
  const position = visible.indexOf(card);
  $(".position").textContent = (position + 1) + " / " + visible.length;
  for (const button of dialog.querySelectorAll(".detail-nav button,.random")) button.disabled = visible.length < 2;
  for (const tag of ["small", "h3", "p"]) dialog.querySelector(tag).textContent = card.querySelector(tag).textContent;
  const art = dialog.querySelector("img");
  if (direction && canMove()) swapArtwork(dialog, art, previous, direction);
  art.src = card.querySelector("img").src;
  dialog.querySelector("a").href = card.querySelector("a").href;
}

function browse(direction) {
  if (closing) return;
  const visible = cards.filter(item => !item.hidden);
  if (visible.length < 2) return;
  const next = (visible.indexOf(selection) + direction + visible.length) % visible.length;
  showGame(visible[next], Math.sign(direction));
}

grid.addEventListener("click", event => {
  const button = event.target.closest(".details");
  if (!button) return;
  openPreview(button.closest("article"));
});
function openPreview(card) {
  origin = card;
  showGame(origin);
  dialog.showModal();
  dialog.scrollTop = 0;
  if (canMove()) flyCard(dialog, origin);
}
$(".surprise").addEventListener("click", () => {
  const pool = cards.filter(card => !card.hidden);
  if (pool.length) openPreview(pool[Math.floor(Math.random() * pool.length)]);
});
$(".back").addEventListener("click", () => browse(-1));
$(".forward").addEventListener("click", () => browse(1));
$(".random").addEventListener("click", () => {
  const options = cards.filter(item => !item.hidden && item !== selection);
  if (!closing && options.length) showGame(options[Math.floor(Math.random()*options.length)], 1);
});
dialog.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    browse(event.key === "ArrowLeft" ? -1 : 1);
  }
});
let swipe;
dialog.addEventListener("touchstart", event => { swipe = event.touches[0]; }, {passive:true});
dialog.addEventListener("touchend", event => {
  if (!swipe) return;
  const dx = event.changedTouches[0].clientX - swipe.clientX;
  const dy = event.changedTouches[0].clientY - swipe.clientY;
  if (Math.abs(dx) > Math.max(48, Math.abs(dy)*1.5)) browse(dx < 0 ? 1 : -1);
  swipe = null;
}, {passive:true});

function closeDetails() {
  if (closing) return;
  const finish = () => {
    dialog.close();
    dialog.classList.remove("closing");
    closing = false;
  };
  const animation = canMove() && flyCard(dialog, selection === origin ? origin : null, true);
  if (!animation) return finish();
  closing = true;
  dialog.classList.add("closing");
  animation.finished.then(finish, finish);
}
$(".close").addEventListener("click", closeDetails);
dialog.addEventListener("cancel", event => { event.preventDefault(); closeDetails(); });
dialog.addEventListener("click", event => {
  if (event.target === dialog) closeDetails();
});

function closeMenu(restoreFocus = false) {
  if (!menuButton || !mobileMenu) return;
  const wasOpen = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open navigation");
  if (wasOpen && canMove() && mobileMenu.animate && mobileMenu.offsetWidth) {
    mobileMenu.classList.add("leaving");
    const exit = mobileMenu.animate(
      [{opacity:1, transform:"none"}, {opacity:0, transform:"translateY(-22px)"}],
      {duration:190, easing:"ease-out"}
    );
    exit.onfinish = exit.oncancel = () => mobileMenu.classList.remove("leaving");
  }
  mobileMenu.classList.remove("is-open");
  mobileMenu.inert = true;
  document.body.classList.remove("menu-open");
  document.querySelector("main").inert = false;
  document.querySelector("footer").inert = false;
  if (restoreFocus && wasOpen) menuButton.focus();
}

if (menuButton && mobileMenu) {
  mobileMenu.inert = true;
  menuButton.addEventListener("click", () => {
    if (menuButton.getAttribute("aria-expanded") === "true") return closeMenu(true);
    menuButton.setAttribute("aria-expanded", "true");
    menuButton.setAttribute("aria-label", "Close navigation");
    mobileMenu.inert = false;
    mobileMenu.getAnimations?.().forEach(animation => animation.cancel());
    mobileMenu.classList.remove("leaving");
    mobileMenu.classList.add("is-open");
    document.body.classList.add("menu-open");
    document.querySelector("main").inert = true;
    document.querySelector("footer").inert = true;
    window.requestAnimationFrame(() => mobileMenu.querySelector("a")?.focus());
  });
  mobileMenu.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    closeMenu();
    if (link.hash && link.origin === window.location.origin) {
      document.querySelector(link.hash)?.focus({ preventScroll: true });
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu(true);
    if (event.key !== "Tab" || menuButton.getAttribute("aria-expanded") !== "true") return;
    const links = [...mobileMenu.querySelectorAll("a")];
    if (event.shiftKey && document.activeElement === menuButton) {
      event.preventDefault();
      links.at(-1)?.focus();
    } else if (event.shiftKey && document.activeElement === links[0]) {
      event.preventDefault();
      menuButton.focus();
    } else if (!event.shiftKey && document.activeElement === links.at(-1)) {
      event.preventDefault();
      menuButton.focus();
    } else if (!event.shiftKey && document.activeElement === menuButton) {
      event.preventDefault();
      links[0]?.focus();
    }
  });
  window.matchMedia("(min-width: 821px)").addEventListener("change", (event) => {
    if (event.matches) closeMenu(true);
  });
}


header.querySelector(".brand").addEventListener("click", () => closeMenu());
const canMove = () => !reducedMotion.matches && !document.body.classList.contains("motion-paused");
const motion = mountMotion(canMove);
const navLinks = [...header.querySelectorAll("nav a")];
let scrollScheduled = false;
let currentSection;
function updateScrollState() {
  scrollScheduled = false;
  header.classList.toggle("is-scrolled", window.scrollY > 24);
  const height = window.innerHeight;
  const current = sections.filter(section => section.getBoundingClientRect().top < height * .4).at(-1);
  const bottom = window.scrollY + height >= document.documentElement.scrollHeight - 3;
  const active = bottom ? "community" : current?.id;
  if (currentSection !== active) {
    currentSection = active;
    for (const link of navLinks) {
      if (link.hash === "#" + active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  motion?.onScroll();
}
function scheduleScroll() {
  if (scrollScheduled) return;
  scrollScheduled = true;
  window.requestAnimationFrame(updateScrollState);
}
window.addEventListener("scroll", scheduleScroll, { passive:true });
window.addEventListener("resize", scheduleScroll);

function resetMotion() {
  motion?.reset();
  scheduleScroll();
}
motionButton.addEventListener("click", () => {
  const paused = document.body.classList.toggle("motion-paused");
  motionButton.setAttribute("aria-pressed", String(paused));
  motionButton.textContent = paused ? "Resume animations" : "Pause animations";
  resetMotion();
});
reducedMotion.addEventListener("change", resetMotion);
$("[data-year]").textContent = String(new Date().getFullYear());
document.body.classList.add("enhanced");
games.classList.add("shelf");
scheduleScroll();
// Original, opt-in ambient loop. No audio downloads or autoplay.
const sound = $(".sound");
if (window.AudioContext) {
  sound.hidden = false;
  let audio;
  let enabled = false;
  function createLoop() {
    const context = new window.AudioContext();
    const chords = [[38,45,53,57,64], [34,41,50,57,60], [41,48,53,57,60], [36,43,52,55,62]];
    let next = context.currentTime;
    let bar = 0;

    // Schedule on the audio clock. Suspending the context also freezes the score.
    function scheduleChord() {
      if (next > context.currentTime + 2) return;
      next = Math.max(context.currentTime, next);
      chords[bar].forEach((note, index) => {
        const start = next + index * .31;
        const tone = context.createOscillator();
        const volume = context.createGain();
        const pan = context.createStereoPanner();
        tone.frequency.value = 440 * 2 ** ((note - 69) / 12);
        pan.pan.value = [.1, -.25, .45, -.55, .3][index];
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(.045, start + 2.5);
        volume.gain.linearRampToValueAtTime(0, start + 8);
        tone.connect(volume).connect(pan).connect(context.destination);
        tone.start(start);
        tone.stop(start + 8);
      });
      next += 6;
      bar = (bar + 1) % chords.length;
    }
    scheduleChord();
    window.setInterval(() => {
      if (context.state === "running") scheduleChord();
    }, 1000);
    return context;
  }
  function setSound(on) {
    enabled = on;
    sound.setAttribute("aria-pressed", String(on));
    sound.querySelector("use").setAttribute("href", on ? "#speaker" : "#mute");
    sound.querySelector("b").textContent = on ? "Sound on" : "Sound off";
  }
  sound.addEventListener("click", async () => {
    try {
      audio ??= createLoop();
      if (enabled) await audio.suspend();
      else await audio.resume();
      setSound(audio.state === "running");
    } catch {
      setSound(false);
      sound.hidden = true;
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!enabled) return;
    if (document.hidden) audio.suspend();
    else audio.resume().catch(() => setSound(false));
  });
}
