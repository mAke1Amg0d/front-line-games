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
const sky = $(".sky");
const portrait = $("#founder");
const sections = [hero, games, $("#doctrine"), $("#community")];
let activeFilter = "All";

function fallback(image) {
  if (image.dataset.fallback) return;
  image.dataset.fallback = "true";
  image.alt = image.alt.replace(" Roblox thumbnail", "") + " — artwork unavailable";
  image.src = "brand-icon.png";
}
for (const card of cards) {
  const image = card.querySelector("img");
  image.addEventListener("error", () => fallback(image));
  if (image.complete && !image.naturalWidth) fallback(image);
}

// Enhance the existing links in place, preserving loaded images and tab order.
function filterCards() {
  const query = search.value.trim().toLowerCase();
  let matches = 0;
  for (const card of cards) {
    const name = card.querySelector("h3").textContent.toLowerCase();
    card.hidden = (activeFilter !== "All" && activeFilter !== card.dataset.category) || !name.includes(query);
    if (!card.hidden) matches++;
  }
  count.textContent = String(matches);
  $("#result-unit").textContent = matches === 0 ? "games found. Try a different title or genre." : matches === 1 ? "game" : "games";
}

function selectFilter(category) {
  activeFilter = category;
  for (const button of filters.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
  }
  filterCards();
}
filters.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button) selectFilter(button.dataset.filter);
});
search.addEventListener("input", filterCards);
expand.addEventListener("click", () => {
  const open = library.hidden;
  library.hidden = !open;
  expand.setAttribute("aria-expanded", String(open));
  const label = open ? "Show featured" : "View all games";
  expand.querySelector("span").textContent = label;
  expand.setAttribute("aria-label", label);
  games.classList.toggle("shelf", !open);
  search.value = "";
  selectFilter("All");
  grid.scrollLeft = 0;
  updateProgress();
  if (games.getBoundingClientRect().top < header.offsetHeight) games.scrollIntoView();
});

function updateProgress() {
  if (!games.classList.contains("shelf") || !grid.scrollWidth) return;
  const track = $(".track");
  track.style.setProperty("--portion", 100 * grid.clientWidth / grid.scrollWidth + "%");
  track.style.setProperty("--progress", 100 * grid.scrollLeft / grid.clientWidth + "%");
}
function step(direction) {
  const end = grid.scrollWidth - grid.clientWidth;
  if (end <= 0 || cards.length < 2) return;
  const stride = cards[1].offsetLeft - cards[0].offsetLeft;
  const index = Math.round(grid.scrollLeft / stride);
  const left = direction > 0 && grid.scrollLeft >= end - 2 ? 0
    : direction < 0 && grid.scrollLeft <= 2 ? end : (index + direction) * stride;
  grid.scrollTo({ left });
}
$(".prev").addEventListener("click", () => step(-1));
$(".next").addEventListener("click", () => step(1));
grid.addEventListener("scroll", updateProgress, { passive: true });

const dialog = $("dialog");
grid.addEventListener("click", event => {
  const button = event.target.closest(".details");
  if (!button) return;
  const card = button.closest("article");
  for (const tag of ["small", "h3", "p"]) dialog.querySelector(tag).textContent = card.querySelector(tag).textContent;
  dialog.querySelector("img").src = card.querySelector("img").src;
  dialog.querySelector("a").href = card.querySelector("a").href;
  dialog.showModal();
});
$(".close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});

function closeMenu(restoreFocus = false) {
  if (!menuButton || !mobileMenu) return;
  const wasOpen = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open navigation");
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
const navLinks = [...header.querySelectorAll("nav a")];
let scrollScheduled = false;
function updateScrollState() {
  scrollScheduled = false;
  header.classList.toggle("is-scrolled", window.scrollY > 24);
  const height = window.innerHeight;
  const current = sections.filter(section => section.getBoundingClientRect().top < height * .4).at(-1);
  const bottom = window.scrollY + height >= document.documentElement.scrollHeight - 3;
  const active = bottom ? "community" : current?.id;
  for (const link of navLinks) {
    if (link.hash === "#" + active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }

  const visible = window.scrollY < hero.offsetHeight;
  hero.classList.toggle("offstage", !visible);
  if (!canMove()) return;
  if (visible) sky.style.setProperty("--drift", Math.round(window.scrollY * .19) + "px");
  const bounds = portrait.getBoundingClientRect();
  if (bounds.bottom > 0 && bounds.top < height) {
    const progress = bounds.bottom / (height + bounds.height);
    portrait.style.setProperty("--portrait", (progress - .5) * 5 + "%");
  }
}
function scheduleScroll() {
  if (scrollScheduled) return;
  scrollScheduled = true;
  window.requestAnimationFrame(updateScrollState);
}
window.addEventListener("scroll", scheduleScroll, { passive:true });
window.addEventListener("resize", () => { updateProgress(); scheduleScroll(); });
hero.addEventListener("pointermove", event => {
  if (canMove() && event.pointerType === "mouse") sky.style.setProperty("--pan", 10 * (.5 - event.clientX / window.innerWidth) + "px");
});
hero.addEventListener("pointerleave", () => sky.style.removeProperty("--pan"));

function resetMotion() {
  sky.removeAttribute("style");
  portrait.removeAttribute("style");
  scheduleScroll();
}
motionButton.addEventListener("click", () => {
  const paused = document.body.classList.toggle("motion-paused");
  motionButton.setAttribute("aria-pressed", String(paused));
  motionButton.textContent = paused ? "Resume animations" : "Pause animations";
  resetMotion();
});
reducedMotion.addEventListener("change", resetMotion);
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  }, { threshold:0.01 });
  document.querySelectorAll(".reveal,.games").forEach(item => observer.observe(item));
}
const embers = $(".embers");
for (let i = 0; i < 35; i++) {
  const spark = document.createElement("i");
  spark.style.cssText = `left:${Math.random()*100}%;top:${30+Math.random()*65}%;--size:${2+Math.random()*5}px;--time:${5+Math.random()*6}s;--delay:-${Math.random()*12}s`;
  embers.append(spark);
}
$("[data-year]").textContent = String(new Date().getFullYear());
document.body.classList.add("enhanced");
games.classList.add("shelf");
updateProgress();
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
