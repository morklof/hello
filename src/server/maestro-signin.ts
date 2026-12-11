import {createHash, createHmac, randomBytes, timingSafeEqual}
  from "node:crypto";
import {db}                             from "./db";
import type {UserRow}                   from "./session";
import {newSessionToken, sessionCookie} from "./session";

// «Maestro-ээр нэвтрэх» — the door for the app's owner and staff.
//
// ⛔ Server only: imported inside the /auth/maestro/* route handlers, never
// by a file the browser loads.
//
// maestro is the provider (OAuth code + PKCE over HTTPS against
// MAESTRO_SSO_ISSUER, accounts.maestro.living). The app learns WHO signed
// in — sub (the maestro user id), email, name — and keeps the person in its
// OWN users table, found by sub. maestro writes MAESTRO_SSO_* into the env
// by itself; MAESTRO_SSO_OWNERS lists the maestro people who made this app
// (its creator, its org's editors): they are its admins from their first
// sign-in, with no password and no account to make first.
//
// maestro shows the preview in an iframe, where the door cannot work (its
// cookie is a third-party one there, Google and GitHub refuse to be framed).
// So framed, the sign-in runs in a popup, and the popup hands a one-time
// code back to the frame, which makes its OWN session with it (?frame=1).

const env  = (k: string) => (process.env[k] ?? "").trim();
const b64u = (b: Buffer) => b.toString("base64url");
const sha  = (s: string) => createHash("sha256").update(s).digest("hex");
const PATH = "/auth/maestro";

/** The env maestro writes; without it the button is not shown. */
export const enabled = (): boolean =>
  !!(env("MAESTRO_SSO_ISSUER") && env("MAESTRO_SSO_CLIENT_ID")
    && env("MAESTRO_SSO_CLIENT_SECRET"));

// Behind nginx: the scheme and host the BROWSER used. The redirect_uri must
// be exactly one the door lists (maestro registers the preview's and every
// deployment domain's).
function origin(req: Request): string {
  const u     = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
    || u.protocol.replace(":", "");
  const host  = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    || req.headers.get("host") || u.host;
  return `${proto}://${host}`;
}
const redirectUri = (req: Request) =>
  origin(req) + (env("MAESTRO_SSO_REDIRECT_PATH") || `${PATH}/callback`);
const https = (req: Request) => origin(req).startsWith("https:");

// The sign-in's own short cookies, only ever sent back to /auth/maestro.
const temp = (name: string, value: string, req: Request, maxAge = 600) =>
  `${name}=${value}; Path=${PATH}; HttpOnly; SameSite=Lax; `
  + `Max-Age=${maxAge}` + (https(req) ? "; Secure" : "");

function readCookie(req: Request, name: string): string {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return "";
}

const back = (why: string) => new Response(null, {status: 302,
  headers: {location: `/?maestro_error=${encodeURIComponent(why)}`}});

/** GET /auth/maestro/start — off to the door. `?frame=1`: from a popup the
 *  preview's frame opened. */
export async function start(req: Request): Promise<Response> {
  if (!enabled()) return back("off");
  const state     = b64u(randomBytes(16));
  const verifier  = b64u(randomBytes(32));
  const challenge = b64u(createHash("sha256").update(verifier).digest());
  const to = `${env("MAESTRO_SSO_ISSUER")}/api/sso/authorize?`
    + new URLSearchParams({
      client_id             : env("MAESTRO_SSO_CLIENT_ID"),
      redirect_uri          : redirectUri(req),
      state,
      code_challenge        : challenge,
      code_challenge_method : "S256",
    });
  const framed = new URL(req.url).searchParams.get("frame") === "1";
  const h = new Headers({location: to});
  h.append("set-cookie", temp("mso_state", state, req));
  h.append("set-cookie", temp("mso_verifier", verifier, req));
  h.append("set-cookie", temp("mso_frame", framed ? "1" : "", req,
    framed ? 600 : 0));
  return new Response(null, {status: 302, headers: h});
}

interface Identity {
  iss: string; aud: string; sub: string; email: string;
  email_verified: boolean; name: string | null; exp: number;
}

// HS256 with OUR secret: only the door, which holds it too, could sign it.
function verify(idToken: string): Identity {
  const [head, body, sig] = idToken.split(".");
  const want = createHmac("sha256", env("MAESTRO_SSO_CLIENT_SECRET"))
    .update(`${head}.${body}`).digest();
  const got  = Buffer.from(sig ?? "", "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want))
    throw new Error("bad signature");
  const id = JSON.parse(Buffer.from(body ?? "", "base64url").toString());
  if (id.iss !== env("MAESTRO_SSO_ISSUER")) throw new Error("bad iss");
  if (id.aud !== env("MAESTRO_SSO_CLIENT_ID")) throw new Error("bad aud");
  if (!(id.exp > Date.now() / 1000)) throw new Error("expired");
  if (!id.sub) throw new Error("no sub");
  return id;
}

const owners = () => new Set(env("MAESTRO_SSO_OWNERS").split(",")
  .map((x) => x.trim()).filter(Boolean));

/**
 * The person in THIS app's users: by sub; else, the door having checked the
 * e-mail, the account with that e-mail (linked now); else a new one with no
 * password. A maestro person listed in MAESTRO_SSO_OWNERS is made admin
 * every time — nobody else is made admin here.
 */
async function findOrMake(id: Identity): Promise<number> {
  const email = String(id.email ?? "").trim().toLowerCase();
  const admin = owners().has(id.sub);
  const role  = admin ? {role: "admin"} : {};
  const bySub = await db()<UserRow>("users").where({maestro_sub: id.sub})
    .first();
  if (bySub) {
    if (admin) await db()("users").where({id: bySub.id}).update(role);
    return bySub.id;
  }
  const byMail = email && id.email_verified
    ? await db()<UserRow>("users").where({email}).whereNull("maestro_sub")
      .first()
    : undefined;
  if (byMail) {
    // ⛔ The password goes: anyone can sign up with an e-mail that is not
    // theirs, and the real person linking it by maestro (an owner: as
    // admin) must not leave that stranger a way in.
    await db()("users").where({id: byMail.id})
      .update({maestro_sub: id.sub, password_hash: null, ...role});
    return byMail.id;
  }
  const [row] = await db()<UserRow>("users").insert({
    email         : email || `${id.sub}@maestro.invalid`,
    name          : id.name ?? "",
    role          : admin ? "admin" : "user",
    maestro_sub   : id.sub,
    password_hash : null,
  }).returning("id");
  return (row as {id: number}).id;
}

/** GET /auth/maestro/callback — the door sent the person back. */
export async function callback(req: Request): Promise<Response> {
  const u = new URL(req.url);
  if (u.searchParams.get("error")) return back("maestro");
  const code  = u.searchParams.get("code") ?? "";
  const state = u.searchParams.get("state") ?? "";
  if (!code || !state || state !== readCookie(req, "mso_state"))
    return back("state");
  // Server to server. No Origin header: the door refuses a page.
  const r = await fetch(`${env("MAESTRO_SSO_ISSUER")}/api/sso/token`, {
    method  : "POST",
    headers : {"content-type": "application/json"},
    body    : JSON.stringify({
      client_id     : env("MAESTRO_SSO_CLIENT_ID"),
      client_secret : env("MAESTRO_SSO_CLIENT_SECRET"),
      code,
      code_verifier : readCookie(req, "mso_verifier"),
      redirect_uri  : redirectUri(req),
    }),
  }).catch(() => null);
  if (!r?.ok) return back("token");
  let id: Identity;
  try {
    id = verify(String((await r.json()).id_token ?? ""));
  } catch {
    return back("token");
  }
  const userId = await findOrMake(id);
  const clear  = (h: Headers) => {
    for (const n of ["mso_state", "mso_verifier", "mso_frame"])
      h.append("set-cookie", temp(n, "", req, 0));
    return h;
  };

  if (readCookie(req, "mso_frame") === "1") {
    // The popup: no session here — a one-time code the frame redeems.
    const one = b64u(randomBytes(32));
    await db()("signin_codes").insert({
      code_hash  : sha(one),
      user_id    : userId,
      expires_at : new Date(Date.now() + 2 * 60_000),
    });
    const h = clear(new Headers({
      "content-type"  : "text/html; charset=utf-8",
      "cache-control" : "no-store",
    }));
    return new Response(handBack(one), {status: 200, headers: h});
  }
  const token = await newSessionToken(userId);
  const h     = clear(new Headers({location: "/"}));
  h.append("set-cookie", sessionCookie(token, https(req), false));
  return new Response(null, {status: 302, headers: h});
}

// The popup's page: the code to the frame that opened it, then close. No
// opener (Google's COOP can cut it): the popup signs ITSELF in.
const handBack = (code: string) => `<!doctype html><meta charset="utf-8">
<p>Нэвтэрч байна…</p>
<script>
  const code = ${JSON.stringify(code)};
  if (window.opener) {
    window.opener.postMessage({type: "maestro-signin", code},
      location.origin);
    window.close();
  } else location.replace("${PATH}/redeem?code=" + encodeURIComponent(code));
</script>`;

/** /auth/maestro/redeem — POST {code} from the frame (its own session,
 *  partitioned), GET ?code= from a popup with no opener. */
export async function redeem(req: Request): Promise<Response> {
  const post = req.method === "POST";
  const code = post
    ? String((await req.json().catch(() => ({})))?.code ?? "")
    : new URL(req.url).searchParams.get("code") ?? "";
  const row = code
    ? await db()("signin_codes").where({code_hash: sha(code)})
      .where("expires_at", ">", new Date()).first("user_id")
    : undefined;
  if (code) await db()("signin_codes").where({code_hash: sha(code)}).delete();
  if (!row) return post ? new Response(null, {status: 400}) : back("code");
  const token = await newSessionToken(row.user_id as number);
  // ⛔ Inside maestro's frame a Lax cookie is never sent: None + Partitioned.
  const h = new Headers(post ? {} : {location: "/"});
  h.append("set-cookie", sessionCookie(token, https(req), post));
  return new Response(null, {status: post ? 204 : 302, headers: h});
}
