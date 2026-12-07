"use strict";

const motion = matchMedia("(prefers-reduced-motion: reduce)");
const opening = document.querySelector(".opening");
const scenes = [...opening.querySelectorAll(".scene")];
const frameButtons = [...opening.querySelectorAll(".frame-choices button")];
const caption = document.querySelector("#frame-caption span");
let frame = 0;
function showFrame(index) {
  frame = (index + scenes.length) % scenes.length;
  scenes.forEach((scene, i) => scene.classList.toggle("current", i === frame));
  frameButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === frame)));
  caption.textContent = frameButtons[frame].dataset.caption;
}
frameButtons.forEach((button, i) => button.addEventListener("click", () => showFrame(i)));
let swipeStart;
opening.addEventListener("touchstart", event => {
  swipeStart = event.touches.length === 1 ? event.touches[0] : null;
}, {passive: true});
opening.addEventListener("touchcancel", () => { swipeStart = null; });
opening.addEventListener("touchend", event => {
  if (!swipeStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - swipeStart.clientX;
  const dy = touch.clientY - swipeStart.clientY;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) showFrame(frame + (dx < 0 ? 1 : -1));
  swipeStart = null;
}, {passive: true});

const reel = document.querySelector(".reel");
const tiles = [...reel.querySelectorAll(".tile")];
const previous = document.querySelector(".prev");
const next = document.querySelector(".next");
const filters = [...document.querySelectorAll("[data-kind]")];
function updateControls() {
  previous.disabled = reel.scrollLeft <= 2;
  next.disabled = reel.scrollLeft + reel.clientWidth >= reel.scrollWidth - 2;
}
function stepProject(direction) {
  const first = tiles.find(tile => !tile.hidden);
  const gap = parseFloat(getComputedStyle(reel).columnGap);
  const stride = first.getBoundingClientRect().width + gap;
  const position = reel.scrollLeft / stride;
  const index = direction > 0 ? Math.floor(position + .015) + 1 : Math.ceil(position - .015) - 1;
  reel.scrollTo({left: index * stride, behavior: motion.matches ? "instant" : "smooth"});
}
previous.addEventListener("click", () => stepProject(-1));
next.addEventListener("click", () => stepProject(1));
reel.addEventListener("keydown", event => {
  if (event.target !== reel) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  stepProject(event.key === "ArrowLeft" ? -1 : 1);
});
reel.addEventListener("scroll", updateControls, {passive: true});
filters.forEach(filter => filter.addEventListener("click", () => {
  filters.forEach(button => button.setAttribute("aria-pressed", String(button === filter)));
  tiles.forEach(tile => { tile.hidden = filter.dataset.kind !== "All" && tile.dataset.group !== filter.dataset.kind; });
  reel.scrollLeft = 0;
  updateControls();
}));
const layout = matchMedia("(min-width: 741px)");
const entries = [...document.querySelectorAll(".day-entry")];
const images = [...document.querySelectorAll(".day-view img")];
const day = document.querySelector(".day-grid");
let pending = false;
function paintScroll() {
  pending = false;
  const openingBox = opening.getBoundingClientRect();
  if (openingBox.bottom > 0) {
    const progress = Math.max(0, -openingBox.top / openingBox.height);
    opening.style.setProperty("--hero-scale", motion.matches ? "1" : String(1 + .055 * progress));
  }
  const dayBox = day.getBoundingClientRect();
  if (!layout.matches || dayBox.top > innerHeight || dayBox.bottom < 0) return;
  let current = 0;
  entries.forEach((entry, i) => {
    if (entry.getBoundingClientRect().top < innerHeight * .53) current = i;
  });
  images.forEach((image, i) => image.classList.toggle("current", i === current));
}
function schedulePaint() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(paintScroll);
}
window.addEventListener("scroll", schedulePaint, {passive: true});
window.addEventListener("resize", () => { updateControls(); schedulePaint(); });
motion.addEventListener("change", schedulePaint);
if ("IntersectionObserver" in window) {
  const arrivals = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("seen");
      arrivals.unobserve(entry.target);
    });
  });
  document.querySelectorAll(".reveal").forEach(item => arrivals.observe(item));
  const radar = new IntersectionObserver(([entry]) => entry.target.classList.toggle("in-view", entry.isIntersecting));
  radar.observe(document.querySelector(".frequency"));
}
updateControls();
paintScroll();
