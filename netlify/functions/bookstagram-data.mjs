// Saves Rose's studio edits (calendar + studio data) in Netlify Blobs, behind the same password as the studio.
//   GET  /api/bookstagram/data/<name>   -> { base, savedAt, data }  or 404
//   POST /api/bookstagram/save/<name>   body { base, data }
// <name> is only ever "calendar" or "studio". Everything else is refused.
import { getStore } from "@netlify/blobs";

export const config = { path: "/api/bookstagram/*" };

const NAMES = new Set(["calendar", "studio"]);
const MAX_BYTES = 4_000_000;

const same = (a, b) => {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
};
// the edge function already checks this; checked again here so the function is never open by itself
const authorised = (req) => {
  const password = Netlify.env.get("BOOKSTAGRAM_PASSWORD");
  const user = Netlify.env.get("BOOKSTAGRAM_USER") || "rose";
  const h = req.headers.get("authorization") || "";
  if (!password || !h.startsWith("Basic ")) return false;
  let s = ""; try { s = atob(h.slice(6)); } catch { return false; }
  const i = s.indexOf(":");
  return i >= 0 && same(s.slice(0, i), user) && same(s.slice(i + 1), password);
};
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  if (!authorised(req)) return new Response("locked", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Rose studio"' } });
  const [, , , action, name] = new URL(req.url).pathname.split("/"); // "" api bookstagram <action> <name>
  if (!NAMES.has(name)) return json({ error: "unknown file" }, 404);
  const store = getStore("bookstagram");

  if (req.method === "GET" && action === "data") {
    const v = await store.get(name, { type: "json" });
    return v ? json(v) : json({ error: "no web edits yet" }, 404);
  }
  if (req.method === "POST" && action === "save") {
    const text = await req.text();
    if (text.length > MAX_BYTES) return json({ error: "too big" }, 413);
    let body; try { body = JSON.parse(text); } catch { return json({ error: "not JSON" }, 400); }
    const data = body?.data;
    if (!data || typeof data !== "object" || (name === "calendar" && !Array.isArray(data.posts))) return json({ error: "bad data" }, 400);
    const prev = await store.get(name, { type: "text" });
    if (prev) await store.set(name + ".prev", prev); // one step of undo
    await store.setJSON(name, { base: String(body.base || ""), savedAt: new Date().toISOString(), data });
    return json({ ok: true });
  }
  return json({ error: "not allowed" }, 405);
};
