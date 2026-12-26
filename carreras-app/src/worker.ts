import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { FILES, BUILD } from "./static";

type Env = {
  DB: D1Database;
  SETUP_TOKEN?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_ID?: string;
  WHATSAPP_TEMPLATE?: string;
  REMINDER_DAYS?: string;
  GEO_BASE?: string;
  COPIAS?: KVNamespace;
  VAPID_PUBLIC?: string;
  VAPID_PRIVATE?: string;
  VAPID_SUBJECT?: string;
};
type User = {
  id: string; email: string; name: string; phone: string | null; role: "admin" | "client" | "driver";
  active: number; notify_email: number; notify_whatsapp: number; staff?: string | null;
  viewer?: { id: string; name: string }; // administrador que está usando la vista de cliente
};
type Vars = { user: User };
type C = Context<{ Bindings: Env; Variables: Vars }>;

const app = new Hono<{ Bindings: Env; Variables: Vars }>();
const enc = new TextEncoder();
const now = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0, 10);
const eur = (c: number) => (c / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const SESSION_DAYS = 30;

async function sha256(s: string) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(s))); }
async function hashPass(pass: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, key, 256);
  return hex(bits);
}
function safeEq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const err = (c: C, msg: string, status = 400) => c.json({ error: msg }, status as 400);
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const cents = (v: unknown) => { const n = Math.round(Number(v) * 100); return Number.isFinite(n) ? n : NaN; };
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const coord = (v: unknown, max: number) => { const n = Number(v); return v !== "" && v !== null && v !== undefined && Number.isFinite(n) && Math.abs(n) <= max ? Math.round(n * 1e6) / 1e6 : null; };
const coords = (b: Record<string, unknown>) => ({
  pickup_lat: coord(b.pickup_lat, 90), pickup_lng: coord(b.pickup_lng, 180), dropoff_lat: coord(b.dropoff_lat, 90), dropoff_lng: coord(b.dropoff_lng, 180),
});
const phoneE164 = (p: string | null) => (p ? p.replace(/[^\d]/g, "") : "");

async function createSession(c: C, userId: string) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await c.env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").bind(await sha256(token), userId, exp).run();
  setCookie(c, "sid", token, { httpOnly: true, secure: true, sameSite: "Strict", path: "/", maxAge: SESSION_DAYS * 86400 });
}

// ---- Protección básica: solo JSON en escrituras (frena CSRF junto con SameSite=Strict)
app.use("/api/*", async (c, next) => {
  if (["POST", "PATCH", "PUT", "DELETE"].includes(c.req.method) && !(c.req.header("content-type") || "").includes("application/json"))
    return err(c, "Content-Type inválido", 415);
  await next();
});

// ---- Registro de cambios: toda escritura correcta de un usuario con sesión queda anotada (sin contraseñas ni imágenes)
const AUDIT_SKIP = /^\/api\/(login|logout|setup|invite|notifications|drv\/location|password)/;
app.use("/api/*", async (c, next) => {
  const m = c.req.method;
  if (m === "GET" || AUDIT_SKIP.test(c.req.path)) return next();
  let detail = "";
  try {
    const b = (await c.req.raw.clone().json()) as Record<string, unknown>;
    for (const k of ["password", "current", "next", "data", "token", "password2"]) delete b[k];
    detail = JSON.stringify(b).slice(0, 400);
  } catch { /* sin cuerpo */ }
  await next();
  const u = c.get("user");
  if (!u || c.res.status >= 300) return;
  const parts = c.req.path.split("/").filter(Boolean);
  const id = parts.find((x) => /^[0-9a-f-]{36}$/.test(x)) || null;
  const action = `${m} ${c.req.path.replace(/[0-9a-f-]{36}/g, ":id")}`;
  c.executionCtx.waitUntil(c.env.DB.prepare("INSERT INTO audit(at,user_id,user_name,action,entity,entity_id,detail) VALUES(?,?,?,?,?,?,?)")
    .bind(now(), u.viewer?.id || u.id, u.viewer ? `${u.viewer.name} (como ${u.name})` : u.name, action, parts[2] || parts[1] || null, id, detail || null).run().catch(() => null));
});

// En la vista de cliente el administrador no puede tocar lo personal del cliente (contraseña, perfil, avisos al móvil, borrar datos)
const VIEW_BLOCK = /^\/api\/(password|profile|push\/|client\/delete-request)/;
const auth = async (c: C, next: () => Promise<void>) => {
  const tok = getCookie(c, "sid");
  if (!tok) return err(c, "No has iniciado sesión", 401);
  const th = await sha256(tok);
  const u = await c.env.DB.prepare(
    `SELECT u.id,u.email,u.name,u.phone,CASE WHEN u.staff='driver' THEN 'driver' ELSE u.role END role,u.active,u.notify_email,u.notify_whatsapp,u.staff,s.view_as
     FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`
  ).bind(th, now()).first<User & { view_as: string | null }>();
  if (!u || !u.active) return err(c, "Sesión no válida", 401);
  // Vista de cliente: solo el administrador principal puede usar la app como uno de sus clientes
  if (u.view_as && u.role === "admin" && !u.staff) {
    const cl = await c.env.DB.prepare("SELECT id,email,name,phone,role,active,notify_email,notify_whatsapp,staff FROM users WHERE id=? AND role='client' AND active=1").bind(u.view_as).first<User>();
    if (cl) {
      if (c.req.method !== "GET" && VIEW_BLOCK.test(c.req.path)) return err(c, "Estás en la vista de cliente: esto solo lo puede cambiar el propio cliente", 403);
      c.set("user", { ...cl, viewer: { id: u.id, name: u.name } } as User); await next(); return;
    }
    await c.env.DB.prepare("UPDATE sessions SET view_as=NULL WHERE token_hash=?").bind(th).run();
  }
  c.set("user", u);
  await next();
};
const adminOnly = async (c: C, next: () => Promise<void>) => {
  if (c.get("user").role !== "admin") return err(c, "Solo el administrador", 403);
  await next();
};
app.use("/api/admin/*", auth as never, adminOnly as never);
app.use("/api/client/*", auth as never);
app.use("/api/notifications/*", auth as never);
app.use("/api/notifications", auth as never);
app.use("/api/me", auth as never);
app.use("/api/pulse", auth as never);
app.use("/api/password", auth as never);

// ---- Vista de cliente del administrador: entrar y volver
app.post("/api/admin/view-as", async (c) => {
  const u = c.get("user"), b = await c.req.json().catch(() => ({}));
  if (u.staff) return err(c, "Solo el administrador principal", 403);
  const cl = await c.env.DB.prepare("SELECT id,name FROM users WHERE id=? AND role='client' AND active=1").bind(str(b.client_id, 60)).first<{ id: string; name: string }>();
  if (!cl) return err(c, "Cliente no encontrado o inactivo", 404);
  await c.env.DB.prepare("UPDATE sessions SET view_as=? WHERE token_hash=?").bind(cl.id, await sha256(getCookie(c, "sid") || "")).run();
  return c.json({ ok: true, name: cl.name });
});
app.post("/api/view-as/exit", async (c) => {
  const tok = getCookie(c, "sid");
  if (!tok) return err(c, "No has iniciado sesión", 401);
  await c.env.DB.prepare("UPDATE sessions SET view_as=NULL WHERE token_hash=?").bind(await sha256(tok)).run();
  return c.json({ ok: true });
});

// ---- Alta del primer administrador (solo si no hay usuarios y con SETUP_TOKEN)
app.post("/api/setup", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const n = await c.env.DB.prepare("SELECT COUNT(*) n FROM users").first<{ n: number }>();
  if (n!.n > 0) return err(c, "Ya está configurada", 403);
  if (!c.env.SETUP_TOKEN || !safeEq(str(b.token, 200), c.env.SETUP_TOKEN)) return err(c, "Token de configuración incorrecto", 403);
  const email = str(b.email).toLowerCase(), pass = str(b.password, 200), name = str(b.name, 100);
  if (!/^\S+@\S+\.\S+$/.test(email) || pass.length < 10 || !name) return err(c, "Datos inválidos (contraseña mínima de 10 caracteres)");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  await c.env.DB.prepare("INSERT INTO users(id,email,name,role,pass_hash,pass_salt,created_at) VALUES(?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), email, name, "admin", await hashPass(pass, salt), salt, now()).run();
  return c.json({ ok: true });
});

app.post("/api/login", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const email = str(b.email).toLowerCase(), pass = str(b.password, 200);
  const since = new Date(Date.now() - 15 * 60e3).toISOString();
  const tries = await c.env.DB.prepare("SELECT COUNT(*) n FROM login_attempts WHERE email=? AND at>?").bind(email, since).first<{ n: number }>();
  if (tries!.n >= 8) return err(c, "Demasiados intentos. Espera 15 minutos.", 429);
  const u = await c.env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first<User & { pass_hash: string; pass_salt: string }>();
  const ok = u && u.active && safeEq(await hashPass(pass, u.pass_salt), u.pass_hash);
  if (!ok) {
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO login_attempts(email,at) VALUES(?,?)").bind(email, now()),
      c.env.DB.prepare("DELETE FROM login_attempts WHERE at<?").bind(since),
    ]);
    return err(c, "Correo o contraseña incorrectos", 401);
  }
  await createSession(c, u!.id);
  return c.json({ ok: true, role: u!.staff === "driver" ? "driver" : u!.role });
});

app.post("/api/logout", async (c) => {
  const tok = getCookie(c, "sid");
  if (tok) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256(tok)).run();
  deleteCookie(c, "sid", { path: "/" });
  return c.json({ ok: true });
});

app.get("/api/me", async (c) => {
  const u = c.get("user");
  const n = await c.env.DB.prepare("SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read=0").bind(u.id).first<{ n: number }>();
  const av = await c.env.DB.prepare("SELECT avatar_v FROM users WHERE id=?").bind(u.id).first<{ avatar_v: number }>();
  return c.json({ user: { id: u.id, name: u.name, email: u.email, role: u.role, avatar_v: av?.avatar_v || 0 }, unread: n!.n, viewer: u.viewer || null });
});

app.post("/api/password", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const u = c.get("user");
  const row = await c.env.DB.prepare("SELECT pass_hash,pass_salt FROM users WHERE id=?").bind(u.id).first<{ pass_hash: string; pass_salt: string }>();
  if (!safeEq(await hashPass(str(b.current, 200), row!.pass_salt), row!.pass_hash)) return err(c, "La contraseña actual no coincide", 403);
  const np = str(b.next, 200);
  if (np.length < 10) return err(c, "Mínimo 10 caracteres");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  await c.env.DB.prepare("UPDATE users SET pass_hash=?,pass_salt=? WHERE id=?").bind(await hashPass(np, salt), salt, u.id).run();
  return c.json({ ok: true });
});

// ---- Notificaciones (app + correo + WhatsApp)
type Ctx = { waitUntil(p: Promise<unknown>): void };
type Target = { id: string; name: string; email: string; phone: string | null; notify_email: number; notify_whatsapp: number };
async function notify(env: Env, ctx: Ctx, target: { id: string; name: string; email: string; phone: string | null; notify_email: number; notify_whatsapp: number }, title: string, body: string) {
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,body,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(), target.id, title, body, now()).run();
  const e = env;
  const jobs: Promise<unknown>[] = [];
  if (target.notify_email && e.RESEND_API_KEY && e.EMAIL_FROM) {
    jobs.push(fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.EMAIL_FROM, to: target.email, subject: title, text: `Hola ${target.name},\n\n${body}\n\nPuedes ver el detalle en tu cuenta.` }),
    }).catch(() => null));
  }
  if (target.notify_whatsapp && e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_ID && phoneE164(target.phone)) {
    jobs.push(fetch(`https://graph.facebook.com/v21.0/${e.WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${e.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to: phoneE164(target.phone), type: "template",
        template: { name: e.WHATSAPP_TEMPLATE || "aviso_carreras", language: { code: "es" },
          components: [{ type: "body", parameters: [{ type: "text", text: `${title}. ${body}`.replace(/\s+/g, " ").slice(0, 900) }] }] },
      }),
    }).catch(() => null));
  }
  jobs.push(sendPush(env, target.id).catch(() => null));
  ctx.waitUntil(Promise.all(jobs));
}

// ---- Pulso: firma barata de los datos para refrescar la app en vivo
app.get("/api/pulse", async (c) => {
  const u = c.get("user");
  const q = u.role === "driver"
    ? c.env.DB.prepare(`SELECT (SELECT COUNT(*)||':'||COALESCE(MAX(status_at),'') FROM trips WHERE driver_id=?1)||'|'||(SELECT COUNT(*) FROM trip_requests WHERE status='pending' AND (pref_driver_id IS NULL OR pref_driver_id=?1))||'|'||
        (SELECT COUNT(*) FROM payments WHERE received_by=?1 AND settled_at IS NULL)||'|'||(SELECT COUNT(*) FROM notifications WHERE user_id=?1 AND read=0) sig`).bind(u.id)
    : u.role === "admin"
    ? c.env.DB.prepare(`SELECT (SELECT COUNT(*)||':'||COALESCE(SUM(amount_cents),0)||':'||COALESCE(MAX(status_at),'') FROM trips)||'|'||(SELECT COUNT(*)||':'||COALESCE(SUM(amount_cents),0) FROM payments)||'|'||
        (SELECT COUNT(*) FROM trip_requests WHERE status='pending')||'|'||(SELECT COUNT(*) FROM expenses)||'|'||(SELECT COUNT(*) FROM users)||'|'||
        (SELECT COUNT(*) FROM notifications WHERE user_id=?1 AND read=0) sig`).bind(u.id)
    : c.env.DB.prepare(`SELECT (SELECT COUNT(*)||':'||COALESCE(SUM(amount_cents),0)||':'||COALESCE(MAX(status_at),'')||':'||COALESCE(MAX(created_at),'') FROM trips WHERE client_id=?1)||'|'||
        (SELECT COUNT(*)||':'||COALESCE(SUM(amount_cents),0) FROM payments WHERE client_id=?1)||'|'||
        (SELECT COUNT(*)||':'||COALESCE(MAX(answered_at),'') FROM trip_requests WHERE client_id=?1)||'|'||
        (SELECT COUNT(*) FROM notifications WHERE user_id=?1 AND read=0) sig`).bind(u.id);
  const r = await q.first<{ sig: string }>();
  const unread = Number(r!.sig.split("|").pop());
  return c.json({ sig: r!.sig, unread });
});

app.get("/api/notifications", async (c) => {
  const r = await c.env.DB.prepare("SELECT id,title,body,read,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(c.get("user").id).all();
  return c.json({ items: r.results });
});
app.post("/api/notifications/read", async (c) => {
  await c.env.DB.prepare("UPDATE notifications SET read=1 WHERE user_id=?").bind(c.get("user").id).run();
  return c.json({ ok: true });
});

// ---- Consultas compartidas
const TRIP_SQL = `SELECT t.id,t.client_id,t.trip_date,t.trip_time,t.driver_id,t.status,t.status_at,t.rating,t.rating_note,(SELECT name FROM users WHERE id=t.driver_id) driver_name,t.pickup,t.pickup_lat,t.pickup_lng,t.dropoff_lat,t.dropoff_lng,t.dropoff,t.amount_cents,t.notes,
  COALESCE((SELECT SUM(a.amount_cents) FROM allocations a WHERE a.trip_id=t.id),0) paid_cents,
  (SELECT MAX(p.pay_date) FROM allocations a JOIN payments p ON p.id=a.payment_id WHERE a.trip_id=t.id) last_pay_date
  FROM trips t`;
async function clientTotals(db: D1Database, clientId: string) {
  const r = await db.prepare(
    `SELECT COALESCE((SELECT SUM(amount_cents) FROM trips WHERE client_id=?1),0) charged,
            COALESCE((SELECT SUM(amount_cents) FROM payments WHERE client_id=?1),0) paid`
  ).bind(clientId).first<{ charged: number; paid: number }>();
  return { charged_cents: r!.charged, paid_cents: r!.paid, pending_cents: r!.charged - r!.paid };
}
async function listTrips(db: D1Database, clientId: string | null, status: string) {
  const where = clientId ? "WHERE t.client_id=?" : "";
  const rows = (await db.prepare(`${TRIP_SQL} ${where} ORDER BY t.trip_date DESC, t.trip_time DESC, t.created_at DESC LIMIT 1000`).bind(...(clientId ? [clientId] : [])).all<Record<string, number | string>>()).results;
  const out = rows.map((t) => ({ ...t, pending_cents: (t.amount_cents as number) - (t.paid_cents as number) }));
  if (status === "pending") return out.filter((t) => t.pending_cents > 0);
  if (status === "paid") return out.filter((t) => t.pending_cents === 0);
  return out;
}
async function listPayments(db: D1Database, clientId: string) {
  return (await db.prepare(
    `SELECT p.id,p.pay_date,p.amount_cents,p.method,p.note,p.receipt_no,
       (SELECT GROUP_CONCAT(t.trip_date||' · '||t.pickup||' → '||t.dropoff, ' | ') FROM allocations a JOIN trips t ON t.id=a.trip_id WHERE a.payment_id=p.id) applied_to
     FROM payments p WHERE p.client_id=? ORDER BY p.pay_date DESC, p.created_at DESC LIMIT 1000`
  ).bind(clientId).all()).results;
}

// ---- Cliente
app.get("/api/client/summary", async (c) => {
  const u = c.get("user");
  if (u.role !== "client") return err(c, "Solo clientes", 403);
  const trips = await listTrips(c.env.DB, u.id, "all") as unknown as { trip_date: string; amount_cents: number; paid_cents: number; pending_cents: number }[];
  const pend = trips.filter((t) => t.pending_cents > 0), paid = trips.filter((t) => t.pending_cents === 0);
  const last = await c.env.DB.prepare("SELECT pay_date, amount_cents FROM payments WHERE client_id=? ORDER BY pay_date DESC, created_at DESC LIMIT 1").bind(u.id).first<{ pay_date: string; amount_cents: number }>();
  return c.json({
    ...(await clientTotals(c.env.DB, u.id)),
    trips_total: trips.length,
    trips_pending: pend.length, trips_partial: pend.filter((t) => t.paid_cents > 0).length, trips_paid: paid.length,
    paid_trips_cents: paid.reduce((a, t) => a + t.amount_cents, 0),
    oldest_unpaid: pend.length ? pend.map((t) => t.trip_date).sort()[0] : null,
    last_payment: last || null,
    month_trips: trips.filter((t) => t.trip_date.startsWith(today().slice(0, 7))).length,
  });
});
app.get("/api/client/trips", async (c) => {
  const u = c.get("user");
  if (u.role !== "client") return err(c, "Solo clientes", 403);
  return c.json({ items: await listTrips(c.env.DB, u.id, c.req.query("status") || "all") });
});
app.get("/api/client/payments", async (c) => {
  const u = c.get("user");
  if (u.role !== "client") return err(c, "Solo clientes", 403);
  return c.json({ items: await listPayments(c.env.DB, u.id) });
});

// ---- Admin: resumen
app.get("/api/admin/summary", async (c) => {
  const month = today().slice(0, 7);
  const db = c.env.DB;
  const months: string[] = [];
  const d0 = new Date(today().slice(0, 7) + "-01T12:00:00Z");
  for (let i = 5; i >= 0; i--) { const d = new Date(d0); d.setUTCMonth(d.getUTCMonth() - i); months.push(d.toISOString().slice(0, 7)); }
  const [tot, m, top, ser, req] = await Promise.all([
    db.prepare(`SELECT COALESCE((SELECT SUM(amount_cents) FROM trips),0) - COALESCE((SELECT SUM(amount_cents) FROM payments),0) pending`).first<{ pending: number }>(),
    db.prepare(`SELECT COALESCE((SELECT SUM(amount_cents) FROM trips WHERE trip_date LIKE ?1||'%'),0) charged,
                       COALESCE((SELECT COUNT(*) FROM trips WHERE trip_date LIKE ?1||'%'),0) trips,
                       COALESCE((SELECT SUM(amount_cents) FROM payments WHERE pay_date LIKE ?1||'%'),0) collected`).bind(month).first<{ charged: number; trips: number; collected: number }>(),
    db.prepare(`SELECT u.id,u.name,u.avatar_v,
        COALESCE((SELECT SUM(amount_cents) FROM trips WHERE client_id=u.id),0) - COALESCE((SELECT SUM(amount_cents) FROM payments WHERE client_id=u.id),0) pending_cents,
        (SELECT MIN(t.trip_date) FROM trips t WHERE t.client_id=u.id AND t.amount_cents > COALESCE((SELECT SUM(a.amount_cents) FROM allocations a WHERE a.trip_id=t.id),0)) oldest_unpaid
        FROM users u WHERE u.role='client' ORDER BY pending_cents DESC LIMIT 5`).all(),
    db.prepare(`SELECT substr(trip_date,1,7) m, 'c' k, SUM(amount_cents) v FROM trips WHERE trip_date >= ?1 GROUP BY m
                UNION ALL SELECT substr(pay_date,1,7), 'p', SUM(amount_cents) FROM payments WHERE pay_date >= ?1 GROUP BY 1
                UNION ALL SELECT substr(exp_date,1,7), 'e', SUM(amount_cents) FROM expenses WHERE exp_date >= ?1 GROUP BY 1`).bind(months[0] + "-01").all<{ m: string; k: string; v: number }>(),
    db.prepare("SELECT COUNT(*) n FROM trip_requests WHERE status='pending'").first<{ n: number }>(),
  ]);
  const series = months.map((mm) => {
    const g = (k: string) => ser.results.find((r) => r.m === mm && r.k === k)?.v || 0;
    return { month: mm, charged_cents: g("c"), collected_cents: g("p"), expenses_cents: g("e") };
  });
  return c.json({ pending_cents: tot!.pending, month_charged_cents: m!.charged, month_trips: m!.trips, month_collected_cents: m!.collected, month_expenses_cents: series[5].expenses_cents, series, pending_requests: req!.n, top_debtors: top.results.filter((r) => (r.pending_cents as number) > 0) });
});

// ---- Admin: clientes
app.get("/api/admin/clients", async (c) => {
  const r = await c.env.DB.prepare(
    `SELECT u.id,u.name,u.email,u.phone,u.active,u.notify_email,u.notify_whatsapp,u.pass_set,u.avatar_v,u.created_at,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE client_id=u.id),0) charged_cents,
       COALESCE((SELECT SUM(amount_cents) FROM payments WHERE client_id=u.id),0) paid_cents
     FROM users u WHERE u.role='client' ORDER BY u.name`
  ).all<Record<string, number | string>>();
  return c.json({ items: r.results.map((x) => ({ ...x, pending_cents: (x.charged_cents as number) - (x.paid_cents as number) })) });
});
app.post("/api/admin/clients", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const name = str(b.name, 100), email = str(b.email).toLowerCase(), phone = str(b.phone, 30) || null;
  let pass = str(b.password, 200);
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return err(c, "Indica nombre y un correo válido");
  if (pass && pass.length < 8) return err(c, "La contraseña debe tener al menos 8 caracteres");
  const invite = !pass;
  if (invite) pass = hex(crypto.getRandomValues(new Uint8Array(32)));
  if (await c.env.DB.prepare("SELECT 1 FROM users WHERE email=?").bind(email).first()) return err(c, "Ese correo ya existe", 409);
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO users(id,email,name,phone,role,pass_hash,pass_salt,notify_email,notify_whatsapp,consent_at,created_at,pass_set) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id, email, name, phone, "client", await hashPass(pass, salt), salt, b.notify_email === false ? 0 : 1, b.notify_whatsapp && phone ? 1 : 0, b.consent ? now() : null, now(), invite ? 0 : 1).run();
  return c.json({ id, ...(invite ? await createInvite(c, id) : {}) });
});
app.patch("/api/admin/clients/:id", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const id = c.req.param("id");
  const cur = await c.env.DB.prepare("SELECT * FROM users WHERE id=? AND role='client'").bind(id).first<Record<string, unknown>>();
  if (!cur) return err(c, "Cliente no encontrado", 404);
  const name = str(b.name, 100) || (cur.name as string);
  const phone = b.phone !== undefined ? str(b.phone, 30) || null : (cur.phone as string | null);
  const flag = (v: unknown, d: unknown) => (v === undefined ? (d as number) : v ? 1 : 0);
  let email = cur.email as string;
  if (b.email !== undefined && str(b.email).toLowerCase() !== email) {
    email = str(b.email).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return err(c, "Correo no válido");
    if (await c.env.DB.prepare("SELECT 1 FROM users WHERE email=? AND id<>?").bind(email, id).first()) return err(c, "Ese correo ya lo usa otra cuenta", 409);
  }
  const note = b.admin_note !== undefined ? str(b.admin_note, 1000) || null : (cur.admin_note as string | null);
  await c.env.DB.prepare("UPDATE users SET name=?,phone=?,email=?,admin_note=?,active=?,notify_email=?,notify_whatsapp=? WHERE id=?")
    .bind(name, phone, email, note, flag(b.active, cur.active), flag(b.notify_email, cur.notify_email), flag(b.notify_whatsapp, cur.notify_whatsapp), id).run();
  if (b.active === false) await c.env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(id).run();
  return c.json({ ok: true });
});
app.post("/api/admin/clients/:id/password", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const pass = str(b.password, 200);
  if (pass.length < 8) return err(c, "Mínimo 8 caracteres");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const id = c.req.param("id");
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET pass_hash=?,pass_salt=?,pass_set=1 WHERE id=? AND role='client'").bind(await hashPass(pass, salt), salt, id),
    c.env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(id),
  ]);
  return c.json({ ok: true });
});
app.get("/api/admin/clients/:id", async (c) => {
  const id = c.req.param("id");
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,active,notify_email,notify_whatsapp,pass_set,avatar_v,admin_note,created_at,consent_at FROM users WHERE id=? AND role='client'").bind(id).first();
  if (!cl) return err(c, "Cliente no encontrado", 404);
  return c.json({ client: cl, totals: await clientTotals(c.env.DB, id), trips: await listTrips(c.env.DB, id, "all"), payments: await listPayments(c.env.DB, id) });
});
app.post("/api/admin/clients/:id/reminder", async (c) => {
  const id = c.req.param("id");
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,notify_whatsapp FROM users WHERE id=? AND role='client' AND active=1").bind(id).first<Target>();
  if (!cl) return err(c, "Cliente no encontrado", 404);
  const t = await clientTotals(c.env.DB, id);
  if (t.pending_cents <= 0) return err(c, "Este cliente no tiene saldo pendiente");
  await notify(c.env, c.executionCtx, cl, "Recordatorio de saldo pendiente", `Tienes un saldo pendiente de ${eur(t.pending_cents)}.`);
  await c.env.DB.prepare("UPDATE users SET last_reminder_at=? WHERE id=?").bind(now(), id).run();
  return c.json({ ok: true });
});

// ---- Admin: carreras
app.get("/api/admin/trips", async (c) => c.json({ items: await listTrips(c.env.DB, null, c.req.query("status") || "all") }));
function tripFields(b: Record<string, unknown>) {
  const tt = str(b.trip_time, 5), trip_time = /^\d{2}:\d{2}$/.test(tt) ? tt : null;
  const trip_date = str(b.trip_date, 10) || today(), pickup = str(b.pickup), dropoff = str(b.dropoff), amount = cents(b.amount), notes = str(b.notes, 500) || null;
  if (!isDate(trip_date) || !pickup || !dropoff || !(amount > 0)) return null;
  const driver_id = str(b.driver_id, 60) || null;
  const st = str(b.status, 20), status = TRIP_STATUS.includes(st) ? st : trip_date > today() ? "programada" : "completada";
  return { trip_date, trip_time, pickup, dropoff, amount, notes, driver_id, status, ...coords(b) };
}
const TRIP_STATUS = ["programada", "en_camino", "en_curso", "completada"];
async function validDriver(db: D1Database, id: string | null) {
  if (!id) return true;
  return !!(await db.prepare("SELECT 1 FROM users WHERE id=? AND role='admin' AND active=1").bind(id).first());
}
async function driverInfo(db: D1Database, id: string | null) {
  if (!id) return null;
  const d = await db.prepare("SELECT u.name,u.phone,u.driver_vehicle,u.driver_plate,u.staff FROM users u WHERE id=?").bind(id).first<{ name: string; phone: string | null; driver_vehicle: string | null; driver_plate: string | null; staff: string | null }>();
  if (!d) return null;
  if (!d.staff) { const b = await getBusiness(db); return { name: b.biz_name || d.name, vehicle: b.vehicle, plate: b.plate, phone: b.biz_phone || d.phone || "" }; }
  return { name: d.name, vehicle: d.driver_vehicle || "", plate: d.driver_plate || "", phone: d.phone || "" };
}
async function createTrip(c: C, clientId: string, f: NonNullable<ReturnType<typeof tripFields>>, doNotify: boolean, ckey: string | null = null) {
  if (ckey) { const dup = await c.env.DB.prepare("SELECT id FROM trips WHERE client_key=?").bind(ckey).first<{ id: string }>(); if (dup) return dup.id; }
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,notify_whatsapp FROM users WHERE id=? AND role='client' AND active=1").bind(clientId).first<Target>();
  if (!cl) return null;
  if (!(await validDriver(c.env.DB, f.driver_id))) return null;
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO trips(id,client_id,trip_date,trip_time,pickup,dropoff,amount_cents,notes,created_at,pickup_lat,pickup_lng,dropoff_lat,dropoff_lng,driver_id,status,status_at,client_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id, cl.id, f.trip_date, f.trip_time, f.pickup, f.dropoff, f.amount, f.notes, now(), f.pickup_lat, f.pickup_lng, f.dropoff_lat, f.dropoff_lng, f.driver_id, f.status, now(), ckey).run();
  if (doNotify) {
    const t = await clientTotals(c.env.DB, cl.id);
    await notify(c.env, c.executionCtx, cl, "Nueva carrera registrada", `${f.trip_date}${f.trip_time ? " " + f.trip_time : ""}: de ${f.pickup} a ${f.dropoff} por ${eur(f.amount)}. Saldo pendiente: ${eur(t.pending_cents)}.`);
  }
  return id;
}
app.post("/api/admin/trips", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const f = tripFields(b);
  const id = f && (await createTrip(c, str(b.client_id, 60), f, b.notify !== false));
  if (!id) return err(c, "Revisa cliente, conductor, fecha, lugares e importe");
  return c.json({ id });
});
app.patch("/api/admin/trips/:id", async (c) => {
  const f = tripFields(await c.req.json().catch(() => ({})));
  if (!f) return err(c, "Datos inválidos");
  const id = c.req.param("id");
  const paid = await c.env.DB.prepare("SELECT COALESCE(SUM(amount_cents),0) p FROM allocations WHERE trip_id=?").bind(id).first<{ p: number }>();
  if (f.amount < paid!.p) return err(c, "El importe no puede ser menor a lo ya pagado de esta carrera");
  if (!(await validDriver(c.env.DB, f.driver_id))) return err(c, "Conductor no válido");
  await c.env.DB.prepare("UPDATE trips SET trip_date=?,trip_time=?,pickup=?,dropoff=?,amount_cents=?,notes=?,pickup_lat=?,pickup_lng=?,dropoff_lat=?,dropoff_lng=?,driver_id=?,status=?,status_at=CASE WHEN status<>? THEN ? ELSE status_at END WHERE id=?").bind(f.trip_date, f.trip_time, f.pickup, f.dropoff, f.amount, f.notes, f.pickup_lat, f.pickup_lng, f.dropoff_lat, f.dropoff_lng, f.driver_id, f.status, f.status, now(), id).run();
  return c.json({ ok: true });
});
app.delete("/api/admin/trips/:id", async (c) => {
  const id = c.req.param("id");
  const has = await c.env.DB.prepare("SELECT 1 FROM allocations WHERE trip_id=? LIMIT 1").bind(id).first();
  if (has && c.req.query("force") !== "1") return err(c, "Esta carrera ya tiene pagos aplicados. Confirma para borrarla igualmente: lo pagado quedará como saldo a favor del cliente.", 409);
  await c.env.DB.batch([c.env.DB.prepare("DELETE FROM allocations WHERE trip_id=?").bind(id), c.env.DB.prepare("UPDATE trip_requests SET trip_id=NULL WHERE trip_id=?").bind(id), c.env.DB.prepare("DELETE FROM trips WHERE id=?").bind(id)]);
  return c.json({ ok: true });
});

// ---- Admin: pagos (se aplican a las carreras más antiguas primero, o a una carrera concreta)
app.post("/api/admin/payments", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  return registerPayment(c, b, c.get("user").id);
});
async function registerPayment(c: C, b: Record<string, unknown>, receivedBy: string, onlyDriver: string | null = null) {
  const ckey = str(b.client_key, 64) || null;
  if (ckey) { const dup = await c.env.DB.prepare("SELECT id FROM payments WHERE client_key=?").bind(ckey).first<{ id: string }>(); if (dup) return c.json({ id: dup.id, duplicate: true }); }
  const amount = cents(b.amount), method = str(b.method, 40) || "Efectivo", pay_date = str(b.pay_date, 10) || today(), note = str(b.note, 300) || null;
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,notify_whatsapp FROM users WHERE id=? AND role='client' AND active=1").bind(str(b.client_id, 60)).first<Target>();
  if (!cl || !(amount > 0) || !isDate(pay_date)) return err(c, "Revisa cliente, fecha e importe");
  const only = str(b.trip_id, 60);
  // Un conductor solo cobra (y ve) lo pendiente de las carreras que hizo él
  const pend = ((await listTrips(c.env.DB, cl.id, "pending")).reverse() as unknown as { id: string; pending_cents: number; driver_id: string | null }[]).filter((t) => !onlyDriver || t.driver_id === onlyDriver);
  const pendSel = only ? pend.filter((t) => t.id === only) : pend;
  const totalPending = pendSel.reduce((s, t) => s + t.pending_cents, 0);
  if (amount > totalPending) return err(c, `El pago (${eur(amount)}) supera lo pendiente (${eur(totalPending)})`);
  const pid = crypto.randomUUID();
  const stmts = [c.env.DB.prepare("INSERT INTO payments(id,client_id,pay_date,amount_cents,method,note,created_at,received_by,receipt_no,client_key) VALUES(?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX(receipt_no),0)+1 FROM payments),?)").bind(pid, cl.id, pay_date, amount, method, note, now(), receivedBy, ckey)];
  let left = amount;
  for (const t of pendSel) {
    if (left <= 0) break;
    const a = Math.min(left, t.pending_cents);
    stmts.push(c.env.DB.prepare("INSERT INTO allocations(payment_id,trip_id,amount_cents) VALUES(?,?,?)").bind(pid, t.id, a));
    left -= a;
  }
  await c.env.DB.batch(stmts);
  if (b.notify !== false) {
    const t = await clientTotals(c.env.DB, cl.id);
    const rn = await c.env.DB.prepare("SELECT receipt_no FROM payments WHERE id=?").bind(pid).first<{ receipt_no: number }>();
    await notify(c.env, c.executionCtx, cl, "Pago recibido", `Hemos registrado tu pago de ${eur(amount)} (${method}) del ${pay_date}. Recibo nº ${rn?.receipt_no}. Saldo pendiente: ${eur(t.pending_cents)}.`);
  }
  return c.json({ id: pid });
}
app.delete("/api/admin/payments/:id", async (c) => {
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM allocations WHERE payment_id=?").bind(c.req.param("id")),
    c.env.DB.prepare("DELETE FROM payments WHERE id=?").bind(c.req.param("id")),
  ]);
  return c.json({ ok: true });
});

// ---- Gastos del vehículo (solo admin)
const EXP_CATS_DEF = ["Combustible", "Mantenimiento", "Peajes", "Parking", "Seguro", "Lavado", "Otros"];
const PAY_METHODS_DEF = ["Efectivo", "Bizum", "Transferencia", "Tarjeta", "Otro"];
// Configuración general (solo la cambia el administrador)
async function getConfig(db: D1Database) {
  const rows = (await db.prepare("SELECT key,value FROM settings WHERE key IN ('reminder_days','pay_methods','exp_categories','allow_requests','drivers_accept')").all<{ key: string; value: string }>()).results;
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const list = (v: string | undefined, d: string[]) => { try { const a = JSON.parse(v || "null"); return Array.isArray(a) && a.length ? a.map(String) : d; } catch { return d; } };
  return { reminder_days: Number(m.reminder_days ?? 7), pay_methods: list(m.pay_methods, PAY_METHODS_DEF), exp_categories: list(m.exp_categories, EXP_CATS_DEF), allow_requests: m.allow_requests !== "0", drivers_accept: m.drivers_accept !== "0" };
}
app.get("/api/admin/config", async (c) => c.json(await getConfig(c.env.DB)));
app.put("/api/admin/config", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const clean = (v: unknown, max: number) => (Array.isArray(v) ? [...new Set(v.map((x) => str(x, 30)).filter(Boolean))].slice(0, max) : []);
  const pm = clean(b.pay_methods, 12), ec = clean(b.exp_categories, 20);
  if (!pm.length || !ec.length) return err(c, "Pon al menos un método de pago y una categoría de gasto");
  const days = Math.min(60, Math.max(1, Math.round(Number(b.reminder_days) || 7)));
  const vals: [string, string][] = [["reminder_days", String(days)], ["pay_methods", JSON.stringify(pm)], ["exp_categories", JSON.stringify(ec)], ["allow_requests", b.allow_requests === false ? "0" : "1"], ["drivers_accept", b.drivers_accept === false ? "0" : "1"]];
  await c.env.DB.batch(vals.map(([k, v]) => c.env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k, v)));
  return c.json(await getConfig(c.env.DB));
});
app.get("/api/admin/expenses", async (c) => {
  const month = str(c.req.query("month"), 7) || today().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) return err(c, "Mes inválido");
  const r = await c.env.DB.prepare("SELECT id,exp_date,category,amount_cents,note FROM expenses WHERE exp_date LIKE ?||'%' ORDER BY exp_date DESC, created_at DESC").bind(month).all<{ category: string; amount_cents: number }>();
  const by: Record<string, number> = {};
  for (const e of r.results) by[e.category] = (by[e.category] || 0) + e.amount_cents;
  return c.json({ month, items: r.results, by_category: by, total_cents: r.results.reduce((a, e) => a + e.amount_cents, 0), categories: (await getConfig(c.env.DB)).exp_categories });
});
app.post("/api/admin/expenses", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const exp_date = str(b.exp_date, 10) || today(), category = str(b.category, 30) || "Otros", amount = cents(b.amount), note = str(b.note, 300) || null;
  if (!isDate(exp_date) || !(amount > 0)) return err(c, "Revisa fecha e importe");
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO expenses(id,exp_date,category,amount_cents,note,created_at) VALUES(?,?,?,?,?,?)").bind(id, exp_date, category, amount, note, now()).run();
  return c.json({ id });
});
app.delete("/api/admin/expenses/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM expenses WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ---- Solicitudes de carrera (el cliente pide, el admin acepta con importe o rechaza)
async function admins(db: D1Database, withDrivers = false) {
  return (await db.prepare(`SELECT id,name,email,phone,notify_email,0 notify_whatsapp FROM users WHERE role='admin' AND active=1 ${withDrivers ? "AND (staff IS NULL OR available=1)" : "AND staff IS NULL"}`).all<Target>()).results;
}
app.post("/api/client/requests", async (c) => {
  const u = c.get("user");
  if (u.role !== "client") return err(c, "Solo clientes", 403);
  if (!(await getConfig(c.env.DB)).allow_requests) return err(c, "Ahora mismo no se aceptan solicitudes por la app. Escribe a tu conductor.", 403);
  const b = await c.req.json().catch(() => ({}));
  const req_date = str(b.req_date, 10) || today(), tt = str(b.req_time, 5), req_time = /^\d{2}:\d{2}$/.test(tt) ? tt : null;
  const pickup = str(b.pickup), dropoff = str(b.dropoff), note = str(b.note, 300) || null;
  if (!isDate(req_date) || !pickup || !dropoff) return err(c, "Indica fecha, recogida y destino");
  if (req_date < today()) return err(c, "La fecha no puede ser pasada");
  const open = await c.env.DB.prepare("SELECT COUNT(*) n FROM trip_requests WHERE client_id=? AND status='pending'").bind(u.id).first<{ n: number }>();
  if (open!.n >= 5) return err(c, "Tienes 5 solicitudes pendientes. Espera a que las respondan.", 429);
  // Conductor elegido por el cliente (vacío = cualquiera de nosotros)
  const pref = str(b.driver_id, 60) || null;
  if (pref && !(await c.env.DB.prepare("SELECT 1 FROM users WHERE id=? AND role='admin' AND active=1").bind(pref).first())) return err(c, "Ese conductor no está disponible");
  const id = crypto.randomUUID(), k = coords(b);
  await c.env.DB.prepare("INSERT INTO trip_requests(id,client_id,req_date,req_time,pickup,dropoff,note,created_at,pickup_lat,pickup_lng,dropoff_lat,dropoff_lng,pref_driver_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id, u.id, req_date, req_time, pickup, dropoff, note, now(), k.pickup_lat, k.pickup_lng, k.dropoff_lat, k.dropoff_lng, pref).run();
  // Si eligió conductor, el aviso va a ese conductor y al administrador; si no, a todos los disponibles
  const to = (await admins(c.env.DB, true)).filter((a) => !pref || a.id === pref);
  for (const a of [...to, ...(await admins(c.env.DB)).filter((a) => !to.some((x) => x.id === a.id))])
    await notify(c.env, c.executionCtx, a, pref ? "Te eligieron para una carrera" : "Nueva solicitud de carrera", `${u.name} pide carrera el ${req_date}${req_time ? " a las " + req_time : ""}: de ${pickup} a ${dropoff}.`);
  return c.json({ id });
});
app.get("/api/client/requests", async (c) => {
  const u = c.get("user");
  if (u.role !== "client") return err(c, "Solo clientes", 403);
  const r = await c.env.DB.prepare("SELECT id,req_date,req_time,pickup,dropoff,note,status,answer_note,created_at,pickup_lat,pickup_lng,dropoff_lat,dropoff_lng,pref_driver_id FROM trip_requests WHERE client_id=? ORDER BY created_at DESC LIMIT 50").bind(u.id).all<Record<string, string | null>>();
  const names: Record<string, string> = {};
  for (const x of r.results) if (x.pref_driver_id && !names[x.pref_driver_id]) names[x.pref_driver_id] = (await driverInfo(c.env.DB, x.pref_driver_id))?.name || "";
  return c.json({ items: r.results.map((x) => ({ ...x, pref_driver_name: x.pref_driver_id ? names[x.pref_driver_id] : null })) });
});
// Conductores que el cliente puede elegir al pedir: el administrador y los conductores activos
app.get("/api/client/drivers", async (c) => {
  if (c.get("user").role !== "client") return err(c, "Solo clientes", 403);
  const r = (await c.env.DB.prepare("SELECT id,avatar_v,staff,available FROM users WHERE role='admin' AND active=1 AND (staff IS NULL OR pass_set=1) ORDER BY staff IS NOT NULL, name").all<{ id: string; avatar_v: number; staff: string | null; available: number }>()).results;
  const items = [];
  for (const d of r) { const i = await driverInfo(c.env.DB, d.id); if (i) items.push({ id: d.id, avatar_v: d.avatar_v, name: i.name, vehicle: i.vehicle || "", plate: i.plate || "", available: !d.staff || !!d.available }); }
  return c.json({ items });
});
app.post("/api/client/requests/:id/cancel", async (c) => {
  const u = c.get("user");
  const r = await c.env.DB.prepare("UPDATE trip_requests SET status='cancelled', answered_at=? WHERE id=? AND client_id=? AND status='pending'").bind(now(), c.req.param("id"), u.id).run();
  if (!r.meta.changes) return err(c, "No se puede cancelar", 409);
  return c.json({ ok: true });
});
app.get("/api/admin/requests", async (c) => {
  const st = c.req.query("status") === "all" ? "" : "WHERE r.status='pending'";
  const r = await c.env.DB.prepare(`SELECT r.*, u.name client_name, u.avatar_v client_avatar_v, (SELECT CASE WHEN p.staff IS NULL THEN 'Yo' ELSE p.name END FROM users p WHERE p.id=r.pref_driver_id) pref_driver_name FROM trip_requests r JOIN users u ON u.id=r.client_id ${st} ORDER BY r.status='pending' DESC, r.req_date, r.req_time LIMIT 100`).all();
  return c.json({ items: r.results });
});
app.post("/api/admin/requests/:id/accept", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const drv = str(b.driver_id, 60) || null;
  if (!(await validDriver(c.env.DB, drv))) return err(c, "Conductor no válido");
  return acceptRequest(c, c.req.param("id"), b, drv);
});
async function acceptRequest(c: C, reqId: string, b: Record<string, unknown>, driverId: string | null) {
  const amount = cents(b.amount);
  if (!(amount > 0)) return err(c, "Indica el importe de la carrera");
  const r = await c.env.DB.prepare("SELECT * FROM trip_requests WHERE id=? AND status='pending'").bind(reqId).first<Record<string, string>>();
  if (!r) return err(c, "La solicitud ya no está pendiente", 409);
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,notify_whatsapp FROM users WHERE id=? AND active=1").bind(r.client_id).first<Target>();
  if (!cl) return err(c, "Cliente inactivo", 409);
  const tid = crypto.randomUUID(), note = str(b.note, 300) || null;
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO trips(id,client_id,trip_date,trip_time,pickup,dropoff,amount_cents,notes,created_at,pickup_lat,pickup_lng,dropoff_lat,dropoff_lng,driver_id,status,status_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(tid, r.client_id, r.req_date, r.req_time, r.pickup, r.dropoff, amount, r.note, now(), r.pickup_lat ?? null, r.pickup_lng ?? null, r.dropoff_lat ?? null, r.dropoff_lng ?? null, driverId, "programada", now()),
    c.env.DB.prepare("UPDATE trip_requests SET status='accepted', trip_id=?, answer_note=?, answered_at=?, driver_id=? WHERE id=?").bind(tid, note, now(), driverId, r.id),
  ]);
  const t = await clientTotals(c.env.DB, cl.id);
  const d = await driverInfo(c.env.DB, driverId);
  await notify(c.env, c.executionCtx, cl, "Carrera confirmada", `Tu carrera del ${r.req_date}${r.req_time ? " a las " + r.req_time : ""} de ${r.pickup} a ${r.dropoff} está confirmada por ${eur(amount)}.${d ? ` Conductor: ${d.name}${d.vehicle ? ", " + d.vehicle : ""}${d.plate ? " (" + d.plate + ")" : ""}.` : ""}${note ? " " + note : ""} Saldo pendiente: ${eur(t.pending_cents)}.`);
  return c.json({ trip_id: tid });
}
app.post("/api/admin/requests/:id/reject", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const note = str(b.note, 300) || null;
  const r = await c.env.DB.prepare("SELECT * FROM trip_requests WHERE id=? AND status='pending'").bind(c.req.param("id")).first<Record<string, string>>();
  if (!r) return err(c, "La solicitud ya no está pendiente", 409);
  await c.env.DB.prepare("UPDATE trip_requests SET status='rejected', answer_note=?, answered_at=? WHERE id=?").bind(note, now(), r.id).run();
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,notify_whatsapp FROM users WHERE id=?").bind(r.client_id).first<Target>();
  if (cl) await notify(c.env, c.executionCtx, cl, "Carrera no disponible", `No puedo hacer la carrera del ${r.req_date}${r.req_time ? " a las " + r.req_time : ""} de ${r.pickup} a ${r.dropoff}.${note ? " " + note : ""}`);
  return c.json({ ok: true });
});

// ---- Invitaciones: enlace de un solo uso para que el cliente elija su contraseña
const INVITE_DAYS = 7;
async function createInvite(c: C, userId: string, _staff = false) {
  const token = hex(crypto.getRandomValues(new Uint8Array(24)));
  const exp = new Date(Date.now() + INVITE_DAYS * 864e5).toISOString();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM invites WHERE user_id=?").bind(userId),
    c.env.DB.prepare("INSERT INTO invites(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await sha256(token), userId, exp, now()),
  ]);
  return { invite_url: `${new URL(c.req.url).origin}/invitar/${token}`, invite_expires: exp };
}
async function findInvite(c: C, token: string) {
  if (!/^[0-9a-f]{48}$/.test(token)) return null;
  return c.env.DB.prepare(
    `SELECT i.token_hash,u.id,u.name,u.email FROM invites i JOIN users u ON u.id=i.user_id
     WHERE i.token_hash=? AND i.used_at IS NULL AND i.expires_at>? AND u.active=1 AND (u.role='client' OR u.staff='driver')`
  ).bind(await sha256(token), now()).first<{ token_hash: string; id: string; name: string; email: string }>();
}
app.post("/api/admin/clients/:id/invite", async (c) => {
  const id = c.req.param("id");
  const u = await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND role='client' AND active=1").bind(id).first();
  if (!u) return err(c, "Cliente no encontrado o inactivo", 404);
  return c.json(await createInvite(c, id));
});
app.get("/api/invite/:token", async (c) => {
  const i = await findInvite(c, c.req.param("token"));
  if (!i) return err(c, "Este enlace ya se usó o caducó. Pide uno nuevo a tu conductor.", 404);
  return c.json({ name: i.name, email: i.email });
});
app.post("/api/invite/:token", async (c) => {
  const i = await findInvite(c, c.req.param("token"));
  if (!i) return err(c, "Este enlace ya se usó o caducó. Pide uno nuevo a tu conductor.", 404);
  const b = await c.req.json().catch(() => ({}));
  const pass = str(b.password, 200);
  if (pass.length < 8) return err(c, "La contraseña debe tener al menos 8 caracteres");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET pass_hash=?,pass_salt=?,pass_set=1,consent_at=COALESCE(consent_at,?) WHERE id=?").bind(await hashPass(pass, salt), salt, b.consent ? now() : null, i.id),
    c.env.DB.prepare("UPDATE invites SET used_at=? WHERE token_hash=?").bind(now(), i.token_hash),
    c.env.DB.prepare("DELETE FROM invites WHERE user_id=? AND token_hash<>?").bind(i.id, i.token_hash),
    c.env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(i.id),
  ]);
  await createSession(c, i.id);
  return c.json({ ok: true });
});

// ---- Direcciones y mapa (OpenStreetMap vía Photon). Pasa por el servidor: el proveedor no ve la IP ni la cuenta del usuario.
type PhotonF = { properties: Record<string, string>; geometry: { coordinates: [number, number] } };
function photonLabel(p: Record<string, string>) {
  const street = p.street ? `${p.street}${p.housenumber ? " " + p.housenumber : ""}` : "";
  const main = p.name && p.name !== p.street ? p.name : street || p.name || p.locality || p.city || "";
  const rest = [p.name && p.name !== p.street && street ? street : "", p.city || p.town || p.village || p.locality, p.state && p.state !== (p.city || "") ? p.state : "", p.countrycode !== "ES" ? p.country : ""].filter(Boolean);
  return { label: main, sub: [...new Set(rest)].join(", ") };
}
async function photon(c: C, path: string) {
  const url = (c.env.GEO_BASE || "https://photon.komoot.io") + path;
  const cache = (caches as unknown as { default: Cache }).default, key = new Request(url);
  let r = await cache.match(key);
  if (!r) {
    const up = await fetch(url, { headers: { "User-Agent": "CarrerasApp/1.0 (gestion privada de carreras)", Accept: "application/json" } });
    if (!up.ok) throw new Error("geo " + up.status);
    r = new Response(up.body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } });
    c.executionCtx.waitUntil(cache.put(key, r.clone()));
  }
  const j = (await r.json()) as { features: PhotonF[] };
  return j.features.map((f) => { const l = photonLabel(f.properties); return { ...l, address: [l.label, l.sub].filter(Boolean).join(", "), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }; });
}
app.use("/api/geo/*", auth as never);
app.get("/api/geo/search", async (c) => {
  const q = str(c.req.query("q"), 120);
  if (q.length < 3) return c.json({ items: [] });
  const lat = coord(c.req.query("lat"), 90), lng = coord(c.req.query("lng"), 180);
  const bias = lat !== null && lng !== null ? `&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}&location_bias_scale=0.4` : "";
  try { return c.json({ items: await photon(c, `/api/?q=${encodeURIComponent(q)}&limit=6${bias}`) }); }
  catch { return err(c, "El buscador de direcciones no responde. Escríbela a mano.", 502); }
});
app.get("/api/geo/reverse", async (c) => {
  const lat = coord(c.req.query("lat"), 90), lng = coord(c.req.query("lng"), 180);
  if (lat === null || lng === null) return err(c, "Coordenadas inválidas");
  try { const it = await photon(c, `/reverse?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&limit=1`); return c.json({ item: it[0] ? { ...it[0], lat, lng } : { label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, sub: "", address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng } }); }
  catch { return err(c, "No pude obtener la dirección de ese punto", 502); }
});

// ---- Lugares guardados (Casa, Trabajo…) y recientes de cada usuario
app.use("/api/places", auth as never);
app.use("/api/places/*", auth as never);
app.get("/api/places", async (c) => {
  const u = c.get("user");
  const saved = (await c.env.DB.prepare("SELECT id,label,address,lat,lng FROM saved_places WHERE user_id=? ORDER BY created_at").bind(u.id).all()).results;
  const recentSql = u.role === "admin" || u.role === "driver"
    ? `SELECT address,lat,lng FROM (SELECT pickup address,pickup_lat lat,pickup_lng lng,created_at FROM trips UNION ALL SELECT dropoff,dropoff_lat,dropoff_lng,created_at FROM trips) GROUP BY address ORDER BY COUNT(*) DESC, MAX(created_at) DESC LIMIT 8`
    : `SELECT address,lat,lng FROM (SELECT pickup address,pickup_lat lat,pickup_lng lng,created_at FROM trips WHERE client_id=?1 UNION ALL SELECT dropoff,dropoff_lat,dropoff_lng,created_at FROM trips WHERE client_id=?1
        UNION ALL SELECT pickup,pickup_lat,pickup_lng,created_at FROM trip_requests WHERE client_id=?1 UNION ALL SELECT dropoff,dropoff_lat,dropoff_lng,created_at FROM trip_requests WHERE client_id=?1) GROUP BY address ORDER BY MAX(created_at) DESC LIMIT 6`;
  const st = c.env.DB.prepare(recentSql);
  const recent = (await (u.role === "admin" || u.role === "driver" ? st : st.bind(u.id)).all()).results;
  return c.json({ saved, recent });
});
app.post("/api/places", async (c) => {
  const u = c.get("user");
  const b = await c.req.json().catch(() => ({}));
  const label = str(b.label, 30), address = str(b.address, 300);
  if (!label || !address) return err(c, "Indica nombre y dirección");
  const n = await c.env.DB.prepare("SELECT COUNT(*) n FROM saved_places WHERE user_id=?").bind(u.id).first<{ n: number }>();
  if (n!.n >= 12) return err(c, "Máximo 12 lugares guardados");
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO saved_places(id,user_id,label,address,lat,lng,created_at) VALUES(?,?,?,?,?,?,?)").bind(id, u.id, label, address, coord(b.lat, 90), coord(b.lng, 180), now()).run();
  return c.json({ id });
});
app.delete("/api/places/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM saved_places WHERE id=? AND user_id=?").bind(c.req.param("id"), c.get("user").id).run();
  return c.json({ ok: true });
});

// ---- Tarifa orientativa (la define el admin; el cliente solo la ve si el admin lo activa)
async function getSettings(db: D1Database) {
  const rows = (await db.prepare("SELECT key,value FROM settings").all<{ key: string; value: string }>()).results;
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  let zones: unknown[] = [];
  try { zones = JSON.parse(m.zones || "[]"); } catch { zones = []; }
  return { base_eur: Number(m.base_eur ?? 0), per_km_eur: Number(m.per_km_eur ?? 0), min_eur: Number(m.min_eur ?? 0), road_factor: Number(m.road_factor ?? 1.3), show_estimate: m.show_estimate === "1",
    night_pct: Number(m.night_pct ?? 0), night_from: m.night_from || "22:00", night_to: m.night_to || "06:00", weekend_pct: Number(m.weekend_pct ?? 0), zones };
}
app.use("/api/settings", auth as never);
app.get("/api/settings", async (c) => {
  const s0 = await getSettings(c.env.DB), cf = await getConfig(c.env.DB);
  const s = { ...s0, pay_methods: cf.pay_methods, exp_categories: cf.exp_categories, allow_requests: cf.allow_requests, drivers_accept: cf.drivers_accept };
  if (c.get("user").role === "client" && !s.show_estimate) return c.json({ show_estimate: false, road_factor: s.road_factor, allow_requests: s.allow_requests });
  return c.json(s);
});
app.put("/api/admin/settings", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const num = (v: unknown, max: number) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) && n >= 0 && n <= max ? String(Math.round(n * 100) / 100) : "0"; };
  const hm = (v: unknown, d: string) => (/^\d{2}:\d{2}$/.test(String(v || "")) ? String(v) : d);
  const zones = Array.isArray(b.zones) ? (b.zones as Record<string, unknown>[]).slice(0, 20).map((z) => ({
    name: str(z.name, 60), lat: coord(z.lat, 90), lng: coord(z.lng, 180), radius_km: Math.min(50, Math.max(0.2, Number(z.radius_km) || 2)),
    fixed_eur: Number(z.fixed_eur) > 0 ? Math.round(Number(z.fixed_eur) * 100) / 100 : 0, extra_eur: Number(z.extra_eur) > 0 ? Math.round(Number(z.extra_eur) * 100) / 100 : 0,
  })).filter((z) => z.name && z.lat !== null && z.lng !== null) : undefined;
  const vals: [string, string][] = [["base_eur", num(b.base_eur, 1000)], ["per_km_eur", num(b.per_km_eur, 100)], ["min_eur", num(b.min_eur, 1000)], ["road_factor", String(Math.min(2, Math.max(1, Number(b.road_factor) || 1.3)))], ["show_estimate", b.show_estimate ? "1" : "0"],
    ["night_pct", num(b.night_pct, 200)], ["night_from", hm(b.night_from, "22:00")], ["night_to", hm(b.night_to, "06:00")], ["weekend_pct", num(b.weekend_pct, 200)]];
  if (zones) vals.push(["zones", JSON.stringify(zones)]);
  await c.env.DB.batch(vals.map(([k, v]) => c.env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k, v)));
  return c.json(await getSettings(c.env.DB));
});

// ---- Perfil propio (cliente y administrador): datos, preferencias y foto
app.use("/api/profile", auth as never);
app.use("/api/profile/*", auth as never);
app.use("/api/avatar/*", auth as never);
app.use("/api/driver", auth as never);
app.get("/api/profile", async (c) => {
  const p = await c.env.DB.prepare("SELECT id,name,email,phone,role,notify_email,notify_whatsapp,avatar_v,created_at,consent_at FROM users WHERE id=?").bind(c.get("user").id).first();
  return c.json({ profile: p });
});
app.patch("/api/profile", async (c) => {
  const u = c.get("user");
  const b = await c.req.json().catch(() => ({}));
  const cur = await c.env.DB.prepare("SELECT * FROM users WHERE id=?").bind(u.id).first<Record<string, unknown>>();
  const name = str(b.name, 100) || (cur!.name as string);
  const phone = b.phone !== undefined ? str(b.phone, 30) || null : (cur!.phone as string | null);
  let email = cur!.email as string;
  if (b.email !== undefined && str(b.email).toLowerCase() !== email) {
    email = str(b.email).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return err(c, "Correo no válido");
    if (!safeEq(await hashPass(str(b.current, 200), cur!.pass_salt as string), cur!.pass_hash as string)) return err(c, "Para cambiar el correo escribe tu contraseña actual", 403);
    if (await c.env.DB.prepare("SELECT 1 FROM users WHERE email=? AND id<>?").bind(email, u.id).first()) return err(c, "Ese correo ya lo usa otra cuenta", 409);
  }
  const flag = (v: unknown, d: unknown) => (v === undefined ? (d as number) : v ? 1 : 0);
  await c.env.DB.prepare("UPDATE users SET name=?,phone=?,email=?,notify_email=?,notify_whatsapp=? WHERE id=?")
    .bind(name, phone, email, flag(b.notify_email, cur!.notify_email), flag(b.notify_whatsapp, cur!.notify_whatsapp) && phone ? 1 : 0, u.id).run();
  return c.json({ ok: true });
});
app.put("/api/profile/avatar", async (c) => {
  const u = c.get("user");
  const b = await c.req.json().catch(() => ({}));
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ""));
  if (!m) return err(c, "Imagen no válida (JPG, PNG o WebP)");
  if (m[2].length > 90_000) return err(c, "La imagen es demasiado grande");
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO avatars(user_id,mime,data,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET mime=excluded.mime,data=excluded.data,updated_at=excluded.updated_at").bind(u.id, m[1], m[2], now()),
    c.env.DB.prepare("UPDATE users SET avatar_v=avatar_v+1 WHERE id=?").bind(u.id),
  ]);
  const v = await c.env.DB.prepare("SELECT avatar_v FROM users WHERE id=?").bind(u.id).first<{ avatar_v: number }>();
  return c.json({ avatar_v: v!.avatar_v });
});
app.delete("/api/profile/avatar", async (c) => {
  const u = c.get("user");
  await c.env.DB.batch([c.env.DB.prepare("DELETE FROM avatars WHERE user_id=?").bind(u.id), c.env.DB.prepare("UPDATE users SET avatar_v=0 WHERE id=?").bind(u.id)]);
  return c.json({ avatar_v: 0 });
});
// Fotos: cada uno ve la suya; el admin ve todas; los clientes ven la del admin (su conductor)
app.get("/api/avatar/:id", async (c) => {
  const u = c.get("user"), id = c.req.param("id");
  if (u.role !== "admin" && u.role !== "driver" && u.id !== id) {
    const t = await c.env.DB.prepare("SELECT role FROM users WHERE id=?").bind(id).first<{ role: string }>();
    if (t?.role !== "admin") return err(c, "No disponible", 404);
  }
  const a = await c.env.DB.prepare("SELECT mime,data FROM avatars WHERE user_id=?").bind(id).first<{ mime: string; data: string }>();
  if (!a) return err(c, "Sin foto", 404);
  const bin = Uint8Array.from(atob(a.data), (ch) => ch.charCodeAt(0));
  return new Response(bin, { headers: { "Content-Type": a.mime, "Cache-Control": "private, max-age=604800", "X-Content-Type-Options": "nosniff" } });
});

// ---- Perfil del negocio (lo edita el admin; los clientes ven conductor, vehículo y cómo pagar)
const BIZ_KEYS = ["biz_name", "biz_phone", "vehicle", "plate", "bizum", "iban", "pay_note"] as const;
async function getBusiness(db: D1Database) {
  const rows = (await db.prepare(`SELECT key,value FROM settings WHERE key IN (${BIZ_KEYS.map(() => "?").join(",")})`).bind(...BIZ_KEYS).all<{ key: string; value: string }>()).results;
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return Object.fromEntries(BIZ_KEYS.map((k) => [k, m[k] || ""])) as Record<(typeof BIZ_KEYS)[number], string>;
}
app.get("/api/driver", async (c) => {
  const a = await c.env.DB.prepare("SELECT id,name,phone,avatar_v FROM users WHERE role='admin' AND staff IS NULL AND active=1 ORDER BY created_at LIMIT 1").first<{ id: string; name: string; phone: string | null; avatar_v: number }>();
  const biz = await getBusiness(c.env.DB);
  return c.json({ driver: a ? { id: a.id, name: a.name, avatar_v: a.avatar_v, phone: biz.biz_phone || a.phone || "" } : null, business: biz });
});
app.put("/api/admin/business", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const lim: Record<string, number> = { biz_name: 80, biz_phone: 30, vehicle: 80, plate: 15, bizum: 30, iban: 40, pay_note: 300 };
  await c.env.DB.batch(BIZ_KEYS.map((k) => c.env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k, str(b[k], lim[k]))));
  return c.json(await getBusiness(c.env.DB));
});

// ---- RGPD del cliente: descargar sus datos y pedir la baja
app.get("/api/client/export", async (c) => {
  const u = c.get("user");
  if (u.role !== "client") return err(c, "Solo clientes", 403);
  const q = (sql: string) => c.env.DB.prepare(sql).bind(u.id).all().then((r) => r.results);
  const data = {
    generado: now(),
    perfil: await c.env.DB.prepare("SELECT name,email,phone,notify_email,notify_whatsapp,created_at,consent_at FROM users WHERE id=?").bind(u.id).first(),
    carreras: await q("SELECT trip_date,trip_time,pickup,dropoff,amount_cents,notes FROM trips WHERE client_id=? ORDER BY trip_date"),
    pagos: await q("SELECT pay_date,amount_cents,method,note FROM payments WHERE client_id=? ORDER BY pay_date"),
    solicitudes: await q("SELECT req_date,req_time,pickup,dropoff,note,status,created_at FROM trip_requests WHERE client_id=? ORDER BY created_at"),
    lugares_guardados: await q("SELECT label,address FROM saved_places WHERE user_id=?"),
    avisos: await q("SELECT title,body,created_at FROM notifications WHERE user_id=? ORDER BY created_at"),
  };
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="mis-datos-carreras.json"' } });
});
app.post("/api/client/delete-request", async (c) => {
  const u = c.get("user");
  if (u.role !== "client") return err(c, "Solo clientes", 403);
  const t = await clientTotals(c.env.DB, u.id);
  for (const a of await admins(c.env.DB))
    await notify(c.env, c.executionCtx, a, "Solicitud de baja", `${u.name} (${u.email}) pide eliminar su cuenta.${t.pending_cents > 0 ? " Tiene un saldo pendiente de " + eur(t.pending_cents) + "." : ""}`);
  return c.json({ ok: true });
});

// ---- Admin: próximas carreras (hoy y siguientes)
app.get("/api/admin/upcoming", async (c) => {
  const r = await c.env.DB.prepare(`${TRIP_SQL.replace("FROM trips t", ", u.name client_name, u.avatar_v client_avatar_v FROM trips t JOIN users u ON u.id=t.client_id")} WHERE t.trip_date >= ? ORDER BY t.trip_date, t.trip_time LIMIT 10`).bind(today()).all<Record<string, number>>();
  return c.json({ items: r.results.map((t) => ({ ...t, pending_cents: t.amount_cents - t.paid_cents })) });
});

// ---- Copias de seguridad: instantánea completa en JSON (sin sesiones ni intentos de acceso)
const BACKUP_TABLES = ["users", "avatars", "settings", "trips", "payments", "allocations", "trip_requests", "expenses", "saved_places", "notifications", "invites"];
const BACKUP_KEEP = 8;
async function snapshot(db: D1Database) {
  const tables: Record<string, unknown[]> = {};
  for (const t of BACKUP_TABLES) tables[t] = (await db.prepare(`SELECT * FROM ${t}`).all()).results;
  const migs = (await db.prepare("SELECT name FROM d1_migrations ORDER BY id").all<{ name: string }>().catch(() => ({ results: [] as { name: string }[] }))).results.map((r) => r.name);
  return { app: "carreras", version: 1, created_at: now(), migrations: migs, counts: Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])), tables };
}
async function saveBackup(env: Env) {
  if (!env.COPIAS) return null;
  const snap = await snapshot(env.DB);
  const key = `copia-${snap.created_at.replace(/[:.]/g, "-")}`;
  const body = JSON.stringify(snap);
  await env.COPIAS.put(key, body, { metadata: { created_at: snap.created_at, bytes: body.length, counts: snap.counts } });
  const list = (await env.COPIAS.list({ prefix: "copia-" })).keys.map((k) => k.name).sort();
  for (const old of list.slice(0, Math.max(0, list.length - BACKUP_KEEP))) await env.COPIAS.delete(old);
  return { key, bytes: body.length, counts: snap.counts };
}
const dlHeaders = (name: string) => ({ "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" });
app.get("/api/admin/backups", async (c) => {
  if (!c.env.COPIAS) return c.json({ items: [], enabled: false });
  const r = await c.env.COPIAS.list({ prefix: "copia-" });
  return c.json({ enabled: true, items: r.keys.map((k) => ({ key: k.name, ...(k.metadata as object) })).sort((a, b) => b.key.localeCompare(a.key)) });
});
app.post("/api/admin/backups", async (c) => {
  const r = await saveBackup(c.env);
  if (!r) return err(c, "El almacén de copias no está configurado", 501);
  return c.json(r);
});
app.get("/api/admin/backups/now", async (c) => {
  const snap = await snapshot(c.env.DB);
  return new Response(JSON.stringify(snap, null, 1), { headers: dlHeaders(`carreras-copia-${today()}.json`) });
});
app.get("/api/admin/backups/:key", async (c) => {
  const key = c.req.param("key");
  if (!c.env.COPIAS || !/^copia-[\w-]+$/.test(key)) return err(c, "No encontrada", 404);
  const body = await c.env.COPIAS.get(key);
  if (!body) return err(c, "No encontrada", 404);
  return new Response(body, { headers: dlHeaders(`carreras-${key}.json`) });
});

// ================= CONDUCTORES =================
// Admin: alta y gestión de conductores (role='admin' + staff='driver'; el servidor los trata como rol «driver»)
app.get("/api/admin/drivers", async (c) => {
  const month = today().slice(0, 7);
  const r = await c.env.DB.prepare(
    `SELECT u.id,u.name,u.email,u.phone,u.active,u.pass_set,u.avatar_v,u.driver_vehicle,u.driver_plate,u.available,u.commission_pct,u.created_at,
       (SELECT COUNT(*) FROM trips WHERE driver_id=u.id AND trip_date LIKE ?1||'%') month_trips,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE driver_id=u.id AND trip_date LIKE ?1||'%'),0) month_charged_cents,
       COALESCE((SELECT SUM(amount_cents) FROM payments WHERE received_by=u.id AND settled_at IS NULL),0) cash_cents,
       (SELECT COUNT(*) FROM payments WHERE received_by=u.id AND settled_at IS NULL) cash_count,
       (SELECT COUNT(*) FROM trips WHERE driver_id=u.id AND status IN ('en_camino','en_curso')) active_trips,
       (SELECT ROUND(AVG(rating),1) FROM trips WHERE driver_id=u.id AND rating IS NOT NULL) rating_avg,
       (SELECT COUNT(*) FROM trips WHERE driver_id=u.id AND rating IS NOT NULL) rating_count,
       u.last_lat,u.last_lng,u.last_loc_at
     FROM users u WHERE u.staff='driver' ORDER BY u.name`
  ).bind(month).all();
  return c.json({ items: r.results });
});
app.post("/api/admin/drivers", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const name = str(b.name, 100), email = str(b.email).toLowerCase(), phone = str(b.phone, 30) || null;
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return err(c, "Indica nombre y un correo válido");
  if (await c.env.DB.prepare("SELECT 1 FROM users WHERE email=?").bind(email).first()) return err(c, "Ese correo ya existe", 409);
  const salt = hex(crypto.getRandomValues(new Uint8Array(16))), id = crypto.randomUUID();
  const pct = Math.min(100, Math.max(0, Number(b.commission_pct) || 0));
  await c.env.DB.prepare("INSERT INTO users(id,email,name,phone,role,staff,pass_hash,pass_salt,pass_set,notify_email,driver_vehicle,driver_plate,commission_pct,consent_at,created_at) VALUES(?,?,?,?,'admin','driver',?,?,0,1,?,?,?,?,?)")
    .bind(id, email, name, phone, await hashPass(hex(crypto.getRandomValues(new Uint8Array(32))), salt), salt, str(b.vehicle, 80) || null, str(b.plate, 15) || null, pct, now(), now()).run();
  return c.json({ id, ...(await createInvite(c, id)) });
});
app.patch("/api/admin/drivers/:id", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const id = c.req.param("id");
  const cur = await c.env.DB.prepare("SELECT * FROM users WHERE id=? AND staff='driver'").bind(id).first<Record<string, unknown>>();
  if (!cur) return err(c, "Conductor no encontrado", 404);
  const v = (k: string, max: number) => (b[k] !== undefined ? str(b[k], max) || null : (cur[k] as string | null));
  const pct = b.commission_pct !== undefined ? Math.min(100, Math.max(0, Number(b.commission_pct) || 0)) : cur.commission_pct;
  const active = b.active === undefined ? cur.active : b.active ? 1 : 0;
  await c.env.DB.prepare("UPDATE users SET name=?,phone=?,driver_vehicle=?,driver_plate=?,commission_pct=?,active=? WHERE id=?")
    .bind(str(b.name, 100) || cur.name, v("phone", 30), b.vehicle !== undefined ? str(b.vehicle, 80) || null : cur.driver_vehicle, b.plate !== undefined ? str(b.plate, 15) || null : cur.driver_plate, pct, active, id).run();
  if (!active) await c.env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(id).run();
  return c.json({ ok: true });
});
app.post("/api/admin/drivers/:id/invite", async (c) => {
  const u = await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND staff='driver' AND active=1").bind(c.req.param("id")).first();
  if (!u) return err(c, "Conductor no encontrado o inactivo", 404);
  return c.json(await createInvite(c, c.req.param("id"), true));
});
app.get("/api/admin/drivers/:id/cash", async (c) => {
  const r = await c.env.DB.prepare("SELECT p.id,p.pay_date,p.amount_cents,p.method,p.note,p.created_at,u.name client_name FROM payments p JOIN users u ON u.id=p.client_id WHERE p.received_by=? AND p.settled_at IS NULL ORDER BY p.pay_date").bind(c.req.param("id")).all();
  return c.json({ items: r.results });
});
app.post("/api/admin/drivers/:id/settle", async (c) => {
  const r = await c.env.DB.prepare("UPDATE payments SET settled_at=? WHERE received_by=? AND settled_at IS NULL").bind(now(), c.req.param("id")).run();
  const d = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,0 notify_whatsapp FROM users WHERE id=?").bind(c.req.param("id")).first<Target>();
  if (d && r.meta.changes) await notify(c.env, c.executionCtx, d, "Caja liquidada", `El administrador marcó como entregados ${r.meta.changes} cobros. Tu caja queda a cero.`);
  return c.json({ settled: r.meta.changes });
});
app.get("/api/admin/staff", async (c) => {
  const r = await c.env.DB.prepare("SELECT id,name,staff,available,avatar_v FROM users WHERE role='admin' AND active=1 ORDER BY staff IS NOT NULL, name").all();
  return c.json({ items: r.results });
});

// Conductor: su propia app (solo sus carreras, su caja y las solicitudes abiertas)
const driverOnly = async (c: C, next: () => Promise<void>) => {
  if (c.get("user").role !== "driver") return err(c, "Solo conductores", 403);
  await next();
};
app.use("/api/drv/*", auth as never, driverOnly as never);
const DRV_SQL = TRIP_SQL.replace("FROM trips t", ", u.name client_name, u.phone client_phone, u.avatar_v client_avatar_v FROM trips t JOIN users u ON u.id=t.client_id");
const withPending = (rows: Record<string, number>[]) => rows.map((t) => ({ ...t, pending_cents: t.amount_cents - t.paid_cents }));
app.get("/api/drv/summary", async (c) => {
  const u = c.get("user"), month = today().slice(0, 7);
  const me = await c.env.DB.prepare("SELECT available,commission_pct,driver_vehicle,driver_plate FROM users WHERE id=?").bind(u.id).first<{ available: number; commission_pct: number; driver_vehicle: string | null; driver_plate: string | null }>();
  const r = await c.env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM trips WHERE driver_id=?1 AND trip_date=?2) today_trips,
       (SELECT COUNT(*) FROM trips WHERE driver_id=?1 AND trip_date LIKE ?3||'%') month_trips,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE driver_id=?1 AND trip_date LIKE ?3||'%'),0) month_charged_cents,
       COALESCE((SELECT SUM(amount_cents) FROM payments WHERE received_by=?1 AND settled_at IS NULL),0) cash_cents,
       (SELECT COUNT(*) FROM payments WHERE received_by=?1 AND settled_at IS NULL) cash_count,
       (SELECT COUNT(*) FROM trip_requests WHERE status='pending' AND (pref_driver_id IS NULL OR pref_driver_id=?1)) open_requests,
       (SELECT ROUND(AVG(rating),1) FROM trips WHERE driver_id=?1 AND rating IS NOT NULL) rating_avg,
       (SELECT COUNT(*) FROM trips WHERE driver_id=?1 AND rating IS NOT NULL) rating_count`
  ).bind(u.id, today(), month).first<Record<string, number>>();
  return c.json({ ...r, ...me, earnings_cents: Math.round(((r!.month_charged_cents || 0) * (me!.commission_pct || 0)) / 100) });
});
app.get("/api/drv/trips", async (c) => {
  const u = c.get("user"), scope = c.req.query("scope");
  const where = scope === "history" ? "WHERE t.driver_id=? AND (t.status='completada' AND t.trip_date<=?) ORDER BY t.trip_date DESC, t.trip_time DESC LIMIT 200"
    : "WHERE t.driver_id=? AND (t.status<>'completada' OR t.trip_date>=?) ORDER BY t.status='completada', t.trip_date, t.trip_time LIMIT 50";
  const r = await c.env.DB.prepare(`${DRV_SQL} ${where}`).bind(u.id, today()).all<Record<string, number>>();
  return c.json({ items: withPending(r.results) });
});
app.post("/api/drv/trips", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const f = tripFields({ ...b, driver_id: c.get("user").id });
  const id = f && (await createTrip(c, str(b.client_id, 60), f, b.notify !== false, str(b.client_key, 64) || null));
  if (!id) return err(c, "Revisa cliente, fecha, lugares e importe");
  return c.json({ id });
});
const STATUS_MSG: Record<string, string> = { en_camino: "Tu conductor va en camino", en_curso: "Carrera en curso", completada: "Carrera finalizada" };
app.post("/api/drv/trips/:id/status", async (c) => {
  const u = c.get("user"), b = await c.req.json().catch(() => ({}));
  const st = str(b.status, 20);
  if (!TRIP_STATUS.includes(st)) return err(c, "Estado no válido");
  const t = await c.env.DB.prepare("SELECT * FROM trips WHERE id=? AND driver_id=?").bind(c.req.param("id"), u.id).first<Record<string, string>>();
  if (!t) return err(c, "Carrera no encontrada", 404);
  await c.env.DB.prepare("UPDATE trips SET status=?, status_at=? WHERE id=?").bind(st, now(), t.id).run();
  if (st === "completada") {
    const more = await c.env.DB.prepare("SELECT 1 FROM trips WHERE driver_id=? AND status IN ('en_camino','en_curso') LIMIT 1").bind(u.id).first();
    if (!more) await c.env.DB.prepare("UPDATE users SET last_lat=NULL,last_lng=NULL,last_loc_at=NULL WHERE id=?").bind(u.id).run();
  }
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,notify_whatsapp FROM users WHERE id=?").bind(t.client_id).first<Target>();
  if (cl && STATUS_MSG[st]) {
    const d = await driverInfo(c.env.DB, u.id);
    const extra = st === "en_camino" ? ` ${d?.name || ""}${d?.vehicle ? ", " + d.vehicle : ""}${d?.plate ? " (" + d.plate + ")" : ""} va a ${t.pickup}.` : st === "completada" ? ` De ${t.pickup} a ${t.dropoff}. Gracias por viajar.` : ` Rumbo a ${t.dropoff}.`;
    await notify(c.env, c.executionCtx, cl, STATUS_MSG[st], extra.trim());
  }
  return c.json({ ok: true });
});
app.delete("/api/drv/trips/:id", async (c) => {
  const u = c.get("user");
  const t = await c.env.DB.prepare("SELECT * FROM trips WHERE id=? AND driver_id=? AND status<>'completada'").bind(c.req.param("id"), u.id).first<Record<string, string>>();
  if (!t) return err(c, "Solo puedes cancelar tus carreras no finalizadas", 409);
  if (await c.env.DB.prepare("SELECT 1 FROM allocations WHERE trip_id=? LIMIT 1").bind(t.id).first()) return err(c, "Tiene pagos aplicados; pide al administrador que la gestione", 409);
  await c.env.DB.batch([c.env.DB.prepare("DELETE FROM trips WHERE id=?").bind(t.id), c.env.DB.prepare("UPDATE trip_requests SET status='cancelled' WHERE trip_id=?").bind(t.id)]);
  const cl = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,notify_whatsapp FROM users WHERE id=?").bind(t.client_id).first<Target>();
  if (cl) await notify(c.env, c.executionCtx, cl, "Carrera cancelada", `Se canceló la carrera del ${t.trip_date}${t.trip_time ? " a las " + t.trip_time : ""} de ${t.pickup} a ${t.dropoff}. No se te cobra.`);
  for (const a of (await admins(c.env.DB)).filter((x) => x.id !== u.id)) await notify(c.env, c.executionCtx, a, "Carrera cancelada por el conductor", `${u.name} canceló la carrera del ${t.trip_date} de ${t.pickup} a ${t.dropoff}.`);
  return c.json({ ok: true });
});
app.get("/api/drv/requests", async (c) => {
  // Cada conductor ve las solicitudes abiertas a cualquiera y las que el cliente le dirigió a él
  const r = await c.env.DB.prepare("SELECT r.*, u.name client_name, u.avatar_v client_avatar_v, (r.pref_driver_id IS NOT NULL) for_me FROM trip_requests r JOIN users u ON u.id=r.client_id WHERE r.status='pending' AND (r.pref_driver_id IS NULL OR r.pref_driver_id=?) ORDER BY for_me DESC, r.req_date, r.req_time LIMIT 50").bind(c.get("user").id).all();
  return c.json({ items: r.results });
});
app.post("/api/drv/requests/:id/accept", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const rq = await c.env.DB.prepare("SELECT pref_driver_id FROM trip_requests WHERE id=?").bind(c.req.param("id")).first<{ pref_driver_id: string | null }>();
  if (rq?.pref_driver_id && rq.pref_driver_id !== c.get("user").id) return err(c, "El cliente eligió a otro conductor", 403);
  // Si el cliente lo eligió a él, puede aceptarla aunque los conductores no acepten solicitudes abiertas
  if (!rq?.pref_driver_id && !(await getConfig(c.env.DB)).drivers_accept) return err(c, "El administrador asigna las solicitudes. Avísale si puedes hacerla.", 403);
  const res = await acceptRequest(c, c.req.param("id"), b, c.get("user").id);
  if (res.status === 200) for (const a of (await admins(c.env.DB)).filter((x) => x.id !== c.get("user").id)) await notify(c.env, c.executionCtx, a, "Solicitud aceptada por conductor", `${c.get("user").name} aceptó una carrera por ${eur(cents(b.amount))}.`);
  return res;
});
app.get("/api/drv/clients", async (c) => {
  const r = await c.env.DB.prepare(
    `SELECT u.id,u.name,u.phone,u.avatar_v,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE client_id=u.id AND driver_id=?1),0)
       - COALESCE((SELECT SUM(a.amount_cents) FROM allocations a JOIN trips t ON t.id=a.trip_id WHERE t.client_id=u.id AND t.driver_id=?1),0) pending_cents
     FROM users u WHERE u.role='client' AND u.active=1 ORDER BY u.name`).bind(c.get("user").id).all();
  return c.json({ items: r.results });
});
app.get("/api/drv/clients/:id/pending", async (c) => {
  const me = c.get("user").id;
  return c.json({ items: (await listTrips(c.env.DB, c.req.param("id"), "pending")).filter((t) => (t as Record<string, unknown>).driver_id === me).reverse() });
});
app.post("/api/drv/payments", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  return registerPayment(c, b, c.get("user").id, c.get("user").id);
});
app.get("/api/drv/cash", async (c) => {
  const r = await c.env.DB.prepare("SELECT p.id,p.pay_date,p.amount_cents,p.method,p.note,u.name client_name FROM payments p JOIN users u ON u.id=p.client_id WHERE p.received_by=? AND p.settled_at IS NULL ORDER BY p.pay_date DESC").bind(c.get("user").id).all();
  return c.json({ items: r.results });
});
app.patch("/api/drv/me", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const u = c.get("user");
  const cur = await c.env.DB.prepare("SELECT available,driver_vehicle,driver_plate FROM users WHERE id=?").bind(u.id).first<Record<string, unknown>>();
  await c.env.DB.prepare("UPDATE users SET available=?,driver_vehicle=?,driver_plate=? WHERE id=?").bind(
    b.available === undefined ? cur!.available : b.available ? 1 : 0,
    b.vehicle !== undefined ? str(b.vehicle, 80) || null : cur!.driver_vehicle,
    b.plate !== undefined ? str(b.plate, 15) || null : cur!.driver_plate, u.id).run();
  return c.json({ ok: true });
});
app.post("/api/drv/expenses", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const exp_date = str(b.exp_date, 10) || today(), category = str(b.category, 30) || "Otros", amount = cents(b.amount), note = str(b.note, 300) || null;
  if (!isDate(exp_date) || !(amount > 0)) return err(c, "Revisa fecha e importe");
  const ck = str(b.client_key, 64) || null;
  if (ck && (await c.env.DB.prepare("SELECT 1 FROM expenses WHERE client_key=?").bind(ck).first())) return c.json({ ok: true, duplicate: true });
  await c.env.DB.prepare("INSERT INTO expenses(id,exp_date,category,amount_cents,note,created_at,driver_id,client_key) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(), exp_date, category, amount, note, now(), c.get("user").id, ck).run();
  return c.json({ ok: true });
});

// Cliente: carrera activa o próxima con su conductor y estado
app.get("/api/client/active", async (c) => {
  const u = c.get("user");
  const t = await c.env.DB.prepare(`${TRIP_SQL} WHERE t.client_id=? AND t.status<>'completada' ORDER BY CASE t.status WHEN 'en_curso' THEN 0 WHEN 'en_camino' THEN 1 ELSE 2 END, t.trip_date, t.trip_time LIMIT 1`).bind(u.id).first<Record<string, unknown>>();
  if (!t) return c.json({ trip: null });
  const d = await driverInfo(c.env.DB, (t.driver_id as string) || null);
  const av = t.driver_id ? await c.env.DB.prepare("SELECT avatar_v FROM users WHERE id=?").bind(t.driver_id).first<{ avatar_v: number }>() : null;
  let live = null;
  if (t.driver_id && (t.status === "en_camino" || t.status === "en_curso")) {
    const l = await c.env.DB.prepare("SELECT last_lat,last_lng,last_loc_at FROM users WHERE id=?").bind(t.driver_id).first<{ last_lat: number | null; last_lng: number | null; last_loc_at: string | null }>();
    if (l?.last_lat != null && l.last_loc_at && Date.now() - Date.parse(l.last_loc_at) < 3 * 60e3) {
      const target = t.status === "en_camino" ? [t.pickup_lat, t.pickup_lng] : [t.dropoff_lat, t.dropoff_lng];
      let eta = null;
      if (target[0] != null && target[1] != null) {
        const R = 6371, r = (x: number) => (x * Math.PI) / 180, la1 = l.last_lat, lo1 = l.last_lng!, la2 = Number(target[0]), lo2 = Number(target[1]);
        const h = Math.sin(r(la2 - la1) / 2) ** 2 + Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(r(lo2 - lo1) / 2) ** 2;
        const km = 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
        eta = Math.max(1, Math.round((km / 30) * 60));
      }
      live = { lat: l.last_lat, lng: l.last_lng, at: l.last_loc_at, eta_min: eta };
    }
  }
  return c.json({ trip: t, driver: d ? { ...d, id: t.driver_id, avatar_v: av?.avatar_v || 0 } : null, live });
});

// ================= SEGUIMIENTO, JORNADA, VALORACIONES, RECIBOS, REGISTRO Y SALUD =================
// Ubicación del conductor: solo se acepta si tiene una carrera en camino o en curso
app.post("/api/drv/location", async (c) => {
  const u = c.get("user"), b = await c.req.json().catch(() => ({}));
  const lat = coord(b.lat, 90), lng = coord(b.lng, 180);
  if (lat === null || lng === null) return err(c, "Ubicación inválida");
  const busy = await c.env.DB.prepare("SELECT 1 FROM trips WHERE driver_id=? AND status IN ('en_camino','en_curso') LIMIT 1").bind(u.id).first();
  if (!busy) { await c.env.DB.prepare("UPDATE users SET last_lat=NULL,last_lng=NULL,last_loc_at=NULL WHERE id=?").bind(u.id).run(); return c.json({ tracking: false }); }
  await c.env.DB.prepare("UPDATE users SET last_lat=?,last_lng=?,last_loc_at=? WHERE id=?").bind(lat, lng, now(), u.id).run();
  return c.json({ tracking: true });
});
// Cierre de jornada del conductor
async function daySummary(db: D1Database, driverId: string, day: string) {
  return db.prepare(
    `SELECT (SELECT COUNT(*) FROM trips WHERE driver_id=?1 AND trip_date=?2 AND status='completada') trips,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE driver_id=?1 AND trip_date=?2 AND status='completada'),0) charged_cents,
       COALESCE((SELECT SUM(amount_cents) FROM payments WHERE received_by=?1 AND pay_date=?2),0) collected_cents,
       COALESCE((SELECT SUM(amount_cents) FROM payments WHERE received_by=?1 AND settled_at IS NULL),0) cash_cents,
       COALESCE((SELECT SUM(amount_cents) FROM expenses WHERE driver_id=?1 AND exp_date=?2),0) expenses_cents,
       (SELECT COUNT(*) FROM trips WHERE driver_id=?1 AND trip_date=?2 AND status<>'completada') open_trips,
       (SELECT created_at FROM day_closes WHERE driver_id=?1 AND day=?2 ORDER BY created_at DESC LIMIT 1) closed_at`
  ).bind(driverId, day).first<Record<string, number | string | null>>();
}
app.get("/api/drv/day", async (c) => c.json(await daySummary(c.env.DB, c.get("user").id, today())));
app.post("/api/drv/day/close", async (c) => {
  const u = c.get("user"), b = await c.req.json().catch(() => ({}));
  const ck = str(b.client_key, 64) || null;
  if (ck && (await c.env.DB.prepare("SELECT 1 FROM day_closes WHERE client_key=?").bind(ck).first())) return c.json({ ok: true, duplicate: true });
  const s = (await daySummary(c.env.DB, u.id, today()))!;
  const note = str(b.note, 300) || null;
  await c.env.DB.prepare("INSERT INTO day_closes(id,driver_id,day,trips,charged_cents,cash_cents,expenses_cents,note,created_at,client_key) VALUES(?,?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), u.id, today(), s.trips, s.charged_cents, s.cash_cents, s.expenses_cents, note, now(), ck).run();
  await c.env.DB.prepare("UPDATE users SET available=0,last_lat=NULL,last_lng=NULL,last_loc_at=NULL WHERE id=?").bind(u.id).run();
  for (const a of await admins(c.env.DB))
    await notify(c.env, c.executionCtx, a, `Cierre de jornada · ${u.name}`, `${s.trips} carreras (${eur(Number(s.charged_cents))}). Cobrado hoy ${eur(Number(s.collected_cents))}. Gastos ${eur(Number(s.expenses_cents))}. Efectivo por entregar: ${eur(Number(s.cash_cents))}.${note ? " Nota: " + note : ""}`);
  return c.json({ ok: true });
});
app.get("/api/admin/drivers/:id/closes", async (c) => {
  const r = await c.env.DB.prepare("SELECT day,trips,charged_cents,cash_cents,expenses_cents,note,created_at FROM day_closes WHERE driver_id=? ORDER BY created_at DESC LIMIT 10").bind(c.req.param("id")).all();
  return c.json({ items: r.results });
});
// Valoración del cliente (una vez, solo sus carreras finalizadas)
app.post("/api/client/trips/:id/rate", async (c) => {
  const u = c.get("user"), b = await c.req.json().catch(() => ({}));
  const stars = Math.round(Number(b.stars));
  if (!(stars >= 1 && stars <= 5)) return err(c, "Elige de 1 a 5 estrellas");
  const r = await c.env.DB.prepare("UPDATE trips SET rating=?,rating_note=?,rated_at=? WHERE id=? AND client_id=? AND status='completada' AND rating IS NULL").bind(stars, str(b.note, 300) || null, now(), c.req.param("id"), u.id).run();
  if (!r.meta.changes) return err(c, "Esta carrera no se puede valorar", 409);
  const t = await c.env.DB.prepare("SELECT driver_id,pickup,dropoff FROM trips WHERE id=?").bind(c.req.param("id")).first<{ driver_id: string | null; pickup: string; dropoff: string }>();
  const msg = `${u.name}: ${"★".repeat(stars)}${"☆".repeat(5 - stars)} (${t?.pickup} → ${t?.dropoff})${b.note ? " · “" + str(b.note, 300) + "”" : ""}`;
  for (const a of await admins(c.env.DB)) await notify(c.env, c.executionCtx, a, "Nueva valoración", msg);
  if (t?.driver_id) {
    const d = await c.env.DB.prepare("SELECT id,name,email,phone,notify_email,0 notify_whatsapp FROM users WHERE id=? AND staff='driver'").bind(t.driver_id).first<Target>();
    if (d) await notify(c.env, c.executionCtx, d, "Te valoraron una carrera", msg);
  }
  return c.json({ ok: true });
});
app.get("/api/client/to-rate", async (c) => {
  const since = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const r = await c.env.DB.prepare("SELECT t.id,t.trip_date,t.pickup,t.dropoff,(SELECT name FROM users WHERE id=t.driver_id) driver_name FROM trips t WHERE t.client_id=? AND t.status='completada' AND t.rating IS NULL AND t.trip_date>=? AND t.driver_id IS NOT NULL ORDER BY t.trip_date DESC LIMIT 3").bind(c.get("user").id, since).all();
  return c.json({ items: r.results });
});
// Recibo de pago imprimible
app.use("/api/receipt/*", auth as never);
app.get("/api/receipt/:id", async (c) => {
  const u = c.get("user");
  const p = await c.env.DB.prepare("SELECT p.*, u.name client_name, u.email client_email FROM payments p JOIN users u ON u.id=p.client_id WHERE p.id=?").bind(c.req.param("id")).first<Record<string, string | number>>();
  if (!p || (u.role === "client" && p.client_id !== u.id) || (u.role === "driver" && p.received_by !== u.id)) return err(c, "Recibo no encontrado", 404);
  const biz = await getBusiness(c.env.DB);
  const owner = await c.env.DB.prepare("SELECT name FROM users WHERE role='admin' AND staff IS NULL ORDER BY created_at LIMIT 1").first<{ name: string }>();
  const by = p.received_by ? await c.env.DB.prepare("SELECT name FROM users WHERE id=?").bind(p.received_by).first<{ name: string }>() : null;
  const applied = (await c.env.DB.prepare("SELECT t.trip_date,t.pickup,t.dropoff,a.amount_cents FROM allocations a JOIN trips t ON t.id=a.trip_id WHERE a.payment_id=? ORDER BY t.trip_date").bind(p.id).all<{ trip_date: string; pickup: string; dropoff: string; amount_cents: number }>()).results;
  const pend = (await clientTotals(c.env.DB, String(p.client_id))).pending_cents;
  const fd = (d: unknown) => String(d ?? "").split("-").reverse().join("/");
  const e = (x: unknown) => String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Recibo nº ${p.receipt_no}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#0B1220;max-width:640px;margin:24px auto;padding:0 18px}.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #F5B400;padding-bottom:12px}h1{font-size:22px;margin:0}.mut{color:#667085}.amt{font-size:34px;font-weight:800;margin:18px 0 4px}table{width:100%;border-collapse:collapse;margin-top:10px}td,th{border-bottom:1px solid #E6E9F0;padding:7px 4px;text-align:left}th{font-size:11px;text-transform:uppercase;color:#667085}.n{text-align:right;white-space:nowrap}.box{background:#F3F5F9;border-radius:12px;padding:12px;margin-top:16px}button{margin-top:22px;width:100%;padding:12px;border:0;border-radius:10px;background:#0B1B33;color:#fff;font:inherit;font-weight:700}@media print{button{display:none}}</style></head><body>
<div class="hd"><div><h1>Recibo de pago</h1><div class="mut">${e(biz.biz_name || owner?.name || "")}</div></div><div style="text-align:right"><b>Nº ${String(p.receipt_no).padStart(5, "0")}</b><div class="mut">${fd(p.pay_date)}</div></div></div>
<p>Recibí de <b>${e(p.client_name)}</b> la cantidad de:</p><div class="amt">${eur(Number(p.amount_cents))}</div>
<div class="mut">Forma de pago: ${e(p.method)}${by ? ` · Cobrado por ${e(by.name)}` : ""}${p.note ? ` · ${e(p.note)}` : ""}</div>
${applied.length ? `<table><tr><th>Carrera</th><th>Trayecto</th><th class="n">Aplicado</th></tr>${applied.map((a) => `<tr><td>${fd(a.trip_date)}</td><td>${e(a.pickup)} → ${e(a.dropoff)}</td><td class="n">${eur(a.amount_cents)}</td></tr>`).join("")}</table>` : ""}
<div class="box">Saldo pendiente a día de hoy: <b>${eur(pend)}</b></div>
<p class="mut" style="font-size:12px;margin-top:18px">Documento emitido el ${new Date().toLocaleDateString("es-ES")} desde la app de carreras. No es una factura.</p>
<button onclick="print()">Imprimir o guardar PDF</button></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
// Registro de cambios (admin)
app.get("/api/admin/audit", async (c) => {
  const r = await c.env.DB.prepare("SELECT at,user_name,action,entity,entity_id,detail FROM audit ORDER BY id DESC LIMIT 150").all();
  return c.json({ items: r.results });
});
// Salud: lo consulta el script de publicación tras cada despliegue
app.get("/api/health", async (c) => {
  try {
    const r = await c.env.DB.prepare("SELECT (SELECT COUNT(*) FROM d1_migrations) migrations").first<{ migrations: number }>();
    return c.json({ ok: true, build: BUILD, migrations: r?.migrations ?? 0, time: now() });
  } catch (e) { return c.json({ ok: false, build: BUILD, error: "db" }, 503); }
});

// ---- Notificaciones push (sin contenido cifrado: el móvil recibe un «toque» y la app lee el aviso con su sesión)
const b64u = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let vapidKey: CryptoKey | null = null;
async function vapidJwt(env: Env, aud: string) {
  if (!vapidKey) vapidKey = await crypto.subtle.importKey("jwk", JSON.parse(env.VAPID_PRIVATE!), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const enc2 = (o: object) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const data = `${enc2({ typ: "JWT", alg: "ES256" })}.${enc2({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || "https://example.com" })}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, vapidKey, new TextEncoder().encode(data));
  return `${data}.${b64u(sig)}`;
}
async function sendPush(env: Env, userId: string) {
  if (!env.VAPID_PRIVATE || !env.VAPID_PUBLIC) return;
  const subs = (await env.DB.prepare("SELECT id,endpoint FROM push_subs WHERE user_id=?").bind(userId).all<{ id: string; endpoint: string }>()).results;
  for (const sub of subs) {
    try {
      const jwt = await vapidJwt(env, new URL(sub.endpoint).origin);
      const r = await fetch(sub.endpoint, { method: "POST", headers: { Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC}`, TTL: "3600", Urgency: "high", "Content-Length": "0" } });
      if (r.status === 404 || r.status === 410) await env.DB.prepare("DELETE FROM push_subs WHERE id=?").bind(sub.id).run();
    } catch { /* se reintenta con el siguiente aviso */ }
  }
}
app.use("/api/push/*", auth as never);
app.get("/api/push/key", (c) => c.json({ key: c.env.VAPID_PUBLIC || null }));
app.post("/api/push/subscribe", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const ep = str(b.endpoint, 1000);
  if (!/^https:\/\//.test(ep)) return err(c, "Suscripción no válida");
  await c.env.DB.prepare("INSERT INTO push_subs(id,user_id,endpoint,created_at) VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id").bind(crypto.randomUUID(), c.get("user").id, ep, now()).run();
  return c.json({ ok: true });
});
app.post("/api/push/unsubscribe", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare("DELETE FROM push_subs WHERE endpoint=? AND user_id=?").bind(str(b.endpoint, 1000), c.get("user").id).run();
  return c.json({ ok: true });
});
app.get("/api/push/latest", async (c) => {
  const n = await c.env.DB.prepare("SELECT title,body,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 1").bind(c.get("user").id).first();
  return c.json({ item: n || null });
});

// ================= CONTROL TOTAL DEL ADMINISTRADOR =================
// Editar un pago (si cambia el importe se recalcula a qué carreras se aplica)
app.patch("/api/admin/payments/:id", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const p = await c.env.DB.prepare("SELECT * FROM payments WHERE id=?").bind(c.req.param("id")).first<Record<string, string | number>>();
  if (!p) return err(c, "Pago no encontrado", 404);
  const pay_date = str(b.pay_date, 10) || String(p.pay_date), method = str(b.method, 40) || String(p.method), note = b.note !== undefined ? str(b.note, 300) || null : p.note;
  if (!isDate(pay_date)) return err(c, "Fecha inválida");
  const amount = b.amount !== undefined ? cents(b.amount) : Number(p.amount_cents);
  if (!(amount > 0)) return err(c, "Importe inválido");
  const stmts = [c.env.DB.prepare("UPDATE payments SET pay_date=?,method=?,note=?,amount_cents=? WHERE id=?").bind(pay_date, method, note, amount, p.id)];
  if (amount !== Number(p.amount_cents)) {
    await c.env.DB.prepare("DELETE FROM allocations WHERE payment_id=?").bind(p.id).run();
    const pend = (await listTrips(c.env.DB, String(p.client_id), "pending")).reverse() as unknown as { id: string; pending_cents: number }[];
    const total = pend.reduce((a, t) => a + t.pending_cents, 0);
    if (amount > total) {
      // se restauran las aplicaciones anteriores recalculándolas con el importe original
      let left0 = Number(p.amount_cents);
      for (const t of pend) { if (left0 <= 0) break; const a = Math.min(left0, t.pending_cents); stmts.push(c.env.DB.prepare("INSERT INTO allocations(payment_id,trip_id,amount_cents) VALUES(?,?,?)").bind(p.id, t.id, a)); left0 -= a; }
      await c.env.DB.batch(stmts.slice(1));
      return err(c, `El nuevo importe (${eur(amount)}) supera lo que debe el cliente (${eur(total)})`);
    }
    let left = amount;
    for (const t of pend) { if (left <= 0) break; const a = Math.min(left, t.pending_cents); stmts.push(c.env.DB.prepare("INSERT INTO allocations(payment_id,trip_id,amount_cents) VALUES(?,?,?)").bind(p.id, t.id, a)); left -= a; }
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});
// Editar un gasto
app.patch("/api/admin/expenses/:id", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const e = await c.env.DB.prepare("SELECT * FROM expenses WHERE id=?").bind(c.req.param("id")).first<Record<string, string | number>>();
  if (!e) return err(c, "Gasto no encontrado", 404);
  const exp_date = str(b.exp_date, 10) || String(e.exp_date), amount = b.amount !== undefined ? cents(b.amount) : Number(e.amount_cents);
  if (!isDate(exp_date) || !(amount > 0)) return err(c, "Revisa fecha e importe");
  await c.env.DB.prepare("UPDATE expenses SET exp_date=?,category=?,amount_cents=?,note=? WHERE id=?").bind(exp_date, str(b.category, 30) || e.category, amount, b.note !== undefined ? str(b.note, 300) || null : e.note, e.id).run();
  return c.json({ ok: true });
});
// Editar o borrar una solicitud
app.patch("/api/admin/requests/:id", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const r = await c.env.DB.prepare("SELECT * FROM trip_requests WHERE id=? AND status='pending'").bind(c.req.param("id")).first<Record<string, string>>();
  if (!r) return err(c, "Solo se pueden editar solicitudes pendientes", 409);
  const req_date = str(b.req_date, 10) || r.req_date, tt = str(b.req_time, 5), req_time = /^\d{2}:\d{2}$/.test(tt) ? tt : b.req_time === "" ? null : r.req_time;
  const pickup = str(b.pickup) || r.pickup, dropoff = str(b.dropoff) || r.dropoff, k = coords(b);
  if (!isDate(req_date)) return err(c, "Fecha inválida");
  await c.env.DB.prepare("UPDATE trip_requests SET req_date=?,req_time=?,pickup=?,dropoff=?,note=?,pickup_lat=COALESCE(?,CASE WHEN ?<>pickup THEN NULL ELSE pickup_lat END),pickup_lng=COALESCE(?,CASE WHEN ?<>pickup THEN NULL ELSE pickup_lng END),dropoff_lat=COALESCE(?,CASE WHEN ?<>dropoff THEN NULL ELSE dropoff_lat END),dropoff_lng=COALESCE(?,CASE WHEN ?<>dropoff THEN NULL ELSE dropoff_lng END) WHERE id=?")
    .bind(req_date, req_time, pickup, dropoff, b.note !== undefined ? str(b.note, 300) || null : r.note, k.pickup_lat, pickup, k.pickup_lng, pickup, k.dropoff_lat, dropoff, k.dropoff_lng, dropoff, r.id).run();
  return c.json({ ok: true });
});
app.delete("/api/admin/requests/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM trip_requests WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});
// Quitar una valoración
app.delete("/api/admin/trips/:id/rating", async (c) => {
  await c.env.DB.prepare("UPDATE trips SET rating=NULL,rating_note=NULL,rated_at=NULL WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});
// Eliminar un cliente con todos sus datos (derecho de supresión). Irreversible salvo copia de seguridad.
app.delete("/api/admin/clients/:id", async (c) => {
  const id = c.req.param("id");
  if (c.req.query("confirm") !== "BORRAR") return err(c, "Confirma escribiendo BORRAR", 400);
  const u = await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND role='client'").bind(id).first();
  if (!u) return err(c, "Cliente no encontrado", 404);
  const D = c.env.DB;
  await D.batch([
    D.prepare("DELETE FROM allocations WHERE payment_id IN (SELECT id FROM payments WHERE client_id=?) OR trip_id IN (SELECT id FROM trips WHERE client_id=?)").bind(id, id),
    D.prepare("DELETE FROM payments WHERE client_id=?").bind(id), D.prepare("DELETE FROM trips WHERE client_id=?").bind(id),
    D.prepare("DELETE FROM trip_requests WHERE client_id=?").bind(id), D.prepare("DELETE FROM notifications WHERE user_id=?").bind(id),
    D.prepare("DELETE FROM saved_places WHERE user_id=?").bind(id), D.prepare("DELETE FROM push_subs WHERE user_id=?").bind(id),
    D.prepare("DELETE FROM invites WHERE user_id=?").bind(id), D.prepare("DELETE FROM sessions WHERE user_id=?").bind(id),
    D.prepare("DELETE FROM avatars WHERE user_id=?").bind(id), D.prepare("DELETE FROM users WHERE id=?").bind(id),
  ]);
  return c.json({ ok: true });
});
// Eliminar un conductor (sus carreras quedan sin asignar; exige caja a cero)
app.delete("/api/admin/drivers/:id", async (c) => {
  const id = c.req.param("id");
  if (c.req.query("confirm") !== "BORRAR") return err(c, "Confirma escribiendo BORRAR", 400);
  const d = await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND staff='driver'").bind(id).first();
  if (!d) return err(c, "Conductor no encontrado", 404);
  const cash = await c.env.DB.prepare("SELECT COALESCE(SUM(amount_cents),0) v FROM payments WHERE received_by=? AND settled_at IS NULL").bind(id).first<{ v: number }>();
  if (cash!.v > 0) return err(c, `Tiene ${eur(cash!.v)} sin liquidar. Liquida su caja antes de eliminarlo.`, 409);
  const D = c.env.DB;
  await D.batch([
    D.prepare("UPDATE trips SET driver_id=NULL WHERE driver_id=?").bind(id), D.prepare("UPDATE trip_requests SET driver_id=NULL WHERE driver_id=?").bind(id),
    D.prepare("UPDATE expenses SET driver_id=NULL WHERE driver_id=?").bind(id), D.prepare("DELETE FROM day_closes WHERE driver_id=?").bind(id),
    D.prepare("DELETE FROM notifications WHERE user_id=?").bind(id), D.prepare("DELETE FROM push_subs WHERE user_id=?").bind(id),
    D.prepare("DELETE FROM invites WHERE user_id=?").bind(id), D.prepare("DELETE FROM sessions WHERE user_id=?").bind(id),
    D.prepare("DELETE FROM avatars WHERE user_id=?").bind(id), D.prepare("DELETE FROM saved_places WHERE user_id=?").bind(id),
    D.prepare("DELETE FROM users WHERE id=?").bind(id),
  ]);
  return c.json({ ok: true });
});
// Borrar copias de seguridad
app.delete("/api/admin/backups/:key", async (c) => {
  const key = c.req.param("key");
  if (!c.env.COPIAS || !/^copia-[\w-]+$/.test(key)) return err(c, "No encontrada", 404);
  await c.env.COPIAS.delete(key);
  return c.json({ ok: true });
});
// Avisos: cada usuario puede borrar los suyos
app.delete("/api/notifications/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM notifications WHERE id=? AND user_id=?").bind(c.req.param("id"), c.get("user").id).run();
  return c.json({ ok: true });
});
app.delete("/api/notifications", async (c) => {
  await c.env.DB.prepare("DELETE FROM notifications WHERE user_id=?").bind(c.get("user").id).run();
  return c.json({ ok: true });
});

// ---- Todos los pagos (admin) y ajuste de saldo
app.get("/api/admin/payments", async (c) => {
  const month = str(c.req.query("month"), 7);
  const where = /^\d{4}-\d{2}$/.test(month) ? "WHERE p.pay_date LIKE ?1||'%'" : "";
  const st = c.env.DB.prepare(
    `SELECT p.id,p.client_id,p.pay_date,p.amount_cents,p.method,p.note,p.receipt_no,p.received_by,p.settled_at,u.name client_name,u.avatar_v client_avatar_v,
       (SELECT name FROM users WHERE id=p.received_by) received_by_name,
       (SELECT GROUP_CONCAT(t.trip_date||' · '||t.pickup||' → '||t.dropoff, ' | ') FROM allocations a JOIN trips t ON t.id=a.trip_id WHERE a.payment_id=p.id) applied_to
     FROM payments p JOIN users u ON u.id=p.client_id ${where} ORDER BY p.pay_date DESC, p.created_at DESC LIMIT 500`);
  const r = await (where ? st.bind(month) : st).all<{ amount_cents: number }>();
  return c.json({ items: r.results, total_cents: r.results.reduce((a, x) => a + x.amount_cents, 0) });
});
app.post("/api/admin/clients/:id/adjust", async (c) => {
  const id = c.req.param("id"), b = await c.req.json().catch(() => ({}));
  const target = cents(b.pending);
  if (!(target >= 0)) return err(c, "Indica el saldo correcto (0 o más)");
  const cur = (await clientTotals(c.env.DB, id)).pending_cents, diff = target - cur, note = str(b.note, 200) || "Ajuste de saldo";
  if (diff === 0) return c.json({ ok: true, unchanged: true });
  if (diff < 0) return registerPayment(c, { client_id: id, amount: -diff / 100, method: "Ajuste", note, notify: b.notify === true }, c.get("user").id);
  const f = tripFields({ trip_date: today(), pickup: "Ajuste de saldo", dropoff: "—", amount: diff / 100, notes: note, status: "completada" });
  const tid = f && (await createTrip(c, id, f, b.notify === true));
  if (!tid) return err(c, "Cliente no encontrado", 404);
  return c.json({ id: tid, kind: "trip" });
});

// ---- Admin: lugares frecuentes (autocompletar)
app.get("/api/admin/places", async (c) => {
  const r = await c.env.DB.prepare(
    `SELECT place, COUNT(*) n FROM (SELECT pickup place FROM trips UNION ALL SELECT dropoff FROM trips) GROUP BY place ORDER BY n DESC LIMIT 40`
  ).all<{ place: string }>();
  return c.json({ items: r.results.map((x) => x.place) });
});

// ---- Admin: informe mensual por cliente
app.get("/api/admin/report", async (c) => {
  const month = str(c.req.query("month"), 7) || today().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) return err(c, "Mes inválido");
  const r = await c.env.DB.prepare(
    `SELECT u.id,u.name,u.avatar_v,
       (SELECT COUNT(*) FROM trips WHERE client_id=u.id AND trip_date LIKE ?1||'%') trips,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE client_id=u.id AND trip_date LIKE ?1||'%'),0) charged_cents,
       COALESCE((SELECT SUM(amount_cents) FROM payments WHERE client_id=u.id AND pay_date LIKE ?1||'%'),0) collected_cents,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE client_id=u.id),0) - COALESCE((SELECT SUM(amount_cents) FROM payments WHERE client_id=u.id),0) pending_cents
     FROM users u WHERE u.role='client' ORDER BY charged_cents DESC, u.name`
  ).bind(month).all<{ trips: number; charged_cents: number; collected_cents: number; pending_cents: number }>();
  const rows = r.results.filter((x) => x.trips || x.collected_cents || x.pending_cents);
  const sum = (k: "trips" | "charged_cents" | "collected_cents" | "pending_cents") => rows.reduce((a, x) => a + x[k], 0);
  return c.json({ month, rows, totals: { trips: sum("trips"), charged_cents: sum("charged_cents"), collected_cents: sum("collected_cents"), pending_cents: sum("pending_cents") } });
});

app.all("/api/*", (c) => err(c, "No encontrado", 404));
// ---- Archivos de la app (embebidos en el Worker); cualquier otra ruta devuelve la app
app.get("*", (c) => {
  const f = FILES[c.req.path] || FILES["/index.html"];
  const html = f.type.startsWith("text/html") || c.req.path === "/sw.js";
  return new Response(f.body, { headers: {
    "Content-Type": f.type,
    "Cache-Control": html ? "no-cache" : "public, max-age=300",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    ...(html ? { "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; connect-src 'self'; frame-ancestors 'none'", "X-Frame-Options": "DENY" } : {}),
  } });
});

app.onError((e, c) => { console.error(e); return c.json({ error: "Error del servidor" }, 500); });

// ---- Recordatorio automático: cada lunes, a quien tenga carreras sin pagar de hace más de REMINDER_DAYS días
async function weeklyReminders(env: Env, ctx: Ctx) {
  const days = (await getConfig(env.DB)).reminder_days || Number(env.REMINDER_DAYS || 7);
  const limitDate = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const lastOk = new Date(Date.now() - 6 * 864e5).toISOString();
  const rows = (await env.DB.prepare(
    `SELECT u.id,u.name,u.email,u.phone,u.notify_email,u.notify_whatsapp,
       COALESCE((SELECT SUM(amount_cents) FROM trips WHERE client_id=u.id),0) - COALESCE((SELECT SUM(amount_cents) FROM payments WHERE client_id=u.id),0) pending_cents
     FROM users u
     WHERE u.role='client' AND u.active=1 AND (u.last_reminder_at IS NULL OR u.last_reminder_at < ?2)
       AND EXISTS (SELECT 1 FROM trips t WHERE t.client_id=u.id AND t.trip_date <= ?1
                   AND t.amount_cents > COALESCE((SELECT SUM(a.amount_cents) FROM allocations a WHERE a.trip_id=t.id),0))`
  ).bind(limitDate, lastOk).all<Target & { pending_cents: number }>()).results;
  for (const r of rows) {
    if (r.pending_cents <= 0) continue;
    await notify(env, ctx, r, "Recordatorio de saldo pendiente", `Tienes un saldo pendiente de ${eur(r.pending_cents)}. Puedes ver el detalle de cada carrera en tu cuenta.`);
    await env.DB.prepare("UPDATE users SET last_reminder_at=? WHERE id=?").bind(now(), r.id).run();
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at<?").bind(now()),
    env.DB.prepare("DELETE FROM invites WHERE expires_at<?").bind(now()),
    env.DB.prepare("DELETE FROM login_attempts WHERE at<?").bind(new Date(Date.now() - 864e5).toISOString()),
  ]);
  return rows.length;
}

export default {
  fetch: app.fetch,
  scheduled: (_e: ScheduledController, env: Env, ctx: ExecutionContext) => ctx.waitUntil(Promise.all([weeklyReminders(env, ctx), saveBackup(env).catch((e) => console.error("copia", e))])),
};
