/* main.js — shared on every page: header, footer, theme switcher, clock,
   online status, back-to-top, random thoughts and a couple of easter eggs. */
import CONFIG from "./config.js";
import { h, qs, qsa, mount, pick, reducedMotion, store } from "./utils.js";

const page = document.body.dataset.page || "";

/* ---------- theme ---------- */
const THEMES = [
  { id: "daylight", label: "daylight", icon: "☀" },
  { id: "midnight", label: "midnight", icon: "☾" },
  { id: "bubblegum", label: "bubblegum", icon: "✿" },
];

function applyTheme(id) {
  document.documentElement.dataset.theme = id;
  store.set("theme", id);
  const btn = qs("[data-theme-toggle]");
  if (btn) {
    const t = THEMES.find((x) => x.id === id) || THEMES[0];
    btn.querySelector(".theme-toggle__icon").textContent = t.icon;
    btn.querySelector(".theme-toggle__label").textContent = t.label;
    btn.setAttribute("aria-label", `Theme: ${t.label}. Click to change.`);
  }
}

function cycleTheme() {
  const current = document.documentElement.dataset.theme || "daylight";
  const i = THEMES.findIndex((t) => t.id === current);
  applyTheme(THEMES[(i + 1) % THEMES.length].id);
}

/* ---------- header ---------- */
function renderHeader() {
  const target = qs("[data-site-header]");
  if (!target) return;
  const current = CONFIG.nav.find((n) => n.page === page);
  const path = current && current.page !== "home" ? `/${current.label}` : "";

  const navList = h(
    "ul",
    { class: "nav__list", id: "nav-list" },
    CONFIG.nav.map((item, i) =>
      h(
        "li",
        { class: "nav__item", style: { "--i": i } },
        h("a", { class: "nav__link", href: item.href, "aria-current": item.page === page ? "page" : null }, item.label)
      )
    )
  );

  const toggle = h(
    "button",
    { class: "nav__toggle", type: "button", "aria-expanded": "false", "aria-controls": "nav-list" },
    h("span", { "aria-hidden": "true" }, "☰"),
    " menu"
  );
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    navList.classList.toggle("is-open", !open);
  });

  mount(
    target,
    h("a", { class: "skip-link", href: "#main" }, "skip to content"),
    h(
      "div",
      { class: "marquee", "aria-label": "Welcome message" },
      h("div", { class: "marquee__track" }, h("span", {}, CONFIG.welcomeMessage), h("span", { "aria-hidden": "true" }, CONFIG.welcomeMessage))
    ),
    h(
      "div",
      { class: "browserbar" },
      h("span", { class: "browserbar__dots", "aria-hidden": "true" }, h("i"), h("i"), h("i")),
      h(
        "a",
        { class: "browserbar__address", href: "index.html", "aria-label": `${CONFIG.name}'s little corner, home` },
        h("span", { class: "browserbar__proto", "aria-hidden": "true" }, "http://"),
        h("strong", {}, `${CONFIG.name}.corner`),
        h("span", { class: "browserbar__path" }, path || "/"),
        h("span", { class: "cursor", "aria-hidden": "true" }, "▌")
      ),
      h(
        "div",
        { class: "browserbar__tools" },
        h("span", { class: "status-pill", "data-online": "" }, h("i", { class: "dot", "aria-hidden": "true" }), h("span", { class: "status-pill__text" }, "online")),
        h(
          "button",
          { class: "theme-toggle", type: "button", "data-theme-toggle": "", onclick: cycleTheme },
          h("span", { class: "theme-toggle__icon", "aria-hidden": "true" }, "☀"),
          h("span", { class: "theme-toggle__label" }, "daylight")
        )
      )
    ),
    h("nav", { class: "nav", "aria-label": "Main" }, toggle, navList)
  );
}

/* ---------- footer ---------- */
function renderFooter() {
  const target = qs("[data-site-footer]");
  if (!target) return;
  const { links } = CONFIG;
  mount(
    target,
    h(
      "div",
      { class: "footer__inner" },
      h(
        "div",
        { class: "footer__col" },
        h("p", { class: "footer__sign" }, `made by hand by ${CONFIG.name}`, h("span", { class: "heart", "aria-hidden": "true" }, " ♥")),
        h("p", { class: "footer__small" }, "best viewed with curiosity · any browser · any size")
      ),
      h(
        "ul",
        { class: "footer__links", "aria-label": "Elsewhere" },
        socialLinks(links).map((l) => h("li", {}, h("a", { href: l.href, rel: "me noopener", target: l.external ? "_blank" : null }, l.label)))
      ),
      h(
        "div",
        { class: "badges", "aria-label": "Site badges" },
        h("span", { class: "badge88 badge88--a" }, "HTML", h("b", {}, "5")),
        h("span", { class: "badge88 badge88--b" }, "vanilla", h("b", {}, "JS")),
        h("span", { class: "badge88 badge88--c" }, "no", h("b", {}, "cookies")),
        h("span", { class: "badge88 badge88--d" }, "made", h("b", {}, "in KE"))
      ),
      h(
        "div",
        { class: "footer__col footer__col--right" },
        h("p", { class: "clock", "data-clock": "" }, h("span", { class: "clock__label" }, "nairobi time "), h("time", { class: "clock__time" }, "--:--")),
        h("button", { class: "btn btn--small", type: "button", "data-random-thought": "" }, "✦ random thought"),
        h("p", { class: "thought-bubble", "data-thought-output": "", "aria-live": "polite" })
      )
    )
  );
}

export function socialLinks(links = CONFIG.links) {
  return [
    links.github && { label: "github", href: links.github, external: true, icon: "⌨" },
    links.devto && { label: "dev.to", href: links.devto, external: true, icon: "✎" },
    links.linkedin && { label: "linkedin", href: links.linkedin, external: true, icon: "in" },
    links.email && { label: "email", href: `mailto:${links.email}`, external: false, icon: "✉" },
  ].filter(Boolean);
}

/* ---------- widgets ---------- */
function startClock() {
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });
  const tick = () => qsa("[data-clock] .clock__time").forEach((el) => (el.textContent = fmt.format(new Date())));
  tick();
  setInterval(tick, 15000);
}

function watchOnline() {
  const update = () =>
    qsa("[data-online]").forEach((el) => {
      const on = navigator.onLine;
      el.classList.toggle("is-offline", !on);
      el.querySelector(".status-pill__text").textContent = on ? "online" : "offline";
      el.title = on ? "You're connected" : "You're offline: some live bits won't load";
    });
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  update();
}

function randomThoughts() {
  const thoughts = CONFIG.randomThoughts.filter((t) => !/^\[edit/i.test(t));
  let last = "";
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-random-thought]");
    if (!btn) return;
    const scope = btn.closest("section, footer, div") || document;
    const out = scope.querySelector("[data-thought-output]") || qs("[data-thought-output]");
    if (!out || !thoughts.length) return;
    let next = pick(thoughts);
    if (thoughts.length > 1) while (next === last) next = pick(thoughts);
    last = next;
    out.textContent = `“${next}”`;
    out.classList.remove("pop");
    void out.offsetWidth; // restart animation
    out.classList.add("pop");
  });
}

function backToTop() {
  const btn = h("button", { class: "to-top", type: "button", "aria-label": "Back to top" }, h("span", { "aria-hidden": "true" }, "▲"), h("span", {}, "top"));
  btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" }));
  document.body.append(btn);
  const onScroll = () => btn.classList.toggle("is-visible", window.scrollY > 600);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---------- easter eggs ---------- */
function confetti(count = 60) {
  if (reducedMotion()) return;
  const colors = ["var(--sun)", "var(--pink)", "var(--sky)", "var(--lavender)", "var(--lime)", "var(--orange)"];
  const shapes = ["★", "♥", "✿", "●", "▲", "✦"];
  const layer = h("div", { class: "confetti", "aria-hidden": "true" });
  for (let i = 0; i < count; i++) {
    layer.append(
      h(
        "span",
        {
          style: {
            left: `${Math.random() * 100}%`,
            color: pick(colors),
            animationDelay: `${Math.random() * 0.8}s`,
            animationDuration: `${2 + Math.random() * 2}s`,
            fontSize: `${12 + Math.random() * 18}px`,
          },
        },
        pick(shapes)
      )
    );
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 4500);
}
export { confetti };

function toast(message) {
  const el = h("div", { class: "toast", role: "status" }, message);
  document.body.append(el);
  setTimeout(() => el.classList.add("is-leaving"), 3200);
  setTimeout(() => el.remove(), 3800);
}
export { toast };

function easterEggs() {
  // 1. Konami code → confetti party
  const code = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let pos = 0;
  document.addEventListener("keydown", (e) => {
    pos = e.key === code[pos] ? pos + 1 : e.key === code[0] ? 1 : 0;
    if (pos === code.length) {
      pos = 0;
      confetti(90);
      toast("★ cheat code accepted. you are now 10% cooler ★");
    }
  });

  // 2. Typing "hello" anywhere (outside a form field) → a wave back
  let typed = "";
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select")) return;
    typed = (typed + e.key.toLowerCase()).slice(-5);
    if (typed === "hello") toast(`👋 hello to you too! — ${CONFIG.name}`);
  });

  // 3. Click the avatar 5 times
  let clicks = 0;
  let timer;
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-avatar]")) return;
    clicks++;
    clearTimeout(timer);
    timer = setTimeout(() => (clicks = 0), 1500);
    if (clicks === 5) {
      clicks = 0;
      document.documentElement.classList.toggle("is-spinning");
      toast("whee! (click 5 more times to stop)");
    }
  });

  // 4. A note for people who open the console
  console.log(
    "%c✿ hello, curious person! ✿%c\nYou opened the console. Try the Konami code, or type 'hello' on the page.",
    "font: bold 16px monospace; color: #ff6fb5",
    "font: 12px monospace"
  );
}

/* ---------- lazy reveal of sections ---------- */
function revealOnScroll() {
  const els = qsa("[data-reveal]");
  if (!("IntersectionObserver" in window) || reducedMotion()) {
    els.forEach((el) => el.classList.add("is-revealed"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          io.unobserve(entry.target);
        }
      }),
    { rootMargin: "0px 0px -10% 0px" }
  );
  els.forEach((el) => io.observe(el));
}

/* ---------- boot ---------- */
renderHeader();
renderFooter();
applyTheme(store.get("theme") || document.documentElement.dataset.theme || "daylight");
startClock();
watchOnline();
randomThoughts();
backToTop();
easterEggs();
revealOnScroll();
