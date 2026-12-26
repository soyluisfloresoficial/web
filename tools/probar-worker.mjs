// Pruebas del servidor de la web sin internet ni claves reales: topes,
// Turnstile, firmas de los enlaces, bajas y caché del chat (26/12/2026).
// Uso: node tools/probar-worker.mjs
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const salida = await mkdtemp(join(tmpdir(), "worker-"));
await build({
  configFile: false,
  logLevel: "error",
  ssr: { noExternal: true },
  build: { ssr: "src/worker/index.ts", outDir: salida, emptyOutDir: true, minify: false, rollupOptions: { output: { entryFileNames: "w.mjs" } } },
});
const worker = (await import(pathToFileURL(join(salida, "w.mjs")).href)).default;

const silencio = () => {};
const decir = console.log;
console.log = silencio;
console.error = silencio;

class KV {
  datos = new Map();
  ttl = new Map();
  async get(k, tipo) {
    const v = this.datos.get(k);
    return v === undefined ? null : tipo === "json" ? JSON.parse(v) : v;
  }
  async put(k, v, o = {}) {
    this.datos.set(k, v);
    this.ttl.set(k, o.expirationTtl);
  }
  async delete(k) {
    this.datos.delete(k);
  }
  async list({ prefix }) {
    return { keys: [...this.datos.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
  }
}

let correos, eventos, turnstile, ia, borrados;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url.url ?? url);
  const cuerpo = typeof init.body === "string" && init.body.startsWith("{") ? JSON.parse(init.body) : {};
  if (u.includes("siteverify")) return turnstile(cuerpo);
  if (u.includes("api.resend.com")) return correos.push(cuerpo), Response.json({ id: "1" });
  if (u.includes("oauth2.googleapis.com")) return Response.json({ access_token: "t", expires_in: 3600 });
  if (u.includes("/freeBusy")) return Response.json({ calendars: { primary: { busy: [] } } });
  if (u.includes("/events/") && init.method === "DELETE") return borrados++, new Response(null, { status: 204 });
  if (u.includes("/events/"))
    return Response.json({ id: "ev1", start: { dateTime: new Date(Date.now() + 9e7).toISOString() }, extendedProperties: { private: { origen: "web", correo: "a@b.es" } } });
  if (u.includes("/events")) return eventos.push(cuerpo), Response.json({ id: `ev${eventos.length}` });
  if (u.includes("ia.prueba")) return ia++, Response.json({ id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: "max_tokens", usage: { input_tokens: 1, output_tokens: 1 } });
  throw new Error(`Petición inesperada: ${u}`);
};

const entorno = (extra = {}) => {
  correos = [];
  eventos = [];
  ia = 0;
  borrados = 0;
  turnstile = () => Response.json({ success: false, "error-codes": ["invalid-input-response"] });
  return {
    ASSETS: { fetch: async () => new Response("conocimiento") },
    AGENDA_CONFIG: new KV(),
    SUSCRIPTORES: new KV(),
    RESEND_API_KEY: "resend-1",
    GOOGLE_CLIENT_ID: "id",
    GOOGLE_CLIENT_SECRET: "google-1",
    GOOGLE_REFRESH_TOKEN: "r",
    ANTHROPIC_API_KEY: "a",
    ANTHROPIC_BASE_URL: "https://ia.prueba",
    ...extra,
  };
};
const pedir = async (env, ruta, cuerpo, metodo = "POST") => {
  const pendientes = [];
  const r = await worker.fetch(
    new Request(`https://soyluisflores.es${ruta}`, {
      method: metodo,
      headers: { Origin: "https://soyluisflores.es", "Content-Type": "application/json" },
      ...(metodo === "POST" ? { body: JSON.stringify(cuerpo ?? {}) } : {}),
    }),
    env,
    { waitUntil: (p) => pendientes.push(p) },
  );
  await Promise.all(pendientes);
  return { estado: r.status, datos: await r.json().catch(() => null) };
};
const enlace = (texto) => {
  const u = new URL(texto.match(/https:\/\/soyluisflores\.es\/(?:correo|agenda)\/[^\s"<)]+/)[0]);
  return { e: u.searchParams.get("e"), f: u.searchParams.get("f") };
};
const guia = (correo, extra = {}) => ({ nombre: "Ana", correo, acepto: true, ...extra });
const mensaje = (correo, extra = {}) => ({ nombre: "Ana", correo, mensaje: "Quiero automatizar mis citas", acepto: true, ...extra });
const deUnCorreo = (tipo) => correos.filter((c) => c.tags[0].value === tipo);

let pruebas = 0;
const prueba = async (nombre, fn) => {
  await fn();
  pruebas++;
  decir("ok  ", nombre);
};

try {
  await prueba("mensaje: 3 al día por buzón, aunque cambie la etiqueta «+» o los puntos", async () => {
    const env = entorno();
    const estados = [];
    for (const c of ["ana.p@gmail.com", "anap+1@gmail.com", "a.n.a.p@gmail.com", "anap+2@gmail.com", "otra@ejemplo.com"])
      estados.push((await pedir(env, "/api/mensaje", mensaje(c))).estado);
    assert.deepEqual(estados, [200, 200, 200, 503, 200]);
    assert.equal(deUnCorreo("acuse-mensaje").length, 4);
    assert.ok(![...env.AGENDA_CONFIG.datos.keys()].some((k) => k.includes("@")), "el contador no guarda correos");
  });

  await prueba("guía: 3 correos al día a la misma persona como mucho", async () => {
    const env = entorno();
    for (let i = 0; i < 6; i++) await pedir(env, "/api/suscribir", guia("victima@ejemplo.com"));
    assert.equal(correos.length, 3);
  });

  await prueba("agenda: 2 citas por correo y 12 en total al día, con aviso al titular", async () => {
    const env = entorno();
    const { datos } = await pedir(env, "/api/agenda", null, "GET");
    const reservar = (i, correo) => pedir(env, "/api/agenda", { ...mensaje(correo), inicio: datos.huecos[i] });
    assert.deepEqual([(await reservar(0, "a@b.es")).estado, (await reservar(1, "a@b.es")).estado, (await reservar(2, "a@b.es")).estado], [200, 200, 503]);
    for (let i = 3; i < 20; i++) await reservar(i, `p${i}@b.es`);
    assert.equal(eventos.length, 12);
    assert.equal(deUnCorreo("aviso-tope-cita").length, 2); // 80 % y 100 %
  });

  await prueba("una reserva no válida o de otra web no gasta tope", async () => {
    const env = entorno();
    assert.equal((await pedir(env, "/api/agenda", mensaje("a@b.es"))).estado, 400);
    assert.equal(env.AGENDA_CONFIG.datos.size, 0);
  });

  await prueba("Turnstile: sin secreto no se pide; con él, solo pasa un código bueno", async () => {
    const env = entorno({ TURNSTILE_SECRET_KEY: "s" });
    assert.equal((await pedir(env, "/api/mensaje", mensaje("a@b.es"))).estado, 403);
    assert.equal((await pedir(env, "/api/mensaje", mensaje("a@b.es", { codigo: "malo" }))).estado, 403);
    turnstile = () => Response.json({ success: true, action: "guia", hostname: "soyluisflores.es" });
    assert.equal((await pedir(env, "/api/mensaje", mensaje("a@b.es", { codigo: "de-otro-formulario" }))).estado, 403);
    turnstile = () => Response.json({ success: true, action: "mensaje", hostname: "otra.com" });
    assert.equal((await pedir(env, "/api/mensaje", mensaje("a@b.es", { codigo: "de-otra-web" }))).estado, 403);
    assert.equal(correos.length, 0);
    turnstile = () => Response.json({ success: true, action: "mensaje", hostname: "soyluisflores.es" });
    assert.equal((await pedir(env, "/api/mensaje", mensaje("a@b.es", { codigo: "bueno" }))).estado, 200);
  });

  await prueba("Turnstile caído o con la clave mal copiada: no se pierde el contacto", async () => {
    const env = entorno({ TURNSTILE_SECRET_KEY: "s" });
    turnstile = () => {
      throw new Error("red");
    };
    assert.equal((await pedir(env, "/api/mensaje", mensaje("a@b.es", { codigo: "x" }))).estado, 200);
    turnstile = () => Response.json({ success: false, "error-codes": ["invalid-input-secret"] });
    assert.equal((await pedir(env, "/api/mensaje", mensaje("c@b.es", { codigo: "x" }))).estado, 200);
  });

  await prueba("guía: alta, confirmación y baja", async () => {
    const env = entorno();
    await pedir(env, "/api/suscribir", guia("ana@ejemplo.com"));
    assert.equal(env.SUSCRIPTORES.ttl.get("p:ana@ejemplo.com"), 7 * 86400);
    assert.equal((await pedir(env, "/api/suscribir/confirmar", enlace(correos[0].text))).estado, 200);
    assert.deepEqual([...env.SUSCRIPTORES.datos.keys()], ["s:ana@ejemplo.com"]);
    assert.equal((await pedir(env, "/api/suscribir/confirmar", enlace(correos[0].text))).datos.ya, true);
    const { e, f } = enlace(correos[1].text.slice(correos[1].text.lastIndexOf("https://soyluisflores.es/correo/baja")));
    assert.equal((await pedir(env, `/api/correo/baja?e=${encodeURIComponent(e)}&f=${f}`)).estado, 200);
    assert.equal((await env.SUSCRIPTORES.get("s:ana@ejemplo.com", "json")).estado, "baja");
  });

  await prueba("una baja se conserva si alguien vuelve a pedir la guía y no confirma", async () => {
    const env = entorno();
    await env.SUSCRIPTORES.put("s:ana@ejemplo.com", JSON.stringify({ correo: "ana@ejemplo.com", estado: "baja", paso: 1, baja: 1 }));
    await pedir(env, "/api/suscribir", guia("ana@ejemplo.com"));
    assert.equal((await env.SUSCRIPTORES.get("s:ana@ejemplo.com", "json")).estado, "baja");
    assert.equal(env.SUSCRIPTORES.ttl.get("s:ana@ejemplo.com"), undefined);
    // Y si confirma, vuelve a entrar.
    await pedir(env, "/api/suscribir/confirmar", enlace(correos[0].text));
    assert.equal((await env.SUSCRIPTORES.get("s:ana@ejemplo.com", "json")).estado, "activo");
  });

  await prueba("un alta sin confirmar anterior al cambio (clave «s:») aún se puede confirmar", async () => {
    const env = entorno();
    await pedir(env, "/api/suscribir", guia("vieja@ejemplo.com"));
    env.SUSCRIPTORES.datos.set("s:vieja@ejemplo.com", env.SUSCRIPTORES.datos.get("p:vieja@ejemplo.com"));
    env.SUSCRIPTORES.datos.delete("p:vieja@ejemplo.com");
    assert.equal((await pedir(env, "/api/suscribir/confirmar", enlace(correos[0].text))).estado, 200);
  });

  await prueba("firmas: los enlaces de antes valen al poner FIRMA_ENLACES, y los nuevos resisten un cambio de claves", async () => {
    const env = entorno();
    const { datos } = await pedir(env, "/api/agenda", null, "GET");
    await pedir(env, "/api/agenda", { ...mensaje("a@b.es"), inicio: datos.huecos[0] });
    const viejo = enlace(deUnCorreo("confirmacion")[0].text);
    env.FIRMA_ENLACES = "propia";
    const ver = ({ e, f }) => pedir(env, `/api/agenda/cita?e=${e}&f=${f}`, null, "GET").then((r) => r.estado);
    assert.equal(await ver(viejo), 200);
    await pedir(env, "/api/agenda", { ...mensaje("c@b.es"), inicio: datos.huecos[4] });
    const nuevo = enlace(deUnCorreo("confirmacion")[1].text);
    env.GOOGLE_CLIENT_SECRET = "google-2";
    assert.equal(await ver(nuevo), 200);
    assert.equal(await ver(viejo), 403);
    assert.equal(await ver({ e: nuevo.e, f: "x".repeat(32) }), 403);
    assert.equal(await ver({ e: "otro", f: nuevo.f }), 403);
  });

  await prueba("abrir el chat muchas veces seguidas llama a la IA una sola vez", async () => {
    const env = entorno();
    for (let i = 0; i < 5; i++) assert.equal((await pedir(env, "/api/chat", { calentar: true })).estado, 200);
    assert.equal(ia, 1);
  });

  decir(`\n${pruebas} pruebas superadas`);
} finally {
  await rm(salida, { recursive: true, force: true });
}
