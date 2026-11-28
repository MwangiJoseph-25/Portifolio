#!/usr/bin/env node
/* generate-projects.mjs — builds data/projects.json from your public repos.

   Runs in GitHub Actions (see .github/workflows/update-projects.yml) or
   locally with `node scripts/generate-projects.mjs`. Not part of the website.

   1. Fetches public repos, their READMEs, language breakdowns and file trees.
   2. Ranks them:
        • with ANTHROPIC_API_KEY set → Claude reviews the repos and picks three
          that show different abilities, describing only what the README and
          files actually show;
        • without a key → a transparent heuristic (documentation, completeness,
          technical breadth, recency, demo link…) plus a diversity rule.
   3. Applies data/project-overrides.json (pinned + excluded always win).

   Environment:
     GITHUB_USERNAME     defaults to project-overrides.json "username"
     GITHUB_TOKEN        optional, raises the GitHub rate limit
     ANTHROPIC_API_KEY   optional, enables the AI review
     CLAUDE_MODEL        optional, defaults to claude-opus-5-5
*/
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data", "projects.json");
const OVERRIDES = path.join(ROOT, "data", "project-overrides.json");
const FEATURED = 3;

const overrides = JSON.parse(await readFile(OVERRIDES, "utf8").catch(() => "{}"));
const USER = process.env.GITHUB_USERNAME || overrides.username;
if (!USER) throw new Error("Set GITHUB_USERNAME or 'username' in data/project-overrides.json");

const ghHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "little-corner-project-curator",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function gh(url, { raw = false } = {}) {
  const res = await fetch(url.startsWith("http") ? url : `https://api.github.com${url}`, {
    headers: raw ? { ...ghHeaders, Accept: "application/vnd.github.raw" } : ghHeaders,
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${url}`);
  return raw ? res.text() : res.json();
}

/* ---------- collect ---------- */
const lower = (a) => (a || []).map((s) => s.toLowerCase());
const excluded = new Set(lower(overrides.excluded));
const pinned = lower(overrides.pinned);

const repos = (await gh(`/users/${USER}/repos?per_page=100&type=owner&sort=pushed`)).filter(
  (r) => !r.fork && !r.private && r.name.toLowerCase() !== USER.toLowerCase() && !excluded.has(r.name.toLowerCase())
);
console.log(`Found ${repos.length} candidate repositories for ${USER}`);

const LIB_HINTS = [
  "pandas", "numpy", "matplotlib", "seaborn", "plotly", "scikit-learn", "sklearn", "tensorflow", "keras", "pytorch",
  "streamlit", "flask", "fastapi", "django", "sqlalchemy", "postgresql", "mysql", "sqlite", "power bi", "dax",
  "excel", "requests", "beautifulsoup", "selenium", "opencv", "jupyter", "docker", "superset", "airflow", "dbt",
];

function readmeToText(md) {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstParagraph(md) {
  const paras = md
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^(#|!\[|<|\||```|\[!\[|---)/.test(p));
  const text = readmeToText(paras[0] || "");
  return text.length > 280 ? `${text.slice(0, 277).replace(/\s+\S*$/, "")}…` : text;
}

/** Bullet points under a "features / highlights / key findings / insights" heading. */
function readmeHighlights(md) {
  const lines = md.split("\n");
  const out = [];
  let inSection = false;
  for (const line of lines) {
    if (/^#{1,4}\s/.test(line)) {
      inSection = /(feature|highlight|key finding|finding|insight|what it does|result|overview of analysis)/i.test(line);
      continue;
    }
    if (inSection) {
      const m = line.match(/^\s*(?:[-*+]|\d+\.)\s+(.+)/);
      if (m) {
        const t = readmeToText(m[1]);
        if (t.length > 8 && t.length < 200) out.push(t);
      }
    }
    if (out.length >= 4) break;
  }
  return out;
}

function screenshotFrom(md, repo) {
  const branch = repo.default_branch;
  const m = md.match(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/) || md.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!m) return "";
  const src = m[1];
  if (/shields\.io|badge|badgen|img\.shields/i.test(src)) return "";
  if (/^https?:\/\//.test(src)) return src.replace("github.com", "raw.githubusercontent.com").replace("/blob/", "/");
  return `https://raw.githubusercontent.com/${repo.full_name}/${branch}/${src.replace(/^\.?\//, "")}`;
}

const dossiers = [];
for (const r of repos) {
  const [readme, languages, tree] = await Promise.all([
    gh(`/repos/${r.full_name}/readme`, { raw: true }).catch(() => null),
    gh(`/repos/${r.full_name}/languages`).catch(() => ({})),
    gh(`/repos/${r.full_name}/git/trees/${r.default_branch}?recursive=1`).catch(() => null),
  ]);
  const files = (tree?.tree || []).filter((n) => n.type === "blob").map((n) => n.path);
  const md = readme || "";
  const haystack = `${md}\n${files.join("\n")}`.toLowerCase();
  const libs = LIB_HINTS.filter((l) => haystack.includes(l));
  dossiers.push({
    repo: r.name,
    name: r.name.replace(/[-_]+/g, " ").trim(),
    description: r.description || firstParagraph(md),
    url: r.html_url,
    homepage: r.homepage || (r.has_pages ? `https://${USER.toLowerCase()}.github.io/${r.name}/` : ""),
    stars: r.stargazers_count,
    updated: r.pushed_at,
    topics: r.topics || [],
    languages,
    technologies: [...new Set([...Object.keys(languages), ...libs.map(titleCase)])].slice(0, 8),
    highlights: readmeHighlights(md),
    screenshot: screenshotFrom(md, r),
    readme: md,
    files,
  });
}

function titleCase(s) {
  const special = { "power bi": "Power BI", dax: "DAX", postgresql: "PostgreSQL", sqlite: "SQLite", mysql: "MySQL", fastapi: "FastAPI", opencv: "OpenCV", "scikit-learn": "scikit-learn", sklearn: "scikit-learn", numpy: "NumPy", pytorch: "PyTorch", tensorflow: "TensorFlow", sqlalchemy: "SQLAlchemy", dbt: "dbt" };
  return special[s] || s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- heuristic ranking ---------- */
function category(d) {
  const t = `${d.repo} ${d.readme} ${Object.keys(d.languages).join(" ")}`.toLowerCase();
  if (/tensorflow|keras|pytorch|classif|neural|cnn|model training|deep learning/.test(t)) return "ml";
  if (/power ?bi|\.pbix|dashboard|tableau|superset/.test(t)) return "bi";
  if (/streamlit|flask|fastapi|django|html|javascript/.test(t)) return "app";
  if (/\bsql\b|postgres|query|queries/.test(t)) return "sql";
  if (/api|scrap|json|pipeline|etl/.test(t)) return "data-eng";
  return "analysis";
}

function score(d) {
  const readmeWords = readmeToText(d.readme).split(" ").filter(Boolean).length;
  const s = {
    documentation: Math.min(readmeWords / 400, 1) * 3,
    completeness:
      (d.files.length > 3 ? 1 : 0) +
      (d.files.some((f) => /requirements|environment\.yml|pyproject|package\.json/i.test(f)) ? 0.75 : 0) +
      (d.files.some((f) => /test/i.test(f)) ? 0.5 : 0) +
      (d.description ? 0.5 : 0),
    breadth: Math.min(d.technologies.length / 5, 1) * 2,
    demo: d.homepage ? 1 : 0,
    visuals: d.screenshot ? 0.5 : 0,
    highlights: Math.min(d.highlights.length, 3) * 0.3,
    recency: Math.max(0, 1 - (Date.now() - new Date(d.updated)) / (365 * 86400000)),
    stars: Math.min(Math.log2(1 + d.stars) * 0.25, 0.75), // a small signal only
  };
  return Object.values(s).reduce((a, b) => a + b, 0);
}

function heuristicPick(list) {
  const ranked = list.map((d) => ({ d, s: score(d), c: category(d) })).sort((a, b) => b.s - a.s);
  const chosen = [];
  const usedCats = new Set();
  for (const x of ranked) if (chosen.length < FEATURED && !usedCats.has(x.c)) chosen.push(x), usedCats.add(x.c);
  for (const x of ranked) if (chosen.length < FEATURED && !chosen.includes(x)) chosen.push(x);
  return chosen.map((x) => x.d.repo);
}

/* ---------- AI ranking (optional) ---------- */
async function aiPick(list) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const { z } = await import("zod");
  const { zodOutputFormat } = await import("@anthropic-ai/sdk/helpers/zod");

  const Pick = z.object({
    featured: z
      .array(
        z.object({
          repo: z.string().describe("Exact repository name from the list"),
          name: z.string().describe("Human-friendly project name"),
          description: z.string().describe("1–2 sentences, grounded in the README"),
          problem: z.string().describe("The problem the project addresses, as the README describes it"),
          highlights: z.array(z.string()).describe("2–4 technical highlights visible in the README or file list"),
          technologies: z.array(z.string()),
          reason: z.string().describe("Why this was chosen and which ability it demonstrates"),
        })
      )
      .describe("Exactly three projects"),
  });

  const brief = list.map((d) => ({
    repo: d.repo,
    description: d.description,
    languages: d.languages,
    topics: d.topics,
    stars: d.stars,
    updated: d.updated,
    has_demo: Boolean(d.homepage),
    files: d.files.slice(0, 80),
    readme: d.readme.slice(0, 6000),
  }));

  const client = new Anthropic();
  const response = await client.messages.parse({
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: zodOutputFormat(Pick) },
    system:
      "You curate the featured projects section of a developer's personal portfolio. You only state facts that appear in the provided README text, file list or metadata. Never invent features, results, metrics, users or capabilities. If the README is thin, keep the description modest and say only what is visible.",
    messages: [
      {
        role: "user",
        content: `Here are the public repositories as JSON:\n\n${JSON.stringify(brief)}\n\nChoose the best ${FEATURED} projects to feature. Judge technical complexity, originality, creativity, real-world usefulness, problem-solving, code quality, documentation, completeness and technical relevance. Do not simply pick the most-starred repos. Pick three that demonstrate different abilities (for example analysis, dashboards/BI, machine learning, SQL, data engineering, apps). Use the exact repository names.`,
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error(`AI review unavailable (stop_reason: ${response.stop_reason})`);
  }
  const known = new Set(list.map((d) => d.repo));
  return response.parsed_output.featured.filter((p) => known.has(p.repo)).slice(0, FEATURED);
}

/* ---------- assemble ---------- */
let method = "heuristic";
let featuredNames = heuristicPick(dossiers);
const aiNotes = new Map();

if (process.env.ANTHROPIC_API_KEY && dossiers.length) {
  try {
    const picks = await aiPick(dossiers);
    if (picks.length) {
      method = "ai";
      featuredNames = picks.map((p) => p.repo);
      picks.forEach((p) => aiNotes.set(p.repo, p));
    }
  } catch (err) {
    console.warn(`AI review failed, using heuristic ranking instead: ${err.message}`);
  }
}

// pinned repos first, then the ranking, never more than FEATURED
const byName = new Map(dossiers.map((d) => [d.repo.toLowerCase(), d]));
const order = [...pinned.filter((n) => byName.has(n)).map((n) => byName.get(n).repo), ...featuredNames];
const finalNames = [...new Set(order)].slice(0, FEATURED);

const publicShape = (d) => {
  const ai = aiNotes.get(d.repo);
  return {
    repo: d.repo,
    name: ai?.name || d.name,
    description: ai?.description || d.description,
    problem: ai?.problem || "",
    highlights: ai?.highlights?.length ? ai.highlights : d.highlights,
    technologies: ai?.technologies?.length ? ai.technologies : d.technologies,
    url: d.url,
    homepage: d.homepage,
    screenshot: d.screenshot,
    stars: d.stars,
    updated: d.updated,
    ...(ai?.reason ? { reason: ai.reason } : {}),
  };
};

const output = {
  generated_at: new Date().toISOString(),
  method,
  username: USER,
  featured: finalNames.map((n) => publicShape(byName.get(n.toLowerCase()))),
  others: dossiers.filter((d) => !finalNames.includes(d.repo)).map(publicShape),
};

await writeFile(OUT, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Wrote ${path.relative(ROOT, OUT)} (${method}): ${finalNames.join(", ")}`);
