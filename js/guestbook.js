/* guestbook.js — "leave a little note". Entries are stored in Supabase,
   start as "pending" and only appear once approved on admin.html. */
import { h, qs, mount, formatDate, loadingState, emptyState, errorState, rateLimitCheck, looksLikeSpam, armForm, isBot, cleanInput, attachCounter } from "./utils.js";
import { getPublicClient, supabaseConfigured, friendlyError, notConfiguredNote } from "./supabase.js";
import { confetti } from "./main.js";

export const STICKERS = {
  star: "★",
  heart: "♥",
  flower: "✿",
  smile: "☺",
  sparkle: "✦",
  coffee: "☕",
};
const CARD_COLORS = ["sun", "pink", "sky", "lime", "lavender", "orange"];
const LIMITS = { name: 40, message: 500 };

export async function fetchGuestbook(limit = 30) {
  const db = await getPublicClient();
  if (!db) return null;
  const { data, error } = await db
    .from("guestbook_entries")
    .select("id, name, message, sticker, created_at")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

export function guestbookCard(entry, index = 0) {
  return h(
    "li",
    { class: `postcard postcard--${CARD_COLORS[index % CARD_COLORS.length]}`, style: { "--tilt": `${((index * 37) % 5) - 2}deg` } },
    h("span", { class: "postcard__stamp", "aria-hidden": "true" }, STICKERS[entry.sticker] || "✉"),
    h("p", { class: "postcard__message" }, entry.message),
    h(
      "p",
      { class: "postcard__from" },
      "— ",
      h("strong", {}, entry.name),
      h("time", { datetime: entry.created_at }, ` · ${formatDate(entry.created_at)}`)
    )
  );
}

async function renderEntries(list) {
  mount(list, loadingState("unfolding the pages"));
  try {
    const entries = await fetchGuestbook();
    if (!entries?.length) {
      mount(list, emptyState("No notes yet. Be the first to sign the book!"));
      return;
    }
    mount(list, ...entries.map(guestbookCard));
  } catch {
    mount(list, errorState("Couldn't load the guestbook right now.", () => renderEntries(list)));
  }
}

function initForm(form, status) {
  const message = form.elements.message;
  attachCounter(message, qs("[data-counter]", form));
  armForm(form);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const say = (msg, kind = "info") => {
      status.textContent = msg;
      status.dataset.kind = kind;
    };

    const name = cleanInput(form.elements.name.value, LIMITS.name);
    const text = cleanInput(message.value, LIMITS.message);
    const sticker = form.elements.sticker.value || null;

    if (!name) return say("Please add your name (a nickname is fine).", "error"), form.elements.name.focus();
    if (text.length < 2) return say("Your note is a little too short.", "error"), message.focus();

    // Bots: pretend it worked and do nothing.
    if (isBot(form)) return say("Thank you! Your note is waiting for approval. ✿", "success"), form.reset();
    if (looksLikeSpam(`${name} ${text}`)) return say("Links aren't allowed in the guestbook. Please remove them.", "error");

    const limit = rateLimitCheck("guestbook", { minSeconds: 60, maxPerDay: 3 });
    if (!limit.ok) return say(limit.reason, "error");

    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    say("Signing the book…");
    try {
      const db = await getPublicClient();
      const { error } = await db.from("guestbook_entries").insert({ name, message: text, sticker });
      if (error) throw error;
      limit.commit();
      form.reset();
      qs("[data-counter]", form).textContent = `0 / ${LIMITS.message}`;
      say(`Thank you, ${name}! Your note is tucked in the book and will appear once I've read it. ✿`, "success");
      confetti(40);
    } catch (err) {
      say(friendlyError(err), "error");
    } finally {
      button.disabled = false;
      armForm(form);
    }
  });
}

/* ---------- guestbook page ---------- */
const form = qs("[data-guestbook-form]");
const list = qs("[data-guestbook-list]");
const status = qs("[data-guestbook-status]");

if (form && list) {
  if (!supabaseConfigured()) {
    form.querySelectorAll("input, textarea, select, button").forEach((el) => (el.disabled = true));
    status.textContent = notConfiguredNote("guestbook");
    status.dataset.kind = "info";
    mount(list, emptyState("The guestbook opens as soon as it's connected to its database."));
  } else {
    initForm(form, status);
    renderEntries(list);
  }
}
