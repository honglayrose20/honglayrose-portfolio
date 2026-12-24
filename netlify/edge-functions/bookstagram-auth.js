// Password gate for Rose's private studio copy.
// Covers honglayrose.com/bookstagram/* and bookstagram.honglayrose.com/*.
// The password is NOT in the code: set BOOKSTAGRAM_PASSWORD (and optionally BOOKSTAGRAM_USER)
// in Netlify > Site configuration > Environment variables. If it is not set, the studio stays locked.

const PROTECTED_HOST = "bookstagram.honglayrose.com";

export const isProtected = (url) => {
  const path = url.pathname.toLowerCase();
  return (
    url.hostname.toLowerCase() === PROTECTED_HOST ||
    path === "/bookstagram" ||
    path.startsWith("/bookstagram/") ||
    path.startsWith("/api/bookstagram/")
  );
};

// compare without bailing out early on the first different character
const same = (a, b) => {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
};

export const checkAuth = (header, user, password) => {
  if (!password) return false; // not configured: stay locked
  if (!header || !header.startsWith("Basic ")) return false;
  let decoded = "";
  try { decoded = atob(header.slice(6)); } catch { return false; }
  const i = decoded.indexOf(":");
  if (i < 0) return false;
  const okUser = same(decoded.slice(0, i), user);
  const okPass = same(decoded.slice(i + 1), password);
  return okUser && okPass;
};

const locked = (status, text) =>
  new Response(text, {
    status,
    headers: {
      "WWW-Authenticate": 'Basic realm="Rose studio", charset="UTF-8"',
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });

export default async (request, context) => {
  let url;
  try { url = new URL(request.url); } catch { return context.next(); }
  if (!isProtected(url)) return context.next(); // the rest of the portfolio is untouched
  try {
    const password = Netlify.env.get("BOOKSTAGRAM_PASSWORD");
    const user = Netlify.env.get("BOOKSTAGRAM_USER") || "rose";
    if (!password) return locked(401, "This studio is locked. The owner has not set a password yet.");
    if (!checkAuth(request.headers.get("authorization"), user, password)) {
      return locked(401, "Sign in to open Rose's studio.");
    }
    const response = await context.next();
    const out = new Response(response.body, response);
    out.headers.set("Cache-Control", "private, no-store");
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    return out;
  } catch {
    return locked(401, "Sign in to open Rose's studio."); // any error: stay locked
  }
};

export const config = { path: "/*" };
