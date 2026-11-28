/* pages.js — renders the About, Now and Contact pages from config.js. */
import CONFIG from "./config.js";
import { h, qs, mount, text, formatDate, visible, isPlaceholder, showPlaceholders } from "./utils.js";
import { socialLinks, toast } from "./main.js";

const page = document.body.dataset.page;
const list = (items, cls = "") => h("ul", { class: cls }, visible(items).map((i) => h("li", {}, text(i))));

/** Fill a scrapbook section, or hide the whole section if there's nothing to show yet. */
function fill(selector, content, isEmpty) {
  const target = qs(selector);
  if (!target) return;
  if (isEmpty) {
    target.closest("section").hidden = true;
    return;
  }
  mount(target, content);
}
const emptyText = (s) => !s || (isPlaceholder(s) && !showPlaceholders);
const emptyList = (arr) => visible(arr).length === 0;

/* ---------- about ---------- */
if (page === "about") {
  const a = CONFIG.about;
  const photo = qs("[data-about-photo]");
  if (photo) {
    photo.src = a.photo;
    photo.alt = `Photo of ${CONFIG.fullName}`;
  }
  const caption = qs("[data-about-caption]");
  if (emptyText(a.photoCaption)) caption?.remove();
  else mount(caption, text(a.photoCaption));
  mount(qs("[data-about-name]"), CONFIG.fullName);
  mount(qs("[data-about-location]"), CONFIG.location);

  mount(
    qs("[data-about-journey]"),
    ...a.journey.map((j, i) =>
      h(
        "li",
        { class: `timeline__item timeline__item--${i % 6}` },
        h("p", { class: "timeline__when" }, j.when),
        h("h3", { class: "timeline__title" }, j.title, j.place ? h("span", { class: "timeline__place" }, ` @ ${j.place}`) : null),
        h("p", {}, text(j.text))
      )
    )
  );
  fill("[data-about-enjoy]", text(a.enjoyBuilding, "p"), emptyText(a.enjoyBuilding));
  fill("[data-about-approach]", text(a.approach, "p"), emptyText(a.approach));
  fill("[data-about-motivation]", text(a.motivation, "p"), emptyText(a.motivation));
  fill("[data-about-learning]", list(a.learning, "checklist"), emptyList(a.learning));
  fill("[data-about-interests]", list(a.interests, "doodle-list"), emptyList(a.interests));
  fill("[data-about-toolbox]", a.toolbox.map((t, i) => h("li", { class: `chip chip--${i % 6}` }, t)), emptyList(a.toolbox));
  fill(
    "[data-about-facts]",
    visible(a.funFacts).map((f, i) => h("li", { class: `fact fact--${i % 6}` }, text(f))),
    emptyList(a.funFacts)
  );
}

/* ---------- now ---------- */
if (page === "now") {
  const n = CONFIG.now;
  mount(qs("[data-now-updated]"), h("time", { datetime: n.updated }, formatDate(n.updated)));
  const sections = [
    ["building", "what I'm building", "⚒"],
    ["learning", "what I'm learning", "✎"],
    ["exploring", "tech I'm exploring", "⌕"],
    ["reading", "things I'm reading", "☰"],
    ["interests", "current interests", "✦"],
    ["goals", "personal goals", "★"],
  ];
  const filled = sections.filter(([key]) => !emptyList(n[key]));
  mount(
    qs("[data-now-grid]"),
    ...(filled.length
      ? filled.map(([key, label, icon], i) =>
          h(
            "section",
            { class: `now-card now-card--${i % 6}`, "aria-labelledby": `now-${key}` },
            h("h2", { class: "now-card__title", id: `now-${key}` }, h("span", { "aria-hidden": "true" }, `${icon} `), label),
            list(n[key])
          )
        )
      : [h("p", { class: "state" }, "✎ This page is being written. Check back soon!")])
  );
}

/* ---------- contact ---------- */
if (page === "contact") {
  mount(
    qs("[data-contact-links]"),
    ...socialLinks().map((l, i) =>
      h(
        "li",
        {},
        h(
          "a",
          { class: `contact-link contact-link--${i}`, href: l.href, rel: "me noopener", target: l.external ? "_blank" : null },
          h("span", { class: "contact-link__icon", "aria-hidden": "true" }, l.icon),
          h("span", { class: "contact-link__label" }, l.label),
          h("span", { class: "contact-link__value" }, l.label === "email" ? CONFIG.links.email : l.href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))
        )
      )
    )
  );

  const form = qs("[data-contact-form]");
  const fallback = qs("[data-contact-fallback]");
  const status = qs("[data-contact-status]");
  const mailto = qs("[data-contact-mailto]");
  if (mailto) mailto.href = `mailto:${CONFIG.links.email}?subject=${encodeURIComponent("Hello from your little corner")}`;

  if (!CONFIG.contactFormEndpoint) {
    form?.remove();
  } else {
    fallback?.remove();
    form.action = CONFIG.contactFormEndpoint;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.elements.website?.value) return; // honeypot
      const btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      status.textContent = "Sending…";
      try {
        const res = await fetch(CONFIG.contactFormEndpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error();
        form.reset();
        status.textContent = "Message sent! I'll get back to you soon. ✿";
        status.dataset.kind = "success";
        toast("✉ message sent!");
      } catch {
        status.textContent = `Couldn't send that. You can email me directly at ${CONFIG.links.email}.`;
        status.dataset.kind = "error";
      } finally {
        btn.disabled = false;
      }
    });
  }
}
