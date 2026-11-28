/* admin.js — moderation desk for the guestbook and the visitors' notebook.
   Sign in with the Supabase user you added to public.admins. Database
   policies (not this page) are what actually stop non-admins. */
import { h, qs, mount, formatDate, loadingState, emptyState, errorState } from "./utils.js";
import { getAdminClient, supabaseConfigured, notConfiguredNote } from "./supabase.js";
import { CATEGORIES } from "./notebook.js";

const TABLES = {
  guestbook_entries: { label: "guestbook", body: (r) => r.message, extra: (r) => (r.sticker ? `sticker: ${r.sticker}` : "") },
  notebook_entries: {
    label: "notebook",
    body: (r) => r.content,
    extra: (r) => [CATEGORIES[r.category]?.label, r.link].filter(Boolean).join(" · "),
  },
};

const loginBox = qs("[data-admin-login]");
const desk = qs("[data-admin-desk]");
const status = qs("[data-admin-status]");
const state = { table: "guestbook_entries", filter: "pending" };
let db;

const say = (msg, kind = "info") => {
  status.textContent = msg;
  status.dataset.kind = kind;
};

async function boot() {
  if (!supabaseConfigured()) {
    say(notConfiguredNote("moderation desk"));
    loginBox.hidden = true;
    return;
  }
  db = await getAdminClient();
  const { data } = await db.auth.getSession();
  if (data.session) await enterDesk();
  else loginBox.hidden = false;

  qs("[data-admin-form]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    say("Signing in…");
    const { error } = await db.auth.signInWithPassword({ email: form.elements.email.value.trim(), password: form.elements.password.value });
    if (error) return say("Sign-in failed. Check the email and password.", "error");
    form.reset();
    await enterDesk();
  });
}

async function enterDesk() {
  const { data: isAdmin, error } = await db.rpc("is_admin");
  if (error || !isAdmin) {
    say("You're signed in, but this account isn't in the admins table.", "error");
    await db.auth.signOut();
    loginBox.hidden = false;
    desk.hidden = true;
    return;
  }
  loginBox.hidden = true;
  desk.hidden = false;
  say("Signed in. Welcome back, moderator. ✿", "success");
  qs("[data-admin-signout]").onclick = async () => {
    await db.auth.signOut();
    location.reload();
  };
  renderControls();
  load();
}

function renderControls() {
  const tabs = (items, key) =>
    items.map(([value, label]) =>
      h(
        "button",
        {
          type: "button",
          class: "chip",
          "aria-pressed": String(state[key] === value),
          onclick: () => {
            state[key] = value;
            renderControls();
            load();
          },
        },
        label
      )
    );
  mount(
    qs("[data-admin-controls]"),
    h("div", { class: "chip-row", role: "group", "aria-label": "Table" }, tabs(Object.entries(TABLES).map(([k, v]) => [k, v.label]), "table")),
    h("div", { class: "chip-row", role: "group", "aria-label": "Status" }, tabs([["pending", "pending"], ["approved", "approved"], ["rejected", "rejected"]], "filter"))
  );
}

async function load() {
  const list = qs("[data-admin-list]");
  mount(list, loadingState("loading entries"));
  const { data, error } = await db.from(state.table).select("*").eq("status", state.filter).order("created_at", { ascending: false }).limit(100);
  if (error) return mount(list, errorState(`Couldn't load entries: ${error.message}`, load));
  if (!data.length) return mount(list, emptyState(`No ${state.filter} ${TABLES[state.table].label} entries.`));
  mount(list, ...data.map(row));
}

function row(r) {
  const t = TABLES[state.table];
  const act = (label, fn, cls = "") => h("button", { type: "button", class: `btn btn--small ${cls}`, onclick: fn }, label);
  const setStatus = (s) => async () => {
    const { error } = await db.from(state.table).update({ status: s }).eq("id", r.id);
    if (error) return say(`Update failed: ${error.message}`, "error");
    say(`Marked as ${s}.`, "success");
    load();
  };
  const remove = async () => {
    if (!window.confirm("Delete this entry for good?")) return;
    const { error } = await db.from(state.table).delete().eq("id", r.id);
    if (error) return say(`Delete failed: ${error.message}`, "error");
    say("Deleted.", "success");
    load();
  };
  return h(
    "li",
    { class: "mod-item" },
    h("p", { class: "mod-item__meta" }, h("strong", {}, r.name || "anonymous"), ` · ${formatDate(r.created_at, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`, t.extra(r) ? ` · ${t.extra(r)}` : ""),
    h("p", { class: "mod-item__body" }, t.body(r)),
    h(
      "p",
      { class: "mod-item__actions" },
      r.status !== "approved" ? act("✔ approve", setStatus("approved")) : null,
      r.status !== "rejected" ? act("✖ reject", setStatus("rejected"), "btn--alt") : null,
      act("🗑 delete", remove, "btn--danger")
    )
  );
}

boot().catch(() => say("Couldn't start the moderation desk.", "error"));
