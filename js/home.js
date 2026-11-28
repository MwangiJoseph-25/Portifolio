/* home.js — fills the homepage from config.js and the live integrations. */
import CONFIG from "./config.js";
import { h, qs, mount, text, visible, loadingState, emptyState, errorState } from "./utils.js";
import { socialLinks } from "./main.js";
import { getArticles, articleCard } from "./devto.js";
import { getFeaturedProjects, projectCard } from "./projects.js";
import { fetchNotes, noteCard } from "./notebook.js";
import { supabaseConfigured } from "./supabase.js";

/* hero */
mount(qs("[data-name]"), CONFIG.name);
mount(qs("[data-intro]"), CONFIG.intro);
mount(qs("[data-role]"), CONFIG.role);
const avatar = qs("[data-avatar] img");
if (avatar) {
  avatar.src = CONFIG.avatar;
  avatar.alt = CONFIG.avatarAlt;
}

const avail = qs("[data-availability]");
if (avail) {
  avail.dataset.status = CONFIG.availability.status;
  mount(avail, h("i", { class: "dot", "aria-hidden": "true" }), CONFIG.availability.text);
}

mount(
  qs("[data-socials]"),
  ...socialLinks().map((l, i) =>
    h(
      "li",
      {},
      h(
        "a",
        { class: `sticker-link sticker-link--${i}`, href: l.href, rel: "me noopener", target: l.external ? "_blank" : null },
        h("span", { class: "sticker-link__icon", "aria-hidden": "true" }, l.icon),
        l.label
      )
    )
  )
);

mount(qs("[data-builds]"), ...visible(CONFIG.whatIBuild).map((b) => h("li", {}, text(b))));
mount(qs("[data-interests]"), ...visible(CONFIG.currentInterests).map((i, n) => h("li", { class: `chip chip--${n % 6}` }, text(i))));

/* latest writing (3) */
const writing = qs("[data-home-writing]");
async function loadWriting() {
  mount(writing, loadingState("fetching fresh ink from dev.to"));
  try {
    const articles = (await getArticles()).slice(0, CONFIG.devto.homepageCount);
    mount(writing, ...(articles.length ? articles.map(articleCard) : [emptyState("No articles yet. Soon!")]));
  } catch {
    mount(writing, errorState("Couldn't reach dev.to right now.", loadWriting));
  }
}
loadWriting();

/* featured projects (3) */
const projects = qs("[data-home-projects]");
async function loadProjects() {
  mount(projects, loadingState("opening the filing cabinet"));
  const { featured } = await getFeaturedProjects();
  mount(projects, ...(featured.length ? featured.map(projectCard) : [emptyState("Projects are on their way.")]));
}
loadProjects();

/* notebook peek */
const peek = qs("[data-home-notebook]");
async function loadPeek() {
  if (!supabaseConfigured()) {
    mount(peek, emptyState("The visitors' notebook is waiting for its first page."));
    return;
  }
  mount(peek, loadingState("peeking into the notebook"));
  try {
    const { notes, count } = await fetchNotes({ limit: 3 });
    mount(qs("[data-home-notebook-count]"), String(count));
    mount(peek, ...(notes.length ? notes.map(noteCard) : [emptyState("No notes yet. Yours could be the first!")]));
  } catch {
    mount(peek, errorState("Couldn't open the notebook right now.", loadPeek));
  }
}
loadPeek();
