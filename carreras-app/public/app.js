"use strict";
const $app = document.getElementById("app");
const S = { me: null, unread: 0, tab: "inicio", clientId: null, month: null };

// ---------- Utilidades
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const eur = (c) => (c / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const bigEur = (c) => { const [e, d] = (Math.abs(c) / 100).toFixed(2).split("."); return `${c < 0 ? "-" : ""}${Number(e).toLocaleString("es-ES")}<small>,${d} €</small>`; };
const fdate = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "");
const fdateS = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }) : "");
const fdt = (d) => new Date(d).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const fmonth = (m) => new Date(m + "-15T12:00:00").toLocaleDateString("es-ES", { month: "long", year: "numeric" });
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const initials = (n) => String(n || "?").replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const AVC = ["#3B6FD8", "#0F9F62", "#C2410C", "#7C3AED", "#DB2777", "#0E7490", "#B45309", "#4F46E5"];
const avatar = (n, cls = "", id = null, v = 0) => {
  if (id && v > 0) return `<img class="av ${cls}" src="/api/avatar/${esc(id)}?v=${Number(v)}" alt="" loading="lazy">`;
  let h = 0; for (const ch of String(n)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<div class="av ${cls}" style="background:${AVC[h % AVC.length]}">${esc(initials(n))}</div>`;
};
const formData = (el) => Object.fromEntries(new FormData(el).entries());

// ---------- Iconos (trazos propios, 24×24)
const P = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  car: "M5 17h14M6.5 17v2M17.5 17v2M3 13l2-5.5A2 2 0 0 1 6.9 6h10.2a2 2 0 0 1 1.9 1.5L21 13v4H3zM7 13.5h.01M17 13.5h.01",
  receipt: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6M9 16h3",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0",
  plus: "M12 5v14M5 12h14",
  euro: "M18 7a6.5 6.5 0 1 0 0 10M4 10h10M4 14h10",
  check: "M20 6 9 17l-5-5",
  x: "M18 6 6 18M6 6l12 12",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  wallet: "M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15V7M16 14h.01",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2.1z",
  chat: "M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 21l1.9-5.1A8.4 8.4 0 1 1 21 11.5z",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  back: "M15 18l-6-6 6-6",
  chev: "M9 18l6-6-6-6",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11",
  chart: "M3 3v18h18M7 15v2M12 10v7M17 6v11",
  fuel: "M3 22V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17M3 22h12M15 10h2a2 2 0 0 1 2 2v5a2 2 0 0 0 4 0V8l-4-4M7 8h4",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  calendar: "M3 5h18v16H3zM16 3v4M8 3v4M3 10h18",
  key: "M21 9a6 6 0 0 1-7.7 5.7L11 17H9v2H7v2H3v-3.6l6.3-6.3A6 6 0 1 1 21 9zM16 8h.01",
  copy: "M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6",
  share: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  crosshair: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM22 12h-4M6 12H2M12 6V2M12 22v-4",
  star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  swap: "M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4",
  nav: "M3 11 22 2l-9 19-2-8z",
  repeat: "M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",
  camera: "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  filter: "M22 3H2l8 9.46V19l4 2v-8.54z",
  sort: "M3 6h18M6 12h12M10 18h4",
  flag: "M4 22V4M4 4h13l-2 4 2 4H4",
  alert: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
};
const ic = (n, extra = "") => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" ${extra}><path d="${P[n]}"/></svg>`;

function toast(m, undo) {
  const t = document.getElementById("toast");
  t.textContent = m; t.classList.toggle("undo", !!undo);
  if (undo) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = "Deshacer";
    b.onclick = guard(async () => { t.classList.remove("show"); b.disabled = true; await undo(); toast("Deshecho"); render(); });
    t.appendChild(b);
  }
  t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), undo ? 8000 : 2800);
}
// ---------- Sin cobertura: el conductor puede seguir trabajando; sus acciones se guardan y se envían al volver la señal
const QKEY = "carreras-cola", CKEY = "carreras-cache";
const OFFLINE_OK = /^\/drv\/(trips|payments|expenses|day\/close)|^\/drv\/trips\/[^/]+\/status$/;
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
let flushing = false;
async function flushQueue() {
  if (flushing) return;
  flushing = true;
  try { await flushOnce(); } finally { flushing = false; }
}
async function flushOnce() {
  const q = lsGet(QKEY, []);
  if (!q.length || !navigator.onLine) return offlineBar();
  const left = [];
  for (const it of q) {
    try {
      const r = await fetch("/api" + it.path, { method: it.method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(it.body) });
      if (r.status >= 500) left.push(it);
    } catch { left.push(it); }
  }
  lsSet(QKEY, left);
  if (left.length < q.length) { toast(`Enviadas ${q.length - left.length} acciones guardadas sin cobertura`); if (S.me) render(true); }
  offlineBar();
}
function offlineBar() {
  let el = document.getElementById("offbar");
  const n = lsGet(QKEY, []).length, off = !navigator.onLine;
  if (!n && !off) { el?.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "offbar"; document.body.appendChild(el); }
  el.textContent = off ? `Sin cobertura${n ? ` · ${n} ${n === 1 ? "acción pendiente" : "acciones pendientes"} de enviar` : " · verás los últimos datos guardados"}` : `Enviando ${n} ${n === 1 ? "acción pendiente" : "acciones pendientes"}…`;
}
window.addEventListener("online", flushQueue);
window.addEventListener("offline", offlineBar);
setInterval(flushQueue, 20000);
async function api(path, method = "GET", body) {
  if (method !== "GET" && body === undefined) body = {}; // el servidor exige JSON en toda escritura (protección CSRF)
  const driver = S.me && S.me.role === "driver";
  if (driver && method === "POST" && OFFLINE_OK.test(path) && body && !body.client_key) body = { ...body, client_key: uid() };
  let r;
  try {
    r = await fetch("/api" + path, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch (netErr) {
    if (driver && method === "GET") { const c = lsGet(CKEY, {})[path]; if (c) { offlineBar(); return c; } }
    if (driver && method !== "GET" && OFFLINE_OK.test(path)) {
      lsSet(QKEY, [...lsGet(QKEY, []), { path, method, body, at: Date.now() }]); offlineBar();
      toast("Sin cobertura: lo guardé y se enviará solo al volver la señal");
      return { queued: true };
    }
    throw new Error("Sin conexión. Inténtalo de nuevo cuando tengas señal.");
  }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== "/login" && path !== "/me") { S.me = null; render(); throw new Error("Tu sesión terminó"); }
  if (!r.ok) throw new Error(j.error || "Algo salió mal");
  if (driver && method === "GET") { const c = lsGet(CKEY, {}); c[path] = j; lsSet(CKEY, c); }
  return j;
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };
function modal(html, onMount, onClose) {
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  m.close = () => { m.remove(); onClose && onClose(); };
  m.addEventListener("click", (e) => { if (e.target === m) m.close(); });
  document.body.appendChild(m);
  m.querySelector("input,select")?.focus({ preventScroll: true });
  onMount && onMount(m);
  return m;
}
// Confirmación fuerte para acciones irreversibles (hay que escribir BORRAR)
const confirmBorrar = (que) => (prompt(`Esto ${que} y no se puede deshacer (salvo restaurando una copia de seguridad).\n\nEscribe BORRAR para confirmar:`) || "").trim().toUpperCase() === "BORRAR";
const empty = (icon, title, text = "") => `<div class="empty"><div class="ic">${ic(icon)}</div><b>${title}</b>${text}</div>`;
const skeleton = () => `<div class="sk" style="height:170px;border-radius:24px"></div><div class="stats"><div class="sk" style="height:76px"></div><div class="sk" style="height:76px"></div></div><div class="sk" style="height:220px"></div>`;
// ---------- En vivo: consulta una firma ligera cada 15 s y refresca si algo cambió
const LIVE = { sig: null, at: null, timer: null, busy: false };
const hhmm = (d) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
function liveStamp() { const el = document.getElementById("livebar"); if (el && LIVE.at) el.textContent = "Actualizado a las " + hhmm(LIVE.at); }
async function liveCheck(force) {
  if (!S.me || LIVE.busy || document.hidden || document.querySelector(".modal")) return;
  LIVE.busy = true;
  try {
    const r = await api("/pulse");
    const changed = LIVE.sig !== null && r.sig !== LIVE.sig;
    LIVE.sig = r.sig; LIVE.at = new Date();
    const typing = S.tab === "pedir" || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
    if (changed && !force && typing) { LIVE.sig = null; LIVE.pendingSig = r.sig; }
    else if (changed && !force) { const y = scrollY; await render(true); scrollTo(0, y); toast("Hay novedades: datos actualizados"); }
    else if (r.unread !== S.unread) { S.unread = r.unread; }
    liveStamp();
  } catch { /* sin conexión: se reintenta en el siguiente ciclo */ } finally { LIVE.busy = false; }
}
function liveStart() {
  if (LIVE.timer) return;
  LIVE.timer = setInterval(() => liveCheck(), 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) liveCheck(); });
  window.addEventListener("focus", () => liveCheck());
}
const go = (tab, clientId = null) => { S.tab = tab; S.clientId = clientId; window.scrollTo(0, 0); render(); };

// ---------- Estructura
async function render(fromLive) {
  const inv = location.pathname.match(/^\/invitar\/([0-9a-f]{48})$/);
  if (inv) return inviteView(inv[1]);
  if (!S.me) {
    try { const r = await api("/me"); S.me = r.user; S.unread = r.unread; S.viewer = r.viewer; } catch { S.me = null; }
  }
  if (!S.me) return loginView();
  document.body.classList.remove("auth");
  const admin = S.me.role === "admin";
  const driver = S.me.role === "driver";
  const tabs = admin
    ? [["inicio", "home", "Inicio"], ["clientes", "users", "Clientes"], ["nuevo", "plus", ""], ["conductores", "car", "Conductores"], ["carreras", "wallet", "Carreras"], ["gastos", "receipt", "Gastos", "dsk"]]
    : driver
      ? [["inicio", "home", "Hoy"], ["solicitudes", "inbox", "Solicitudes"], ["nuevo", "plus", ""], ["carreras", "car", "Historial"], ["avisos", "bell", "Avisos"]]
      : [["inicio", "home", "Inicio"], ["carreras", "car", "Carreras"], ["pedir", "plus", ""], ["pagos", "wallet", "Pagos"], ["avisos", "bell", "Avisos"]];
  $app.innerHTML = `<header class="top"><div class="logo">${ic("car")}</div>
    <div class="t"><b>${admin ? "Panel de carreras" : "Hola, " + esc(S.me.name.split(" ")[0])}</b><span><i class="live"></i>${admin ? "Administrador · en vivo" : driver ? "Conductor · en vivo" : "En vivo"}</span></div>
    ${admin ? `<button class="iconbtn" id="vswap" aria-label="Cambiar a vista de cliente" title="Ver como cliente">${ic("swap")}</button>` : ""}
    ${admin ? `<button class="iconbtn" id="bell" aria-label="Avisos">${ic("bell")}${S.unread ? `<span class="dot">${S.unread}</span>` : ""}</button>` : ""}
    <button class="me-btn" id="menu" aria-label="Mi perfil">${avatar(S.me.name, "sm", S.me.id, S.me.avatar_v)}</button></header>
    ${S.viewer ? `<div class="viewbar">${ic("user")}<span>Vista de cliente: <b>${esc(S.me.name)}</b></span><button class="sm" id="vexit">${ic("back")}Volver a admin</button></div>` : ""}
    <main id="view">${skeleton()}</main>
    <nav class="bn"><div class="in">${tabs.map(([k, i, l, extra]) => k === "nuevo" || k === "pedir"
      ? `<a href="#" data-t="${k}" class="fab" aria-label="${k === "nuevo" ? "Añadir" : "Pedir carrera"}"><span class="c" data-l="${k === "nuevo" ? "Añadir" : "Pedir carrera"}">${ic(i)}</span><span class="fl">${k === "pedir" ? "Pedir" : ""}</span></a>`
      : `<a href="#" data-t="${k}" class="${S.tab === k ? "on" : ""} ${extra || ""}">${ic(i)}${l}${k === "avisos" && S.unread ? `<span class="dot" style="position:absolute;top:0;right:calc(50% - 20px);background:var(--bad);color:#fff;border-radius:9px;font-size:.62rem;padding:1px 5px">${S.unread}</span>` : ""}</a>`).join("")}</div></nav>`;
  $app.querySelectorAll("nav a").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); if (a.dataset.t === "nuevo") return quickAdd(); go(a.dataset.t); }));
  document.getElementById("menu").onclick = () => go("perfil");
  document.getElementById("vexit")?.addEventListener("click", guard(viewExit));
  document.getElementById("bell")?.addEventListener("click", () => go("avisos"));
  document.getElementById("vswap")?.addEventListener("click", guard(viewPicker));
  const v = document.getElementById("view");
  try {
    const views = admin
      ? { inicio: adminInicio, clientes: adminClientes, conductores: adminConductores, carreras: adminCarreras, gastos: adminGastos, avisos: avisosView, perfil: perfilView }
      : driver ? { inicio: drvInicio, solicitudes: drvSolicitudes, carreras: drvHistorial, avisos: avisosView, perfil: perfilView }
      : { inicio: clienteInicio, carreras: clienteCarreras, pedir: clientePedir, pagos: clientePagos, avisos: avisosView, perfil: perfilView };
    if (admin && S.clientId) await clienteDetalle(v);
    else await (views[S.tab] || views.inicio)(v);
    liveStart();
    if (!fromLive) { LIVE.sig = null; await liveCheck(true); } else liveStamp();
  } catch (e) { v.innerHTML = `<div class="card">${empty("alert", "No se pudo cargar", esc(e.message))}</div>`; }
}

function loginView() {
  document.body.classList.add("auth");
  $app.innerHTML = `<div class="login">
    <div class="brand"><div class="logo">${ic("car")}</div><div><b style="font-size:1.1rem">Carreras</b><div class="mut">Cuentas claras de cada viaje</div></div></div>
    <div class="art"><div class="route"><div class="rail"><i></i><s></s><u></u></div>
      <div class="pl"><small>Recogida</small>Donde te busco</div><div class="price"><span class="chip">${ic("check")}Al día</span></div>
      <div class="pl"><small>Destino</small>A donde vas</div></div>
      <div style="margin-top:14px;font-size:.88rem;opacity:.8">Consulta tus carreras, lo pendiente y tus pagos con fecha.</div></div>
    <h1>Entra a tu cuenta</h1>
    <form id="f"><label class="f">Correo</label><input name="email" type="email" autocomplete="username" inputmode="email" required>
    <label class="f">Contraseña</label><input name="password" type="password" autocomplete="current-password" required>
    <button class="acc block" style="margin-top:18px">${ic("lock")}Entrar</button></form>
    <p class="mut" style="text-align:center;margin-top:16px">¿Primera vez? Abre el enlace de invitación que te envió tu conductor.<br>¿Olvidaste la contraseña? Pídele un enlace nuevo.</p></div>`;
  document.getElementById("f").onsubmit = guard(async (e) => {
    e.preventDefault();
    const b = e.target.querySelector("button"); b.disabled = true;
    try { await api("/login", "POST", formData(e.target)); S.me = null; S.tab = "inicio"; render(); } finally { b.disabled = false; }
  });
}

async function inviteView(token) {
  document.body.classList.add("auth");
  let info;
  try { info = await api("/invite/" + token); }
  catch (e) {
    $app.innerHTML = `<div class="login"><div class="brand"><div class="logo">${ic("car")}</div><b style="font-size:1.1rem">Carreras</b></div>
      <div class="card">${empty("alert", "Enlace no válido", esc(e.message))}</div><button class="ghost block" id="gl">Ir a iniciar sesión</button></div>`;
    document.getElementById("gl").onclick = () => { history.replaceState(null, "", "/"); render(); };
    return;
  }
  $app.innerHTML = `<div class="login">
    <div class="brand"><div class="logo">${ic("car")}</div><div><b style="font-size:1.1rem">Carreras</b><div class="mut">Activa tu cuenta</div></div></div>
    <h1>Hola, ${esc(info.name.split(" ")[0])}</h1>
    <p class="mut" style="margin:0 0 6px">Elige una contraseña para tu cuenta. Después entrarás siempre con tu correo y esta contraseña.</p>
    <form id="f"><label class="f">Tu correo (usuario)</label><input value="${esc(info.email)}" disabled autocomplete="username">
    <label class="f">Contraseña nueva (mínimo 8 caracteres)</label><input name="password" type="password" minlength="8" autocomplete="new-password" required>
    <label class="f">Repite la contraseña</label><input name="password2" type="password" minlength="8" autocomplete="new-password" required>
    <label class="check"><input type="checkbox" name="consent" checked>Acepto recibir avisos de mis carreras y pagos</label>
    <button class="acc block" style="margin-top:16px">${ic("check")}Activar y entrar</button></form>
    <p class="mut" style="text-align:center;margin-top:16px">Solo verás tus propias carreras, pagos y avisos.</p></div>`;
  document.getElementById("f").onsubmit = guard(async (e) => {
    e.preventDefault();
    const b = formData(e.target);
    if (b.password !== b.password2) return toast("Las contraseñas no coinciden");
    await api("/invite/" + token, "POST", { password: b.password, consent: !!b.consent });
    history.replaceState(null, "", "/");
    S.me = null; S.tab = "inicio"; toast("Cuenta activada"); render();
  });
}

// ---------- Perfil (cliente y administrador)
function resizeImage(file, size = 320) {
  return new Promise((res, rej) => {
    if (!/^image\//.test(file.type)) return rej(new Error("Elige una imagen"));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s0 = Math.min(img.width, img.height), cv = document.createElement("canvas");
      cv.width = cv.height = size;
      cv.getContext("2d").drawImage(img, (img.width - s0) / 2, (img.height - s0) / 2, s0, s0, 0, 0, size, size);
      URL.revokeObjectURL(url); res(cv.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => rej(new Error("No pude leer la imagen"));
    img.src = url;
  });
}
async function perfilView(v) {
  const admin = S.me.role === "admin", driver = S.me.role === "driver";
  const [{ profile: p }, st, biz, dsum] = await Promise.all([api("/profile"), admin ? api("/settings") : null, admin ? api("/driver") : null, driver ? api("/drv/summary") : null]);
  const b = biz?.business || {};
  v.innerHTML = `<div class="hero prof"><div class="hid">
      <label class="avedit" title="Cambiar foto">${avatar(p.name, "xl", p.id, p.avatar_v)}<span class="cam">${ic("camera")}</span><input type="file" id="foto" accept="image/*" hidden></label>
      <div style="flex:1;min-width:0"><b style="font-size:1.2rem;display:block">${esc(p.name)}</b><span style="opacity:.75;font-size:.85rem">${esc(p.email)}</span>
      <div style="margin-top:6px"><span class="chip ${admin ? "" : "ok"}" style="${admin ? "background:var(--acc);color:var(--acc-ink)" : ""}">${admin ? "Administrador" : driver ? "Conductor" : "Cliente"}</span></div></div></div>
      <div class="acts"><button class="glass sm" id="fotob">${ic("camera")}${p.avatar_v ? "Cambiar foto" : "Subir foto"}</button>${p.avatar_v ? `<button class="glass sm" id="fotox">${ic("trash")}Quitar foto</button>` : ""}</div></div>

    <div class="sec"><h2>Datos personales</h2></div>
    <form class="card" id="datos"><label class="f">Nombre</label><input name="name" value="${esc(p.name)}" required>
      <label class="f">Correo (tu usuario)</label><input name="email" type="email" value="${esc(p.email)}" required>
      <div id="emailpw" hidden><label class="f">Contraseña actual (para cambiar el correo)</label><input name="current" type="password" autocomplete="current-password"></div>
      <label class="f">Teléfono con prefijo</label><input name="phone" value="${esc(p.phone || "")}" inputmode="tel" placeholder="34600111222">
      ${admin || driver ? "" : `<label class="check"><input type="checkbox" name="notify_email" ${p.notify_email ? "checked" : ""}>Recibir avisos por correo</label>
      <label class="check"><input type="checkbox" name="notify_whatsapp" ${p.notify_whatsapp ? "checked" : ""}>Recibir avisos por WhatsApp</label>`}
      <button class="block" style="margin-top:14px">${ic("check")}Guardar datos</button></form>

    ${admin ? `<div class="sec"><h2>Mi negocio</h2><span class="mut">Lo ven tus clientes</span></div>
    <form class="card" id="biz"><label class="f">Nombre comercial</label><input name="biz_name" value="${esc(b.biz_name)}" placeholder="Ej.: Taxi Luis">
      <label class="f">Teléfono de contacto para clientes</label><input name="biz_phone" value="${esc(b.biz_phone)}" inputmode="tel" placeholder="34600111222">
      <div class="two"><div><label class="f">Vehículo</label><input name="vehicle" value="${esc(b.vehicle)}" placeholder="Ej.: Toyota Corolla gris"></div><div><label class="f">Matrícula</label><input name="plate" value="${esc(b.plate)}" placeholder="1234 ABC"></div></div>
      <label class="f">Bizum (número)</label><input name="bizum" value="${esc(b.bizum)}" inputmode="tel">
      <label class="f">IBAN para transferencias</label><input name="iban" value="${esc(b.iban)}" placeholder="ES00 0000 0000 0000 0000 0000">
      <label class="f">Nota de pago (opcional)</label><input name="pay_note" value="${esc(b.pay_note)}" placeholder="Ej.: indica tu nombre en el concepto">
      <button class="block" style="margin-top:14px">${ic("check")}Guardar negocio</button></form>

    <div class="sec"><h2>Tarifa orientativa</h2></div>
    <form class="card" id="tar"><p class="mut" style="margin:0">Sugiere el importe según los km. Tú decides el precio final.</p>
      <div class="two"><div><label class="f">Bajada de bandera (€)</label><input name="base_eur" type="number" step="0.01" min="0" inputmode="decimal" value="${st.base_eur ?? ""}"></div><div><label class="f">Precio por km (€)</label><input name="per_km_eur" type="number" step="0.01" min="0" inputmode="decimal" value="${st.per_km_eur ?? ""}"></div></div>
      <div class="two"><div><label class="f">Mínimo por carrera (€)</label><input name="min_eur" type="number" step="0.01" min="0" inputmode="decimal" value="${st.min_eur ?? ""}"></div><div><label class="f">Factor carretera</label><input name="road_factor" type="number" step="0.05" min="1" max="2" inputmode="decimal" value="${st.road_factor ?? 1.3}"></div></div>
      <b style="display:block;margin-top:16px">Recargos por horario</b>
      <div class="two"><div><label class="f">Nocturno (%)</label><input name="night_pct" type="number" min="0" max="200" step="1" inputmode="numeric" value="${st.night_pct || ""}" placeholder="Ej.: 20"></div><div><label class="f">Fin de semana (%)</label><input name="weekend_pct" type="number" min="0" max="200" step="1" inputmode="numeric" value="${st.weekend_pct || ""}" placeholder="Ej.: 10"></div></div>
      <div class="two"><div><label class="f">Nocturno desde</label><input name="night_from" type="time" value="${esc(st.night_from || "22:00")}"></div><div><label class="f">hasta</label><input name="night_to" type="time" value="${esc(st.night_to || "06:00")}"></div></div>
      <b style="display:block;margin-top:16px">Zonas especiales</b><p class="mut" style="margin:2px 0 6px">Si la recogida o el destino caen dentro del radio, se aplica su precio fijo (por ejemplo, el aeropuerto) o su suplemento.</p>
      <div id="zones"></div><button type="button" class="ghost sm" id="addzone">${ic("map")}Añadir zona en el mapa</button>
      <label class="check"><input type="checkbox" name="show_estimate" ${st.show_estimate ? "checked" : ""}>Mostrar el precio orientativo al cliente al pedir</label>
      <button class="ghost block" style="margin-top:10px">${ic("check")}Guardar tarifa</button></form>` : ""}

    ${admin ? `<div class="sec"><h2>Copias de seguridad</h2><span class="mut">Automáticas cada lunes</span></div>
    <div class="card" id="bk"><p class="mut" style="margin:0 0 10px">Guarda las 8 últimas copias. Descarga una de vez en cuando y guárdala fuera (Drive, correo): es tu copia externa.</p>
      <div class="two"><a class="btn acc" href="/api/admin/backups/now" download>${ic("download")}Descargar copia ahora</a><button class="ghost" id="bknew">${ic("check")}Crear copia</button></div>
      <div id="bklist" style="margin-top:8px"></div></div>` : ""}
    ${driver ? `<div class="sec"><h2>Mi vehículo</h2><span class="mut">Lo ve el cliente</span></div>
    <form class="card" id="veh"><div class="two"><div><label class="f">Vehículo</label><input name="vehicle" value="${esc(dsum?.driver_vehicle || "")}" placeholder="Ej.: Seat León negro"></div><div><label class="f">Matrícula</label><input name="plate" value="${esc(dsum?.driver_plate || "")}" placeholder="1234 ABC"></div></div>
      <button class="ghost block" style="margin-top:12px">${ic("check")}Guardar vehículo</button></form>` : ""}
    <div class="sec"><h2>Avisos en este móvil</h2></div>
    <div class="card" id="pushc"><div class="row"><div class="grow"><b id="pushs">Comprobando…</b><div class="mut">Te suena el móvil con cada aviso aunque la app esté cerrada.</div></div><button class="ghost sm" id="pushb" hidden></button></div>
      <p class="mut" style="margin:8px 0 0;font-size:.8rem">En iPhone funciona si añades la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio).</p></div>
    ${admin ? `<div class="sec"><h2>Configuración general</h2></div>
    <form class="card" id="cfg"><p class="mut" style="margin:0">Separa los elementos con comas.</p>
      <label class="f">Métodos de pago</label><input name="pay_methods" placeholder="Efectivo, Bizum, Transferencia">
      <label class="f">Categorías de gasto</label><input name="exp_categories" placeholder="Combustible, Mantenimiento, Peajes">
      <label class="f">Días sin pagar antes del recordatorio automático (lunes)</label><input name="reminder_days" type="number" min="1" max="60" inputmode="numeric">
      <label class="check"><input type="checkbox" name="allow_requests">Los clientes pueden pedir carreras desde la app</label>
      <label class="check"><input type="checkbox" name="drivers_accept">Los conductores pueden aceptar solicitudes ellos mismos</label>
      <button class="ghost block" style="margin-top:10px">${ic("check")}Guardar configuración</button></form>` : ""}
    <div class="sec"><h2>Seguridad</h2></div>
    <form class="card" id="pw"><label class="f">Contraseña actual</label><input name="current" type="password" autocomplete="current-password" required>
      <label class="f">Nueva contraseña (mínimo 10 caracteres)</label><input name="next" type="password" minlength="10" autocomplete="new-password" required>
      <button class="ghost block" style="margin-top:14px">${ic("lock")}Cambiar contraseña</button></form>

    ${admin || driver ? "" : `<div class="sec"><h2>Tus datos</h2></div>
    <div class="card"><p class="mut" style="margin:0 0 10px">Puedes descargar todo lo que guardo de ti o pedir que elimine tu cuenta.</p>
      <div class="two"><a class="btn ghost" href="/api/client/export" download>${ic("download")}Descargar mis datos</a><button class="danger" id="baja">${ic("trash")}Pedir la baja</button></div></div>`}
    ${admin ? `<button class="ghost block" id="audit" style="margin-top:14px">${ic("file")}Registro de cambios</button>` : ""}
    <div class="mut" style="text-align:center;margin:16px 0 6px">Cuenta creada el ${fdate(String(p.created_at).slice(0, 10))} · <span id="ver"></span></div>
    <button class="danger block" id="out">${ic("logout")}Cerrar sesión</button>`;
  const foto = v.querySelector("#foto");
  v.querySelector("#fotob").onclick = () => foto.click();
  foto.onchange = guard(async () => {
    const f = foto.files[0]; if (!f) return;
    const r = await api("/profile/avatar", "PUT", { data: await resizeImage(f) });
    S.me.avatar_v = r.avatar_v; toast("Foto actualizada"); render();
  });
  v.querySelector("#fotox")?.addEventListener("click", guard(async () => { await api("/profile/avatar", "DELETE"); S.me.avatar_v = 0; toast("Foto quitada"); render(); }));
  const em = v.querySelector("#datos [name=email]");
  em.oninput = () => (v.querySelector("#emailpw").hidden = em.value.trim().toLowerCase() === p.email);
  v.querySelector("#datos").onsubmit = guard(async (e) => {
    e.preventDefault();
    const b = formData(e.target);
    if (!admin && !driver) { b.notify_email = !!b.notify_email; b.notify_whatsapp = !!b.notify_whatsapp; }
    await api("/profile", "PATCH", b);
    S.me.name = b.name; S.me.email = b.email.toLowerCase(); toast("Datos guardados"); render();
  });
  v.querySelector("#veh")?.addEventListener("submit", guard(async (e) => { e.preventDefault(); await api("/drv/me", "PATCH", formData(e.target)); toast("Vehículo guardado"); }));
  v.querySelector("#biz")?.addEventListener("submit", guard(async (e) => { e.preventDefault(); await api("/admin/business", "PUT", formData(e.target)); toast("Datos del negocio guardados"); }));
  if (admin) {
    const zones = (st.zones || []).map((z) => ({ ...z }));
    const drawZones = () => {
      const box = v.querySelector("#zones");
      box.innerHTML = zones.map((z, i) => `<div class="zone"><div class="row"><b class="grow">${esc(z.name)}</b><button type="button" class="danger sm" data-zdel="${i}" aria-label="Quitar zona">${ic("trash")}</button></div>
        <div class="two"><div><label class="f">Radio (km)</label><input data-z="${i}" data-k="radius_km" type="number" step="0.5" min="0.2" value="${z.radius_km}"></div><div><label class="f">Precio fijo (€)</label><input data-z="${i}" data-k="fixed_eur" type="number" step="0.5" min="0" value="${z.fixed_eur || ""}" placeholder="—"></div></div>
        <label class="f">o suplemento (€)</label><input data-z="${i}" data-k="extra_eur" type="number" step="0.5" min="0" value="${z.extra_eur || ""}" placeholder="—"></div>`).join("") || `<div class="mut">Sin zonas.</div>`;
      box.querySelectorAll("[data-z]").forEach((inp) => (inp.oninput = () => { zones[inp.dataset.z][inp.dataset.k] = Number(inp.value) || 0; }));
      box.querySelectorAll("[data-zdel]").forEach((b) => (b.onclick = () => { zones.splice(+b.dataset.zdel, 1); drawZones(); }));
    };
    drawZones();
    v.querySelector("#addzone").onclick = guard(async () => {
      const name = (prompt("Nombre de la zona (ej.: Aeropuerto El Prat)") || "").trim(); if (!name) return;
      const it = await mapPicker(GEO.pos || (await getPos()) || DEFAULT_CENTER, `Centro de «${name}»`, "b");
      if (!it) return;
      zones.push({ name, lat: it.lat, lng: it.lng, radius_km: 2, fixed_eur: 0, extra_eur: 0 }); drawZones();
      toast("Zona añadida: pon su precio fijo o suplemento y guarda la tarifa");
    });
    v.querySelector("#tar").addEventListener("submit", guard(async (e) => { e.preventDefault(); const b = formData(e.target); b.show_estimate = !!b.show_estimate; b.zones = zones; S.settings = await api("/admin/settings", "PUT", b); toast("Tarifa guardada"); }));
  }
  v.querySelector("#pw").onsubmit = guard(async (e) => { e.preventDefault(); await api("/password", "POST", formData(e.target)); e.target.reset(); toast("Contraseña actualizada"); });
  if (admin) {
    const drawBk = async () => {
      const r = await api("/admin/backups").catch(() => ({ items: [] }));
      v.querySelector("#bklist").innerHTML = r.items.map((x) => `<div class="li" style="cursor:default"><div class="av" style="background:var(--info-bg);color:var(--info)">${ic("file")}</div>
        <div class="grow"><div class="name">${new Date(x.created_at).toLocaleString("es-ES", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
        <div class="mut">${x.counts ? `${plural(x.counts.users, "usuario", "usuarios")} · ${plural(x.counts.trips, "carrera", "carreras")} · ${plural(x.counts.payments, "pago", "pagos")}` : ""} · ${Math.max(1, Math.round((x.bytes || 0) / 1024))} KB</div></div>
        <a class="btn ghost sm" href="/api/admin/backups/${encodeURIComponent(x.key)}" download aria-label="Descargar">${ic("download")}</a><button class="danger sm" data-bdel="${esc(x.key)}" aria-label="Borrar copia">${ic("trash")}</button></div>`).join("") || `<div class="mut">Aún no hay copias guardadas. La primera se hace el lunes o con «Crear copia».</div>`;
    };
    v.querySelector("#bklist").addEventListener("click", guard(async (e) => { const b = e.target.closest("[data-bdel]"); if (!b) return; if (confirm("¿Borrar esta copia de seguridad?")) { await api("/admin/backups/" + encodeURIComponent(b.dataset.bdel), "DELETE"); toast("Copia borrada"); drawBk(); } }));
    v.querySelector("#bknew").onclick = guard(async (e) => { e.currentTarget.disabled = true; try { await api("/admin/backups", "POST", {}); toast("Copia creada"); await drawBk(); } finally { e.currentTarget && (e.currentTarget.disabled = false); } });
    drawBk();
  }
  v.querySelector("#baja")?.addEventListener("click", guard(async () => {
    if (!confirm("¿Pedir que se elimine tu cuenta? Te contactaré para cerrarla. Si tienes saldo pendiente, habrá que saldarlo antes.")) return;
    await api("/client/delete-request", "POST", {}); toast("Solicitud enviada");
  }));
  v.querySelector("#out").onclick = guard(async () => { await api("/logout", "POST", {}); S.me = null; render(); });
  const drawPush = async () => {
    const st0 = await pushState().catch(() => "unsupported"), sEl = v.querySelector("#pushs"), bEl = v.querySelector("#pushb");
    if (!sEl) return;
    sEl.textContent = { on: "Activados en este móvil", off: "Desactivados", denied: "Bloqueados en el navegador", unsupported: "Este navegador no los permite" }[st0];
    bEl.hidden = !(st0 === "on" || st0 === "off");
    bEl.innerHTML = st0 === "on" ? `${ic("x")}Desactivar` : `${ic("bell")}Activar`;
    bEl.onclick = guard(async () => { bEl.disabled = true; try { st0 === "on" ? await pushDisable() : await pushEnable(); toast(st0 === "on" ? "Avisos desactivados" : "Avisos activados"); } finally { bEl.disabled = false; drawPush(); } });
  };
  drawPush();
  if (admin) {
    const f = v.querySelector("#cfg");
    api("/admin/config").then((cf) => {
      f.pay_methods.value = cf.pay_methods.join(", "); f.exp_categories.value = cf.exp_categories.join(", "); f.reminder_days.value = cf.reminder_days;
      f.allow_requests.checked = cf.allow_requests; f.drivers_accept.checked = cf.drivers_accept;
    });
    f.onsubmit = guard(async (e) => {
      e.preventDefault();
      const split = (x) => x.split(",").map((y) => y.trim()).filter(Boolean);
      await api("/admin/config", "PUT", { pay_methods: split(f.pay_methods.value), exp_categories: split(f.exp_categories.value), reminder_days: f.reminder_days.value, allow_requests: f.allow_requests.checked, drivers_accept: f.drivers_accept.checked });
      S.settings = null; toast("Configuración guardada");
    });
  }
  fetch("/api/health").then((r) => r.json()).then((h) => { const el = v.querySelector("#ver"); if (el) el.textContent = "versión " + h.build; }).catch(() => {});
  v.querySelector("#audit")?.addEventListener("click", guard(auditModal));
}
const AUDIT_LABEL = [
  [/POST \/api\/admin\/trips$|POST \/api\/drv\/trips$/, "Registró una carrera"], [/PATCH \/api\/admin\/trips/, "Editó una carrera"], [/DELETE \/api\/(admin|drv)\/trips/, "Borró o canceló una carrera"],
  [/\/trips\/:id\/status/, "Cambió el estado de una carrera"], [/POST \/api\/(admin|drv)\/payments/, "Registró un pago"], [/DELETE \/api\/admin\/payments/, "Anuló un pago"],
  [/\/requests\/:id\/accept/, "Aceptó una solicitud"], [/\/requests\/:id\/reject/, "Rechazó una solicitud"], [/POST \/api\/client\/requests$/, "Pidió una carrera"], [/requests\/:id\/cancel/, "Canceló su solicitud"],
  [/POST \/api\/admin\/clients$/, "Creó un cliente"], [/PATCH \/api\/admin\/clients/, "Editó un cliente"], [/clients\/:id\/password/, "Cambió la contraseña de un cliente"], [/\/invite$/, "Generó un enlace de acceso"],
  [/POST \/api\/admin\/drivers$/, "Creó un conductor"], [/PATCH \/api\/admin\/drivers/, "Editó un conductor"], [/\/settle$/, "Liquidó la caja de un conductor"], [/day\/close/, "Cerró su jornada"],
  [/expenses/, "Registró o borró un gasto"], [/\/rate$/, "Valoró una carrera"], [/settings|business/, "Cambió la configuración"], [/profile/, "Cambió su perfil"], [/backups/, "Creó una copia de seguridad"], [/places/, "Guardó o quitó un lugar"],
];
const auditLabel = (a) => (AUDIT_LABEL.find(([re]) => re.test(a)) || [null, a])[1];
async function auditModal() {
  const r = await api("/admin/audit");
  modal(`<h2>Registro de cambios</h2><p class="mut" style="margin:2px 0 8px">Las 150 últimas acciones de todos los usuarios.</p>
    <div class="audit">${r.items.map((x) => `<div class="li" style="cursor:default"><div class="grow"><div class="name">${esc(auditLabel(x.action))}</div>
      <div class="mut">${esc(x.user_name || "")} · ${new Date(x.at).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
      ${x.detail && x.detail !== "{}" ? `<div class="mut" style="font-size:.74rem;word-break:break-word">${esc(x.detail.slice(0, 160))}</div>` : ""}</div></div>`).join("") || empty("file", "Sin registros todavía")}</div>`);
}

// ---------- Componentes
function statusChip(t) {
  if (t.pending_cents === 0) return `<span class="chip ok">${ic("check")}Pagada</span>`;
  if (t.paid_cents > 0) return `<span class="chip warn">Parcial</span>`;
  return `<span class="chip bad">Pendiente</span>`;
}
const SVC = { programada: ["info", "calendar", "Programada"], en_camino: ["warn", "nav", "En camino"], en_curso: ["acc", "car", "En curso"] };
const svcChip = (t) => (t.status && SVC[t.status] ? `<span class="chip ${SVC[t.status][0]}">${ic(SVC[t.status][1])}${SVC[t.status][2]}</span>` : "");
function tripCard(t, opts = {}) {
  const pct = Math.round((t.paid_cents / t.amount_cents) * 100);
  return `<div class="trip">
    <div class="hd"><span class="when">${fdateS(t.trip_date)}</span>${t.trip_time ? `<span class="chip n">${ic("clock")}${esc(t.trip_time)}</span>` : ""}
      ${opts.client ? `<span class="mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">· ${esc(opts.client)}</span>` : ""}<span class="grow"></span>${svcChip(t)}${statusChip(t)}</div>
    ${opts.admin && t.driver_name ? `<div class="mut drvline">${ic("user")} ${esc(t.driver_name)}</div>` : ""}
    <div class="route"><div class="rail"><i></i><s></s><u></u></div>
      <div class="pl"><small>Recogida</small>${esc(t.pickup)}</div>
      <div class="price"><div class="amt">${eur(t.amount_cents)}</div>${t.pending_cents > 0 && t.paid_cents > 0 ? `<div class="mut">Debe ${eur(t.pending_cents)}</div>` : ""}</div>
      <div class="pl"><small>Destino</small>${esc(t.dropoff)}</div></div>
    ${t.paid_cents > 0 && t.pending_cents > 0 ? `<div class="bar"><b style="width:${pct}%"></b></div>` : ""}
    ${t.notes || t.rating || (t.pending_cents === 0 && t.last_pay_date) || opts.admin ? `<div class="ft">
      ${t.notes ? `<span class="mut">${esc(t.notes)}</span>` : ""}
      ${t.rating ? `<span class="chip ok">★ ${t.rating}${t.rating_note ? " · " + esc(t.rating_note.slice(0, 40)) : ""}</span>${opts.admin ? `<button class="ghost sm" data-unrate="${t.id}" aria-label="Quitar valoración">${ic("x")}</button>` : ""}` : ""}
      ${t.pending_cents === 0 && t.last_pay_date ? `<span class="mut">Pagada el ${fdate(t.last_pay_date)}</span>` : ""}
      <span class="grow"></span>
      ${opts.admin ? `${t.client_id ? `<button class="ghost sm" data-watrip="${t.id}" data-wac="${t.client_id}" aria-label="Enviar por WhatsApp">${ic("chat")}</button>` : ""}<button class="ghost sm" data-edit="${t.id}">${ic("edit")}Editar</button><button class="danger sm" data-del="${t.id}" aria-label="Borrar">${ic("trash")}</button>` : ""}</div>` : ""}
    ${opts.admin ? `<div class="ft">${navButtons(t)}</div>` : ""}
    ${opts.repeat ? `<div class="ft"><button class="ghost sm" data-again="${t.id}">${ic("repeat")}Pedir de nuevo</button><button class="ghost sm" data-back="${t.id}">${ic("swap")}Pedir la vuelta</button></div>` : ""}
  </div>`;
}
const payItem = (p, admin) => `<div class="li" style="cursor:default"><div class="av" style="background:var(--ok-bg);color:var(--ok)">${ic("check")}</div>
  <div class="grow"><div class="name">${eur(p.amount_cents)} <span class="mut" style="font-weight:600">· ${esc(p.method)}</span></div>
  <div class="mut">${fdate(p.pay_date)}${p.note ? " · " + esc(p.note) : ""}</div>
  ${p.applied_to ? `<div class="mut" style="font-size:.78rem">Aplicado a: ${esc(p.applied_to).replace(/\d{4}-\d{2}-\d{2}/g, (d) => fdate(d)).replace(/ \| /g, "; ")}</div>` : ""}</div>
  <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><a class="btn ghost sm" href="/api/receipt/${p.id}" target="_blank" rel="noopener">${ic("file")}Recibo${p.receipt_no ? " " + p.receipt_no : ""}</a>
  ${admin ? `<button class="ghost sm" data-wapay="${p.id}" data-wac="${p.client_id || ""}">${ic("chat")}WhatsApp</button><button class="ghost sm" data-editpay="${p.id}">${ic("edit")}Editar</button><button class="danger sm" data-delpay="${p.id}">Anular</button>` : ""}</div></div>`;
function seg(options, cur, cb) {
  const el = document.createElement("div");
  el.className = "seg";
  el.innerHTML = options.map(([k, l]) => `<button class="${cur === k ? "on" : ""}" data-s="${k}">${l}</button>`).join("");
  el.querySelectorAll("button").forEach((b) => (b.onclick = () => cb(b.dataset.s)));
  return el;
}
const STATUS_OPTS = [["all", "Todas"], ["pending", "Pendientes"], ["paid", "Pagadas"]];
const reqChip = (s) => ({ pending: `<span class="chip warn">${ic("clock")}Esperando</span>`, accepted: `<span class="chip ok">${ic("check")}Confirmada</span>`, rejected: `<span class="chip bad">${ic("x")}No disponible</span>`, cancelled: `<span class="chip n">Cancelada</span>` }[s] || "");

function barChart(series) {
  const W = 340, H = 170, pad = { l: 8, r: 8, t: 10, b: 26 };
  const max = Math.max(1, ...series.flatMap((s) => [s.charged_cents, s.collected_cents, s.expenses_cents]));
  const gw = (W - pad.l - pad.r) / series.length, bw = Math.min(12, gw / 4.2);
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const bars = series.map((s, i) => {
    const x0 = pad.l + gw * i + gw / 2 - bw * 1.5 - 2;
    const b = (v, k, j) => { const yy = y(v), h = Math.max(v ? 2 : 0, H - pad.b - yy); return `<rect x="${x0 + j * (bw + 2)}" y="${H - pad.b - h}" width="${bw}" height="${h}" rx="3" fill="var(--s-${k})"><title>${fmonth(s.month)}: ${eur(v)}</title></rect>`; };
    const lbl = new Date(s.month + "-15T12:00:00").toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
    return b(s.charged_cents, "c", 0) + b(s.collected_cents, "p", 1) + b(s.expenses_cents, "e", 2) + `<text x="${pad.l + gw * i + gw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--mut)">${lbl}</text>`;
  }).join("");
  const grid = [0.25, 0.5, 0.75, 1].map((f) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="var(--line)" stroke-dasharray="3 4"/>`).join("");
  return `<div class="chart"><svg class="bchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cargado, cobrado y gastos de los últimos seis meses">${grid}<line x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}" stroke="var(--line)"/>${bars}</svg>
    <div class="legend"><span><i style="background:var(--s-c)"></i>Cargado</span><span><i style="background:var(--s-p)"></i>Cobrado</span><span><i style="background:var(--s-e)"></i>Gastos</span></div></div>`;
}

// ---------- Cliente
function driverCard(dr, opts = {}) {
  if (!dr || !dr.driver) return "";
  const d = dr.driver, b = dr.business, ph = String(d.phone || "").replace(/\D/g, "");
  const pay = b.bizum || b.iban;
  return `<div class="card drv">
    ${opts.payOnly ? "" : `<div class="row">${avatar(d.name, "lg", d.id, d.avatar_v)}<div class="grow"><span class="mut">Tu conductor</span><b style="display:block;font-size:1.05rem">${esc(b.biz_name || d.name)}</b>
      ${b.vehicle || b.plate ? `<span class="mut">${ic("car")} ${esc(b.vehicle)}${b.plate ? ` · <b class="plate">${esc(b.plate)}</b>` : ""}</span>` : ""}</div></div>
    ${ph ? `<div class="two" style="margin-top:12px"><a class="btn ghost" href="tel:+${ph}">${ic("phone")}Llamar</a><a class="btn ghost" href="https://wa.me/${ph}" target="_blank" rel="noopener">${ic("chat")}WhatsApp</a></div>` : ""}`}
    ${pay ? `<div class="paybox"><b>${ic("wallet")} Cómo pagarme</b>
      ${b.bizum ? `<div class="payrow"><span><small>Bizum</small>${esc(b.bizum)}</span><button type="button" class="ghost sm" data-copy="${esc(b.bizum)}">${ic("copy")}Copiar</button></div>` : ""}
      ${b.iban ? `<div class="payrow"><span><small>Transferencia (IBAN)</small>${esc(b.iban)}</span><button type="button" class="ghost sm" data-copy="${esc(b.iban.replace(/\s/g, ""))}">${ic("copy")}Copiar</button></div>` : ""}
      ${b.pay_note ? `<div class="mut" style="margin-top:6px">${esc(b.pay_note)}</div>` : ""}</div>` : ""}
  </div>`;
}
function bindCopy(v) {
  v.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast("Copiado"); } catch { toast(b.dataset.copy); } }));
}
function activeTripCard(a) {
  if (!a || !a.trip) return "";
  const t = a.trip, d = a.driver, steps = ["programada", "en_camino", "en_curso", "completada"], i = steps.indexOf(t.status);
  const ph = d ? String(d.phone || "").replace(/\D/g, "") : "";
  const title = { programada: "Tu próxima carrera", en_camino: "Tu conductor va en camino", en_curso: "Vas en camino a tu destino" }[t.status] || "Tu carrera";
  return `<div class="card live-trip ${t.status}"><div class="row"><div class="grow"><span class="mut">${fdateS(t.trip_date)}${t.trip_time ? " · " + esc(t.trip_time) : ""}</span><b style="display:block;font-size:1.08rem">${title}</b></div>${svcChip(t)}</div>
    <div class="steps">${["Confirmada", "En camino", "Recogido", "Finalizada"].map((l, k) => `<div class="${k <= i ? "on" : ""}"><i></i><span>${l}</span></div>`).join("")}</div>
    <div class="route" style="margin-top:6px"><div class="rail"><i></i><s></s><u></u></div><div class="pl"><small>Recogida</small>${esc(t.pickup)}</div><div class="price"><div class="amt">${eur(t.amount_cents)}</div></div><div class="pl"><small>Destino</small>${esc(t.dropoff)}</div></div>
    ${a.live ? `<div class="eta">${ic("nav")}<span>${a.live.eta_min ? `Llega en <b>~${a.live.eta_min} min</b>` : "Conductor en ruta"} · posición actualizada a las ${new Date(a.live.at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</span></div><div class="minimap" id="livemap"></div>` : ""}
    ${d ? `<div class="row drvrow">${avatar(d.name, "", d.id, d.avatar_v)}<div class="grow"><b>${esc(d.name)}</b><div class="mut">${esc(d.vehicle || "")}${d.plate ? ` · <b class="plate">${esc(d.plate)}</b>` : ""}</div></div>${ph ? `<a class="btn ghost sm" href="tel:+${ph}" aria-label="Llamar">${ic("phone")}</a>` : ""}</div>` : `<div class="mut" style="margin-top:10px">Aún sin conductor asignado.</div>`}
  </div>`;
}
async function pushBanner(v) {
  if (lsGet("carreras-push-no", false) || (await pushState().catch(() => "unsupported")) !== "off") return;
  const el = document.createElement("div"); el.className = "card pushban";
  el.innerHTML = `${ic("bell")}<div class="grow"><b>Activa los avisos</b><div class="mut">Te aviso al móvil ${S.me.role === "driver" ? "de solicitudes nuevas" : "cuando tu conductor vaya en camino"}, aunque la app esté cerrada.</div></div><button class="acc sm" data-y>Activar</button><button class="ghost sm" data-n aria-label="Ahora no">${ic("x")}</button>`;
  v.prepend(el);
  el.querySelector("[data-y]").onclick = guard(async () => { await pushEnable(); toast("Avisos activados"); el.remove(); });
  el.querySelector("[data-n]").onclick = () => { lsSet("carreras-push-no", true); el.remove(); };
}
async function clienteInicio(v) {
  const [s, t, rq, dr, act, tr] = await Promise.all([api("/client/summary"), api("/client/trips?status=pending"), api("/client/requests"), api("/driver").catch(() => null), api("/client/active").catch(() => null), api("/client/to-rate").catch(() => ({ items: [] }))]);
  const pendReq = rq.items.filter((r) => r.status === "pending");
  v.innerHTML = `<div class="hero"><div class="lbl">${ic("wallet")}Saldo pendiente</div><div class="big">${bigEur(s.pending_cents)}</div>
    <div class="sub">${s.pending_cents > 0 ? plural(t.items.length, "carrera por pagar", "carreras por pagar") : "Estás al día. Gracias."}</div>
    <div class="row"><div><span>Total carreras</span><b>${eur(s.charged_cents)}</b></div><div><span>Pagado</span><b>${eur(s.paid_cents)}</b></div><div><span>Pendiente</span><b>${eur(s.pending_cents)}</b></div></div>
    <div class="acts"><button class="acc sm" id="pedir">${ic("plus")}Pedir carrera</button><button class="glass sm" id="pdf">${ic("download")}Estado de cuenta</button></div></div>
    ${activeTripCard(act)}
    ${tr.items.map((x) => `<div class="card rate" data-rate="${x.id}"><b>¿Qué tal tu carrera del ${fdateS(x.trip_date)}?</b><div class="mut">${esc(x.pickup)} → ${esc(x.dropoff)}${x.driver_name ? " · con " + esc(x.driver_name) : ""}</div>
      <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-s="${n}" aria-label="${n} estrellas">★</button>`).join("")}</div>
      <input class="rnote" placeholder="Comentario (opcional)" maxlength="300"><button class="acc block rsend" style="margin-top:8px" disabled>${ic("send")}Enviar valoración</button></div>`).join("")}
    <div class="sec"><h2>Tu resumen</h2><span class="mut" id="livebar"></span></div>
    <div class="card">
      <div class="row" style="justify-content:space-between"><span class="mut">Pagado del total</span><b>${s.charged_cents ? Math.round((s.paid_cents / s.charged_cents) * 100) : 100}%</b></div>
      <div class="bar" style="height:10px"><b style="width:${s.charged_cents ? Math.round((s.paid_cents / s.charged_cents) * 100) : 100}%"></b></div>
      <div class="sum2">
        <div class="box bad"><span>${ic("clock")}Por pagar</span><b>${eur(s.pending_cents)}</b><small>${plural(s.trips_pending, "carrera", "carreras")}${s.trips_partial ? ` · ${s.trips_partial} con abono` : ""}</small></div>
        <div class="box ok"><span>${ic("check")}Pagadas</span><b>${eur(s.paid_trips_cents)}</b><small>${plural(s.trips_paid, "carrera", "carreras")}</small></div>
      </div>
      <div class="facts">
        <div><span>Carrera más antigua sin pagar</span><b>${s.oldest_unpaid ? fdate(s.oldest_unpaid) : "Ninguna"}</b></div>
        <div><span>Último pago</span><b>${s.last_payment ? `${eur(s.last_payment.amount_cents)} · ${fdate(s.last_payment.pay_date)}` : "Aún no hay"}</b></div>
        <div><span>Carreras este mes</span><b>${s.month_trips}</b></div>
        <div><span>Carreras en total</span><b>${s.trips_total}</b></div>
      </div></div>
    ${dr && dr.driver ? `<div class="sec"><h2>Tu conductor</h2></div>${driverCard(dr)}` : ""}
    ${pendReq.length ? `<div class="sec"><h2>Solicitudes en espera</h2></div><div class="card flush">${pendReq.map((r) => `<div class="li" style="cursor:default"><div class="av" style="background:var(--warn-bg);color:var(--warn)">${ic("clock")}</div><div class="grow"><div class="name">${esc(r.pickup)} → ${esc(r.dropoff)}</div><div class="mut">${fdateS(r.req_date)}${r.req_time ? " · " + esc(r.req_time) : ""}</div></div>${reqChip(r.status)}</div>`).join("")}</div>` : ""}
    <div class="sec"><h2>Por pagar</h2>${t.items.length ? `<a id="all">Ver todas</a>` : ""}</div>
    <div class="card">${t.items.map((x) => tripCard(x, { repeat: true })).join("") || empty("check", "Nada pendiente", "Todas tus carreras están pagadas.")}</div>`;
  bindRepeat(v, t.items); bindCopy(v);
  v.querySelector("#pedir").onclick = () => go("pedir");
  pushBanner(v);
  v.querySelectorAll(".card.rate").forEach((card) => {
    let stars = 0;
    card.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => { stars = +b.dataset.s; card.querySelectorAll("[data-s]").forEach((x) => x.classList.toggle("on", +x.dataset.s <= stars)); card.querySelector(".rsend").disabled = false; }));
    card.querySelector(".rsend").onclick = guard(async () => { await api(`/client/trips/${card.dataset.rate}/rate`, "POST", { stars, note: card.querySelector(".rnote").value }); toast("Gracias por tu valoración"); card.remove(); });
  });
  if (act && act.live && act.trip) {
    loadLeaflet().then(() => {
      const el = v.querySelector("#livemap"); if (!el) return;
      const t0 = act.trip, me = [act.live.lat, act.live.lng];
      const tgt = t0.status === "en_camino" ? [t0.pickup_lat, t0.pickup_lng] : [t0.dropoff_lat, t0.dropoff_lng];
      const map = L.map(el, { zoomControl: false, scrollWheelZoom: false }); tiles(map);
      L.marker(me, { icon: L.divIcon({ className: "", html: `<div class="carpin">${ic("car")}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] }) }).addTo(map);
      const pts = [me];
      if (hasC(tgt[0], tgt[1])) { L.marker(tgt, { icon: pinIcon(t0.status === "en_camino" ? "a" : "b") }).addTo(map); pts.push(tgt); }
      setTimeout(() => { map.invalidateSize(); pts.length > 1 ? map.fitBounds(pts, { padding: [36, 36], maxZoom: 16 }) : map.setView(me, 15); }, 200);
    });
  }
  if (act && act.trip && (act.trip.status === "en_camino" || act.trip.status === "en_curso")) {
    clearTimeout(clienteInicio.t);
    clienteInicio.t = setTimeout(() => { if (S.tab === "inicio" && !document.hidden && !document.querySelector(".modal")) { const y = scrollY; render(true).then(() => scrollTo(0, y)); } }, 15000);
  }
  v.querySelector("#all")?.addEventListener("click", () => { cStatus = "all"; go("carreras"); });
  v.querySelector("#pdf").onclick = guard(async () => {
    const [all, pays] = await Promise.all([api("/client/trips"), api("/client/payments")]);
    printStatement(S.me.name, s, all.items, pays.items);
  });
}
let cStatus = "all";
async function clienteCarreras(v) {
  const t = await api("/client/trips?status=" + cStatus);
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Mis carreras</h2><span class="mut">${plural(t.items.length, "carrera", "carreras")}</span></div>`;
  v.appendChild(seg(STATUS_OPTS, cStatus, (s) => { cStatus = s; render(); }));
  const c = document.createElement("div"); c.className = "card";
  c.innerHTML = t.items.map((x) => tripCard(x, { repeat: true })).join("") || empty("car", "Sin carreras", "Aquí verás cada viaje con su recogida, destino e importe.");
  v.appendChild(c);
  bindRepeat(v, t.items);
}
function bindRepeat(v, trips) {
  const pick = (t, back) => back
    ? { pickup: t.dropoff, pickup_lat: t.dropoff_lat, pickup_lng: t.dropoff_lng, dropoff: t.pickup, dropoff_lat: t.pickup_lat, dropoff_lng: t.pickup_lng }
    : { pickup: t.pickup, pickup_lat: t.pickup_lat, pickup_lng: t.pickup_lng, dropoff: t.dropoff, dropoff_lat: t.dropoff_lat, dropoff_lng: t.dropoff_lng };
  v.querySelectorAll("[data-again],[data-back]").forEach((b) => (b.onclick = () => {
    const t = trips.find((x) => x.id === (b.dataset.again || b.dataset.back));
    S.prefill = pick(t, !!b.dataset.back); go("pedir");
  }));
}
async function clientePedir(v) {
  const [r, st, dv] = await Promise.all([api("/client/requests"), settings(), api("/client/drivers").catch(() => ({ items: [] }))]);
  if (st.allow_requests === false) { v.innerHTML = `<div class="card" style="margin-top:12px">${empty("inbox", "Pedir por la app no está disponible ahora", "Escríbele o llama a tu conductor para reservar.")}</div>`; return; }
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Pedir una carrera</h2></div>
    <form class="card" id="f"><div class="two"><div><label class="f">Fecha</label><input type="date" name="req_date" min="${today()}" value="${today()}" required></div>
    <div><label class="f">Hora</label><input type="time" name="req_time"></div></div>
    ${routeFields(S.prefill || {})}
    <div class="mut" id="geonote" style="margin-top:6px" hidden></div>
    <label class="f">Nota (opcional)</label><input name="note" placeholder="Ej.: llevo maleta, somos 3">
    ${dv.items.length > 1 ? `<label class="f">¿Quién te lleva?</label><div class="drvpick">
      <label><input type="radio" name="driver_id" value="" checked><span class="ic">${ic("users")}</span><span><b>El primero disponible</b><small>La ven todos los conductores</small></span></label>
      ${dv.items.map((d) => `<label><input type="radio" name="driver_id" value="${d.id}">${avatar(d.name, "", d.id, d.avatar_v)}<span><b>${esc(d.name)}</b><small>${esc([d.vehicle, d.plate].filter(Boolean).join(" · ") || "Conductor")}${d.available ? "" : " · ahora no disponible"}</small></span></label>`).join("")}</div>` : ""}
    <button class="acc block" style="margin-top:16px">${ic("send")}Enviar solicitud</button>
    <p class="mut" style="margin:10px 0 0">Te aviso cuando la confirmen, con el importe y el conductor.</p></form>
    <div class="sec"><h2>Mis solicitudes</h2></div>
    <div class="card flush">${r.items.map((x) => `<div class="li" style="cursor:default"><div class="grow"><div class="name">${esc(x.pickup)} → ${esc(x.dropoff)}</div>
      <div class="mut">${fdateS(x.req_date)}${x.req_time ? " · " + esc(x.req_time) : ""} · ${x.pref_driver_name ? "con " + esc(x.pref_driver_name) : "cualquier conductor"}${x.answer_note ? " · " + esc(x.answer_note) : ""}</div></div>
      <div style="text-align:right">${reqChip(x.status)}${x.status === "pending" ? `<div><button class="danger sm" style="margin-top:6px" data-cancel="${x.id}">Cancelar</button></div>` : ""}</div></div>`).join("") || empty("inbox", "Sin solicitudes", "Cuando pidas una carrera aparecerá aquí.")}</div>`;
  const pre = S.prefill; S.prefill = null;
  const rt = await bindRoute(v.querySelector("#f"));
  if (!pre || !pre.pickup) {
    getPos().then(async (pos) => {
      if (!pos || rt.get("pickup").address) return;
      try {
        rt.set("pickup", (await api(`/geo/reverse?lat=${pos.lat}&lng=${pos.lng}`)).item);
        const n = v.querySelector("#geonote"); n.hidden = false; n.innerHTML = `${ic("crosshair")} Puse tu ubicación actual como recogida. Cámbiala si quieres.`;
      } catch { /* sin dirección */ }
    });
  }
  v.querySelector("#f").onsubmit = guard(async (e) => {
    e.preventDefault();
    await api("/client/requests", "POST", formData(e.target));
    toast("Solicitud enviada"); render();
  });
  v.querySelectorAll("[data-cancel]").forEach((b) => (b.onclick = guard(async () => { await api(`/client/requests/${b.dataset.cancel}/cancel`, "POST", {}); toast("Solicitud cancelada"); render(); })));
}
async function clientePagos(v) {
  const [p, s, dr] = await Promise.all([api("/client/payments"), api("/client/summary"), api("/driver").catch(() => null)]);
  v.innerHTML = `<div class="stats" style="margin-top:8px"><div class="stat"><div class="k">${ic("check")}Total pagado</div><div class="v ok">${eur(s.paid_cents)}</div></div>
    <div class="stat"><div class="k">${ic("wallet")}Pendiente</div><div class="v ${s.pending_cents > 0 ? "bad" : "ok"}">${eur(s.pending_cents)}</div></div></div>
    ${s.pending_cents > 0 && dr && (dr.business.bizum || dr.business.iban) ? driverCard(dr, { payOnly: true }) : ""}
    <div class="sec"><h2>Historial de pagos</h2></div>
    <div class="card flush">${p.items.map((x) => payItem(x, false)).join("") || empty("wallet", "Aún no hay pagos", "Cada pago que registre aparecerá aquí con su fecha.")}</div>`;
  bindCopy(v);
}
async function avisosView(v) {
  const r = await api("/notifications");
  const nIcon = (t) => /pago/i.test(t) ? "check" : /solicitud|confirmada|disponible/i.test(t) ? "inbox" : /recordatorio/i.test(t) ? "clock" : "car";
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Avisos</h2>${r.items.length ? `<a id="delall">Borrar todos</a>` : ""}</div><div class="card flush">${r.items.map((n) => `<div class="nt ${n.read ? "" : "new"}"><div class="ic">${ic(nIcon(n.title))}</div><div class="grow"><b>${esc(n.title)}</b><div style="font-size:.9rem">${esc(n.body)}</div><div class="mut">${fdt(n.created_at)}</div></div><button class="ghost sm" data-ndel="${n.id}" aria-label="Borrar aviso">${ic("x")}</button></div>`).join("") || empty("bell", "Sin avisos", "Aquí llegan las carreras nuevas, los pagos y los recordatorios.")}</div>`;
  v.querySelectorAll("[data-ndel]").forEach((b) => (b.onclick = guard(async () => { await api("/notifications/" + b.dataset.ndel, "DELETE"); b.closest(".nt").remove(); })));
  v.querySelector("#delall")?.addEventListener("click", guard(async () => { if (confirm("¿Borrar todos tus avisos?")) { await api("/notifications", "DELETE"); toast("Avisos borrados"); render(); } }));
  if (S.unread) { await api("/notifications/read", "POST", {}); S.unread = 0; document.querySelectorAll(".dot").forEach((d) => d.remove()); }
}

// ---------- Admin
async function adminInicio(v) {
  const [s, rq, up] = await Promise.all([api("/admin/summary"), api("/admin/requests"), api("/admin/upcoming")]);
  const net = s.month_collected_cents - s.month_expenses_cents;
  v.innerHTML = `<div class="hero"><div class="lbl">${ic("wallet")}Total por cobrar</div><div class="big">${bigEur(s.pending_cents)}</div>
    <div class="sub">${s.top_debtors.length ? plural(s.top_debtors.length, "cliente te debe", "clientes te deben") + " dinero" : "Nadie te debe nada"}</div>
    <div class="row"><div><span>Carreras</span><b>${s.month_trips}</b></div><div><span>Cargado</span><b>${eur(s.month_charged_cents)}</b></div><div><span>Cobrado</span><b>${eur(s.month_collected_cents)}</b></div></div></div>
    <div class="stats"><div class="stat" id="gostat" style="cursor:pointer"><div class="k">${ic("fuel")}Gastos del mes ${ic("chev")}</div><div class="v warn">${eur(s.month_expenses_cents)}</div></div>
    <div class="stat"><div class="k">${ic("chart")}Neto del mes</div><div class="v ${net >= 0 ? "ok" : "bad"}">${eur(net)}</div></div></div>
    ${rq.items.length ? `<div class="sec"><h2>Solicitudes nuevas <span class="chip warn">${rq.items.length}</span></h2></div>${rq.items.map((r) => `<div class="card req">
      <div class="row">${avatar(r.client_name, "", r.client_id, r.client_avatar_v)}<div class="grow"><b>${esc(r.client_name)}</b><div class="mut">${fdateS(r.req_date)}${r.req_time ? " · " + esc(r.req_time) : ""}</div></div>${reqChip(r.status)}</div>
      <div style="margin-top:8px">${r.pref_driver_id ? `<span class="chip acc">${ic("user")}Eligió a: ${esc(r.pref_driver_name || "conductor")}</span>` : `<span class="chip n">Cualquier conductor</span>`}</div>
      <div class="route" style="margin-top:10px"><div class="rail"><i></i><s></s><u></u></div><div class="pl"><small>Recogida</small>${esc(r.pickup)}</div><div></div><div class="pl"><small>Destino</small>${esc(r.dropoff)}</div></div>
      ${r.note ? `<div class="mut" style="margin-top:8px">“${esc(r.note)}”</div>` : ""}
      <div class="minimap" data-map="${r.id}"></div>
      <div class="ft" style="margin-top:10px">${navButtons(r)}</div>
      <div class="ft" style="margin-top:6px"><button class="ghost sm" data-redit="${r.id}">${ic("edit")}Editar</button><button class="danger sm" data-rdel="${r.id}">${ic("trash")}Borrar</button></div>
      <div class="acts"><button class="danger" data-rej="${r.id}">${ic("x")}Rechazar</button><button class="ok" data-acc="${r.id}">${ic("check")}Aceptar</button></div></div>`).join("")}` : ""}
    ${up.items.length ? `<div class="sec"><h2>Próximas carreras</h2><span class="mut">Hoy y siguientes</span></div><div class="card">${up.items.map((x) => tripCard(x, { admin: true, client: x.client_name, compact: true })).join("")}</div>` : ""}
    <div class="sec"><h2>Últimos 6 meses</h2></div><div class="card">${barChart(s.series)}</div>
    <div class="sec"><h2>Mayores deudas</h2><a id="vc">Ver clientes</a></div>
    <div class="card flush">${s.top_debtors.map((d) => `<div class="li" data-c="${d.id}">${avatar(d.name, "", d.id, d.avatar_v)}<div class="grow"><div class="name">${esc(d.name)}</div>${d.oldest_unpaid ? `<div class="mut">Sin pagar desde ${fdate(d.oldest_unpaid)}</div>` : ""}</div><span class="amt bad">${eur(d.pending_cents)}</span><span class="chev">${ic("chev")}</span></div>`).join("") || empty("check", "Todo cobrado", "Nadie tiene saldo pendiente.")}</div>
    <div class="sec"><h2>Informe mensual</h2></div><input type="month" id="mes" value="${S.month || today().slice(0, 7)}"><div id="inf"></div>`;
  v.querySelectorAll("[data-c]").forEach((el) => (el.onclick = () => go("clientes", el.dataset.c)));
  v.querySelector("#vc").onclick = () => go("clientes");
  v.querySelector("#gostat").onclick = () => go("gastos");
  v.querySelectorAll("[data-acc]").forEach((b) => (b.onclick = () => acceptRequest(rq.items.find((r) => r.id === b.dataset.acc))));
  v.querySelectorAll("[data-rej]").forEach((b) => (b.onclick = () => rejectRequest(b.dataset.rej)));
  v.querySelectorAll("[data-rdel]").forEach((b) => (b.onclick = guard(async () => { if (confirm("¿Borrar esta solicitud sin avisar al cliente? (Si quieres avisarle, usa «Rechazar».)")) { await api("/admin/requests/" + b.dataset.rdel, "DELETE"); toast("Solicitud borrada"); render(); } })));
  v.querySelectorAll("[data-redit]").forEach((b) => (b.onclick = () => requestEdit(rq.items.find((r) => r.id === b.dataset.redit))));
  v.querySelectorAll(".minimap[data-map]").forEach((el) => routeMap(el, rq.items.find((r) => r.id === el.dataset.map)));
  bindTripActions(v, up.items);
  const load = guard(async () => {
    S.month = v.querySelector("#mes").value;
    const r = await api("/admin/report?month=" + S.month);
    v.querySelector("#inf").innerHTML = `<div class="card"><div class="stats" style="grid-template-columns:repeat(3,1fr)">
      <div><div class="mut">Carreras</div><b>${r.totals.trips}</b></div><div><div class="mut">Cargado</div><b>${eur(r.totals.charged_cents)}</b></div><div><div class="mut">Cobrado</div><b class="ok">${eur(r.totals.collected_cents)}</b></div></div>
      ${r.rows.map((x) => `<div class="li" data-c="${x.id}">${avatar(x.name, "", x.id, x.avatar_v)}<div class="grow"><div class="name">${esc(x.name)}</div><div class="mut">${plural(x.trips, "carrera", "carreras")} · cobrado ${eur(x.collected_cents)}</div></div><div style="text-align:right"><div class="mut">Debe hoy</div><span class="amt ${x.pending_cents > 0 ? "bad" : "ok"}">${eur(x.pending_cents)}</span></div></div>`).join("") || empty("calendar", "Sin movimientos ese mes")}</div>`;
    v.querySelectorAll("#inf [data-c]").forEach((el) => (el.onclick = () => go("clientes", el.dataset.c)));
  });
  v.querySelector("#mes").onchange = load;
  load();
}
async function acceptRequest(r) {
  const drv = S.me.role === "driver";
  const [st, staff] = await Promise.all([settings(), drv ? { items: [] } : api("/admin/staff")]);
  const km = hasC(r.pickup_lat, r.pickup_lng) && hasC(r.dropoff_lat, r.dropoff_lng) ? kmBetween({ lat: r.pickup_lat, lng: r.pickup_lng }, { lat: r.dropoff_lat, lng: r.dropoff_lng }) * (st.road_factor || 1.3) : null;
  const tf = km !== null ? tariff(st, km, { a: { lat: r.pickup_lat, lng: r.pickup_lng }, b: { lat: r.dropoff_lat, lng: r.dropoff_lng }, date: r.req_date, time: r.req_time }) : null;
  const sug = tf ? tf.price : null;
  modal(`<h2>Aceptar carrera</h2><p class="mut">${esc(r.client_name)} · ${fdateS(r.req_date)}${r.req_time ? " · " + esc(r.req_time) : ""}<br>${esc(r.pickup)} → ${esc(r.dropoff)}</p>
    ${km !== null ? `<div class="dist">${ic("map")}<span>≈ <b>${km.toFixed(1).replace(".", ",")} km</b> por carretera (estimado)${sug !== null ? ` · Tarifa sugerida <b>${eur(sug * 100)}</b>${tf.why.length ? ` <small>(${esc(tf.why.join(", "))})</small>` : ""}` : ` · Configura tu tarifa en «Mi cuenta» para ver un precio sugerido`}</span></div>` : ""}
    <form id="f"><label class="f">Importe (€)</label><input name="amount" type="number" step="0.01" min="0.01" inputmode="decimal" value="${sug ?? ""}" required>
    ${drv ? "" : `<label class="f">¿Quién la hace?</label><select name="driver_id">${staff.items.map((d) => `<option value="${d.id}" ${(r.pref_driver_id ? d.id === r.pref_driver_id : !d.staff) ? "selected" : ""}>${esc(d.staff ? d.name : d.name + " (yo)")}${d.staff && !d.available ? " · no disponible" : ""}</option>`).join("")}<option value="">Sin asignar</option></select>`}
    <label class="f">Mensaje para el cliente (opcional)</label><input name="note" placeholder="Ej.: paso 10 minutos antes">
    <button class="ok block" style="margin-top:16px">${ic("check")}${drv ? "Aceptar: la hago yo" : "Confirmar y registrar carrera"}</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => { e.preventDefault(); await api(drv ? `/drv/requests/${r.id}/accept` : `/admin/requests/${r.id}/accept`, "POST", formData(e.target)); m.remove(); toast("Carrera confirmada"); render(); });
  });
}
function requestEdit(r) {
  modal(`<h2>Editar solicitud</h2><p class="mut" style="margin:0">${esc(r.client_name)}</p><form id="f">
    <div class="two"><div><label class="f">Fecha</label><input type="date" name="req_date" value="${r.req_date}" required></div><div><label class="f">Hora</label><input type="time" name="req_time" value="${esc(r.req_time || "")}"></div></div>
    ${routeFields(r, ["Recogida", "Destino"])}
    <label class="f">Nota</label><input name="note" value="${esc(r.note || "")}">
    <button class="block" style="margin-top:14px">${ic("check")}Guardar cambios</button></form>`, async (m) => {
    await bindRoute(m.querySelector("#f"), { admin: true });
    m.querySelector("#f").onsubmit = guard(async (e) => { e.preventDefault(); await api("/admin/requests/" + r.id, "PATCH", formData(e.target)); m.remove(); toast("Solicitud actualizada"); render(); });
  });
}
function rejectRequest(id) {
  modal(`<h2>Rechazar solicitud</h2><form id="f"><label class="f">Motivo para el cliente (opcional)</label><input name="note" placeholder="Ej.: ese día no estoy disponible">
    <button class="danger block" style="margin-top:16px">${ic("x")}Rechazar</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => { e.preventDefault(); await api(`/admin/requests/${id}/reject`, "POST", formData(e.target)); m.remove(); toast("Solicitud rechazada"); render(); });
  });
}
let cFilter = "all", cSort = "debt", cSeg = "clients";
const peopleSeg = (v) => v.appendChild(seg([["clients", "Clientes"], ["drivers", "Conductores"]], cSeg, (x) => { cSeg = x; render(); }));
async function adminClientes(v) {
  const r = await api("/admin/clients");
  const debt = r.items.reduce((a, c) => a + Math.max(0, c.pending_cents), 0);
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Clientes</h2><span class="mut">${plural(r.items.length, "cliente", "clientes")} · ${eur(debt)} por cobrar</span></div>
    <div class="search">${ic("search")}<input type="search" id="q" placeholder="Buscar por nombre, correo o teléfono"></div>
    <div class="filters"><div class="seg" id="cf" style="margin:10px 0 0;flex:1">${[["all", "Todos"], ["debt", "Con deuda"], ["inactive", "Sin activar"]].map(([k, l]) => `<button class="${cFilter === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
      <select id="cs" aria-label="Ordenar" style="width:auto;margin-top:10px">${[["debt", "Mayor deuda"], ["name", "Nombre A-Z"], ["new", "Más recientes"]].map(([k, l]) => `<option value="${k}" ${cSort === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="card flush">${r.items.filter((c) => cFilter === "all" || (cFilter === "debt" ? c.pending_cents > 0 : c.active && !c.pass_set)).sort((a, b) => cSort === "name" ? a.name.localeCompare(b.name, "es") : cSort === "new" ? String(b.created_at).localeCompare(String(a.created_at)) : b.pending_cents - a.pending_cents).map((c) => `<div class="li" data-q="${esc((c.name + " " + c.email + " " + (c.phone || "")).toLowerCase())}" data-c="${c.id}">${avatar(c.name, "", c.id, c.avatar_v)}
      <div class="grow"><div class="name">${esc(c.name)}${c.active ? "" : ` <span class="chip n">Inactivo</span>`}${c.active && !c.pass_set ? ` <span class="chip info">Sin activar</span>` : ""}</div><div class="mut">${esc(c.phone || c.email)}</div></div>
      <div style="text-align:right"><span class="amt ${c.pending_cents > 0 ? "bad" : "ok"}">${eur(c.pending_cents)}</span><div class="mut" style="font-size:.74rem">${c.pending_cents > 0 ? "pendiente" : "al día"}</div></div><span class="chev">${ic("chev")}</span></div>`).join("") || empty("users", "Aún no tienes clientes", "Crea el primero con el botón de abajo.")}</div>
    <button class="acc block" id="nc" style="margin-top:6px">${ic("plus")}Nuevo cliente</button>`;
  v.querySelectorAll("[data-c]").forEach((el) => (el.onclick = () => go("clientes", el.dataset.c)));
  v.querySelector("#nc").onclick = clientForm;
  v.querySelectorAll("#cf [data-f]").forEach((b) => (b.onclick = () => { cFilter = b.dataset.f; render(); }));
  v.querySelector("#cs").onchange = (e) => { cSort = e.target.value; render(); };
  v.querySelector("#q").oninput = (e) => { const q = e.target.value.trim().toLowerCase(); v.querySelectorAll("[data-q]").forEach((el) => (el.style.display = el.dataset.q.includes(q) ? "" : "none")); };
}
let aStatus = "pending";
const TF = { q: "", client: "", month: "" };
let cView = "trips";
async function adminCarreras(v) {
  const top = document.createElement("div");
  top.appendChild(seg([["trips", "Carreras"], ["pays", "Pagos"], ["debts", "Pendientes"]], cView, (x) => { cView = x; render(); }));
  if (cView === "pays") { v.innerHTML = ""; v.appendChild(top); return adminPagos(v); }
  if (cView === "debts") { v.innerHTML = ""; v.appendChild(top); return adminPendientes(v); }
  const [t, cl] = await Promise.all([api("/admin/trips?status=" + aStatus), api("/admin/clients")]);
  const names = Object.fromEntries(cl.items.map((c) => [c.id, c.name]));
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Carreras</h2><span class="mut" id="tsum"></span></div>`;
  v.prepend(top);
  v.appendChild(seg(STATUS_OPTS, aStatus, (s) => { aStatus = s; render(); }));
  const f = document.createElement("div"); f.className = "filters";
  f.innerHTML = `<div class="search" style="flex:1 1 100%">${ic("search")}<input type="search" id="tq" placeholder="Buscar lugar o nota" value="${esc(TF.q)}"></div>
    <select id="tc" aria-label="Cliente"><option value="">Todos los clientes</option>${cl.items.map((c) => `<option value="${c.id}" ${TF.client === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
    <input type="month" id="tm" value="${esc(TF.month)}" aria-label="Mes">`;
  v.appendChild(f);
  const c = document.createElement("div"); c.className = "card"; v.appendChild(c);
  const draw = () => {
    const q = TF.q.trim().toLowerCase();
    const items = t.items.filter((x) => (!TF.client || x.client_id === TF.client) && (!TF.month || x.trip_date.startsWith(TF.month)) && (!q || `${x.pickup} ${x.dropoff} ${x.notes || ""} ${names[x.client_id] || ""}`.toLowerCase().includes(q)));
    const sum = items.reduce((a, x) => a + (aStatus === "pending" ? x.pending_cents : x.amount_cents), 0);
    v.querySelector("#tsum").textContent = `${plural(items.length, "carrera", "carreras")} · ${eur(sum)}`;
    c.innerHTML = items.map((x) => tripCard(x, { admin: true, client: names[x.client_id] })).join("") || empty("car", "Sin carreras con estos filtros");
    bindTripActions(v, items);
  };
  f.querySelector("#tq").oninput = (e) => { TF.q = e.target.value; draw(); };
  f.querySelector("#tc").onchange = (e) => { TF.client = e.target.value; draw(); };
  f.querySelector("#tm").onchange = (e) => { TF.month = e.target.value; draw(); };
  draw();
}
function bindTripActions(v, trips) {
  v.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => tripForm(trips.find((t) => t.id === b.dataset.edit))));
  v.querySelectorAll("[data-del]").forEach((b) => (b.onclick = guard(async () => {
    const t = trips.find((x) => x.id === b.dataset.del);
    if (t && t.paid_cents > 0) {
      if (!confirm(`Esta carrera tiene ${eur(t.paid_cents)} pagados. Si la borras, ese dinero queda como saldo a favor del cliente. ¿Borrarla?`)) return;
      await api("/admin/trips/" + b.dataset.del + "?force=1", "DELETE");
    } else { if (!confirm("¿Borrar esta carrera?")) return; await api("/admin/trips/" + b.dataset.del, "DELETE"); }
    const body = t && { client_id: t.client_id, trip_date: t.trip_date, trip_time: t.trip_time || "", pickup: t.pickup, dropoff: t.dropoff, amount: t.amount_cents / 100, notes: t.notes || "", driver_id: t.driver_id || "", status: t.status, pickup_lat: t.pickup_lat ?? "", pickup_lng: t.pickup_lng ?? "", dropoff_lat: t.dropoff_lat ?? "", dropoff_lng: t.dropoff_lng ?? "", notify: false };
    toast("Carrera borrada", body && t.client_id ? () => api("/admin/trips", "POST", body) : null); render();
  })));
  v.querySelectorAll("[data-unrate]").forEach((b) => (b.onclick = guard(async () => { if (confirm("¿Quitar esta valoración?")) { await api(`/admin/trips/${b.dataset.unrate}/rating`, "DELETE"); toast("Valoración quitada"); render(); } })));
  v.querySelectorAll("[data-editpay]").forEach((b) => (b.onclick = () => payEdit(b.dataset.editpay)));
  waBind(v);
  v.querySelectorAll("[data-delpay]").forEach((b) => (b.onclick = guard(async () => {
    const d = S.clientId ? await api("/admin/clients/" + S.clientId) : null;
    const p = d?.payments.find((x) => x.id === b.dataset.delpay);
    if (p) return payVoid({ ...p, client_id: S.clientId });
    if (confirm("¿Anular este pago?")) { await api("/admin/payments/" + b.dataset.delpay, "DELETE"); toast("Pago anulado"); render(); }
  })));
}
let dTab = "trips";
async function clienteDetalle(v) {
  const d = await api("/admin/clients/" + S.clientId);
  const c = d.client, p = d.totals.pending_cents;
  v.innerHTML = `<button class="ghost sm" id="back" style="margin:6px 0 2px">${ic("back")}Clientes</button>
    <div class="hero"><div class="hid">${avatar(c.name, "lg", c.id, c.avatar_v)}<div style="flex:1;min-width:0"><b style="font-size:1.15rem;display:block">${esc(c.name)}</b><span style="opacity:.75;font-size:.82rem">${esc(c.phone || c.email)}</span></div>${c.active ? (c.pass_set ? "" : `<span class="chip info">Sin activar</span>`) : `<span class="chip n">Inactivo</span>`}<button class="glass sm" id="ed" aria-label="Editar cliente">${ic("edit")}</button></div>
      <div class="lbl" style="margin-top:14px">Saldo pendiente</div><div class="big">${bigEur(p)}</div>
      <div class="row"><div><span>Cargado</span><b>${eur(d.totals.charged_cents)}</b></div><div><span>Pagado</span><b>${eur(d.totals.paid_cents)}</b></div><div><span>Carreras</span><b>${d.trips.length}</b></div></div></div>
    <div class="tiles">
      <button class="tile hi" id="nt"><span class="ic">${ic("car")}</span>Carrera</button>
      <button class="tile" id="np"><span class="ic">${ic("euro")}</span>Cobrar</button>
      <button class="tile" id="all"><span class="ic">${ic("check")}</span>Cobrar todo</button>
      <button class="tile wa" id="wa"><span class="ic">${ic("chat")}</span>WhatsApp</button>
      <button class="tile" id="rem"><span class="ic">${ic("bell")}</span>Recordar</button>
      <button class="tile" id="pdf"><span class="ic">${ic("file")}</span>Estado</button>
      <button class="tile" id="adj"><span class="ic">${ic("edit")}</span>Ajustar saldo</button>
      <button class="tile" id="csv"><span class="ic">${ic("download")}</span>CSV</button>
      <button class="tile" id="acc"><span class="ic">${ic("key")}</span>Acceso</button>
      <button class="tile" id="vas"><span class="ic">${ic("user")}</span>Ver como cliente</button></div>
    ${c.admin_note ? `<div class="card note">${ic("file")}<div><b>Notas internas</b><div>${esc(c.admin_note).replace(/\n/g, "<br>")}</div></div></div>` : ""}
    <div class="mut" style="margin:4px 2px 0">Cliente desde ${fdate(String(c.created_at).slice(0, 10))}${c.consent_at ? " · aceptó avisos" : ""}</div>
    <div id="segw"></div><div class="card" id="list"></div>`;
  const drawList = () => {
    const L = v.querySelector("#list");
    L.className = dTab === "pays" ? "card flush" : "card";
    L.innerHTML = dTab === "trips" ? d.trips.map((x) => tripCard(x, { admin: true })).join("") || empty("car", "Sin carreras") : d.payments.map((x) => payItem(x, true)).join("") || empty("wallet", "Sin pagos");
    bindTripActions(v, d.trips);
  };
  v.querySelector("#segw").appendChild(seg([["trips", `Carreras (${d.trips.length})`], ["pays", `Pagos (${d.payments.length})`]], dTab, (s) => { dTab = s; v.querySelectorAll(".seg button").forEach((b) => b.classList.toggle("on", b.dataset.s === s)); drawList(); }));
  drawList();
  v.querySelector("#back").onclick = () => go("clientes");
  v.querySelector("#nt").onclick = () => tripForm(null, c.id);
  v.querySelector("#np").onclick = () => p > 0 ? payForm(c.id, d.trips.filter((t) => t.pending_cents > 0), p) : toast("No tiene saldo pendiente");
  v.querySelector("#all").onclick = guard(async () => {
    if (p <= 0) return toast("No tiene saldo pendiente");
    if (!confirm(`¿Registrar un pago de ${eur(p)} que salda toda la deuda de ${c.name}?`)) return;
    await api("/admin/payments", "POST", { client_id: c.id, amount: p / 100, method: "Efectivo", pay_date: today(), notify: true });
    toast("Deuda saldada"); render();
  });
  v.querySelector("#wa").onclick = guard(() => waSend(c.id, p > 0 ? "recordatorio" : "resumen"));
  v.querySelector("#rem").onclick = guard(async () => { await api(`/admin/clients/${c.id}/reminder`, "POST", {}); toast("Recordatorio enviado"); });
  v.querySelector("#ed").onclick = () => clientEdit(c);
  v.querySelector("#vas").onclick = guard(() => viewAs(c.id));
  v.querySelector("#acc").onclick = guard(async () => {
    if (!c.active) return toast("Activa la cuenta del cliente primero");
    if (c.pass_set && !confirm(`${c.name} ya tiene contraseña. ¿Generar un enlace nuevo para que elija otra? La actual seguirá valiendo hasta que la cambie.`)) return;
    shareAccess(c, await api(`/admin/clients/${c.id}/invite`, "POST", {}));
  });
  v.querySelector("#pdf").onclick = () => printStatement(c.name, d.totals, d.trips, d.payments);
  v.querySelector("#adj").onclick = () => adjustBalance({ ...c, pending_cents: d.totals.pending_cents });
  v.querySelector("#csv").onclick = () => {
    const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
    const rows = [["Fecha", "Hora", "Recogida", "Destino", "Importe", "Pagado", "Pendiente"], ...d.trips.map((t) => [t.trip_date, t.trip_time || "", t.pickup, t.dropoff, (t.amount_cents / 100).toFixed(2).replace(".", ","), (t.paid_cents / 100).toFixed(2).replace(".", ","), (t.pending_cents / 100).toFixed(2).replace(".", ",")])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(q).join(";")).join("\n")], { type: "text/csv" }));
    a.download = `carreras-${c.name.replace(/\W+/g, "_")}.csv`; a.click();
  };
}

async function adminGastos(v) {
  const month = S.gMonth || today().slice(0, 7);
  const [g, r] = await Promise.all([api("/admin/expenses?month=" + month), api("/admin/report?month=" + month)]);
  const net = r.totals.collected_cents - g.total_cents;
  const cats = Object.entries(g.by_category).sort((a, b) => b[1] - a[1]);
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Gastos del vehículo</h2></div>
    <input type="month" id="gm" value="${month}">
    <div class="hero" style="margin-top:12px"><div class="lbl">${ic("fuel")}Gastos de ${fmonth(month)}</div><div class="big">${bigEur(g.total_cents)}</div>
      <div class="row"><div><span>Cobrado</span><b>${eur(r.totals.collected_cents)}</b></div><div><span>Gastos</span><b>${eur(g.total_cents)}</b></div><div><span>Neto</span><b>${eur(net)}</b></div></div>
      <div class="acts"><button class="acc sm" id="ng">${ic("plus")}Añadir gasto</button></div></div>
    ${cats.length ? `<div class="card">${cats.map(([k, val]) => `<div class="cat"><div class="row"><span class="grow">${esc(k)}</span><span class="amt">${eur(val)}</span></div><div class="bar"><b style="width:${Math.round((val / g.total_cents) * 100)}%"></b></div></div>`).join("")}</div>` : ""}
    <div class="sec"><h2>Movimientos</h2></div>
    <div class="card flush">${g.items.map((e) => `<div class="li" style="cursor:default"><div class="av" style="background:var(--warn-bg);color:var(--warn)">${ic(e.category === "Combustible" ? "fuel" : "receipt")}</div>
      <div class="grow"><div class="name">${esc(e.category)}</div><div class="mut">${fdate(e.exp_date)}${e.note ? " · " + esc(e.note) : ""}</div></div><span class="amt">${eur(e.amount_cents)}</span>
      <button class="ghost sm" data-eg="${e.id}" aria-label="Editar gasto">${ic("edit")}</button><button class="danger sm" data-dg="${e.id}" aria-label="Borrar gasto">${ic("trash")}</button></div>`).join("") || empty("receipt", "Sin gastos este mes", "Registra combustible, mantenimiento o peajes para ver tu beneficio real.")}</div>`;
  v.querySelector("#gm").onchange = (e) => { S.gMonth = e.target.value; render(); };
  v.querySelector("#ng").onclick = () => expenseForm(g.categories);
  v.querySelectorAll("[data-dg]").forEach((b) => (b.onclick = guard(async () => {
    const e = g.items.find((x) => x.id === b.dataset.dg);
    if (!confirm("¿Borrar este gasto?")) return;
    await api("/admin/expenses/" + e.id, "DELETE");
    toast("Gasto borrado", () => api("/admin/expenses", "POST", { exp_date: e.exp_date, category: e.category, amount: e.amount_cents / 100, note: e.note || "" })); render();
  })));
  v.querySelectorAll("[data-eg]").forEach((b) => (b.onclick = () => expenseForm(g.categories, g.items.find((x) => x.id === b.dataset.eg))));
}

// ---------- Admin: todos los pagos y pendientes (editar cobros en un sitio)
const PF = { month: "", q: "" };
async function adminPagos(v) {
  const r = await api("/admin/payments" + (PF.month ? "?month=" + PF.month : ""));
  const box = document.createElement("div");
  box.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Pagos</h2><span class="mut" id="psum"></span></div>
    <div class="filters"><div class="search" style="flex:1 1 100%">${ic("search")}<input type="search" id="pq" placeholder="Buscar cliente, método o nota" value="${esc(PF.q)}"></div>
    <input type="month" id="pm" value="${esc(PF.month)}" aria-label="Mes"><button class="acc sm" id="np">${ic("plus")}Registrar pago</button></div>
    <div class="card flush" id="pl"></div>`;
  v.appendChild(box);
  const draw = () => {
    const q = PF.q.trim().toLowerCase();
    const items = r.items.filter((p) => !q || `${p.client_name} ${p.method} ${p.note || ""}`.toLowerCase().includes(q));
    box.querySelector("#psum").textContent = `${plural(items.length, "pago", "pagos")} · ${eur(items.reduce((a, p) => a + p.amount_cents, 0))}`;
    box.querySelector("#pl").innerHTML = items.map((p) => `<div class="li" style="cursor:default">${avatar(p.client_name, "", p.client_id, p.client_avatar_v)}
      <div class="grow"><div class="name">${esc(p.client_name)} · ${eur(p.amount_cents)}</div>
      <div class="mut">${fdate(p.pay_date)} · ${esc(p.method)}${p.received_by_name && p.received_by !== S.me.id ? ` · cobró ${esc(p.received_by_name)}${p.settled_at ? "" : " (sin liquidar)"}` : ""}${p.note ? " · " + esc(p.note) : ""}</div>
      ${p.applied_to ? `<div class="mut" style="font-size:.76rem">Aplicado a: ${esc(p.applied_to).replace(/\d{4}-\d{2}-\d{2}/g, (d) => fdate(d)).replace(/ \| /g, "; ")}</div>` : ""}
      <div class="qa"><button class="ghost sm" data-wapay="${p.id}" data-wac="${p.client_id}">${ic("chat")}WhatsApp</button><button class="ghost sm" data-pe="${p.id}">${ic("edit")}Editar</button><a class="btn ghost sm" href="/api/receipt/${p.id}" target="_blank" rel="noopener">${ic("file")}Recibo ${p.receipt_no || ""}</a><button class="danger sm" data-pd="${p.id}">Anular</button></div></div></div>`).join("") || empty("wallet", "Sin pagos con estos filtros");
    box.querySelectorAll("[data-pe]").forEach((b) => (b.onclick = () => payEdit(r.items.find((p) => p.id === b.dataset.pe))));
    box.querySelectorAll("[data-pd]").forEach((b) => (b.onclick = () => payVoid(r.items.find((p) => p.id === b.dataset.pd))));
    waBind(box);
  };
  box.querySelector("#pq").oninput = (e) => { PF.q = e.target.value; draw(); };
  box.querySelector("#pm").onchange = (e) => { PF.month = e.target.value; render(); };
  box.querySelector("#np").onclick = guard(async () => { const cl = (await api("/admin/clients")).items.filter((c) => c.pending_cents > 0); if (!cl.length) return toast("Nadie tiene saldo pendiente"); payForm(null, [], 0, cl); });
  draw();
}
async function adminPendientes(v) {
  const r = await api("/admin/clients");
  const items = r.items.filter((c) => c.pending_cents !== 0).sort((a, b) => b.pending_cents - a.pending_cents);
  const box = document.createElement("div");
  box.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Pendientes</h2><span class="mut">${plural(items.filter((c) => c.pending_cents > 0).length, "cliente debe", "clientes deben")} · ${eur(items.reduce((a, c) => a + Math.max(0, c.pending_cents), 0))}</span></div>
    ${items.some((c) => c.pending_cents > 0) ? `<button class="ok block" id="waall" style="margin-bottom:12px">${ic("chat")}Recordar a todos por WhatsApp</button>` : ""}
    <div class="card flush">${items.map((c) => `<div class="li" style="cursor:default">${avatar(c.name, "", c.id, c.avatar_v)}
      <div class="grow"><div class="name">${esc(c.name)}</div><div class="mut">${c.pending_cents > 0 ? "Debe" : "Saldo a favor"} <b class="${c.pending_cents > 0 ? "bad" : "ok"}">${eur(Math.abs(c.pending_cents))}</b> · cargado ${eur(c.charged_cents)} · pagado ${eur(c.paid_cents)}</div>
      <div class="qa">${c.pending_cents > 0 ? `<button class="ok sm" data-cob="${c.id}">${ic("euro")}Cobrar</button>` : ""}<button class="ghost sm" data-adj="${c.id}">${ic("edit")}Ajustar saldo</button><button class="ghost sm" data-wacl="${c.id}">${ic("chat")}WhatsApp</button><button class="ghost sm" data-ficha="${c.id}">${ic("user")}Ficha</button></div></div></div>`).join("") || empty("check", "Nadie debe nada", "Todos los clientes están al día.")}</div>`;
  v.appendChild(box);
  box.querySelectorAll("[data-cob]").forEach((b) => (b.onclick = guard(async () => { const d = await api("/admin/clients/" + b.dataset.cob); payForm(b.dataset.cob, d.trips.filter((t) => t.pending_cents > 0), d.totals.pending_cents); })));
  box.querySelectorAll("[data-adj]").forEach((b) => (b.onclick = () => adjustBalance(items.find((c) => c.id === b.dataset.adj))));
  box.querySelectorAll("[data-ficha]").forEach((b) => (b.onclick = () => go("clientes", b.dataset.ficha)));
  box.querySelectorAll("[data-wacl]").forEach((b) => (b.onclick = guard(() => waSend(b.dataset.wacl, items.find((c) => c.id === b.dataset.wacl)?.pending_cents > 0 ? "recordatorio" : "resumen"))));
  box.querySelector("#waall")?.addEventListener("click", guard(() => waQueue(items.filter((c) => c.pending_cents > 0))));
}
function adjustBalance(c) {
  modal(`<h2>Ajustar saldo</h2><p class="mut" style="margin:0">${esc(c.name)} debe ahora <b>${eur(c.pending_cents)}</b>. Escribe lo que debería deber. Si es menos, se registra un abono «Ajuste»; si es más, un cargo «Ajuste de saldo». Todo queda en el historial y en el registro de cambios.</p><form id="f">
    <label class="f">Saldo correcto (€)</label><input name="pending" type="number" step="0.01" min="0" inputmode="decimal" value="${Math.max(0, c.pending_cents) / 100}" required>
    <label class="f">Motivo</label><input name="note" placeholder="Ej.: descuento por cliente habitual" required>
    <label class="check"><input type="checkbox" name="notify">Avisar al cliente</label>
    <button class="block" style="margin-top:14px">${ic("check")}Aplicar ajuste</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      const b = formData(e.target); b.notify = !!b.notify;
      const r = await api(`/admin/clients/${c.id}/adjust`, "POST", b);
      m.remove();
      if (r.unchanged) return toast("El saldo ya era ese");
      toast("Saldo ajustado", () => api(r.kind === "trip" ? `/admin/trips/${r.id}?force=1` : `/admin/payments/${r.id}`, "DELETE"));
      render();
    });
  });
}
async function payVoid(p) {
  if (!confirm(`¿Anular el pago de ${eur(p.amount_cents)}${p.client_name ? " de " + p.client_name : ""}? Sus carreras vuelven a quedar pendientes.`)) return;
  await api("/admin/payments/" + p.id, "DELETE");
  toast("Pago anulado", () => api("/admin/payments", "POST", { client_id: p.client_id || S.clientId, amount: p.amount_cents / 100, pay_date: p.pay_date, method: p.method, note: p.note || "", notify: false }));
  render();
}

// ---------- Admin: conductores
async function adminConductores(v) {
  const r = await api("/admin/drivers");
  const cash = r.items.reduce((a, d) => a + d.cash_cents, 0);
  v.innerHTML = "";
  const box = document.createElement("div");
  box.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Conductores</h2><span class="mut">${plural(r.items.length, "conductor", "conductores")}${cash ? ` · ${eur(cash)} por liquidar` : ""}</span></div>
    <div class="card flush">${r.items.map((d) => `<div class="li" data-d="${d.id}">${avatar(d.name, "", d.id, d.avatar_v)}
      <div class="grow"><div class="name">${esc(d.name)} ${!d.active ? `<span class="chip n">Inactivo</span>` : !d.pass_set ? `<span class="chip info">Sin activar</span>` : d.available ? `<span class="chip ok">Disponible</span>` : `<span class="chip n">No disponible</span>`}${d.active_trips ? ` <span class="chip warn">${ic("car")}En servicio</span>` : ""}</div>
      <div class="mut">${esc([d.driver_vehicle, d.driver_plate].filter(Boolean).join(" · ") || d.phone || d.email)}</div>
      <div class="mut">${plural(d.month_trips, "carrera", "carreras")} este mes · ${eur(d.month_charged_cents)}${d.commission_pct ? ` · comisión ${d.commission_pct}%` : ""}${d.rating_count ? ` · ★ ${String(d.rating_avg).replace(".", ",")}` : ""}</div>
      <div class="qa">${d.cash_cents ? `<button class="ok sm" data-settle="${d.id}">${ic("check")}Liquidar ${eur(d.cash_cents)}</button>` : ""}${d.phone ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${String(d.phone).replace(/\D/g, "")}">${ic("chat")}WhatsApp</a>` : ""}<button class="ghost sm" data-dedit="${d.id}">${ic("edit")}Editar</button></div></div>
      <div style="text-align:right;align-self:flex-start"><div class="mut" style="font-size:.74rem">Caja</div><span class="amt ${d.cash_cents ? "warn" : "ok"}">${eur(d.cash_cents)}</span></div></div>`).join("") || empty("car", "Aún no tienes conductores", "Crea uno para darle acceso a su propia app de conductor.")}</div>
    <button class="acc block" id="nd" style="margin-top:6px">${ic("plus")}Nuevo conductor</button>
    <p class="mut" style="margin-top:10px">El conductor ve solo sus carreras, las solicitudes abiertas y su caja. No ve tus finanzas, tus gastos ni la configuración.</p>`;
  v.appendChild(box);
  box.querySelector("#nd").onclick = driverForm;
  box.querySelectorAll("[data-d]").forEach((el) => (el.onclick = (e) => { if (e.target.closest("a,button")) return; driverEdit(r.items.find((d) => d.id === el.dataset.d)); }));
  box.querySelectorAll("[data-dedit]").forEach((b) => (b.onclick = () => driverEdit(r.items.find((d) => d.id === b.dataset.dedit))));
  box.querySelectorAll("[data-settle]").forEach((b) => (b.onclick = guard(async () => {
    const d = r.items.find((x) => x.id === b.dataset.settle);
    if (!confirm(`¿Confirmas que ${d.name} te entregó ${eur(d.cash_cents)}?`)) return;
    await api(`/admin/drivers/${d.id}/settle`, "POST", {}); toast("Caja liquidada"); render();
  })));
}
function driverForm() {
  modal(`<h2>Nuevo conductor</h2><p class="mut" style="margin:0">Te doy un enlace para que elija su contraseña y entre en su app de conductor.</p><form id="f">
    <label class="f">Nombre</label><input name="name" required>
    <label class="f">Correo (será su usuario)</label><input name="email" type="email" inputmode="email" required>
    <label class="f">Teléfono con prefijo</label><input name="phone" inputmode="tel" placeholder="34600111222">
    <div class="two"><div><label class="f">Vehículo</label><input name="vehicle" placeholder="Ej.: Seat León negro"></div><div><label class="f">Matrícula</label><input name="plate" placeholder="1234 ABC"></div></div>
    <label class="f">Comisión del conductor (%)</label><input name="commission_pct" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="0 = no mostrar ganancias">
    <button class="acc block" style="margin-top:14px">${ic("key")}Crear y obtener enlace</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      const b = formData(e.target);
      const r = await api("/admin/drivers", "POST", b);
      m.remove(); shareAccess({ id: r.id, name: b.name, email: b.email, phone: b.phone }, r, "driver");
    });
  });
}
function driverEdit(d) {
  modal(`<div class="row" style="margin-bottom:6px">${avatar(d.name, "lg", d.id, d.avatar_v)}<div class="grow"><h2>${esc(d.name)}</h2><div class="mut">${esc(d.email)}</div></div></div>
    ${d.rating_count ? `<div class="mut" style="margin-bottom:8px">★ ${String(d.rating_avg).replace(".", ",")} de 5 · ${plural(d.rating_count, "valoración", "valoraciones")}</div>` : ""}
    ${d.last_loc_at && Date.now() - Date.parse(d.last_loc_at) < 180000 ? `<a class="btn ghost sm" style="margin-bottom:10px" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${d.last_lat},${d.last_lng}">${ic("crosshair")}Ver dónde está ahora</a>` : ""}
    <div class="paybox" style="background:var(--warn-bg)"><b>${ic("wallet")} Caja por liquidar: ${eur(d.cash_cents)}</b><div class="mut">${plural(d.cash_count, "cobro en su poder", "cobros en su poder")}</div><div id="cashl"></div>
      ${d.cash_cents ? `<button class="ok block" id="settle" style="margin-top:10px">${ic("check")}Marcar como entregado (${eur(d.cash_cents)})</button>` : ""}</div>
    <div id="closes"></div>
    <form id="f"><label class="f">Nombre</label><input name="name" value="${esc(d.name)}" required>
    <label class="f">Teléfono</label><input name="phone" value="${esc(d.phone || "")}" inputmode="tel">
    <div class="two"><div><label class="f">Vehículo</label><input name="vehicle" value="${esc(d.driver_vehicle || "")}"></div><div><label class="f">Matrícula</label><input name="plate" value="${esc(d.driver_plate || "")}"></div></div>
    <label class="f">Comisión (%)</label><input name="commission_pct" type="number" min="0" max="100" step="1" value="${d.commission_pct || 0}">
    <label class="check"><input type="checkbox" name="active" ${d.active ? "checked" : ""}>Cuenta activa</label>
    <div class="dz"><b>Zona peligrosa</b><p class="mut">Elimina la cuenta del conductor. Sus carreras se conservan sin conductor asignado. Antes tiene que tener la caja liquidada.</p><button class="danger block" type="button" id="deld">${ic("trash")}Eliminar conductor</button></div>
    <div class="two" style="margin-top:12px"><button class="ghost" type="button" id="acc">${ic("key")}Enlace de acceso</button><button>${ic("check")}Guardar</button></div></form>`, async (m) => {
    if (d.cash_count) {
      const c = await api(`/admin/drivers/${d.id}/cash`);
      m.querySelector("#cashl").innerHTML = c.items.map((p) => `<div class="payrow"><span><small>${fdate(p.pay_date)} · ${esc(p.method)}</small>${esc(p.client_name)}</span><b>${eur(p.amount_cents)}</b></div>`).join("");
    }
    api(`/admin/drivers/${d.id}/closes`).then((r) => { if (r.items.length) m.querySelector("#closes").innerHTML = `<label class="f">Últimos cierres de jornada</label>` + r.items.slice(0, 5).map((x) => `<div class="payrow"><span><small>${fdate(x.day)}${x.note ? " · " + esc(x.note) : ""}</small>${plural(x.trips, "carrera", "carreras")} · ${eur(x.charged_cents)}</span><b>${eur(x.cash_cents)}</b></div>`).join(""); });
    m.querySelector("#settle")?.addEventListener("click", guard(async () => {
      if (!confirm(`¿Confirmas que ${d.name} te entregó ${eur(d.cash_cents)}?`)) return;
      await api(`/admin/drivers/${d.id}/settle`, "POST", {}); m.remove(); toast("Caja liquidada"); render();
    }));
    m.querySelector("#deld").onclick = guard(async () => { if (!confirmBorrar(`eliminará la cuenta de ${d.name}`)) return toast("No se eliminó"); await api(`/admin/drivers/${d.id}?confirm=BORRAR`, "DELETE"); m.remove(); toast("Conductor eliminado"); render(); });
    m.querySelector("#acc").onclick = guard(async () => { const r = await api(`/admin/drivers/${d.id}/invite`, "POST", {}); m.remove(); shareAccess({ id: d.id, name: d.name, email: d.email, phone: d.phone }, r, "driver"); });
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      const b = formData(e.target); b.active = !!b.active;
      await api(`/admin/drivers/${d.id}`, "PATCH", b); m.remove(); toast("Conductor actualizado"); render();
    });
  });
}

// ---------- App del conductor
const NEXT = { programada: ["en_camino", "Voy en camino", "nav"], en_camino: ["en_curso", "Cliente recogido", "check"], en_curso: ["completada", "Finalizar carrera", "flag"] };
function drvTripCard(t, main) {
  const ph = String(t.client_phone || "").replace(/\D/g, "");
  const nx = NEXT[t.status];
  return `<div class="card ${main ? "drvmain" : ""}">
    <div class="row">${avatar(t.client_name, "", t.client_id, t.client_avatar_v)}<div class="grow"><b>${esc(t.client_name)}</b><div class="mut">${fdateS(t.trip_date)}${t.trip_time ? " · " + esc(t.trip_time) : ""}</div></div>${svcChip(t)}</div>
    <div class="route" style="margin-top:10px"><div class="rail"><i></i><s></s><u></u></div><div class="pl"><small>Recogida</small>${esc(t.pickup)}</div>
      <div class="price"><div class="amt">${eur(t.amount_cents)}</div>${t.pending_cents > 0 ? `<div class="mut">${t.paid_cents ? "Debe " + eur(t.pending_cents) : "Fiada"}</div>` : `<span class="chip ok">Pagada</span>`}</div>
      <div class="pl"><small>Destino</small>${esc(t.dropoff)}</div></div>
    ${t.notes ? `<div class="mut" style="margin-top:6px">“${esc(t.notes)}”</div>` : ""}
    ${main ? `<div class="minimap" data-map="${t.id}"></div>` : ""}
    <div class="ft" style="margin-top:10px">${navButtons(t)}${ph ? `<a class="btn ghost sm" href="tel:+${ph}">${ic("phone")}Llamar</a><a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${ph}">${ic("chat")}WhatsApp</a>` : ""}</div>
    ${nx ? `<button class="${t.status === "en_curso" ? "ok" : "acc"} block" style="margin-top:12px" data-st="${t.id}" data-to="${nx[0]}">${ic(nx[2])}${nx[1]}</button>` : ""}
    ${t.status === "completada" && t.pending_cents > 0 ? `<button class="ok block" style="margin-top:10px" data-cobrar="${t.id}">${ic("euro")}Cobrar ${eur(t.pending_cents)}</button>` : ""}
    ${t.status !== "completada" && !t.paid_cents ? `<button class="ghost sm" style="margin-top:8px" data-cancel="${t.id}">${ic("x")}Cancelar carrera</button>` : ""}
  </div>`;
}
function bindDrvTrips(v, trips) {
  v.querySelectorAll("[data-st]").forEach((b) => (b.onclick = guard(async () => {
    b.disabled = true;
    await api(`/drv/trips/${b.dataset.st}/status`, "POST", { status: b.dataset.to });
    toast(b.dataset.to === "completada" ? "Carrera finalizada" : "Estado actualizado: el cliente ya lo ve"); render();
  })));
  v.querySelectorAll("[data-cancel]").forEach((b) => (b.onclick = guard(async () => {
    if (!confirm("¿Cancelar esta carrera? Se avisa al cliente y al administrador.")) return;
    await api("/drv/trips/" + b.dataset.cancel, "DELETE"); toast("Carrera cancelada"); render();
  })));
  v.querySelectorAll("[data-cobrar]").forEach((b) => (b.onclick = guard(async () => {
    const t = trips.find((x) => x.id === b.dataset.cobrar);
    const pend = (await api(`/drv/clients/${t.client_id}/pending`)).items;
    const total = pend.reduce((a, x) => a + x.pending_cents, 0);
    payForm(t.client_id, pend, total);
  })));
  v.querySelectorAll(".minimap[data-map]").forEach((el) => routeMap(el, trips.find((t) => t.id === el.dataset.map)));
}
async function drvInicio(v) {
  const [s, t] = await Promise.all([api("/drv/summary"), api("/drv/trips")]);
  const active = t.items.filter((x) => x.status !== "completada" || x.pending_cents > 0);
  const main = active.find((x) => x.status === "en_curso" || x.status === "en_camino") || active[0];
  v.innerHTML = `<div class="hero"><div class="hid" style="justify-content:space-between">
      <div class="lbl">${ic("car")}${esc([s.driver_vehicle, s.driver_plate].filter(Boolean).join(" · ") || "Tu jornada")}</div>
      <label class="switch"><input type="checkbox" id="avail" ${s.available ? "checked" : ""}><span></span><b>${s.available ? "Disponible" : "No disponible"}</b></label></div>
    <div id="trackbar" class="trackbar" hidden>${ic("crosshair")}<span>Compartiendo tu ubicación con el cliente</span></div>
    <div class="big">${s.today_trips}<small> ${s.today_trips === 1 ? "carrera hoy" : "carreras hoy"}</small></div>
    <div class="row"><div><span>Caja por entregar</span><b>${eur(s.cash_cents)}</b></div><div><span>Este mes</span><b>${plural(s.month_trips, "carrera", "carreras")}</b></div><div><span>${s.commission_pct ? "Tus ganancias" : "Facturado mes"}</span><b>${eur(s.commission_pct ? s.earnings_cents : s.month_charged_cents)}</b></div></div></div>
    ${s.open_requests ? `<button class="card req block-card" id="goreq">${ic("inbox")}<span><b>${plural(s.open_requests, "solicitud abierta", "solicitudes abiertas")}</b><small>Tócalas para aceptar una carrera</small></span>${ic("chev")}</button>` : ""}
    <div class="sec"><h2>${main && (main.status === "en_camino" || main.status === "en_curso") ? "Carrera en servicio" : "Próxima carrera"}</h2></div>
    ${main ? drvTripCard(main, true) : `<div class="card">${empty("car", "Nada pendiente", "Cuando aceptes o te asignen una carrera aparecerá aquí.")}</div>`}
    ${active.length > 1 ? `<div class="sec"><h2>Después</h2></div>${active.filter((x) => x !== main).map((x) => drvTripCard(x, false)).join("")}` : ""}
    ${s.cash_cents ? `<div class="sec"><h2>Mi caja</h2><span class="mut">Pendiente de entregar</span></div><div class="card flush" id="cash"></div>` : ""}
    ${s.rating_count ? `<div class="card" style="display:flex;align-items:center;gap:10px"><span class="bigstar">★</span><div><b>${String(s.rating_avg).replace(".", ",")} de 5</b><div class="mut">${plural(s.rating_count, "valoración", "valoraciones")} de clientes</div></div></div>` : ""}
    <button class="ghost block" id="cerrar" style="margin-top:12px">${ic("flag")}Cerrar jornada</button>`;
  v.querySelector("#avail").onchange = guard(async (e) => { await api("/drv/me", "PATCH", { available: e.target.checked }); toast(e.target.checked ? "Ahora estás disponible" : "Ya no recibirás avisos de solicitudes"); render(); });
  v.querySelector("#goreq")?.addEventListener("click", () => go("solicitudes"));
  bindDrvTrips(v, t.items);
  const serving = t.items.some((x) => x.status === "en_camino" || x.status === "en_curso");
  serving ? trackStart() : trackStop();
  v.querySelector("#cerrar").onclick = () => dayClose();
  pushBanner(v);
  if (s.cash_cents) {
    const c = await api("/drv/cash");
    v.querySelector("#cash").innerHTML = c.items.map((p) => `<div class="li" style="cursor:default"><div class="av" style="background:var(--warn-bg);color:var(--warn)">${ic("euro")}</div><div class="grow"><div class="name">${esc(p.client_name)}</div><div class="mut">${fdate(p.pay_date)} · ${esc(p.method)}</div></div><span class="amt">${eur(p.amount_cents)}</span><a class="btn ghost sm" href="/api/receipt/${p.id}" target="_blank" rel="noopener" aria-label="Recibo">${ic("file")}</a></div>`).join("");
  }
}
// Ubicación en vivo del conductor: solo mientras tiene una carrera en camino o en curso
const TRACK = { id: null, last: 0 };
function trackStart() {
  const bar = document.getElementById("trackbar");
  if (!navigator.geolocation) return;
  if (bar) bar.hidden = false;
  if (TRACK.id !== null) return;
  TRACK.id = navigator.geolocation.watchPosition(async (p) => {
    if (Date.now() - TRACK.last < 15000) return;
    TRACK.last = Date.now();
    try { const r = await api("/drv/location", "POST", { lat: p.coords.latitude, lng: p.coords.longitude }); if (!r.tracking) trackStop(); } catch { /* reintenta en la siguiente lectura */ }
  }, () => { const b = document.getElementById("trackbar"); if (b) { b.hidden = false; b.classList.add("off"); b.querySelector("span").textContent = "Activa la ubicación para que el cliente te vea llegar"; } }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
}
function trackStop() {
  if (TRACK.id !== null) navigator.geolocation.clearWatch(TRACK.id);
  TRACK.id = null;
  const bar = document.getElementById("trackbar"); if (bar) bar.hidden = true;
}
async function dayClose() {
  const d = await api("/drv/day");
  modal(`<h2>Cerrar jornada</h2><p class="mut" style="margin:2px 0 10px">Resumen de hoy. Al cerrar, pasas a «No disponible» y el administrador recibe este resumen.</p>
    <div class="facts" style="border:0;margin:0;padding:0">
      <div><span>Carreras finalizadas</span><b>${d.trips}</b></div><div><span>Importe de carreras</span><b>${eur(d.charged_cents)}</b></div>
      <div><span>Cobrado hoy</span><b>${eur(d.collected_cents)}</b></div><div><span>Gastos de hoy</span><b>${eur(d.expenses_cents)}</b></div></div>
    <div class="paybox" style="background:var(--warn-bg);margin-top:14px"><b>${ic("wallet")} Efectivo por entregar: ${eur(d.cash_cents)}</b></div>
    ${d.open_trips ? `<div class="card note" style="margin-top:12px">${ic("alert")}<div>Tienes ${plural(d.open_trips, "carrera sin finalizar", "carreras sin finalizar")} hoy. Revísalas antes de cerrar.</div></div>` : ""}
    ${d.closed_at ? `<p class="mut">Ya cerraste hoy a las ${new Date(d.closed_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}. Puedes volver a cerrar si hiciste más carreras.</p>` : ""}
    <form id="f"><label class="f">Nota para el administrador (opcional)</label><input name="note" placeholder="Ej.: entrego la caja mañana a primera hora">
    <button class="acc block" style="margin-top:14px">${ic("flag")}Cerrar jornada y enviar resumen</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => { e.preventDefault(); await api("/drv/day/close", "POST", formData(e.target)); trackStop(); m.remove(); toast("Jornada cerrada. ¡Buen descanso!"); render(); });
  });
}

async function drvSolicitudes(v) {
  const [r, st] = await Promise.all([api("/drv/requests"), settings()]);
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Solicitudes abiertas</h2><span class="mut">${plural(r.items.length, "solicitud", "solicitudes")}</span></div>
    ${r.items.map((x) => `<div class="card req"><div class="row">${avatar(x.client_name, "", x.client_id, x.client_avatar_v)}<div class="grow"><b>${esc(x.client_name)}</b><div class="mut">${fdateS(x.req_date)}${x.req_time ? " · " + esc(x.req_time) : ""}</div></div>${x.for_me ? `<span class="chip acc">${ic("star")}Te eligió a ti</span>` : reqChip(x.status)}</div>
      <div class="route" style="margin-top:10px"><div class="rail"><i></i><s></s><u></u></div><div class="pl"><small>Recogida</small>${esc(x.pickup)}</div><div></div><div class="pl"><small>Destino</small>${esc(x.dropoff)}</div></div>
      ${x.note ? `<div class="mut" style="margin-top:8px">“${esc(x.note)}”</div>` : ""}
      <div class="minimap" data-map="${x.id}"></div>
      <div class="ft" style="margin-top:10px">${navButtons(x)}</div>
      ${st.drivers_accept === false && !x.for_me ? `<p class="mut" style="margin-top:10px">El administrador asigna las solicitudes.</p>` : `<button class="ok block" style="margin-top:12px" data-acc="${x.id}">${ic("check")}Aceptar esta carrera</button>`}</div>`).join("") || `<div class="card">${empty("inbox", "No hay solicitudes abiertas", "Cuando un cliente pida una carrera te llega un aviso.")}</div>`}`;
  v.querySelectorAll("[data-acc]").forEach((b) => (b.onclick = () => acceptRequest(r.items.find((x) => x.id === b.dataset.acc))));
  v.querySelectorAll(".minimap[data-map]").forEach((el) => routeMap(el, r.items.find((x) => x.id === el.dataset.map)));
}
async function drvHistorial(v) {
  const r = await api("/drv/trips?scope=history");
  const tot = r.items.reduce((a, x) => a + x.amount_cents, 0);
  v.innerHTML = `<div class="sec" style="margin-top:8px"><h2>Mis carreras hechas</h2><span class="mut">${plural(r.items.length, "carrera", "carreras")} · ${eur(tot)}</span></div>
    <div class="card">${r.items.map((x) => tripCard(x, { client: x.client_name })).join("") || empty("car", "Aún no hay carreras finalizadas")}</div>`;
}

// ---------- Estado de cuenta imprimible
function printStatement(name, totals, trips, payments) {
  const w = window.open("", "_blank");
  if (!w) return toast("Permite las ventanas emergentes para descargarlo");
  const tr = trips.slice().sort((a, b) => (a.trip_date + (a.trip_time || "")).localeCompare(b.trip_date + (b.trip_time || ""))).map((t) => `<tr><td>${fdate(t.trip_date)}${t.trip_time ? "<br><span class=mut>" + esc(t.trip_time) + "</span>" : ""}</td><td>${esc(t.pickup)}</td><td>${esc(t.dropoff)}</td><td class="n">${eur(t.amount_cents)}</td><td class="n">${eur(t.pending_cents)}</td></tr>`).join("");
  const pr = payments.slice().sort((a, b) => a.pay_date.localeCompare(b.pay_date)).map((p) => `<tr><td>${fdate(p.pay_date)}</td><td>${esc(p.method)}</td><td>${esc(p.note || "")}</td><td class="n">${eur(p.amount_cents)}</td></tr>`).join("");
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Estado de cuenta · ${esc(name)}</title>
  <style>body{font:13px/1.45 system-ui,sans-serif;color:#0B1220;margin:24px}.hd{display:flex;align-items:center;gap:12px;padding-bottom:14px;border-bottom:3px solid #F5B400}.lg{width:40px;height:40px;border-radius:12px;background:#F5B400;display:grid;place-items:center;font-weight:900;color:#271A00}h1{font-size:20px;margin:0}h2{font-size:14px;margin:22px 0 6px;text-transform:uppercase;letter-spacing:.05em;color:#173563}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #E6E9F0;padding:7px 4px;text-align:left;vertical-align:top}th{font-size:10.5px;color:#667085;text-transform:uppercase}.n{text-align:right;white-space:nowrap}.box{display:flex;gap:10px;margin-top:16px}.box div{flex:1;background:#F3F5F9;border-radius:12px;padding:10px}.box b{display:block;font-size:17px}.bad{color:#E5372B}.mut{color:#667085}@media print{button{display:none}}</style></head><body>
  <div class="hd"><div class="lg">€</div><div><h1>Estado de cuenta</h1><div class="mut">${esc(name)} · ${new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}</div></div></div>
  <div class="box"><div><span class="mut">Total carreras</span><b>${eur(totals.charged_cents)}</b></div><div><span class="mut">Total pagado</span><b>${eur(totals.paid_cents)}</b></div><div><span class="mut">Saldo pendiente</span><b class="bad">${eur(totals.pending_cents)}</b></div></div>
  <h2>Carreras</h2><table><tr><th>Fecha</th><th>Recogida</th><th>Destino</th><th class="n">Importe</th><th class="n">Pendiente</th></tr>${tr || `<tr><td colspan="5" class="mut">Sin carreras</td></tr>`}</table>
  <h2>Pagos</h2><table><tr><th>Fecha</th><th>Método</th><th>Nota</th><th class="n">Importe</th></tr>${pr || `<tr><td colspan="4" class="mut">Sin pagos</td></tr>`}</table>
  <p><button id="imprimir" style="width:100%;padding:12px;margin-top:20px;font:inherit;font-weight:700;border:0;border-radius:10px;background:#0B1B33;color:#fff">Imprimir o guardar PDF</button></p>
  </body></html>`);
  w.document.close();
  w.document.getElementById("imprimir").onclick = () => w.print();
}

// ---------- Direcciones, ubicación y mapa (OpenStreetMap)
const GEO = { pos: null };
const DEFAULT_CENTER = { lat: 41.7286, lng: 1.8236 };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
function getPos() {
  if (GEO.pos) return Promise.resolve(GEO.pos);
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((res) => navigator.geolocation.getCurrentPosition(
    (p) => { GEO.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; res(GEO.pos); },
    () => res(null), { enableHighAccuracy: true, timeout: 9000, maximumAge: 120000 }));
}
let leafletP;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  leafletP = leafletP || new Promise((res, rej) => {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/vendor/leaflet.css"; document.head.appendChild(l);
    const sc = document.createElement("script"); sc.src = "/vendor/leaflet.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc);
  });
  return leafletP;
}
const tiles = (map) => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap", referrerPolicy: "strict-origin-when-cross-origin" }).addTo(map);
const pinIcon = (k) => L.divIcon({ className: "", html: `<div class="mk ${k}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11] });
const hasC = (lat, lng) => lat !== null && lat !== undefined && lat !== "" && lng !== null && lng !== undefined && lng !== "";
function kmBetween(a, b) {
  const R = 6371, r = (x) => (x * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
async function settings() { if (!S.settings) S.settings = await api("/settings").catch(() => ({ show_estimate: false, road_factor: 1.3 })); return S.settings; }
// Tarifa: precio fijo por zona (aeropuerto…), o base + km con recargos nocturno, de fin de semana y por zona
function tariff(st, km, ctx = {}) {
  if (!st) return null;
  const why = [], pts = [ctx.a, ctx.b].filter((p) => p && hasC(p.lat, p.lng));
  const inZone = (z) => pts.some((p) => kmBetween({ lat: +p.lat, lng: +p.lng }, { lat: z.lat, lng: z.lng }) <= z.radius_km);
  const zs = (st.zones || []).filter(inZone);
  const fixed = zs.find((z) => z.fixed_eur > 0);
  if (fixed) return { price: fixed.fixed_eur, why: [`precio fijo ${fixed.name}`] };
  if (!(st.per_km_eur > 0 || st.base_eur > 0)) return null;
  let v = (st.base_eur || 0) + km * (st.per_km_eur || 0);
  const t = ctx.time, d = ctx.date;
  if (st.night_pct > 0 && t) {
    const night = st.night_from > st.night_to ? t >= st.night_from || t < st.night_to : t >= st.night_from && t < st.night_to;
    if (night) { v *= 1 + st.night_pct / 100; why.push(`nocturno +${st.night_pct}%`); }
  }
  if (st.weekend_pct > 0 && d && [0, 6].includes(new Date(d + "T12:00:00").getDay())) { v *= 1 + st.weekend_pct / 100; why.push(`fin de semana +${st.weekend_pct}%`); }
  for (const z of zs) if (z.extra_eur > 0) { v += z.extra_eur; why.push(`${z.name} +${eur(z.extra_eur * 100)}`); }
  if (v < (st.min_eur || 0)) { v = st.min_eur; why.push("mínimo"); }
  return { price: Math.round(v * 2) / 2, why };
}
function estimate(st, km, ctx) { const r = tariff(st, km, ctx); return r ? r.price : null; }
const ptText = (lat, lng, text) => (hasC(lat, lng) ? `${lat},${lng}` : text);
const gmapsUrl = (o) => `https://www.google.com/maps/dir/?api=1${o.from ? "&origin=" + encodeURIComponent(o.from) : ""}&destination=${encodeURIComponent(o.to)}&travelmode=driving`;
const wazeUrl = (lat, lng, text) => (hasC(lat, lng) ? `https://waze.com/ul?ll=${lat},${lng}&navigate=yes` : `https://waze.com/ul?q=${encodeURIComponent(text)}&navigate=yes`);
function navButtons(x) {
  const from = ptText(x.pickup_lat, x.pickup_lng, x.pickup), to = ptText(x.dropoff_lat, x.dropoff_lng, x.dropoff);
  return `<a class="btn ghost sm" target="_blank" rel="noopener" href="${wazeUrl(x.pickup_lat, x.pickup_lng, x.pickup)}">${ic("nav")}Ir a recogida</a>
    <a class="btn ghost sm" target="_blank" rel="noopener" href="${gmapsUrl({ from, to })}">${ic("map")}Ver ruta</a>`;
}

function addrField(prefix, label, v = {}, placeholder = "") {
  return `<div class="addr" data-p="${prefix}"><label class="f">${label}</label>
    <div class="addr-in"><span class="mk ${prefix === "pickup" ? "a" : "b"}"></span><input name="${prefix}" value="${esc(v[prefix] || "")}" autocomplete="off" placeholder="${esc(placeholder)}" required>
    <button type="button" class="addr-x" aria-label="Borrar">${ic("x")}</button></div>
    <input type="hidden" name="${prefix}_lat" value="${hasC(v[prefix + "_lat"], v[prefix + "_lng"]) ? v[prefix + "_lat"] : ""}"><input type="hidden" name="${prefix}_lng" value="${hasC(v[prefix + "_lat"], v[prefix + "_lng"]) ? v[prefix + "_lng"] : ""}">
    <div class="sug" hidden></div>
    <div class="addr-acts"><button type="button" class="ghost sm" data-loc>${ic("crosshair")}Mi ubicación</button><button type="button" class="ghost sm" data-map>${ic("map")}Mapa</button><button type="button" class="ghost sm" data-fav aria-label="Guardar lugar">${ic("star")}Guardar</button></div></div>`;
}
const routeFields = (v = {}, labels = ["¿Dónde te busco?", "¿A dónde vas?"]) => `<div class="chips" id="chips"></div>
  ${addrField("pickup", labels[0], v, "Calle, número o lugar")}
  <div class="swapw"><button type="button" class="iconbtn" id="swap" aria-label="Intercambiar recogida y destino">${ic("swap")}</button></div>
  ${addrField("dropoff", labels[1], v, "Calle, número o lugar")}
  <div class="dist" id="dist" hidden></div>`;
async function bindRoute(root, { admin = false, onEstimate } = {}) {
  const st = await settings();
  const F = (p) => root.querySelector(`.addr[data-p="${p}"]`);
  const get = (p) => { const w = F(p); return { address: w.querySelector(`[name=${p}]`).value.trim(), lat: w.querySelector(`[name=${p}_lat]`).value, lng: w.querySelector(`[name=${p}_lng]`).value }; };
  const set = (p, it) => {
    const w = F(p);
    w.querySelector(`[name=${p}]`).value = it.address || "";
    w.querySelector(`[name=${p}_lat]`).value = hasC(it.lat, it.lng) ? it.lat : "";
    w.querySelector(`[name=${p}_lng]`).value = hasC(it.lat, it.lng) ? it.lng : "";
    w.querySelector(".sug").hidden = true;
    update();
  };
  let active = "pickup";
  function update() {
    const a = get("pickup"), b = get("dropoff"), el = root.querySelector("#dist");
    if (hasC(a.lat, a.lng) && hasC(b.lat, b.lng)) {
      const km = kmBetween({ lat: +a.lat, lng: +a.lng }, { lat: +b.lat, lng: +b.lng }) * (st.road_factor || 1.3);
      const ctx = { a, b, date: root.querySelector("[name=trip_date],[name=req_date]")?.value, time: root.querySelector("[name=trip_time],[name=req_time]")?.value };
      const tf = (admin || st.show_estimate) ? tariff(st, km, ctx) : null, price = tf ? tf.price : null;
      el.hidden = false;
      el.innerHTML = `${ic("map")}<span>≈ <b>${km < 10 ? km.toFixed(1).replace(".", ",") : Math.round(km)} km</b> por carretera (estimado)${price !== null ? ` · Precio orientativo <b>${eur(price * 100)}</b>${tf.why.length ? ` <small>(${esc(tf.why.join(", "))})</small>` : ""}` : ""}</span>`;
      onEstimate && onEstimate(km, price);
    } else { el.hidden = true; onEstimate && onEstimate(null, null); }
  }
  async function drawChips() {
    const pl = await api("/places").catch(() => ({ saved: [], recent: [] }));
    const saved = pl.saved.map((x) => ({ ...x, fav: true }));
    const rec = pl.recent.filter((r) => !saved.some((s) => s.address === r.address)).slice(0, 5);
    const all = [...saved, ...rec];
    const box = root.querySelector("#chips");
    box.innerHTML = all.map((x, i) => `<button type="button" class="pchip ${x.fav ? "fav" : ""}" data-i="${i}" title="${esc(x.address)}">${ic(x.fav ? "star" : "clock")}<span>${esc(x.fav ? x.label : x.address.split(",")[0])}</span>${x.fav ? `<i data-del="${x.id}" aria-label="Quitar">×</i>` : ""}</button>`).join("");
    box.hidden = !all.length;
    box.querySelectorAll(".pchip").forEach((b) => (b.onclick = guard(async (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); if (confirm("¿Quitar este lugar guardado?")) { await api("/places/" + del.dataset.del, "DELETE"); drawChips(); } return; }
      const x = all[b.dataset.i];
      const target = active === "pickup" && get("pickup").address && !get("dropoff").address ? "dropoff" : active;
      set(target, x);
      if (target === "pickup" && !get("dropoff").address) active = "dropoff";
    })));
  }
  root.querySelectorAll(".addr").forEach((w) => {
    const p = w.dataset.p, inp = w.querySelector(`[name=${p}]`), sug = w.querySelector(".sug");
    let items = [];
    const search = debounce(async () => {
      const q = inp.value.trim();
      if (q.length < 3) { sug.hidden = true; return; }
      const pos = GEO.pos || DEFAULT_CENTER;
      try {
        const r = await api(`/geo/search?q=${encodeURIComponent(q)}&lat=${pos.lat}&lng=${pos.lng}`);
        items = r.items;
        sug.innerHTML = items.map((x, i) => `<button type="button" data-i="${i}">${ic("crosshair")}<span><b>${esc(x.label)}</b><small>${esc(x.sub)}</small></span></button>`).join("") || `<div class="mut" style="padding:10px 12px">Sin resultados. Prueba con el mapa.</div>`;
        sug.hidden = false;
        sug.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); set(p, items[b.dataset.i]); }));
      } catch (e) { sug.hidden = true; }
    }, 350);
    inp.addEventListener("focus", () => { active = p; });
    inp.addEventListener("input", () => { w.querySelector(`[name=${p}_lat]`).value = ""; w.querySelector(`[name=${p}_lng]`).value = ""; update(); search(); });
    inp.addEventListener("blur", () => setTimeout(() => (sug.hidden = true), 150));
    w.querySelector(".addr-x").onclick = () => { set(p, {}); inp.focus(); };
    w.querySelector("[data-loc]").onclick = guard(async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const pos = await getPos();
        if (!pos) return toast("Activa la ubicación del navegador para usar esta opción");
        set(p, (await api(`/geo/reverse?lat=${pos.lat}&lng=${pos.lng}`)).item);
      } finally { b.disabled = false; }
    });
    w.querySelector("[data-map]").onclick = guard(async () => {
      const cur = get(p);
      const start = hasC(cur.lat, cur.lng) ? { lat: +cur.lat, lng: +cur.lng } : GEO.pos || (await getPos()) || DEFAULT_CENTER;
      const it = await mapPicker(start, p === "pickup" ? "Punto de recogida" : "Punto de destino", p === "pickup" ? "a" : "b");
      if (it) set(p, it);
    });
    w.querySelector("[data-fav]").onclick = guard(async () => {
      const cur = get(p);
      if (!cur.address) return toast("Primero escribe o elige una dirección");
      const label = (prompt("Nombre para este lugar (ej.: Casa, Trabajo, Gimnasio)") || "").trim();
      if (!label) return;
      await api("/places", "POST", { label, address: cur.address, lat: cur.lat, lng: cur.lng });
      toast("Lugar guardado"); drawChips();
    });
  });
  root.querySelectorAll("[name=trip_date],[name=req_date],[name=trip_time],[name=req_time]").forEach((x) => x.addEventListener("change", update));
  root.querySelector("#swap").onclick = () => { const a = get("pickup"), b = get("dropoff"); set("pickup", b); set("dropoff", a); };
  drawChips(); update();
  return { get, set, update };
}
async function mapPicker(start, title, kind) {
  await loadLeaflet();
  return new Promise((resolve) => {
    let cur = null, done = false;
    const m = modal(`<h2>${title}</h2><p class="mut" style="margin:2px 0 10px">Mueve el mapa hasta dejar el pin en el punto exacto.</p>
      <div class="mapwrap"><div id="pmap"></div><div class="pin ${kind}"></div><button type="button" class="iconbtn locbtn" id="me" aria-label="Mi ubicación">${ic("crosshair")}</button></div>
      <div class="mapaddr" id="ma"><span class="mut">Buscando dirección…</span></div>
      <button class="acc block" id="ok" style="margin-top:12px">${ic("check")}Usar esta ubicación</button>`, null, () => { if (!done) resolve(null); });
    const map = L.map(m.querySelector("#pmap"), { zoomControl: false }).setView([start.lat, start.lng], 17);
    tiles(map);
    const ma = m.querySelector("#ma");
    const upd = debounce(async () => {
      const c = map.getCenter();
      ma.innerHTML = `<span class="mut">Buscando dirección…</span>`;
      try { cur = (await api(`/geo/reverse?lat=${c.lat}&lng=${c.lng}`)).item; ma.innerHTML = `<b>${esc(cur.label)}</b><span class="mut">${esc(cur.sub)}</span>`; }
      catch { cur = { address: `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`, lat: c.lat, lng: c.lng }; ma.innerHTML = `<b>${cur.address}</b>`; }
    }, 450);
    map.on("movestart", () => m.querySelector(".pin").classList.add("up"));
    map.on("moveend", () => { m.querySelector(".pin").classList.remove("up"); upd(); });
    setTimeout(() => { map.invalidateSize(); upd(); }, 280);
    m.querySelector("#me").onclick = guard(async () => { const p = await getPos(); if (!p) return toast("Activa la ubicación del navegador"); map.setView([p.lat, p.lng], 17); });
    m.querySelector("#ok").onclick = () => { if (!cur) return toast("Espera a que cargue la dirección"); done = true; m.remove(); resolve(cur); };
  });
}
async function routeMap(el, x) {
  if (!hasC(x.pickup_lat, x.pickup_lng) || !hasC(x.dropoff_lat, x.dropoff_lng)) { el.remove(); return; }
  await loadLeaflet();
  const a = [+x.pickup_lat, +x.pickup_lng], b = [+x.dropoff_lat, +x.dropoff_lng];
  const map = L.map(el, { zoomControl: false, attributionControl: true, dragging: true, scrollWheelZoom: false });
  tiles(map);
  L.polyline([a, b], { color: "#173563", weight: 3, dashArray: "6 8" }).addTo(map);
  L.marker(a, { icon: pinIcon("a") }).addTo(map);
  L.marker(b, { icon: pinIcon("b") }).addTo(map);
  setTimeout(() => { map.invalidateSize(); map.fitBounds([a, b], { padding: [30, 30], maxZoom: 15 }); }, 250);
}

// ---------- Formularios admin
function quickAdd() {
  if (S.me.role === "driver") return modal(`<h2>¿Qué quieres registrar?</h2><div class="menu">
    <button data-k="trip"><span class="ic">${ic("car")}</span><span>Carrera<small>Una carrera que hiciste o vas a hacer</small></span></button>
    <button data-k="pay"><span class="ic">${ic("euro")}</span><span>Cobro<small>Dinero que te dio un cliente</small></span></button>
    <button data-k="exp"><span class="ic">${ic("fuel")}</span><span>Gasto<small>Combustible, peajes, parking…</small></span></button></div>`, (m) => {
    m.querySelectorAll("[data-k]").forEach((b) => (b.onclick = guard(async () => {
      m.remove();
      const k = b.dataset.k;
      if (k === "trip") return tripForm();
      if (k === "exp") return expenseForm((await settings()).exp_categories || ["Combustible", "Peajes", "Parking", "Otros"]);
      const cl = (await api("/drv/clients")).items.filter((c) => c.pending_cents > 0);
      if (!cl.length) return toast("Ninguna de tus carreras tiene cobro pendiente");
      payForm(null, [], 0, cl);
    })));
  });
  modal(`<h2>¿Qué quieres registrar?</h2><div class="menu">
    <button data-k="trip"><span class="ic">${ic("car")}</span><span>Carrera<small>Un viaje fiado a un cliente</small></span></button>
    <button data-k="pay"><span class="ic">${ic("euro")}</span><span>Pago<small>Lo que te abonó un cliente</small></span></button>
    <button data-k="exp"><span class="ic">${ic("fuel")}</span><span>Gasto<small>Combustible, taller, peajes…</small></span></button>
    <button data-k="cli"><span class="ic">${ic("user")}</span><span>Cliente<small>Crear una cuenta nueva</small></span></button>
    <button data-k="drv"><span class="ic">${ic("car")}</span><span>Conductor<small>Dar acceso a quien hace carreras</small></span></button></div>`, (m) => {
    m.querySelectorAll("[data-k]").forEach((b) => (b.onclick = guard(async () => {
      m.remove();
      const k = b.dataset.k;
      if (k === "trip") return tripForm();
      if (k === "cli") return clientForm();
      if (k === "drv") return driverForm();
      if (k === "exp") return expenseForm((await api("/admin/expenses")).categories);
      const cl = (await api("/admin/clients")).items.filter((c) => c.pending_cents > 0);
      if (!cl.length) return toast("Nadie tiene saldo pendiente");
      payForm(null, [], 0, cl);
    })));
  });
}
async function tripForm(trip, clientId) {
  const drv = S.me.role === "driver";
  const [all, staff] = await Promise.all([api(drv ? "/drv/clients" : "/admin/clients"), drv ? { items: [] } : api("/admin/staff")]);
  const cl = all.items.filter((c) => c.active !== 0);
  if (!cl.length && !trip) return toast("Primero crea un cliente");
  const curDrv = trip ? trip.driver_id || "" : "";
  modal(`<h2>${trip ? "Editar carrera" : "Nueva carrera"}</h2><form id="f">
    ${trip ? "" : `<label class="f">Cliente</label><select name="client_id" required>${cl.map((c) => `<option value="${c.id}" ${c.id === clientId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`}
    <div class="two"><div><label class="f">Fecha</label><input type="date" name="trip_date" value="${trip?.trip_date || today()}" required></div>
    <div><label class="f">Hora</label><input type="time" name="trip_time" value="${esc(trip?.trip_time || "")}"></div></div>
    ${routeFields(trip || {}, ["Recogida (dónde lo buscaste)", "Destino (a dónde fue)"])}
    <label class="f">Importe (€)</label><input name="amount" type="number" step="0.01" min="0.01" inputmode="decimal" value="${trip ? trip.amount_cents / 100 : ""}" required>
    <label class="f">Notas (opcional)</label><input name="notes" value="${esc(trip?.notes)}">
    ${drv ? "" : `<div class="two"><div><label class="f">Conductor</label><select name="driver_id"><option value="">Sin asignar</option>${staff.items.map((d) => `<option value="${d.id}" ${d.id === curDrv || (!trip && !d.staff) ? "selected" : ""}>${esc(d.staff ? d.name : d.name + " (yo)")}${d.staff && !d.available ? " · no disponible" : ""}</option>`).join("")}</select></div>
      <div><label class="f">Estado</label><select name="status">${[["", "Automático"], ["programada", "Programada"], ["en_camino", "En camino"], ["en_curso", "En curso"], ["completada", "Completada"]].map(([k, l]) => `<option value="${k}" ${trip && trip.status === k ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>`}
    ${trip ? "" : `<label class="check"><input type="checkbox" name="notify" checked>Avisar al cliente</label>`}
    <button class="acc block" style="margin-top:14px">${ic("check")}Guardar carrera</button></form>`, async (m) => {
    const amt = m.querySelector("[name=amount]"); let touched = !!trip;
    amt.addEventListener("input", () => (touched = true));
    await bindRoute(m.querySelector("#f"), { admin: true, onEstimate: (km, price) => { if (!touched && price !== null) amt.value = price; } });
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      const b = formData(e.target); b.notify = !!b.notify;
      const r = await api(drv ? "/drv/trips" : trip ? "/admin/trips/" + trip.id : "/admin/trips", trip && !drv ? "PATCH" : "POST", b);
      m.remove();
      if (drv) toast("Carrera registrada");
      else if (trip) toast("Carrera actualizada", () => api("/admin/trips/" + trip.id, "PATCH", { trip_date: trip.trip_date, trip_time: trip.trip_time || "", pickup: trip.pickup, dropoff: trip.dropoff, amount: trip.amount_cents / 100, notes: trip.notes || "", driver_id: trip.driver_id || "", status: trip.status, pickup_lat: trip.pickup_lat ?? "", pickup_lng: trip.pickup_lng ?? "", dropoff_lat: trip.dropoff_lat ?? "", dropoff_lng: trip.dropoff_lng ?? "" }));
      else toast("Carrera registrada", r?.id ? () => api(`/admin/trips/${r.id}?force=1`, "DELETE") : null);
      render();
    });
  });
}
async function payEdit(idOrP) {
  let p = typeof idOrP === "object" ? idOrP : null;
  if (!p) { const c = S.clientId ? await api("/admin/clients/" + S.clientId) : null; p = c?.payments.find((x) => x.id === idOrP); }
  const id = p?.id;
  if (!p) return toast("Abre el pago desde la ficha del cliente");
  const st = await settings(), methods = [...new Set([...(st.pay_methods || []), p.method])];
  modal(`<h2>Editar pago${p.receipt_no ? " nº " + p.receipt_no : ""}</h2><p class="mut" style="margin:0">Si cambias el importe, se vuelve a repartir entre las carreras pendientes, de la más antigua a la más reciente.</p><form id="f">
    <div class="two"><div><label class="f">Importe (€)</label><input name="amount" type="number" step="0.01" min="0.01" inputmode="decimal" value="${p.amount_cents / 100}" required></div>
    <div><label class="f">Fecha</label><input type="date" name="pay_date" value="${p.pay_date}" required></div></div>
    <label class="f">Método</label><select name="method">${methods.map((x) => `<option ${x === p.method ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
    <label class="f">Nota</label><input name="note" value="${esc(p.note || "")}">
    <button class="block" style="margin-top:14px">${ic("check")}Guardar cambios</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault(); await api("/admin/payments/" + id, "PATCH", formData(e.target)); m.remove();
      toast("Pago actualizado", () => api("/admin/payments/" + id, "PATCH", { amount: p.amount_cents / 100, pay_date: p.pay_date, method: p.method, note: p.note || "" })); render();
    });
  });
}
function payForm(clientId, pending, total, clients) {
  modal(`<h2>Registrar pago</h2>${clients ? "" : `<p class="mut">Pendiente: <b>${eur(total)}</b>. Se aplica primero a las carreras más antiguas.</p>`}<form id="f">
    ${clients ? `<label class="f">Cliente</label><select name="client_id" id="pc">${clients.map((c) => `<option value="${c.id}" data-p="${c.pending_cents}">${esc(c.name)} · debe ${eur(c.pending_cents)}</option>`).join("")}</select>` : ""}
    <label class="f">Importe (€)</label><input name="amount" type="number" step="0.01" min="0.01" ${clients ? `value="${clients[0].pending_cents / 100}" max="${clients[0].pending_cents / 100}"` : `max="${total / 100}" value="${total / 100}"`} inputmode="decimal" required>
    <div class="two"><div><label class="f">Fecha</label><input type="date" name="pay_date" value="${today()}" required></div>
    <div><label class="f">Método</label><select name="method">${(S.settings?.pay_methods || ["Efectivo", "Bizum", "Transferencia", "Tarjeta", "Otro"]).map((x) => `<option>${esc(x)}</option>`).join("")}</select></div></div>
    ${pending.length ? `<label class="f">Aplicar a</label><select name="trip_id"><option value="">Las más antiguas primero</option>${pending.map((t) => `<option value="${t.id}">${fdate(t.trip_date)} · ${esc(t.pickup)} → ${esc(t.dropoff)} (${eur(t.pending_cents)})</option>`).join("")}</select>` : ""}
    <label class="f">Nota (opcional)</label><input name="note">
    <label class="check"><input type="checkbox" name="notify" checked>Avisar al cliente</label>
    <button class="ok block" style="margin-top:14px">${ic("check")}Registrar pago</button></form>`, (m) => {
    const pc = m.querySelector("#pc");
    if (pc) pc.onchange = () => { const v = pc.selectedOptions[0].dataset.p / 100; const a = m.querySelector("[name=amount]"); a.value = v; a.max = v; };
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      const b = formData(e.target);
      if (clientId) b.client_id = clientId;
      b.notify = !!b.notify;
      const r = await api(S.me.role === "driver" ? "/drv/payments" : "/admin/payments", "POST", b);
      m.remove(); toast("Pago registrado", S.me.role === "admin" && r?.id ? () => api("/admin/payments/" + r.id, "DELETE") : null); render();
    });
  });
}
function expenseForm(categories, ex) {
  const cats = ex && !categories.includes(ex.category) ? [...categories, ex.category] : categories;
  modal(`<h2>${ex ? "Editar gasto" : "Nuevo gasto"}</h2><form id="f">
    <label class="f">Categoría</label><select name="category">${cats.map((c) => `<option ${ex && ex.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <div class="two"><div><label class="f">Importe (€)</label><input name="amount" type="number" step="0.01" min="0.01" inputmode="decimal" value="${ex ? ex.amount_cents / 100 : ""}" required></div>
    <div><label class="f">Fecha</label><input type="date" name="exp_date" value="${ex ? ex.exp_date : today()}" required></div></div>
    <label class="f">Nota (opcional)</label><input name="note" value="${esc(ex?.note || "")}" placeholder="Ej.: cambio de aceite">
    <button class="acc block" style="margin-top:16px">${ic("check")}Guardar gasto</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      if (S.me.role === "driver") { await api("/drv/expenses", "POST", formData(e.target)); m.remove(); toast("Gasto guardado"); return; }
      if (ex) { await api("/admin/expenses/" + ex.id, "PATCH", formData(e.target)); m.remove(); toast("Gasto actualizado"); render(); return; }
      await api("/admin/expenses", "POST", formData(e.target)); m.remove(); toast("Gasto guardado"); if (S.tab !== "gastos") go("gastos"); else render();
    });
  });
}
function shareAccess(c, r, kind = "client") {
  const first = c.name.split(" ")[0];
  const exp = new Date(r.invite_expires).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
  const msg = `Hola ${first}, te creé tu cuenta ${kind === "driver" ? "de conductor para ver tus carreras, cambiar su estado y registrar cobros" : "para ver tus carreras, lo pendiente y tus pagos"}. Entra en este enlace y elige tu contraseña (vale hasta el ${exp}): ${r.invite_url}\n\nDespués entra siempre en ${location.origin} con tu correo (${c.email}) y tu contraseña.`;
  const ph = String(c.phone || "").replace(/\D/g, "");
  modal(`<div style="text-align:center"><div class="logo" style="width:56px;height:56px;border-radius:18px;margin:4px auto 10px">${ic("key")}</div>
    <h2>Acceso listo para ${esc(first)}</h2><p class="mut" style="margin:4px 0 0">Envíale este enlace. Lo abre, elige su contraseña y queda dentro. Vale hasta el ${exp} y sirve una sola vez.</p></div>
    <label class="f">Enlace de invitación</label><input id="lk" value="${esc(r.invite_url)}" readonly>
    <div class="menu">
      ${ph ? `<button data-a="wa"><span class="ic" style="color:#139E4B">${ic("chat")}</span><span>Enviar por WhatsApp<small>Al ${esc(c.phone)}</small></span></button>` : ""}
      <button data-a="mail"><span class="ic">${ic("mail")}</span><span>Enviar por correo<small>${esc(c.email)}</small></span></button>
      <button data-a="copy"><span class="ic">${ic("copy")}</span><span>Copiar mensaje<small>Para pegarlo donde quieras</small></span></button>
      ${navigator.share ? `<button data-a="share"><span class="ic">${ic("share")}</span><span>Compartir<small>Telegram, SMS…</small></span></button>` : ""}
    </div><button class="ghost block" id="done" style="margin-top:12px">Listo</button>`, (m) => {
    const act = {
      wa: () => window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, "_blank", "noopener"),
      mail: () => { location.href = `mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent("Tu cuenta de carreras")}&body=${encodeURIComponent(msg)}`; },
      copy: async () => { try { await navigator.clipboard.writeText(msg); toast("Mensaje copiado"); } catch { m.querySelector("#lk").select(); toast("Copia el enlace manualmente"); } },
      share: () => navigator.share({ title: "Tu cuenta de carreras", text: msg }).catch(() => {}),
    };
    m.querySelectorAll("[data-a]").forEach((b) => (b.onclick = () => act[b.dataset.a]()));
    m.querySelector("#done").onclick = () => { m.remove(); if (kind === "driver") { cSeg = "drivers"; go("clientes"); } else go("clientes", c.id); };
  });
}

function clientForm() {
  modal(`<h2>Nuevo cliente</h2><form id="f"><p class="mut" style="margin:0">Al crearlo te doy un enlace para que el cliente elija su contraseña.</p><label class="f">Nombre</label><input name="name" required>
    <label class="f">Correo (será su usuario)</label><input name="email" type="email" inputmode="email" required>
    <label class="f">Teléfono con prefijo (ej. 34600111222)</label><input name="phone" inputmode="tel">
    <label class="check"><input type="checkbox" name="notify_whatsapp">Avisos por WhatsApp</label>
    <label class="check"><input type="checkbox" name="consent">El cliente aceptó recibir avisos (RGPD)</label>
    <button class="acc block" style="margin-top:14px">${ic("key")}Crear y obtener enlace</button></form>`, (m) => {
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      const b = formData(e.target); b.notify_whatsapp = !!b.notify_whatsapp; b.consent = !!b.consent;
      const r = await api("/admin/clients", "POST", b);
      m.remove(); shareAccess({ id: r.id, name: b.name, email: b.email, phone: b.phone }, r);
    });
  });
}
function clientEdit(c) {
  modal(`<h2>Editar cliente</h2><form id="f"><label class="f">Nombre</label><input name="name" value="${esc(c.name)}" required>
    <label class="f">Correo (usuario)</label><input name="email" type="email" value="${esc(c.email)}" required>
    <label class="f">Teléfono</label><input name="phone" value="${esc(c.phone)}" inputmode="tel">
    <label class="f">Notas internas (solo las ves tú)</label><textarea name="admin_note" rows="3" placeholder="Ej.: paga los viernes, prefiere Bizum">${esc(c.admin_note || "")}</textarea>
    <label class="check"><input type="checkbox" name="notify_email" ${c.notify_email ? "checked" : ""}>Avisos por correo</label>
    <label class="check"><input type="checkbox" name="notify_whatsapp" ${c.notify_whatsapp ? "checked" : ""}>Avisos por WhatsApp</label>
    <label class="check"><input type="checkbox" name="active" ${c.active ? "checked" : ""}>Cuenta activa</label>
    <button class="block" style="margin-top:14px">${ic("check")}Guardar</button></form>
    <form id="pw"><label class="f">Nueva contraseña para el cliente</label><input name="password" minlength="8" placeholder="Mínimo 8 caracteres" required><button class="ghost block" style="margin-top:10px">${ic("lock")}Cambiar contraseña</button></form>
    <div class="dz"><b>Zona peligrosa</b><p class="mut">Elimina al cliente y TODOS sus datos: carreras, pagos, recibos, solicitudes y avisos. Desactívalo en su lugar si solo quieres que no entre.</p><button class="danger block" id="delc">${ic("trash")}Eliminar cliente y sus datos</button></div>`, (m) => {
    m.querySelector("#delc").onclick = guard(async () => { if (!confirmBorrar(`eliminará a ${c.name} con todas sus carreras y pagos`)) return toast("No se eliminó"); await api(`/admin/clients/${c.id}?confirm=BORRAR`, "DELETE"); m.remove(); toast("Cliente eliminado"); go("clientes"); });
    m.querySelector("#f").onsubmit = guard(async (e) => {
      e.preventDefault();
      const b = formData(e.target); b.notify_email = !!b.notify_email; b.notify_whatsapp = !!b.notify_whatsapp; b.active = !!b.active;
      await api("/admin/clients/" + c.id, "PATCH", b);
      m.remove(); toast("Cliente actualizado"); render();
    });
    m.querySelector("#pw").onsubmit = guard(async (e) => { e.preventDefault(); await api(`/admin/clients/${c.id}/password`, "POST", formData(e.target)); m.remove(); toast("Contraseña cambiada"); });
  });
}

// ---------- Service worker y avisos push
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
const b64ToBytes = (s) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
async function pushState() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 4000))]);
  if (!reg) return "unsupported";
  return (await reg.pushManager.getSubscription()) ? "on" : "off";
}
async function pushEnable() {
  const { key } = await api("/push/key");
  if (!key) throw new Error("Los avisos push no están configurados en el servidor");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("No diste permiso para avisos. Actívalo en los ajustes del navegador.");
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
  await api("/push/subscribe", "POST", { endpoint: sub.endpoint });
}
async function pushDisable() {
  const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
  if (sub) { await api("/push/unsubscribe", "POST", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
}
render();
offlineBar();
flushQueue();
// ---------- WhatsApp: el admin envía saldo, carreras, pagos y recordatorios (wa.me, sin API ni costo)
// Teléfono para wa.me: solo dígitos y con prefijo. Un móvil español de 9 cifras recibe el 34 delante.
const waPhone = (s) => { let d = String(s || "").replace(/\D/g, "").replace(/^00/, ""); if (/^[6789]\d{8}$/.test(d)) d = "34" + d; return d.length >= 10 ? d : ""; };
const waOpen = (ph, txt) => window.open(`https://wa.me/${ph}?text=${encodeURIComponent(txt)}`, "_blank", "noopener");
const WA_MAX = 12; // líneas de detalle como mucho, para que el mensaje se lea bien en el móvil
const waTrip = (t) => `• ${fdate(t.trip_date)}${t.trip_time ? " " + t.trip_time : ""}: ${t.pickup} → ${t.dropoff} · ${eur(t.amount_cents)}${t.paid_cents > 0 && t.pending_cents > 0 ? ` (debe ${eur(t.pending_cents)})` : ""}`;
const waPay = (p) => `• ${fdate(p.pay_date)}: ${eur(p.amount_cents)} (${p.method})${p.receipt_no ? ` · recibo ${p.receipt_no}` : ""}`;
const waList = (arr, fn) => arr.slice(0, WA_MAX).map(fn).join("\n") + (arr.length > WA_MAX ? `\n… y ${arr.length - WA_MAX} más (detalle completo en tu cuenta)` : "");
function waHowToPay(b) {
  const l = [];
  if (b?.bizum) l.push(`Bizum: ${b.bizum}`);
  if (b?.iban) l.push(`Transferencia: ${b.iban}`);
  if (b?.pay_note) l.push(b.pay_note);
  return l.length ? `\n\nPuedes pagar por:\n${l.join("\n")}` : "";
}
// Construye el texto de cada tipo de mensaje. d = /admin/clients/:id, b = datos del negocio
function waBuild(kind, d, b, extra = {}) {
  const c = d.client, first = c.name.split(" ")[0], tot = d.totals, sig = b?.biz_name ? `\n\n${b.biz_name}` : "";
  const pend = d.trips.filter((t) => t.pending_cents > 0).sort((x, y) => (x.trip_date < y.trip_date ? -1 : 1));
  const cuenta = `\n\nVes todo el detalle en tu cuenta: ${location.origin}`;
  const saldo = tot.pending_cents > 0 ? `Tu saldo pendiente es de *${eur(tot.pending_cents)}*` : tot.pending_cents < 0 ? `Tienes un saldo a favor de *${eur(-tot.pending_cents)}*` : "Estás al día, no tienes nada pendiente";
  if (kind === "resumen") {
    const last = d.payments[0];
    return `Hola ${first}, te paso el resumen de tus carreras:\n\n${saldo}.\nCarreras: ${d.trips.length} · Cargado: ${eur(tot.charged_cents)} · Pagado: ${eur(tot.paid_cents)}${pend.length ? `\n\nPendientes (${pend.length}):\n${waList(pend, waTrip)}` : ""}${last ? `\n\nÚltimo pago: ${fdate(last.pay_date)}, ${eur(last.amount_cents)} (${last.method})` : ""}${tot.pending_cents > 0 ? waHowToPay(b) : ""}${cuenta}${sig}`;
  }
  if (kind === "recordatorio") {
    const old = pend[0];
    return `Hola ${first}, ¿cómo estás? Te escribo para recordarte que ${tot.pending_cents > 0 ? `tienes pendiente *${eur(tot.pending_cents)}* de ${plural(pend.length, "carrera", "carreras")}${old ? `, la más antigua del ${fdate(old.trip_date)}` : ""}` : "estás al día, no tienes nada pendiente"}.${tot.pending_cents > 0 ? waHowToPay(b) : ""}${cuenta}\n\nCualquier duda me dices. ¡Gracias!${sig}`;
  }
  if (kind === "pendientes") return `Hola ${first}, estas son tus carreras pendientes de pago:\n\n${pend.length ? waList(pend, waTrip) : "Ninguna, estás al día."}\n\n${saldo}.${tot.pending_cents > 0 ? waHowToPay(b) : ""}${cuenta}${sig}`;
  if (kind === "pagos") return `Hola ${first}, estos son los pagos que tengo registrados:\n\n${d.payments.length ? waList(d.payments, waPay) : "Todavía no hay pagos registrados."}\n\nTotal pagado: ${eur(tot.paid_cents)}. ${saldo}.${cuenta}${sig}`;
  if (kind === "recibo") {
    const p = d.payments.find((x) => x.id === extra.payId) || d.payments[0];
    if (!p) return `Hola ${first}, todavía no tienes pagos registrados.${sig}`;
    return `Hola ${first}, te confirmo que recibí tu pago:\n\n${eur(p.amount_cents)} · ${p.method} · ${fdate(p.pay_date)}${p.applied_to ? `\nAplicado a: ${p.applied_to.replace(/\d{4}-\d{2}-\d{2}/g, (x) => fdate(x)).replace(/ \| /g, "; ")}` : ""}\n\n${saldo}.\n\nTu recibo${p.receipt_no ? " nº " + p.receipt_no : ""}: ${location.origin}/api/receipt/${p.id}\n(se abre con tu cuenta)\n\n¡Gracias!${sig}`;
  }
  if (kind === "carrera") {
    const t = d.trips.find((x) => x.id === extra.tripId) || d.trips[0];
    if (!t) return `Hola ${first}, todavía no tienes carreras registradas.${sig}`;
    const est = t.pending_cents === 0 ? "pagada" : t.paid_cents > 0 ? `pagado ${eur(t.paid_cents)}, falta ${eur(t.pending_cents)}` : "pendiente de pago";
    return `Hola ${first}, te paso los datos de la carrera:\n\n${fdate(t.trip_date)}${t.trip_time ? " a las " + t.trip_time : ""}\nRecogida: ${t.pickup}\nDestino: ${t.dropoff}\nImporte: ${eur(t.amount_cents)} (${est})${t.notes ? `\nNota: ${t.notes}` : ""}${t.pending_cents > 0 ? waHowToPay(b) : ""}${cuenta}${sig}`;
  }
  return "";
}
const WA_KINDS = [["resumen", "Resumen"], ["recordatorio", "Recordar"], ["pendientes", "Pendientes"], ["pagos", "Pagos"], ["recibo", "Recibo"], ["carrera", "Carrera"]];
// Compositor: elige el tipo, revisa o edita el texto y lo abre en WhatsApp
async function waSend(clientId, kind = "resumen", extra = {}) {
  const [d, dr] = await Promise.all([api("/admin/clients/" + clientId), api("/driver").catch(() => null)]);
  const b = dr?.business, c = d.client, ph = waPhone(c.phone);
  let cur = kind;
  const kinds = WA_KINDS.filter(([k]) => (k !== "recibo" || d.payments.length) && (k !== "carrera" || d.trips.length));
  modal(`<h2>${ic("chat")} WhatsApp a ${esc(c.name.split(" ")[0])}</h2>
    <p class="mut" style="margin:0">${ph ? `Se abre WhatsApp con el mensaje listo para el +${esc(ph)}. Puedes cambiar el texto antes.` : "Este cliente no tiene un teléfono válido: puedes copiar el mensaje o añadir su teléfono en Editar."}</p>
    <div class="seg wak" style="margin-top:12px;flex-wrap:wrap">${kinds.map(([k, l]) => `<button type="button" data-k="${k}" class="${k === cur ? "on" : ""}">${l}</button>`).join("")}</div>
    <label class="f">Mensaje</label><textarea id="wat" rows="12" style="width:100%;font:inherit;line-height:1.45"></textarea>
    <div class="two" style="margin-top:12px"><button class="ok" id="wgo" ${ph ? "" : "disabled"}>${ic("chat")}Abrir WhatsApp</button><button class="ghost" id="wcp">${ic("copy")}Copiar</button></div>`, (m) => {
    const ta = m.querySelector("#wat");
    const fill = () => { ta.value = waBuild(cur, d, b, extra); m.querySelectorAll(".wak button").forEach((x) => x.classList.toggle("on", x.dataset.k === cur)); };
    m.querySelectorAll(".wak button").forEach((x) => (x.onclick = () => { cur = x.dataset.k; fill(); }));
    m.querySelector("#wgo").onclick = () => { if (!ta.value.trim()) return toast("El mensaje está vacío"); waOpen(ph, ta.value); m.remove(); };
    m.querySelector("#wcp").onclick = async () => { try { await navigator.clipboard.writeText(ta.value); toast("Mensaje copiado"); } catch { ta.select(); toast("Selecciona y copia el texto"); } };
    fill();
  });
}
// Recordar a varios a la vez: WhatsApp solo deja abrir un chat por toque, así que va uno a uno con su botón
async function waQueue(clients) {
  const dr = await api("/driver").catch(() => null);
  const sent = new Set();
  modal(`<h2>${ic("chat")} Recordar por WhatsApp</h2><p class="mut" style="margin:0">Toca «Enviar» en cada cliente: se abre su chat con el recordatorio listo. Vuelve aquí para seguir con el siguiente.</p>
    <div class="card flush" id="wq" style="margin-top:12px"></div><button class="ghost block" id="wqd" style="margin-top:12px">Listo</button>`, (m) => {
    const draw = () => {
      m.querySelector("#wq").innerHTML = clients.map((c) => { const ph = waPhone(c.phone); return `<div class="li" style="cursor:default">${avatar(c.name, "", c.id, c.avatar_v)}<div class="grow"><div class="name">${esc(c.name)}</div><div class="mut">Debe <b class="bad">${eur(c.pending_cents)}</b>${ph ? "" : " · sin teléfono"}</div></div>${sent.has(c.id) ? `<span class="chip ok">${ic("check")}Enviado</span>` : ph ? `<button class="ok sm" data-wq="${c.id}">${ic("chat")}Enviar</button>` : `<button class="ghost sm" data-wqe="${c.id}">${ic("edit")}Ver</button>`}</div>`; }).join("");
      m.querySelectorAll("[data-wq]").forEach((x) => (x.onclick = guard(async () => {
        const d = await api("/admin/clients/" + x.dataset.wq);
        waOpen(waPhone(d.client.phone), waBuild("recordatorio", d, dr?.business)); sent.add(x.dataset.wq); draw();
      })));
      m.querySelectorAll("[data-wqe]").forEach((x) => (x.onclick = () => { m.remove(); go("clientes", x.dataset.wqe); }));
    };
    m.querySelector("#wqd").onclick = () => m.remove();
    draw();
  });
}
// Botones de WhatsApp en carreras y pagos (cualquier lista del admin)
function waBind(v) {
  v.querySelectorAll("[data-watrip]").forEach((b) => (b.onclick = guard(() => waSend(b.dataset.wac, "carrera", { tripId: b.dataset.watrip }))));
  v.querySelectorAll("[data-wapay]").forEach((b) => (b.onclick = guard(() => { const id = b.dataset.wac || S.clientId; if (!id) return toast("No sé de qué cliente es este pago"); return waSend(id, "recibo", { payId: b.dataset.wapay }); })));
}
// ---------- Vista de cliente: el administrador usa la app como uno de sus clientes y vuelve con un toque
async function viewAs(clientId) {
  await api("/admin/view-as", "POST", { client_id: clientId });
  S.me = null; S.clientId = null; S.tab = "inicio"; S.settings = null; await render(); window.scrollTo(0, 0);
}
async function viewExit() {
  await api("/view-as/exit", "POST", {});
  S.me = null; S.viewer = null; S.tab = "inicio"; S.settings = null; await render(); window.scrollTo(0, 0);
}
async function viewPicker() {
  const r = await api("/admin/clients");
  const items = r.items.filter((c) => c.active);
  modal(`<h2>${ic("swap")} Cambiar a vista de cliente</h2><p class="mut" style="margin:0">Usas la app como ese cliente: ves lo mismo que él y puedes pedir carreras en su nombre. Su contraseña y su perfil no se pueden tocar. Vuelves con «Volver a admin».</p>
    <div class="search" style="margin-top:12px">${ic("search")}<input type="search" id="vq" placeholder="Buscar cliente"></div>
    <div class="card flush" id="vl" style="margin-top:10px;max-height:50vh;overflow:auto"></div>`, (m) => {
    const draw = (q = "") => {
      m.querySelector("#vl").innerHTML = items.filter((c) => !q || `${c.name} ${c.email} ${c.phone || ""}`.toLowerCase().includes(q)).map((c) => `<div class="li" data-v="${c.id}">${avatar(c.name, "", c.id, c.avatar_v)}<div class="grow"><div class="name">${esc(c.name)}</div><div class="mut">${esc(c.email)}</div></div><span class="chev">${ic("chev")}</span></div>`).join("") || empty("users", "Sin clientes", "Crea uno (puede ser tu propia cuenta de cliente con otro correo).");
      m.querySelectorAll("[data-v]").forEach((el) => (el.onclick = guard(async () => { m.remove(); await viewAs(el.dataset.v); })));
    };
    m.querySelector("#vq").oninput = (e) => draw(e.target.value.trim().toLowerCase());
    draw();
  });
}
