/**
 * Firma de los enlaces que van en los correos (26/12/2026): baja y
 * confirmación de la guía (suscripciones.ts) y cambio de cita (agenda.ts).
 *
 * Antes se firmaban con la clave de Resend o la de Google: al cambiar esa
 * clave, los enlaces ya enviados dejaban de valer, también los de baja. Con
 * el secreto FIRMA_ENLACES la firma no depende de ningún proveedor. Mientras
 * no exista se usa la clave de antes, y los enlaces viejos siguen valiendo.
 */
const codificar = new TextEncoder();

async function hmac(clave: string, texto: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", codificar.encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  let s = "";
  for (const b of new Uint8Array(await crypto.subtle.sign("HMAC", k, codificar.encode(texto)))) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 32);
}

/** `ambito` separa usos: una firma de la lista no vale para una cita. */
export function firmar(propia: string | undefined, anterior: string | undefined, ambito: string, texto: string): Promise<string> {
  const clave = propia || anterior;
  if (!clave) throw new Error("sin-clave-de-firma");
  return hmac(`${ambito}:${clave}`, texto);
}

/** Vale si la hizo la clave propia o la anterior. Compara sin delatar por el tiempo cuánto acertó. */
export async function firmaValida(
  propia: string | undefined,
  anterior: string | undefined,
  ambito: string,
  texto: string,
  firma: string,
): Promise<boolean> {
  let vale = false;
  for (const clave of [propia, anterior]) {
    if (!clave) continue;
    const buena = await hmac(`${ambito}:${clave}`, texto);
    if (firma.length !== buena.length) continue;
    let diferencia = 0;
    for (let i = 0; i < buena.length; i++) diferencia |= buena.charCodeAt(i) ^ firma.charCodeAt(i);
    if (diferencia === 0) vale = true;
  }
  return vale;
}
