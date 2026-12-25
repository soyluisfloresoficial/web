// Verificación completa ANTES de publicar: tipos, sintaxis, base de datos de prueba desde cero y pruebas de extremo a extremo.
// Uso: npm run verificar   (sale con código 1 si algo falla; no toca producción)
import { execSync, spawn } from "node:child_process";
import { rmSync, writeFileSync, existsSync, readFileSync } from "node:fs";
const PORT = 8790, STATE = ".wrangler/verificar";
const step = (t) => console.log(`\n▶ ${t}`);
const run = (cmd) => execSync(cmd, { stdio: "inherit" });
let dev;
const stop = () => { try { dev && process.kill(-dev.pid); } catch { /* ya parado */ } };
process.on("exit", stop);
try {
  step("1/5 Empaquetar archivos y comprobar tipos (TypeScript estricto)");
  run("node scripts/embed.mjs && npx tsc");
  step("2/5 Sintaxis del JavaScript del navegador");
  run("node --check public/app.js");
  step("3/5 Migraciones: solo pueden AÑADIR (nunca DROP, RENAME ni borrar columnas)");
  for (const f of execSync("ls migrations").toString().trim().split("\n")) {
    const sql = readFileSync("migrations/" + f, "utf8").replace(/--.*$/gm, "");
    if (/\b(DROP\s+(TABLE|COLUMN|INDEX)|RENAME\s+(TO|COLUMN)|DELETE\s+FROM\s+(users|trips|payments))\b/i.test(sql)) throw new Error(`La migración ${f} contiene una operación destructiva. Prohibido por REGLAS.md.`);
  }
  console.log("  ✔ todas las migraciones son aditivas");
  step("4/5 Base de datos de prueba desde cero con todas las migraciones");
  rmSync(STATE, { recursive: true, force: true });
  run(`npx wrangler d1 migrations apply carreras --local --persist-to ${STATE} > /dev/null`);
  console.log("  ✔ migraciones aplicadas en limpio");
  step("5/5 Servidor local y pruebas de extremo a extremo");
  const vars = ".dev.vars.verificar";
  writeFileSync(vars, "SETUP_TOKEN=prueba-local\n");
  dev = spawn("npx", ["wrangler", "dev", "--port", String(PORT), "--persist-to", STATE, "--env-file", vars, "--show-interactive-dev-session=false"], { detached: true, stdio: ["ignore", "pipe", "pipe"] });
  let up = false;
  for (let i = 0; i < 60 && !up; i++) { await new Promise((r) => setTimeout(r, 1000)); try { up = (await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok; } catch { /* arrancando */ } }
  if (!up) throw new Error("El servidor local no arrancó en 60 s");
  run(`node scripts/pruebas.mjs http://127.0.0.1:${PORT}`);
  stop(); rmSync(vars, { force: true });
  console.log("\n✅ VERIFICACIÓN COMPLETA: se puede publicar.");
} catch (e) {
  stop(); if (existsSync(".dev.vars.verificar")) rmSync(".dev.vars.verificar");
  console.error(`\n❌ VERIFICACIÓN FALLIDA: ${e.message}\nNo publiques hasta corregirlo.`);
  process.exit(1);
}
