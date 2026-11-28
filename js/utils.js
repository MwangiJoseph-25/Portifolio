/* utils.js — small shared helpers. No innerHTML for dynamic content: the
   h() helper builds DOM nodes and always sets text with textContent. */

/** Build a DOM element. h("a", { href: "#", class: "btn" }, "text", childNode) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "dataset") Object.assign(el.dataset, value);
    else if (key === "style" && typeof value === "object") Object.assign(el.style, value);
    else if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2), value);
    else if (key === "href" || key === "src") el.setAttribute(key, safeUrl(value));
    else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, String(value));
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Only allow http(s), mailto, relative and anchor URLs. Anything else becomes "#". */
export function safeUrl(url) {
  if (typeof url !== "string") return "#";
  const trimmed = url.trim();
  if (trimmed === "") return "#";
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return "#"; // javascript:, data:, etc.
  return trimmed; // relative
}

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Replace all children of a node. */
export function mount(target, ...children) {
  if (!target) return;
  target.replaceChildren();
  append(target, children);
}

export const isPlaceholder = (value) => /^\[edit/i.test(String(value ?? ""));

/** Placeholders are shown (dashed) while you work locally, and hidden on the live site. */
export const showPlaceholders = ["localhost", "127.0.0.1", ""].includes(location.hostname);

/** Text that may be a "[edit: ...]" placeholder from config.js. Returns null for hidden placeholders. */
export function text(value, tag = "span") {
  const str = String(value ?? "");
  if (isPlaceholder(str)) {
    return showPlaceholders ? h(tag, { class: "placeholder", title: "Placeholder: edit js/config.js" }, str) : null;
  }
  return h(tag, {}, str);
}

/** Drop placeholders from a list when they shouldn't be shown. */
export const visible = (items = []) => items.filter((i) => showPlaceholders || !isPlaceholder(i));

export function formatDate(value, opts = { day: "numeric", month: "short", year: "numeric" }) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", opts);
}

export function timeAgo(value) {
  const d = new Date(value);
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (Number.isNaN(s)) return "";
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [name, secs] of units) {
    const n = Math.floor(s / secs);
    if (n >= 1) return `${n} ${name}${n > 1 ? "s" : ""} ago`;
  }
  return "just now";
}

/* ---------- localStorage with expiry ---------- */
const store = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or blocked: ignore */
    }
  },
};
export { store };

export function cacheGet(key, maxAgeMinutes) {
  const item = store.get(key);
  if (!item || typeof item.t !== "number") return null;
  const fresh = Date.now() - item.t < maxAgeMinutes * 60 * 1000;
  return { data: item.data, fresh };
}

export function cacheSet(key, data) {
  store.set(key, { t: Date.now(), data });
}

/** fetch JSON with a timeout. Throws on non-2xx. */
export async function fetchJSON(url, { timeout = 10000, headers = {} } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) {
      const err = new Error(`Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cached fetch: returns fresh cache if available, otherwise fetches.
 * If the network fails, falls back to stale cache so the page still shows something.
 */
export async function cachedJSON(key, url, maxAgeMinutes, options) {
  const cached = cacheGet(key, maxAgeMinutes);
  if (cached?.fresh) return cached.data;
  try {
    const data = await fetchJSON(url, options);
    cacheSet(key, data);
    return data;
  } catch (err) {
    if (cached) return cached.data;
    throw err;
  }
}

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/* ---------- UI states ---------- */
export function loadingState(label = "loading") {
  return h("p", { class: "state state--loading", role: "status" }, h("span", { class: "spinner", "aria-hidden": "true" }), ` ${label}…`);
}

export function emptyState(message, extra) {
  return h("div", { class: "state state--empty" }, h("p", {}, message), extra);
}

export function errorState(message, retry) {
  return h(
    "div",
    { class: "state state--error", role: "alert" },
    h("p", {}, "✖ ", message),
    retry ? h("button", { class: "btn btn--small", type: "button", onclick: retry }, "try again") : null
  );
}

/* ---------- forms & spam protection (client side) ----------
   These are friendly first-line checks. The real limits live in Supabase
   (see supabase/schema.sql): length checks, forced "pending" status and
   per-visitor rate limiting in a database trigger. */

export function rateLimitCheck(key, { minSeconds = 60, maxPerDay = 5 } = {}) {
  const now = Date.now();
  const log = (store.get(`rl:${key}`) || []).filter((t) => now - t < 86400000);
  if (log.length && now - log[log.length - 1] < minSeconds * 1000) {
    const wait = Math.ceil((minSeconds * 1000 - (now - log[log.length - 1])) / 1000);
    return { ok: false, reason: `Slow down a little: try again in ${wait}s.` };
  }
  if (log.length >= maxPerDay) return { ok: false, reason: "That's plenty for today. Come back tomorrow!" };
  return { ok: true, commit: () => store.set(`rl:${key}`, [...log, now]) };
}

const SPAM_PATTERNS = [/\b(viagra|casino|crypto ?airdrop|loan offer|seo services|backlinks?)\b/i, /(.)\1{9,}/];

export function looksLikeSpam(str, { maxLinks = 0 } = {}) {
  const links = (str.match(/https?:\/\/|www\./gi) || []).length;
  if (links > maxLinks) return true;
  return SPAM_PATTERNS.some((re) => re.test(str));
}

/** Honeypot + "filled in too fast" check. Call armForm() when the form renders. */
export function armForm(form) {
  form.dataset.armedAt = String(Date.now());
}
export function isBot(form) {
  const honey = form.querySelector('[name="website"]');
  if (honey && honey.value.trim() !== "") return true;
  const armed = Number(form.dataset.armedAt || 0);
  return Date.now() - armed < 2500;
}

export function cleanInput(str, max) {
  return String(str ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+\n/g, "\n")
    .trim()
    .slice(0, max);
}

/** Live "x / max" counter under a textarea. */
export function attachCounter(field, output) {
  const update = () => {
    const max = Number(field.getAttribute("maxlength"));
    output.textContent = `${field.value.length} / ${max}`;
    output.classList.toggle("is-near", field.value.length > max * 0.9);
  };
  field.addEventListener("input", update);
  update();
}
