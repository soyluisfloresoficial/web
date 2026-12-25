// Pruebas automáticas de extremo a extremo contra un servidor de la app (por defecto, el local de verificar.mjs).
// Uso: node scripts/pruebas.mjs [URL]   — necesita una base de datos VACÍA y SETUP_TOKEN=prueba-local.
// Sale con código 1 si falla cualquier prueba.
const BASE = (process.argv[2] || "http://127.0.0.1:8790").replace(/\/$/, "");
let fails = 0, passes = 0;
const ok = (cond, name, extra = "") => { if (cond) { passes++; console.log("  ✔", name); } else { fails++; console.log("  ✘", name, extra); } };

function session() {
  const jar = {};
  const call = async (path, method = "GET", body) => {
    if (method !== "GET" && body === undefined) body = {}; // igual que la app
    const r = await fetch(BASE + path, {
      method, redirect: "manual",
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const sc of r.headers.getSetCookie?.() || []) { const [kv] = sc.split(";"); const [k, v] = kv.split("="); if (v) jar[k] = v; else delete jar[k]; }
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch { /* html */ }
    return { status: r.status, json, text, headers: r.headers };
  };
  return call;
}
const today = new Date().toISOString().slice(0, 10);

async function main() {
  console.log(`Pruebas contra ${BASE}\n`);
  const anon = session(), adm = session(), cli = session(), cli2 = session(), drv = session();

  console.log("1. Servidor y archivos");
  const h = await anon("/api/health");
  ok(h.status === 200 && h.json?.ok, "salud responde ok", JSON.stringify(h.json));
  const home = await anon("/");
  ok(home.status === 200 && home.text.includes('<div id="app">'), "la página principal carga");
  ok((home.headers.get("content-security-policy") || "").includes("default-src 'self'"), "cabecera de seguridad CSP presente");
  {
    // WhatsApp del admin: el compositor y el prefijo 34 para móviles españoles de 9 cifras
    const js = await (await fetch(BASE + "/app.js")).text();
    ok(js.includes("async function waSend(") && js.includes("async function waQueue("), "la app incluye el envío por WhatsApp de saldo, pagos y recordatorios");
    const waPhone = new Function("return " + js.match(/const waPhone = (\(s\) => \{[^\n]+\});/)[1])();
    ok(waPhone("693 236 541") === "34693236541" && waPhone("+34 600111222") === "34600111222" && waPhone("12") === "", "los teléfonos se preparan bien para WhatsApp");
    // Revisión 01/12/2026: lo oculto no se muestra, y la copia y los recordatorios salen el lunes (en Cloudflare «1» es domingo)
    const css = await (await fetch(BASE + "/styles.css")).text();
    ok(css.includes("[hidden]{display:none!important}"), "los elementos ocultos no aparecen (barra vacía de distancia)");
    ok(css.includes(".drvpick label{position:relative"), "el selector de conductor no desborda la pantalla");
    const wr = (await import("node:fs")).readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
    ok(/"crons":\s*\["0 8 \* \* MON"\]/.test(wr), "la copia semanal y los recordatorios se programan el lunes");
  }
  ok(home.headers.get("referrer-policy") === "strict-origin-when-cross-origin", "la política de referente envía el dominio (OpenStreetMap bloquea los mapas sin él)");
  ok((await anon("/app.js")).status === 200 && (await anon("/vendor/leaflet.js")).status === 200, "app.js y Leaflet se sirven");

  console.log("2. Alta y acceso");
  ok((await anon("/api/setup", "POST", { token: "prueba-local", name: "Admin Prueba", email: "admin@prueba.es", password: "clave-admin-123" })).status === 200, "se crea el administrador");
  ok((await anon("/api/setup", "POST", { token: "prueba-local", name: "X", email: "x@x.es", password: "clave-admin-123" })).status === 403, "no se puede crear un segundo administrador");
  ok((await anon("/api/admin/summary")).status === 401, "sin sesión no hay acceso");
  ok((await adm("/api/login", "POST", { email: "admin@prueba.es", password: "mal" })).status === 401, "contraseña incorrecta rechazada");
  ok((await adm("/api/login", "POST", { email: "admin@prueba.es", password: "clave-admin-123" })).json?.role === "admin", "el administrador inicia sesión");

  const c1 = await adm("/api/admin/clients", "POST", { name: "Cliente Uno", email: "uno@prueba.es", phone: "34600000001", consent: true });
  ok(c1.status === 200 && c1.json.invite_url, "se crea cliente con enlace de invitación");
  const tok1 = c1.json.invite_url.split("/").pop();
  ok((await cli(`/api/invite/${tok1}`, "POST", { password: "cliente-uno-1" })).status === 200, "el cliente activa su cuenta");
  ok((await cli2(`/api/invite/${tok1}`, "POST", { password: "otra-clave-1" })).status === 404, "el enlace no se puede reutilizar");
  const c2 = await adm("/api/admin/clients", "POST", { name: "Cliente Dos", email: "dos@prueba.es" });
  await cli2(`/api/invite/${c2.json.invite_url.split("/").pop()}`, "POST", { password: "cliente-dos-1" });

  const d1 = await adm("/api/admin/drivers", "POST", { name: "Conductor Prueba", email: "cond@prueba.es", phone: "34600000009", vehicle: "Coche gris", plate: "0000 AAA", commission_pct: 20 });
  ok(d1.status === 200 && d1.json.invite_url, "se crea conductor con enlace");
  ok((await drv(`/api/invite/${d1.json.invite_url.split("/").pop()}`, "POST", { password: "conductor-1" })).status === 200, "el conductor activa su cuenta");
  ok((await drv("/api/me")).json?.user?.role === "driver", "el conductor entra con rol de conductor");

  console.log("3. Permisos y privacidad");
  for (const p of ["/api/admin/summary", "/api/admin/clients", "/api/admin/expenses", "/api/admin/audit", "/api/admin/backups/now"]) {
    ok((await cli(p)).status === 403, `cliente no accede a ${p}`);
    ok((await drv(p)).status === 403, `conductor no accede a ${p}`);
  }
  ok((await drv("/api/client/trips")).status === 403, "conductor no usa la API de clientes");
  ok((await cli("/api/drv/summary")).status === 403, "cliente no usa la API de conductores");
  ok((await fetch(BASE + "/api/logout", { method: "POST" })).status === 415, "una escritura sin JSON se rechaza (protección contra peticiones falsificadas)");

  console.log("4. Carreras, estados y seguimiento");
  const cid1 = c1.json.id, did = d1.json.id;
  const tr = await adm("/api/admin/trips", "POST", { client_id: cid1, trip_date: today, trip_time: "10:00", pickup: "Origen A", dropoff: "Destino B", amount: 20, driver_id: did, status: "programada", pickup_lat: 41.72, pickup_lng: 1.82, dropoff_lat: 41.73, dropoff_lng: 1.83 });
  ok(tr.status === 200, "el admin registra una carrera asignada al conductor");
  const tid = tr.json.id;
  ok((await cli("/api/client/trips")).json.items.length === 1, "el cliente ve su carrera");
  ok((await cli2("/api/client/trips")).json.items.length === 0, "otro cliente NO ve carreras ajenas");
  ok((await drv("/api/drv/location", "POST", { lat: 41.7, lng: 1.8 })).json?.tracking === false, "sin carrera en servicio no se guarda la ubicación");
  ok((await drv(`/api/drv/trips/${tid}/status`, "POST", { status: "en_camino" })).status === 200, "el conductor marca «en camino»");
  ok((await drv("/api/drv/location", "POST", { lat: 41.71, lng: 1.81 })).json?.tracking === true, "con carrera en servicio sí comparte ubicación");
  const act = await cli("/api/client/active");
  ok(act.json?.trip?.status === "en_camino" && act.json?.live?.eta_min >= 1 && act.json?.driver?.plate === "0000 AAA", "el cliente ve estado, conductor, matrícula y tiempo de llegada");
  ok((await cli2("/api/client/active")).json?.trip === null, "otro cliente no ve esa carrera en curso");
  await drv(`/api/drv/trips/${tid}/status`, "POST", { status: "en_curso" });
  ok((await drv(`/api/drv/trips/${tid}/status`, "POST", { status: "completada" })).status === 200, "el conductor finaliza la carrera");

  console.log("5. Cobros, recibos, caja y valoración");
  const pay = await drv("/api/drv/payments", "POST", { client_id: cid1, amount: 20, method: "Efectivo" });
  ok(pay.status === 200, "el conductor registra el cobro en efectivo");
  ok((await drv("/api/drv/payments", "POST", { client_id: cid1, amount: 5 })).status === 400, "no se puede cobrar más de lo pendiente");
  const rc = await cli(`/api/receipt/${pay.json.id}`);
  ok(rc.status === 200 && rc.text.includes("Recibo de pago") && rc.text.includes("20,00"), "el cliente abre su recibo");
  ok((await cli2(`/api/receipt/${pay.json.id}`)).status === 404, "otro cliente NO puede abrir ese recibo");
  const drs = await adm("/api/admin/drivers");
  ok(drs.json.items[0]?.cash_cents === 2000, "la caja del conductor muestra 20 €");
  ok((await adm(`/api/admin/drivers/${did}/settle`, "POST", {})).json?.settled === 1, "el admin liquida la caja");
  ok((await drv("/api/drv/summary")).json?.cash_cents === 0, "la caja del conductor queda a cero");
  ok((await cli(`/api/client/trips/${tid}/rate`, "POST", { stars: 5, note: "Muy bien" })).status === 200, "el cliente valora la carrera");
  ok((await cli(`/api/client/trips/${tid}/rate`, "POST", { stars: 1 })).status === 409, "no se puede valorar dos veces");
  ok((await cli2(`/api/client/trips/${tid}/rate`, "POST", { stars: 1 })).status === 409, "otro cliente no puede valorarla");
  ok((await drv("/api/drv/day/close", "POST", { note: "Prueba" })).status === 200, "el conductor cierra la jornada");

  console.log("6. Solicitudes");
  const rq = await cli2("/api/client/requests", "POST", { req_date: today, req_time: "23:00", pickup: "Casa", dropoff: "Estación" });
  ok(rq.status === 200, "el cliente pide una carrera");
  await drv("/api/drv/me", "PATCH", { available: true });
  ok((await drv(`/api/drv/requests/${rq.json.id}/accept`, "POST", { amount: 12 })).status === 200, "el conductor acepta la solicitud");
  ok((await adm(`/api/admin/requests/${rq.json.id}/accept`, "POST", { amount: 12 })).status === 409, "no se puede aceptar dos veces");
  ok((await cli2("/api/client/summary")).json?.pending_cents === 1200, "la deuda del cliente se actualiza (12 €)");
  // Separación: el conductor solo ve y cobra lo de sus propias carreras
  const ajena = await adm("/api/admin/trips", "POST", { client_id: c2.json.id, trip_date: today, pickup: "Ajena", dropoff: "Otra", amount: 30, notify: false });
  const dcl = (await drv("/api/drv/clients")).json.items.find((x) => x.id === c2.json.id);
  ok(dcl?.pending_cents === 1200, "el conductor ve solo lo pendiente de sus carreras, no el saldo total del cliente");
  ok(!(await drv(`/api/drv/clients/${c2.json.id}/pending`)).json.items.some((x) => x.id === ajena.json.id), "el conductor no ve carreras de otros");
  ok((await drv("/api/drv/payments", "POST", { client_id: c2.json.id, amount: 13 })).status === 400, "el conductor no cobra carreras que no hizo");
  ok((await drv("/api/drv/payments", "POST", { client_id: c2.json.id, amount: 1, trip_id: ajena.json.id })).status === 400, "ni indicando la carrera ajena");
  ok((await cli2("/api/client/summary")).json?.pending_cents === 4200, "el cliente ve su saldo completo (12 € + 30 €)");
  ok((await cli("/api/client/trips?status=all")).json.items.every((x) => x.client_id === cid1), "cada cliente ve solo sus carreras");
  await adm(`/api/admin/trips/${ajena.json.id}`, "DELETE");
  ok((await cli2("/api/client/summary")).json?.pending_cents === 1200, "se retira la carrera de prueba");
  // El cliente elige conductor al pedir
  const adminId = (await adm("/api/me")).json.user.id;
  ok((await cli2("/api/client/drivers")).json?.items?.some((x) => x.id === did), "el cliente ve los conductores que puede elegir");
  const rqA = await cli2("/api/client/requests", "POST", { req_date: today, pickup: "Casa", dropoff: "Centro", driver_id: did });
  const vis = (await drv("/api/drv/requests")).json.items.find((x) => x.id === rqA.json.id);
  ok(vis && vis.for_me, "la solicitud dirigida al conductor le llega marcada «te eligió a ti»");
  const rqB = await cli2("/api/client/requests", "POST", { req_date: today, pickup: "Casa", dropoff: "Centro", driver_id: adminId });
  ok(!(await drv("/api/drv/requests")).json.items.some((x) => x.id === rqB.json.id), "otro conductor no ve la solicitud dirigida al administrador");
  ok((await drv(`/api/drv/requests/${rqB.json.id}/accept`, "POST", { amount: 5 })).status === 403, "ni puede aceptarla");
  ok((await cli2("/api/client/requests", "POST", { req_date: today, pickup: "A", dropoff: "B", driver_id: cid1 })).status === 400, "no se puede elegir como conductor a alguien que no lo es");
  ok((await cli2("/api/client/requests")).json.items.find((x) => x.id === rqA.json.id)?.pref_driver_name === "Conductor Prueba", "el cliente ve a quién eligió");
  ok((await adm("/api/admin/requests")).json.items.find((x) => x.id === rqB.json.id)?.pref_driver_name === "Yo", "el administrador ve que lo eligieron a él");
  for (const x of [rqA, rqB]) await cli2(`/api/client/requests/${x.json.id}/cancel`, "POST", {});
  // Vista de cliente del administrador
  ok((await drv("/api/admin/view-as", "POST", { client_id: cid1 })).status === 403, "un conductor no puede usar la vista de cliente");
  ok((await adm("/api/admin/view-as", "POST", { client_id: cid1 })).status === 200, "el administrador cambia a la vista de cliente");
  const vme = (await adm("/api/me")).json;
  ok(vme.user.role === "client" && vme.user.id === cid1 && vme.viewer?.id === adminId, "en la vista de cliente la app lo trata como ese cliente");
  ok((await adm("/api/client/summary")).status === 200 && (await adm("/api/admin/clients")).status === 403, "ve los datos del cliente y no los de administrador");
  ok((await adm("/api/password", "POST", { current: "x", next: "otra-clave-123" })).status === 403 && (await adm("/api/profile", "PATCH", { name: "X" })).status === 403, "no puede cambiar la contraseña ni el perfil del cliente");
  ok((await adm("/api/view-as/exit", "POST", {})).status === 200 && (await adm("/api/me")).json.user.role === "admin", "vuelve a la cuenta de administrador");

  console.log("7. Sin cobertura, push y tarifas");
  const k = "prueba-clave-" + Date.now();
  const p1 = await drv("/api/drv/payments", "POST", { client_id: c2.json.id, amount: 5, method: "Efectivo", client_key: k });
  const p2 = await drv("/api/drv/payments", "POST", { client_id: c2.json.id, amount: 5, method: "Efectivo", client_key: k });
  ok(p1.status === 200 && p2.json?.id === p1.json?.id && p2.json?.duplicate, "un cobro reenviado sin cobertura no se duplica");
  ok((await cli2("/api/client/summary")).json?.pending_cents === 700, "la deuda descuenta el cobro una sola vez (7 €)");
  const kt = "prueba-carrera-" + Date.now();
  const t1 = await drv("/api/drv/trips", "POST", { client_id: cid1, trip_date: today, pickup: "X", dropoff: "Y", amount: 3, client_key: kt });
  const t2 = await drv("/api/drv/trips", "POST", { client_id: cid1, trip_date: today, pickup: "X", dropoff: "Y", amount: 3, client_key: kt });
  ok(t1.json?.id && t1.json.id === t2.json?.id, "una carrera reenviada sin cobertura no se duplica");
  const ke = "prueba-gasto-" + Date.now();
  await drv("/api/drv/expenses", "POST", { category: "Combustible", amount: 40, client_key: ke });
  ok((await drv("/api/drv/expenses", "POST", { category: "Combustible", amount: 40, client_key: ke })).json?.duplicate, "un gasto reenviado sin cobertura no se duplica");
  ok((await anon("/sw.js")).text.includes("showNotification"), "el service worker se sirve");
  ok((await cli("/api/push/key")).json?.key?.length > 60, "la clave pública de push está configurada");
  ok((await cli("/api/push/subscribe", "POST", { endpoint: "https://push.example.com/abc" })).status === 200, "un móvil se suscribe a avisos");
  ok((await cli("/api/push/subscribe", "POST", { endpoint: "javascript:alert(1)" })).status === 400, "se rechaza una suscripción no válida");
  ok((await cli("/api/push/latest")).json?.item?.title, "el aviso más reciente está disponible para el push");
  ok((await cli("/api/push/unsubscribe", "POST", { endpoint: "https://push.example.com/abc" })).status === 200, "el móvil se da de baja de avisos");
  const ts = await adm("/api/admin/settings", "PUT", { base_eur: 3, per_km_eur: 1.1, min_eur: 8, night_pct: 20, night_from: "22:00", night_to: "06:00", weekend_pct: 10, zones: [{ name: "Aeropuerto", lat: 41.29, lng: 2.07, radius_km: 3, fixed_eur: 70 }, { name: "Malo", lat: "x" }] });
  ok(ts.json?.night_pct === 20 && ts.json?.zones?.length === 1 && ts.json.zones[0].fixed_eur === 70, "se guardan recargos y zonas (y se descartan las inválidas)");
  ok((await cli("/api/settings")).json?.zones === undefined, "el cliente no ve la tarifa si no está activada");
  ok((await drv("/api/admin/settings", "PUT", { base_eur: 0 })).status === 403, "el conductor no puede cambiar la tarifa");

  console.log("8. Copias y registro");
  const snap = await adm("/api/admin/backups/now");
  ok(snap.status === 200 && snap.json?.counts?.trips === 3 && snap.json?.counts?.payments === 2, "la copia de seguridad incluye los datos");
  const au = await adm("/api/admin/audit");
  ok(au.json?.items?.length >= 10 && !JSON.stringify(au.json).includes("cliente-uno-1"), "el registro de cambios anota acciones y no guarda contraseñas");

  console.log("8b. Pagos y saldos");
  const allp = await adm("/api/admin/payments");
  ok(allp.status === 200 && allp.json.items.length >= 2 && allp.json.items[0].client_name, "el admin ve todos los pagos con el nombre del cliente");
  ok((await cli("/api/admin/payments")).status === 403 && (await drv("/api/admin/payments")).status === 403, "clientes y conductores no ven la lista de pagos");
  const before2 = (await cli2("/api/client/summary")).json.pending_cents;
  const adj1 = await adm(`/api/admin/clients/${c2.json.id}/adjust`, "POST", { pending: 2, note: "Descuento" });
  ok(adj1.status === 200 && (await cli2("/api/client/summary")).json.pending_cents === 200, `ajustar saldo a la baja (de ${before2 / 100} € a 2 €)`);
  const adj2 = await adm(`/api/admin/clients/${c2.json.id}/adjust`, "POST", { pending: 9.5, note: "Olvido" });
  ok(adj2.json?.kind === "trip" && (await cli2("/api/client/summary")).json.pending_cents === 950, "ajustar saldo al alza (9,50 €)");
  ok((await adm(`/api/admin/trips/${adj2.json.id}?force=1`, "DELETE")).status === 200 && (await adm(`/api/admin/payments/${adj1.json.id}`, "DELETE")).status === 200 && (await cli2("/api/client/summary")).json.pending_cents === before2, "deshacer ambos ajustes deja el saldo como estaba");
  ok((await cli(`/api/admin/clients/${c2.json.id}/adjust`, "POST", { pending: 0 })).status === 403, "un cliente no puede ajustar saldos");

  console.log("9. Control total del administrador");
  // permisos: solo el admin
  for (const [m, pth] of [["PATCH", `/api/admin/payments/${pay.json.id}`], ["DELETE", `/api/admin/clients/${cid1}?confirm=BORRAR`], ["PUT", "/api/admin/config"], ["DELETE", `/api/admin/trips/${tid}/rating`]]) {
    ok((await cli(pth, m, {})).status === 403 && (await drv(pth, m, {})).status === 403, `solo el admin puede ${m} ${pth.split("?")[0].replace(/[0-9a-f-]{36}/g, ":id")}`);
  }
  // editar pago: importe y reparto
  const c3 = await adm("/api/admin/clients", "POST", { name: "Cliente Tres", email: "tres@prueba.es" });
  const cid3 = c3.json.id;
  await adm("/api/admin/trips", "POST", { client_id: cid3, trip_date: "2026-01-10", pickup: "A", dropoff: "B", amount: 10 });
  await adm("/api/admin/trips", "POST", { client_id: cid3, trip_date: "2026-01-11", pickup: "C", dropoff: "D", amount: 15 });
  const p3 = await adm("/api/admin/payments", "POST", { client_id: cid3, amount: 10, method: "Efectivo" });
  ok((await adm(`/api/admin/payments/${p3.json.id}`, "PATCH", { amount: 20, method: "Bizum", note: "corregido" })).status === 200, "el admin edita importe, método y nota de un pago");
  const det3 = await adm(`/api/admin/clients/${cid3}`);
  ok(det3.json.totals.pending_cents === 500 && det3.json.payments[0].method === "Bizum", "el pago editado se reparte de nuevo (debe 5 €)");
  ok((await adm(`/api/admin/payments/${p3.json.id}`, "PATCH", { amount: 999 })).status === 400 && (await adm(`/api/admin/clients/${cid3}`)).json.totals.pending_cents === 500, "un importe mayor que la deuda se rechaza y no rompe nada");
  // editar gasto
  const ex = (await adm("/api/admin/expenses")).json.items[0];
  ok((await adm(`/api/admin/expenses/${ex.id}`, "PATCH", { amount: 33, category: "Peajes", note: "editado" })).status === 200 && (await adm("/api/admin/expenses")).json.items.find((x) => x.id === ex.id).amount_cents === 3300, "el admin edita un gasto");
  // solicitudes: editar y borrar
  const rq2 = await cli("/api/client/requests", "POST", { req_date: today, pickup: "P1", dropoff: "D1" });
  ok((await adm(`/api/admin/requests/${rq2.json.id}`, "PATCH", { pickup: "P2", req_time: "12:30" })).status === 200 && (await adm("/api/admin/requests")).json.items.find((x) => x.id === rq2.json.id)?.pickup === "P2", "el admin edita una solicitud");
  ok((await adm(`/api/admin/requests/${rq2.json.id}`, "DELETE")).status === 200 && !(await adm("/api/admin/requests")).json.items.find((x) => x.id === rq2.json.id), "el admin borra una solicitud");
  // valoración
  ok((await adm(`/api/admin/trips/${tid}/rating`, "DELETE")).status === 200 && (await cli("/api/client/trips")).json.items.find((x) => x.id === tid)?.rating == null, "el admin quita una valoración");
  // borrar carrera con pagos (forzado)
  const t3 = det3.json.trips.find((x) => x.paid_cents > 0);
  ok((await adm(`/api/admin/trips/${t3.id}`, "DELETE")).status === 409, "borrar una carrera pagada pide confirmación");
  ok((await adm(`/api/admin/trips/${t3.id}?force=1`, "DELETE")).status === 200, "con confirmación se borra la carrera pagada");
  // configuración general
  const cf = await adm("/api/admin/config", "PUT", { pay_methods: ["Efectivo", "PayPal"], exp_categories: ["Gasolina", "Taller"], reminder_days: 10, allow_requests: false, drivers_accept: false });
  ok(cf.json?.pay_methods?.includes("PayPal") && cf.json.reminder_days === 10, "se guardan métodos de pago, categorías y días de recordatorio");
  ok((await cli("/api/client/requests", "POST", { req_date: today, pickup: "X", dropoff: "Y" })).status === 403, "con «pedir carreras» desactivado, el cliente no puede pedir");
  const rq3 = await cli2("/api/client/requests", "POST", { req_date: today, pickup: "X", dropoff: "Y" });
  ok(rq3.status === 403, "la desactivación vale para todos los clientes");
  await adm("/api/admin/config", "PUT", { pay_methods: ["Efectivo"], exp_categories: ["Gasolina"], reminder_days: 7, allow_requests: true, drivers_accept: false });
  const rq4 = await cli2("/api/client/requests", "POST", { req_date: today, pickup: "X", dropoff: "Y" });
  ok((await drv(`/api/drv/requests/${rq4.json.id}/accept`, "POST", { amount: 5 })).status === 403, "con «conductores aceptan» desactivado, el conductor no puede aceptar");
  await adm("/api/admin/config", "PUT", { pay_methods: ["Efectivo", "Bizum"], exp_categories: ["Combustible", "Otros"], reminder_days: 7, allow_requests: true, drivers_accept: true });
  // avisos
  const nts = (await cli("/api/notifications")).json.items;
  ok((await cli(`/api/notifications/${nts[0].id}`, "DELETE")).status === 200 && (await cli("/api/notifications")).json.items.length === nts.length - 1, "cada usuario borra un aviso suyo");
  ok((await cli("/api/notifications", "DELETE")).status === 200 && (await cli("/api/notifications")).json.items.length === 0, "y puede borrarlos todos");
  // eliminar conductor y cliente
  await drv("/api/drv/payments", "POST", { client_id: c2.json.id, amount: 1, method: "Efectivo" });
  ok((await adm(`/api/admin/drivers/${did}?confirm=BORRAR`, "DELETE")).status === 409, "no se elimina un conductor con caja sin liquidar");
  await adm(`/api/admin/drivers/${did}/settle`, "POST", {});
  ok((await adm(`/api/admin/drivers/${did}`, "DELETE")).status === 400, "eliminar exige escribir BORRAR");
  ok((await adm(`/api/admin/drivers/${did}?confirm=BORRAR`, "DELETE")).status === 200 && (await drv("/api/me")).status === 401, "el admin elimina al conductor y su sesión deja de valer");
  ok((await adm("/api/admin/trips?status=all")).json.items.some((x) => x.id === tid && !x.driver_id), "sus carreras se conservan sin conductor");
  ok((await adm(`/api/admin/clients/${cid3}?confirm=BORRAR`, "DELETE")).status === 200 && (await adm(`/api/admin/clients/${cid3}`)).status === 404, "el admin elimina un cliente con todos sus datos");

  console.log(`\nResultado: ${passes} correctas, ${fails} fallidas`);
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error("Error en las pruebas:", e); process.exit(1); });
