// Convierte una copia de seguridad (JSON) en un archivo SQL para restaurarla en D1.
// Uso:   node scripts/restaurar.mjs carreras-copia-AAAA-MM-DD.json > restaurar.sql
//        npx wrangler d1 execute carreras --remote --file restaurar.sql
// ATENCIÓN: borra los datos actuales de esas tablas y los sustituye por los de la copia.
import { readFileSync } from "node:fs";
const file = process.argv[2];
if (!file) { console.error("Indica el archivo de la copia: node scripts/restaurar.mjs copia.json > restaurar.sql"); process.exit(1); }
const snap = JSON.parse(readFileSync(file, "utf8"));
if (snap.app !== "carreras" || !snap.tables) { console.error("No parece una copia de la app de carreras"); process.exit(1); }
const ORDER = ["users", "avatars", "settings", "trips", "payments", "allocations", "trip_requests", "expenses", "saved_places", "notifications", "invites"];
const lit = (v) => v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const out = ["PRAGMA defer_foreign_keys = true;", "DELETE FROM sessions;", "DELETE FROM login_attempts;"];
for (const t of [...ORDER].reverse()) if (snap.tables[t]) out.push(`DELETE FROM ${t};`);
for (const t of ORDER) {
  for (const row of snap.tables[t] || []) {
    const cols = Object.keys(row);
    out.push(`INSERT INTO ${t} (${cols.join(",")}) VALUES (${cols.map((c) => lit(row[c])).join(",")});`);
  }
}
process.stdout.write(out.join("\n") + "\n");
console.error(`Copia del ${snap.created_at}: ${Object.entries(snap.counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
