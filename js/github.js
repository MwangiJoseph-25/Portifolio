/* github.js — public repositories from the GitHub REST API (no token needed).
   Unauthenticated requests are limited to 60/hour per visitor IP, so results
   are cached in localStorage and we avoid per-repo calls on page load.
   READMEs, full language breakdowns and analysis come from data/projects.json,
   which a GitHub Action generates (see scripts/generate-projects.mjs). */
import CONFIG from "./config.js";
import { cachedJSON } from "./utils.js";

export async function getRepos() {
  const { username, cacheMinutes, hideRepos = [] } = CONFIG.github;
  if (!username) throw new Error("No GitHub username configured in js/config.js");
  const url = `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated&type=owner`;
  const repos = await cachedJSON(`gh:${username}:repos`, url, cacheMinutes, {
    headers: { Accept: "application/vnd.github+json" },
  });
  const hidden = new Set(hideRepos.map((r) => r.toLowerCase()));
  return repos
    .filter((r) => !r.fork && !r.private && !hidden.has(r.name.toLowerCase()))
    .map((r) => ({
      name: r.name,
      title: prettyName(r.name),
      description: r.description || "",
      url: r.html_url,
      homepage: r.homepage || (r.has_pages ? `https://${username.toLowerCase()}.github.io/${r.name}/` : ""),
      language: r.language || "",
      topics: r.topics || [],
      stars: r.stargazers_count || 0,
      updated: r.pushed_at || r.updated_at,
      archived: r.archived,
    }))
    .sort((a, b) => new Date(b.updated) - new Date(a.updated));
}

/** "Kenya-Supermarket-Price_Comparison" → "Kenya Supermarket Price Comparison" */
export function prettyName(name) {
  return String(name)
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const LANGUAGE_COLORS = {
  Python: "var(--sky)",
  "Jupyter Notebook": "var(--orange)",
  JavaScript: "var(--sun)",
  TypeScript: "var(--sky)",
  HTML: "var(--pink)",
  CSS: "var(--lavender)",
  SQL: "var(--lime)",
  PLpgSQL: "var(--lime)",
  R: "var(--lavender)",
};
