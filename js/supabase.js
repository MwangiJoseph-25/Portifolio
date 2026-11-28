/* supabase.js — lazily loads the browser Supabase client from a CDN, only on
   pages that need it. Uses the PUBLIC anon/publishable key from config.js;
   Row Level Security in supabase/schema.sql decides what that key may do. */
import CONFIG from "./config.js";

const CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
let publicClient;
let adminClient;

export const supabaseConfigured = () => Boolean(CONFIG.supabase?.url && CONFIG.supabase?.anonKey);

async function create(options) {
  const { createClient } = await import(CDN);
  return createClient(CONFIG.supabase.url, CONFIG.supabase.anonKey, options);
}

/** Client for visitors: never keeps a login session, so it always acts as "anon". */
export async function getPublicClient() {
  if (!supabaseConfigured()) return null;
  publicClient ||= await create({ auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return publicClient;
}

/** Client for the moderation page: keeps the admin's login in its own storage slot. */
export async function getAdminClient() {
  if (!supabaseConfigured()) return null;
  adminClient ||= await create({ auth: { persistSession: true, storageKey: "corner-admin-auth" } });
  return adminClient;
}

/** Turn database errors into friendly sentences. */
export function friendlyError(error) {
  const msg = `${error?.message || ""} ${error?.hint || ""}`;
  if (/rate_limited/i.test(msg)) return "You've posted a few times in a row. Take a breather and try again in a few minutes.";
  if (/check constraint|violates/i.test(msg)) return "Something in the form doesn't fit the rules (too short or too long?).";
  if (/fetch|network|Failed to/i.test(msg)) return "Couldn't reach the server. Are you online?";
  return "Something went wrong saving that. Please try again later.";
}

export function notConfiguredNote(what) {
  return `The ${what} isn't connected yet. Add your Supabase URL and anon key in js/config.js (see README → Supabase setup).`;
}
