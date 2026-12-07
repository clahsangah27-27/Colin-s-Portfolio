"use strict";
document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-filter]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    document.querySelectorAll("[data-category]").forEach(card => {
      card.hidden = button.dataset.filter !== "All" && card.dataset.category !== button.dataset.filter;
    });
  });
});
if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add("arrived"); observer.unobserve(entry.target); }
  }), {threshold: 0.08});
  document.querySelectorAll(".project-card, .work-heading").forEach(item => observer.observe(item));
}
