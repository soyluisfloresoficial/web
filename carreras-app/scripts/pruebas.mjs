// Pruebas automáticas de extremo a extremo contra un servidor de la app (por defecto, el local de verificar.mjs).
// Uso: node scripts/pruebas.mjs [URL]   — necesita una base de datos VACÍA y SETUP_TOKEN=prueba-local.
// Sale con código 1 si falla cualquier prueba.
const BASE = (process.argv[2] || "http://127.0.0.1:8790").replace(/\/$/, "");
let fails = 0, passes = 0;
const ok = (cond, name, extra = "") => { if (cond) { passes++; console.log("  ✔", name); } else { fails++; console.log("  ✘", name, extra); } };

function session() {
  const jar = {};
  const call = async (path, method = "GET", body) => {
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

  console.log(`\nResultado: ${passes} correctas, ${fails} fallidas`);
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error("Error en las pruebas:", e); process.exit(1); });
