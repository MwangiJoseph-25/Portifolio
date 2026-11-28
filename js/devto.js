/* devto.js — fetch published articles from the public Dev.to API.
   Responses are cached in localStorage for CONFIG.devto.cacheMinutes, so a
   new article shows up automatically once the cache expires. */
import CONFIG from "./config.js";
import { h, cachedJSON, formatDate, qs, mount, loadingState, emptyState, errorState } from "./utils.js";

const API = "https://dev.to/api/articles";

export async function getArticles() {
  const { username, cacheMinutes } = CONFIG.devto;
  if (!username || /^\[/.test(username)) throw new Error("No Dev.to username configured in js/config.js");
  const all = [];
  // The API pages at up to 1000 per page; 2 pages is plenty for a personal blog.
  for (let pageNo = 1; pageNo <= 2; pageNo++) {
    const url = `${API}?username=${encodeURIComponent(username)}&per_page=100&page=${pageNo}`;
    const batch = await cachedJSON(`devto:${username}:${pageNo}`, url, cacheMinutes);
    if (!Array.isArray(batch)) break;
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all
    .filter((a) => a && a.published_at && a.url)
    .map(normalise)
    .sort((a, b) => new Date(b.published) - new Date(a.published));
}

function normalise(a) {
  const tags = Array.isArray(a.tag_list) ? a.tag_list : String(a.tag_list || a.tags || "").split(",").map((t) => t.trim()).filter(Boolean);
  return {
    id: a.id,
    title: a.title,
    description: a.description || "",
    url: a.url,
    cover: a.cover_image || a.social_image || "",
    published: a.published_at,
    readingTime: a.reading_time_minutes || null,
    tags,
    reactions: a.public_reactions_count || 0,
    comments: a.comments_count || 0,
  };
}

const TILTS = ["-1.2deg", "0.8deg", "-0.4deg", "1.4deg"];
const TAPES = ["pink", "sky", "sun", "lime", "lavender"];

/** An article rendered as a zine clipping. */
export function articleCard(article, index = 0) {
  const titleId = `article-${article.id}`;
  return h(
    "article",
    { class: "clipping", style: { "--tilt": TILTS[index % TILTS.length] }, "aria-labelledby": titleId },
    h("span", { class: `tape tape--${TAPES[index % TAPES.length]}`, "aria-hidden": "true" }),
    article.cover
      ? h(
          "div",
          { class: "clipping__cover" },
          h("img", { src: article.cover, alt: "", loading: "lazy", decoding: "async", width: "1000", height: "420" })
        )
      : h("div", { class: "clipping__cover clipping__cover--blank", "aria-hidden": "true" }, "✎"),
    h(
      "div",
      { class: "clipping__body" },
      h(
        "p",
        { class: "clipping__meta" },
        h("time", { datetime: article.published }, formatDate(article.published)),
        article.readingTime ? h("span", {}, ` · ${article.readingTime} min read`) : null
      ),
      h("h3", { class: "clipping__title", id: titleId }, h("a", { href: article.url, target: "_blank", rel: "noopener" }, article.title)),
      article.description ? h("p", { class: "clipping__desc" }, article.description) : null,
      article.tags.length ? h("ul", { class: "tags", "aria-label": "Tags" }, article.tags.map((t) => h("li", { class: "tag" }, `#${t}`))) : null
    )
  );
}

/* ---------- writing page ---------- */

const writingList = qs("[data-writing-list]");
const tagBar = qs("[data-writing-tags]");

if (writingList) {
  const state = { articles: [], tag: "all" };

  const render = () => {
    const shown = state.tag === "all" ? state.articles : state.articles.filter((a) => a.tags.includes(state.tag));
    mount(writingList, ...(shown.length ? shown.map(articleCard) : [emptyState("Nothing with that tag yet.")]));
  };

  const renderTags = () => {
    const counts = {};
    state.articles.forEach((a) => a.tags.forEach((t) => (counts[t] = (counts[t] || 0) + 1)));
    const tags = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    mount(
      tagBar,
      ...[["all", state.articles.length], ...tags].map(([t, n]) =>
        h(
          "button",
          {
            type: "button",
            class: "chip",
            "aria-pressed": String(state.tag === t),
            onclick: () => {
              state.tag = t;
              renderTags();
              render();
            },
          },
          t === "all" ? "everything" : `#${t}`,
          h("span", { class: "chip__count" }, n)
        )
      )
    );
  };

  const load = async () => {
    mount(writingList, loadingState("fetching articles from dev.to"));
    try {
      state.articles = await getArticles();
      if (!state.articles.length) {
        mount(writingList, emptyState("No articles published yet. Check back soon!"));
        return;
      }
      const count = qs("[data-writing-count]");
      if (count) count.textContent = String(state.articles.length);
      renderTags();
      render();
    } catch {
      mount(writingList, errorState("Couldn't reach dev.to right now.", load));
    }
  };
  load();
}
