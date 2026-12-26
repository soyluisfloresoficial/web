/**
 * Defensas de los formularios contra abuso (26/12/2026): agenda, mensaje de
 * /contacto y guía gratis. Se suman a lo que ya había (solo desde la propia
 * web, límite por IP y campo trampa).
 *
 * 1. Turnstile, la verificación de Cloudflare contra programas. Solo actúa si
 *    existe el secreto TURNSTILE_SECRET_KEY. Antes hay que poner la clave
 *    pública PUBLIC_TURNSTILE_SITEKEY en las variables de compilación, o la
 *    web no mandaría la verificación. Pasos en AGENDA.md.
 * 2. Topes al día, por correo y en toda la web: nadie puede llenar la agenda
 *    ni usar los formularios para mandar correos en masa a otra persona.
 *
 * El contador es aproximado (el KV tarda unos segundos en verse igual en todo
 * el mundo). Del correo solo se guarda una huella, dos días como mucho.
 */
import type { EnvAgenda } from "./agenda";
import { firmar } from "./firmas";
import { avisarTope } from "./topes";

export type Formulario = "cita" | "mensaje" | "guia";

/** Topes al día: por correo y en toda la web. */
export const TOPES: Record<Formulario, { correo: number; total: number }> = {
  cita: { correo: 2, total: 12 },
  mensaje: { correo: 3, total: 40 },
  guia: { correo: 3, total: 150 },
};

const VERIFICAR = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const DOMINIOS = new Set(["soyluisflores.es", "www.soyluisflores.es"]);

/**
 * ¿Lo manda una persona? Si Turnstile no está activado, o es su servicio el
 * que falla, deja pasar: los topes siguen protegiendo y no se pierde a nadie.
 */
export async function esPersona(env: EnvAgenda, request: Request, codigo: unknown, formulario: Formulario): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) return true;
  if (typeof codigo !== "string" || !codigo || codigo.length > 2048) return false;
  try {
    const r = await fetch(VERIFICAR, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: env.TURNSTILE_SECRET_KEY,
        response: codigo,
        remoteip: request.headers.get("CF-Connecting-IP") ?? undefined,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const d = (await r.json()) as { success?: boolean; action?: string; hostname?: string; "error-codes"?: string[] };
    if (d.success) return d.action === formulario && DOMINIOS.has(d.hostname ?? "");
    const errores = d["error-codes"] ?? [];
    console.error(JSON.stringify({ turnstile: "rechazado", errores }));
    // Clave mal copiada o fallo de Cloudflare: no es culpa de quien escribe.
    return errores.some((e) => e === "invalid-input-secret" || e === "missing-input-secret" || e === "internal-error");
  } catch {
    console.error(JSON.stringify({ turnstile: "sin-respuesta" }));
    return true;
  }
}

/** Un mismo buzón cuenta una vez: sin «+etiqueta» y, en Gmail, sin puntos. */
export function buzon(correo: string): string {
  const [usuario = "", dominio = ""] = correo.toLowerCase().split("@");
  const base = usuario.split("+")[0];
  const gmail = dominio === "gmail.com" || dominio === "googlemail.com";
  return gmail ? `${base.replace(/\./g, "")}@gmail.com` : `${base}@${dominio}`;
}

/** ¿Cabe este envío en los topes del día? Si cabe, lo suma. Sin KV no limita. */
export async function dentroDeTopes(
  env: EnvAgenda,
  ctx: { waitUntil(p: Promise<unknown>): void },
  formulario: Formulario,
  correo: string,
): Promise<boolean> {
  const kv = env.AGENDA_CONFIG;
  if (!kv) return true;
  const tope = TOPES[formulario];
  const dia = new Date().toISOString().slice(0, 10);
  const huella = await firmar(env.FIRMA_ENLACES, env.RESEND_API_KEY || env.GOOGLE_CLIENT_SECRET || "web", "tope", buzon(correo));
  const claveTotal = `tope:${formulario}:${dia}`;
  const claveCorreo = `${claveTotal}:${huella}`;
  try {
    const [total, propios] = (await Promise.all([kv.get(claveTotal, "json"), kv.get(claveCorreo, "json")])).map((v) => Number(v) || 0);
    if (total >= tope.total || propios >= tope.correo) {
      console.log(JSON.stringify({ tope: formulario, nivel: total >= tope.total ? "web" : "correo" }));
      return false;
    }
    const opciones = { expirationTtl: 2 * 86_400 };
    await Promise.all([kv.put(claveTotal, String(total + 1), opciones), kv.put(claveCorreo, String(propios + 1), opciones)]);
    ctx.waitUntil(avisarTope(env, formulario, total + 1, tope.total));
  } catch {
    // Si falla el contador, no se pierde el contacto.
    console.error(JSON.stringify({ tope: "fallo-contador", formulario }));
  }
  return true;
}
