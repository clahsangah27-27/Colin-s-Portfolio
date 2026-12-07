"use strict";

const chapters = Array.from(document.querySelectorAll(".chapter"));
const images = document.querySelectorAll(".film-screen img");
const links = document.querySelectorAll(".frame-index a");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let pending = false;

function paintStory() {
  pending = false;
  const height = chapters[0].getBoundingClientRect().height;
  const distance = -chapters[0].getBoundingClientRect().top / height;
  const position = Math.max(0, Math.min(chapters.length - 1, distance));
  const current = Math.round(position);
  images.forEach((img, i) => {
    // Each later frame fades on top of the preceding one.
    const t = Math.max(0, Math.min(1, (position - i + .76) / .52));
    img.style.opacity = i === 0 ? 1 : reduceMotion.matches ? Number(current >= i) : t * t * (3 - 2 * t);
  });
  links.forEach((link, i) => {
    if (current === i) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  });
}
function requestPaint() {
  if (!pending) { pending = true; requestAnimationFrame(paintStory); }
}
window.addEventListener("scroll", requestPaint, {passive: true});
window.addEventListener("resize", requestPaint);
window.addEventListener("pageshow", requestPaint);
reduceMotion.addEventListener("change", requestPaint);
document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowRight", "ArrowLeft"].includes(event.key)) return;
  const current = Array.from(links).findIndex(link => link.hasAttribute("aria-current"));
  const next = Math.max(0, Math.min(chapters.length - 1, current + (event.key === "ArrowRight" ? 1 : -1)));
  if (next !== current) {event.preventDefault();links[next].click();}
});
paintStory();
