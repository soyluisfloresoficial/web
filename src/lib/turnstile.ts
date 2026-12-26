/**
 * Verificación de Cloudflare Turnstile en los formularios (26/12/2026).
 * El servidor la comprueba en src/worker/defensas.ts.
 *
 * Sin PUBLIC_TURNSTILE_SITEKEY no carga nada y los formularios funcionan
 * igual. Con ella, el script de Cloudflare solo se pide cuando la persona
 * empieza a usar el formulario, así no frena la página. Casi siempre es
 * invisible; si Cloudflare duda, aparece una casilla encima del botón.
 */
interface Turnstile {
  render(caja: HTMLElement, opciones: Record<string, unknown>): string;
  remove(id: string): void;
}

const CLAVE = (import.meta.env.PUBLIC_TURNSTILE_SITEKEY ?? "") as string;
const API = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Tiempo para completar la casilla, si aparece. */
const ESPERA = 60_000;

let carga: Promise<Turnstile | null> | null = null;

export function prepararVerificacion(): Promise<Turnstile | null> {
  if (!CLAVE) return Promise.resolve(null);
  carga ??= new Promise((listo) => {
    const s = document.createElement("script");
    s.src = API;
    s.async = true;
    s.onload = () => listo((window as unknown as { turnstile?: Turnstile }).turnstile ?? null);
    s.onerror = () => {
      carga = null; // se reintenta en el siguiente envío
      s.remove();
      listo(null);
    };
    document.head.appendChild(s);
  });
  return carga;
}

/** Código de un solo uso para este envío, o "" si no se pudo obtener. */
export async function verificar(formulario: "cita" | "mensaje" | "guia", antesDe: HTMLElement): Promise<string> {
  const turnstile = await prepararVerificacion();
  if (!turnstile) return "";
  const caja = document.createElement("div");
  caja.style.marginBlock = "0.75rem";
  antesDe.before(caja);
  let id: string | undefined;
  try {
    return await new Promise<string>((listo) => {
      setTimeout(() => listo(""), ESPERA);
      id = turnstile.render(caja, {
        sitekey: CLAVE,
        action: formulario,
        appearance: "interaction-only",
        size: "flexible",
        theme: "dark",
        language: "es",
        callback: (codigo: string) => listo(codigo),
        "error-callback": () => {
          listo("");
          return true;
        },
      });
    });
  } catch {
    return "";
  } finally {
    if (id) turnstile.remove(id);
    caja.remove();
  }
}
