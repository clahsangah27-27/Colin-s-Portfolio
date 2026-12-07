"use strict";

const form = document.querySelector("#message-form");
const address = document.querySelector(".email-address").textContent.trim();
const statusText = document.querySelector("#draft-status");
const fallback = document.querySelector("#copy-fallback");

function compose() {
  const data = new FormData(form);
  const field = key => String(data.get(key) || "").trim();
  const inquiry = data.has("kind");
  const subject = inquiry ? "Project inquiry · " + field("kind") : "Portfolio · " + field("topic");
  const lines = ["Hi Colin,", "", field("message")];
  if (field("timing")) lines.push("", "Target date: " + field("timing"));
  if (field("reference")) lines.push("Reference: " + field("reference"));
  lines.push("", field("name"), "Reply email: " + field("reply"));
  return {subject, body: lines.join("\r\n")};
}
function valid() {
  for (const input of form.querySelectorAll('input[name="name"], textarea[name="message"]')) {
    input.setCustomValidity(input.value.trim() ? "" : "Please fill in this field.");
  }
  return form.reportValidity();
}
form.addEventListener("input", event => {
  event.target.setCustomValidity?.("");
  statusText.textContent = "";
  fallback.hidden = true;
});
form.addEventListener("submit", event => {
  event.preventDefault();
  if (!valid()) return;
  const {subject, body} = compose();
  statusText.textContent = "If your email app didn’t open, copy your message and email it to " + address + ".";
  window.location.href = "mailto:" + address + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
});
document.querySelector("#copy-message").addEventListener("click", async () => {
  if (!valid()) return;
  const {subject, body} = compose();
  const message = "To: " + address + "\nSubject: " + subject + "\n\n" + body;
  try {
    await navigator.clipboard.writeText(message);
    statusText.textContent = "Message copied. Paste it into your email app and send it to " + address + ".";
  } catch {
    fallback.value = message;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    statusText.textContent = "Your message is selected below. Copy it and paste it into your email app.";
  }
});
