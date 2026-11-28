# my little corner of the internet ✿

A colourful, retro-inspired personal site for **Joseph Mwangi Njuguna**: projects, writing, a guestbook and a shared visitors' notebook.

It's plain **HTML + CSS + vanilla JavaScript**. There's no framework, no build step and no server, so it deploys straight to GitHub Pages.

```
/
├── index.html  about.html  projects.html  writing.html  notebook.html
├── guestbook.html  now.html  contact.html  admin.html  404.html
├── css/        style.css · responsive.css · animations.css
├── js/
│   ├── config.js      ← all your personal info and settings
│   ├── main.js        header, footer, theme switcher, clock, easter eggs
│   ├── utils.js       safe DOM builder, caching, spam checks
│   ├── devto.js       Dev.to articles (+ writing page)
│   ├── github.js      GitHub repos
│   ├── projects.js    featured projects (+ projects page)
│   ├── supabase.js    lazy Supabase client
│   ├── guestbook.js   notebook.js   home.js   pages.js   admin.js
├── data/
│   ├── projects.json            generated featured projects
│   └── project-overrides.json   your manual pins / exclusions
├── assets/     images · icons · fonts
├── supabase/schema.sql          tables + security policies
├── scripts/generate-projects.mjs  project curator (runs in GitHub Actions)
├── .github/workflows/           deploy + weekly project update
├── sitemap.xml  robots.txt  .nojekyll
```

---

## 1. Run it locally

The site uses ES modules, so you need a local web server (double-clicking the HTML file won't work):

```bash
cd path/to/this/folder
python3 -m http.server 8000
# open http://localhost:8000
```

## 2. Make it yours: `js/config.js`

Everything personal lives in **`js/config.js`**: name, intro, links, availability badge, interests, random thoughts, About page, Now page and integrations.

Anything written as `"[edit: ...]"` is a **placeholder**. On `localhost` it shows with a dashed outline so you can spot it. On the live site, placeholders are hidden automatically: sections that only contain placeholders disappear, and an unfilled Now page says "check back soon". Still to fill in:

- About page: photo caption, what motivates you, hobbies, fun facts
- Now page: everything (building, learning, exploring, reading, interests, goals)
- Random thoughts: add your own

**Profile photo:** put it at `assets/images/me.jpg` (square works best) and set `avatar` and `about.photo` to `"assets/images/me.jpg"`.

## 3. Writing (Dev.to)

Already set up for `joseph_mwangi_3ae1f57a132`. Articles are fetched from the public Dev.to API in the browser and cached in `localStorage` for 60 minutes (`devto.cacheMinutes`). New articles appear on their own once the cache expires, so there's nothing to update by hand. The homepage shows the 3 most recent.

## 4. Projects (GitHub + curated featured three)

- **All repositories** on the projects page are fetched live from the GitHub API (cached for 60 minutes; forks and anything in `github.hideRepos` are hidden).
- **The three featured projects** come from `data/projects.json`, which `scripts/generate-projects.mjs` generates. It reads every public repo's README, languages and file list, then picks three projects that show *different* abilities:
  - **With an Anthropic API key**, Claude (`claude-opus-5-5`) reviews the repos for complexity, originality, usefulness, documentation and completeness. It's told to describe only what the README and files actually show.
  - **Without a key**, a transparent heuristic is used (documentation, completeness, technical breadth, demo link, recency, with stars counted only a little), plus a rule that the three picks come from different categories.
- **Manual control:** edit `data/project-overrides.json`:
  ```json
  { "username": "MwangiJoseph-25", "pinned": ["Kenya-Supermarket-Price-Comparison"], "excluded": ["SQL-Practice"] }
  ```
  Pinned repos always appear first, and excluded repos never appear. The website applies these straight away; regenerate to refill the empty slots.
- **Run the curator yourself:** `node scripts/generate-projects.mjs` (heuristic mode needs no dependencies). For AI mode: `npm install --prefix scripts`, then `ANTHROPIC_API_KEY=... node scripts/generate-projects.mjs`.
- **Live demo links** come from the repo's "Website" field (or GitHub Pages). **Screenshots** come from the first image in the README.

## 5. Guestbook + Visitors' Notebook (Supabase)

Both features need a free [Supabase](https://supabase.com) project. Until it's connected, the forms stay disabled and show a friendly "not connected yet" message.

1. Create a Supabase project.
2. Open **SQL Editor → New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
4. **Authentication → Users → Add user**: create your own admin login (email + password).
5. Make that user an admin. In the SQL Editor, run:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
6. **Project Settings → API**: copy the **Project URL** and the **anon / publishable** key into `js/config.js`:
   ```js
   supabase: { url: "https://xxxx.supabase.co", anonKey: "sb_publishable_..." },
   ```
   ⚠️ Never paste the **service_role / secret** key anywhere in this repo. Everything in `js/` is public.

**Moderation:** go to `/admin.html` (it's not linked anywhere and is excluded from search engines) and sign in. New entries arrive as **pending**. You can approve, reject or delete them. Only approved entries are shown publicly.

**How it's protected:**

| Layer | What it does |
|---|---|
| Row Level Security | Visitors can only *insert* entries and *read approved ones*. Only users in `public.admins` can see pending entries, approve or delete. |
| Insert trigger | Forces every new entry to `pending`, whatever the browser sends. |
| Rate limiting (database) | Max 3 posts per visitor per 10 minutes and 10 per day, per table, plus a 60/hour cap for the whole table. Visitors are identified by a salted hash of their IP; the IP itself is never stored. |
| CHECK constraints | Name ≤ 40 characters, guestbook note ≤ 500, notebook note ≤ 280, links must be `http(s)`. |
| Column grants | Visitors can never read the visitor-hash column. |
| Browser checks | Hidden honeypot field, a "filled in too fast" check, link and spam-word filter, and a per-browser cooldown. |
| Safe rendering | All visitor text is inserted with `textContent` (no `innerHTML`); links are restricted to `http(s)` and get `rel="nofollow ugc noopener"`. |

## 6. Optional contact form

`contact.html` shows a "write me an email" button by default. To use a real form, create a free [Formspree](https://formspree.io) form and paste its endpoint into `contactFormEndpoint` in `config.js`.

## 7. Deploy to GitHub Pages

1. Create a repository on GitHub. The config assumes it's called **`little-corner`**. If you use another name, see step 5.
2. Push this folder to the `main` branch:
   ```bash
   git init && git add . && git commit -m "My little corner"
   git branch -M main
   git remote add origin https://github.com/MwangiJoseph-25/little-corner.git
   git push -u origin main
   ```
3. On GitHub, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
   The included `deploy.yml` workflow publishes the site on every push to `main`. (Alternatively, choose "Deploy from a branch → main → / (root)". That also works because the site has no build step.)
4. The site will be live at `https://mwangijoseph-25.github.io/little-corner/`.
5. **Using a different repo name?** Replace `little-corner` in `sitemap.xml`, `robots.txt`, the `og:`/`canonical` tags in each HTML file, and `siteUrl` in `config.js`:
   ```bash
   grep -rl "little-corner/" --include=*.html --include=*.xml --include=*.txt --include=config.js . | xargs sed -i '' 's#little-corner/#YOUR-REPO/#g'
   ```
   All internal links and asset paths are relative, so nothing else needs changing. The custom `404.html` works out the repository path by itself. If you use a custom domain or a `username.github.io` repo, set `FORCE_BASE = "/"` at the top of `404.html`.

### Weekly project refresh (optional)

`.github/workflows/update-projects.yml` regenerates `data/projects.json` every Monday, and whenever you click **Actions → Update featured projects → Run workflow**. It commits only when something changed, then redeploys.

- For AI-curated picks, add a repository secret: **Settings → Secrets and variables → Actions → New repository secret** → `ANTHROPIC_API_KEY`. The key is used only inside GitHub Actions and never reaches the browser.
- Optionally add a repository *variable* `CLAUDE_MODEL` to use a different model.
- With no key, the workflow still runs, using the heuristic ranking.

## 8. Little extras

- **Themes:** daylight, midnight and bubblegum (button in the top bar; your choice is remembered).
- **Reduced motion:** every animation is turned off when the visitor's system asks for less motion.
- **Easter eggs:** the Konami code (↑↑↓↓←→←→BA), typing `hello` on any page, clicking the avatar five times, and a note in the browser console.
- **Fonts** load from Google Fonts. To self-host them, see `assets/fonts/README.txt`.

Made by hand, with no cookies and no trackers. ♥
