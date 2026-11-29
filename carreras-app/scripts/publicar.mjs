// Publicación con controles. ÚNICA forma permitida de publicar (REGLAS.md).
// Pasos: árbol git limpio → verificación completa → marcador de la base de datos → migraciones → despliegue
//        → comprobación de salud en producción → si falla, vuelta atrás automática del código.
import { execSync } from "node:child_process";
import { readFileSync, appendFileSync, existsSync, writeFileSync } from "node:fs";
const URL_PROD = process.env.URL_PROD || "https://carreras.soyluisfloresoficial.workers.dev";
const sh = (cmd, opts = {}) => execSync(cmd, { stdio: ["ignore", "pipe", "pipe"], ...opts }).toString();
const run = (cmd) => execSync(cmd, { stdio: "inherit" });
const step = (t) => console.log(`\n▶ ${t}`);
// Petición HTTP con curl (respeta proxies del sistema); si no hay curl, usa fetch.
async function get(url) {
  try {
    const out = execSync(`curl -s -m 15 -w "\\n%{http_code}" "${url}"`, { stdio: ["ignore", "pipe", "ignore"] }).toString();
    const i = out.lastIndexOf("\n");
    return { status: Number(out.slice(i + 1)), body: out.slice(0, i) };
  } catch {
    try { const r = await fetch(url); return { status: r.status, body: await r.text() }; } catch { return { status: 0, body: "" }; }
  }
}
const fail = (m) => { console.error(`\n❌ PUBLICACIÓN DETENIDA: ${m}`); process.exit(1); };
try {
  step("1/7 Todo guardado en git (lo publicado debe coincidir con un commit)");
  const dirty = sh("git status --porcelain -- .").trim();
  if (dirty && !process.argv.includes("--permitir-cambios")) fail(`hay cambios sin guardar:\n${dirty}\nHaz commit antes de publicar.`);
  const commit = sh("git rev-parse --short HEAD").trim();
  console.log("  ✔ commit", commit);

  step("2/7 Verificación completa (tipos, migraciones y pruebas de extremo a extremo)");
  try { run("node scripts/verificar.mjs"); } catch { fail("la verificación falló. Producción no se ha tocado."); }
  const BUILD = /BUILD = "([^"]+)"/.exec(readFileSync("src/static.ts", "utf8"))[1];

  step("3/7 Marcador de la base de datos de producción (para restaurarla si hiciera falta)");
  const tt = sh("npx wrangler d1 time-travel info carreras");
  const bookmark = (/bookmark is '([^']+)'/.exec(tt) || [])[1] || "desconocido";
  console.log("  ✔ marcador", bookmark);

  step("4/7 Migraciones pendientes en producción");
  const pend = sh("npx wrangler d1 migrations list carreras --remote");
  if (/No migrations to apply/i.test(pend)) console.log("  ✔ ninguna pendiente");
  else { console.log(pend); run("npx wrangler d1 migrations apply carreras --remote"); }

  step("5/7 Despliegue");
  run("npx wrangler deploy");

  step("6/7 Comprobación de salud en producción");
  let health = null;
  for (let i = 1; i <= 8; i++) {
    await new Promise((r) => setTimeout(r, 6000));
    try { health = JSON.parse((await get(`${URL_PROD}/api/health?x=${Date.now()}`)).body); } catch { health = null; }
    console.log(`  intento ${i}: ${health ? `build ${health.build}, ok=${health.ok}` : "sin respuesta"}`);
    if (health?.ok && health.build === BUILD) break;
  }
  const home = (await get(URL_PROD + "/")).status;
  if (!(health?.ok && health.build === BUILD && home === 200)) {
    step("⚠ La versión nueva no responde bien: VUELTA ATRÁS del código");
    try { run('npx wrangler rollback --message "Vuelta atrás automática: falló la comprobación de salud" -y'); } catch { console.error("  No se pudo hacer la vuelta atrás automática. Hazla en el panel: Worker carreras → Implementaciones."); }
    fail(`la comprobación de salud falló. Si una migración dañó datos, restaura la base con:\n  npx wrangler d1 time-travel restore carreras --bookmark=${bookmark}`);
  }
  console.log(`  ✔ producción responde con la versión ${BUILD}`);

  step("7/7 Registro de la publicación");
  const line = `| ${new Date().toISOString().slice(0, 16).replace("T", " ")} | ${commit} | ${BUILD} | ${health.migrations} migraciones | marcador D1 \`${bookmark}\` |\n`;
  if (!existsSync("DESPLIEGUES.md")) writeFileSync("DESPLIEGUES.md", "# Historial de publicaciones\n\nLo escribe `npm run publicar`. Para restaurar la base de datos a antes de una publicación: `npx wrangler d1 time-travel restore carreras --bookmark=<marcador>`.\n\n| Fecha (UTC) | Commit | Versión | Base de datos | Marcador antes de publicar |\n|---|---|---|---|---|\n");
  appendFileSync("DESPLIEGUES.md", line);
  console.log(`\n✅ PUBLICADO ${BUILD} en ${URL_PROD}\n   Recuerda hacer commit de DESPLIEGUES.md.`);
} catch (e) { fail(e.message); }
