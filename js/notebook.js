/* notebook.js — The Visitors' Notebook: a shared page of ideas, discoveries,
   recommendations and advice. Stored in Supabase (notebook_entries), every
   contribution starts as "pending" and appears once approved. */
import { h, qs, qsa, mount, formatDate, loadingState, emptyState, errorState, rateLimitCheck, looksLikeSpam, armForm, isBot, cleanInput, attachCounter, safeUrl, reducedMotion } from "./utils.js";
import { getPublicClient, supabaseConfigured, friendlyError, notConfiguredNote } from "./supabase.js";
import { confetti } from "./main.js";

export const CATEGORIES = {
  thoughts: { label: "random thoughts", icon: "☁", color: "sky" },
  ideas: { label: "ideas", icon: "💡", color: "sun" },
  recommendations: { label: "recommendations", icon: "★", color: "pink" },
  learning: { label: "learning", icon: "✎", color: "lime" },
  discoveries: { label: "interesting discoveries", icon: "✦", color: "lavender" },
  advice: { label: "advice", icon: "♥", color: "orange" },
};
const LIMITS = { name: 40, content: 280, link: 300 };
const PER_PAGE = 6;
const COLUMNS = "id, name, category, content, link, created_at";

async function db() {
  return getPublicClient();
}

export async function fetchNotes({ category = "all", page = 0, limit = PER_PAGE } = {}) {
  const client = await db();
  if (!client) return null;
  let query = client
    .from("notebook_entries")
    .select(COLUMNS, { count: "exact" })
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .range(page * limit, page * limit + limit - 1);
  if (category !== "all") query = query.eq("category", category);
  const { data, error, count } = await query;
  if (error) throw error;
  return { notes: data, count: count ?? data.length };
}

export async function fetchRandomNote() {
  const client = await db();
  const { count, error } = await client.from("notebook_entries").select("id", { count: "exact", head: true }).eq("status", "approved");
  if (error) throw error;
  if (!count) return null;
  const offset = Math.floor(Math.random() * count);
  const { data, error: err2 } = await client
    .from("notebook_entries")
    .select(COLUMNS)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .range(offset, offset);
  if (err2) throw err2;
  return data?.[0] || null;
}

export function noteCard(note, index = 0) {
  const cat = CATEGORIES[note.category] || CATEGORIES.thoughts;
  const link = note.link ? safeUrl(note.link) : null;
  let host = "";
  try {
    host = link && link !== "#" ? new URL(link).hostname.replace(/^www\./, "") : "";
  } catch {
    host = "";
  }
  return h(
    "li",
    { class: `sticky sticky--${cat.color}`, style: { "--tilt": `${((index * 53) % 7) - 3}deg` } },
    h("span", { class: "sticky__tape", "aria-hidden": "true" }),
    h("p", { class: "sticky__cat" }, h("span", { "aria-hidden": "true" }, `${cat.icon} `), cat.label),
    h("p", { class: "sticky__content" }, note.content),
    host ? h("p", { class: "sticky__link" }, h("a", { href: link, target: "_blank", rel: "noopener nofollow ugc" }, `↗ ${host}`)) : null,
    h(
      "p",
      { class: "sticky__by" },
      "— ",
      note.name ? note.name : h("em", {}, "anonymous"),
      h("time", { datetime: note.created_at }, ` · ${formatDate(note.created_at)}`)
    )
  );
}

/* ---------- notebook page ---------- */
const root = qs("[data-notebook]");
if (root) initNotebook(root);

function initNotebook(root) {
  const list = qs("[data-notebook-list]", root);
  const pager = qs("[data-notebook-pager]", root);
  const counter = qs("[data-notebook-count]");
  const tabs = qs("[data-notebook-tabs]", root);
  const randomBtn = qs("[data-random-note]");
  const randomOut = qs("[data-random-output]");
  const form = qs("[data-notebook-form]");
  const status = qs("[data-notebook-status]");
  const page = qs(".notebook__page", root);

  const state = { category: "all", page: 0, total: 0 };

  // category tabs (also the visual index)
  const tabDefs = [["all", { label: "everything", icon: "✿", color: "cream" }], ...Object.entries(CATEGORIES)];
  mount(
    tabs,
    ...tabDefs.map(([id, c]) =>
      h(
        "button",
        {
          type: "button",
          class: `nb-tab nb-tab--${c.color}`,
          "aria-pressed": id === "all" ? "true" : "false",
          dataset: { category: id },
          onclick: () => {
            state.category = id;
            state.page = 0;
            qsa(".nb-tab", tabs).forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.category === id)));
            load("next");
          },
        },
        h("span", { "aria-hidden": "true" }, c.icon),
        ` ${c.label}`
      )
    )
  );

  if (!supabaseConfigured()) {
    mount(list, emptyState(notConfiguredNote("notebook")));
    if (form) {
      form.querySelectorAll("input, textarea, select, button").forEach((el) => (el.disabled = true));
      status.textContent = "The notebook opens for contributions once it's connected.";
      status.dataset.kind = "info";
    }
    if (randomBtn) randomBtn.disabled = true;
    if (counter) counter.textContent = "0";
    return;
  }

  async function load(direction) {
    if (!reducedMotion() && direction) {
      page.classList.remove("turn-next", "turn-prev");
      void page.offsetWidth;
      page.classList.add(direction === "prev" ? "turn-prev" : "turn-next");
    }
    mount(list, loadingState("flipping pages"));
    try {
      const { notes, count } = await fetchNotes(state);
      state.total = count;
      if (state.category === "all" && counter) counter.textContent = String(count);
      if (!notes.length) {
        mount(list, emptyState(state.category === "all" ? "This notebook is still blank. Leave the very first note!" : "Nothing in this section yet. Be the first!"));
      } else {
        mount(list, ...notes.map(noteCard));
      }
      renderPager();
    } catch {
      mount(list, errorState("Couldn't open the notebook right now.", () => load()));
      mount(pager);
    }
  }

  function renderPager() {
    const pages = Math.max(1, Math.ceil(state.total / PER_PAGE));
    mount(
      pager,
      h("button", { type: "button", class: "btn btn--small", disabled: state.page === 0, onclick: () => (state.page--, load("prev")) }, "← previous page"),
      h("span", { class: "pager__num" }, `page ${state.page + 1} of ${pages}`),
      h("button", { type: "button", class: "btn btn--small", disabled: state.page + 1 >= pages, onclick: () => (state.page++, load("next")) }, "next page →")
    );
  }

  randomBtn?.addEventListener("click", async () => {
    randomBtn.disabled = true;
    mount(randomOut, loadingState("opening a random page"));
    try {
      const note = await fetchRandomNote();
      mount(randomOut, note ? h("ul", { class: "sticky-list sticky-list--single" }, noteCard(note, Math.floor(Math.random() * 7))) : emptyState("No pages to open yet!"));
    } catch {
      mount(randomOut, errorState("The notebook is stuck shut. Try again?"));
    } finally {
      randomBtn.disabled = false;
    }
  });

  if (form) initForm(form, status, () => load());
  load();
}

function initForm(form, status, refresh) {
  const content = form.elements.content;
  attachCounter(content, qs("[data-counter]", form));
  armForm(form);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const say = (msg, kind = "info") => {
      status.textContent = msg;
      status.dataset.kind = kind;
    };
    const name = cleanInput(form.elements.name.value, LIMITS.name) || null;
    const category = form.elements.category.value;
    const text = cleanInput(content.value, LIMITS.content);
    let link = cleanInput(form.elements.link.value, LIMITS.link) || null;

    if (!CATEGORIES[category]) return say("Pick a section for your note.", "error");
    if (text.length < 3) return say("Write a little more, at least a few words.", "error"), content.focus();
    if (link) {
      if (!/^https?:\/\//i.test(link)) link = `https://${link}`;
      try {
        const u = new URL(link);
        if (!/^https?:$/.test(u.protocol)) throw new Error();
      } catch {
        return say("That link doesn't look right. Try something like https://example.com", "error");
      }
    }

    if (isBot(form)) return say("Thank you! Your note is waiting to be glued in. ✿", "success"), form.reset();
    if (looksLikeSpam(`${name || ""} ${text}`)) return say("Please put links in the link field, not in the note itself.", "error");

    const limit = rateLimitCheck("notebook", { minSeconds: 45, maxPerDay: 5 });
    if (!limit.ok) return say(limit.reason, "error");

    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    say("Gluing your note into the notebook…");
    try {
      const client = await getPublicClient();
      const { error } = await client.from("notebook_entries").insert({ name, category, content: text, link });
      if (error) throw error;
      limit.commit();
      form.reset();
      qs("[data-counter]", form).textContent = `0 / ${LIMITS.content}`;
      say("Thank you! Your note is in the review tray and will be glued in once approved. ✿", "success");
      confetti(40);
      refresh?.();
    } catch (err) {
      say(friendlyError(err), "error");
    } finally {
      button.disabled = false;
      armForm(form);
    }
  });
}
