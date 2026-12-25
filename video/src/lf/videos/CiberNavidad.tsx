/**
 * Reel «Ciberataques antes de Navidad» (20/12/2026).
 * Hechos según Estrella Digital (20/12), Diario de Avisos (19/12) y El Independiente (19/12):
 * Redsys (hecho público el 14/12; ~500.000 tarjetas según estimación de la OCU), Agencia Tributaria
 * (consultas masivas del 4 al 9/12, comunicado el 17/12), Renfe (avisos desde el 18/12) y GLS (18/12).
 * Avatar y voz de Luis en HeyGen (pausas comprimidas y voz al 106 %). El avatar sale en el gancho,
 * en «tres cosas que puedes hacer hoy» y en el cierre; el resto es explicación a pantalla completa
 * con imágenes generadas con IA (sin marcas ni personas reales) e interfaces genéricas.
 */
import { AbsoluteFill, Audio, Freeze, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { COLOR, CURVA, DEGRADADO, FUENTE, cargarFuentes } from "../marca";
import { prog } from "../util";
import subtitulos from "./subtitulos/ciber-navidad-v2.json";

export type Palabra = { text: string; startMs: number; endMs: number };
const PAL = subtitulos as Palabra[];
export const FPS = 30;
const f = (ms: number) => Math.round((ms / 1000) * FPS);
const AVATAR = "medios/ciber-avatar-v2.mp4";
const FIN_AVATAR = f(55900);
export const DURACION_CIBER = f(PAL[PAL.length - 1].endMs + 1300);
const CORAL = COLOR.peligro;
const MENTA = COLOR.cta;

export const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
/** Fotograma en que empieza la primera palabra que empieza por `txt` a partir de `desdeMs`. */
const en = (txt: string, desdeMs = 0) => {
  const w = PAL.find((p) => p.startMs >= desdeMs && norm(p.text).startsWith(norm(txt)));
  if (!w) throw new Error(`Falta la palabra «${txt}» desde ${desdeMs} ms`);
  return f(w.startMs);
};

/** Inicio (ms) de cada escena, por la posición de su primera palabra en el guion: al cambiar de voz se recalcula solo. */
const INICIO = {gancho: 0, ola: 13, redsys: 28, renfe: 44, gls: 53, hacienda: 61, peligro: 71, tres: 92, uno: 98, dos: 113, tresb: 129, ayuda: 148, cta: 162} as const;
const T = Object.fromEntries(Object.entries(INICIO).map(([id, i]) => [id, i === 0 ? 0 : PAL[i].startMs])) as Record<keyof typeof INICIO, number>;

/** Escenas: inicio de la frase (ms) y 2 fotogramas antes para que la imagen cambie con la voz. */
const ESCENAS = [
  { id: "gancho", ms: T.gancho, avatar: true, capitulo: "" },
  { id: "ola", ms: T.ola, avatar: false, capitulo: "01 · LA OLA DE DICIEMBRE" },
  { id: "redsys", ms: T.redsys, avatar: false, capitulo: "02 · PAGOS CON TARJETA" },
  { id: "renfe", ms: T.renfe, avatar: false, capitulo: "03 · CUENTAS DE VIAJEROS" },
  { id: "gls", ms: T.gls, avatar: false, capitulo: "04 · ENVÍOS" },
  { id: "hacienda", ms: T.hacienda, avatar: false, capitulo: "05 · AGENCIA TRIBUTARIA" },
  { id: "peligro", ms: T.peligro, avatar: false, capitulo: "06 · EL RIESGO REAL" },
  { id: "tres", ms: T.tres, avatar: true, capitulo: "" },
  { id: "uno", ms: T.uno, avatar: false, capitulo: "PASO 1 · CONTRASEÑAS" },
  { id: "dos", ms: T.dos, avatar: false, capitulo: "PASO 2 · TU TARJETA" },
  { id: "tresb", ms: T.tresb, avatar: false, capitulo: "PASO 3 · NINGÚN ENLACE" },
  { id: "ayuda", ms: T.ayuda, avatar: false, capitulo: "SI TIENES DUDAS" },
  { id: "cta", ms: T.cta, avatar: true, capitulo: "" },
].map((e, i, a) => ({ ...e, desde: Math.max(0, f(e.ms) - 2), hasta: i + 1 < a.length ? f(a[i + 1].ms) - 2 : DURACION_CIBER }));

/* ---------------- piezas comunes ---------------- */

export function Foto({ src, blur = 0, oscuro = 0.45, zoom = [1.04, 1.12] }: { src: string; blur?: number; oscuro?: number; zoom?: [number, number] }) {
  const fr = useCurrentFrame();
  const z = interpolate(fr, [0, 150], zoom, { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: COLOR.base }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z})`, filter: `blur(${blur}px) saturate(1.05) contrast(1.05)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgb(3 7 14 / ${oscuro * 0.6}) 0%, rgb(3 7 14 / ${oscuro}) 40%, rgb(3 7 14 / 0.88) 72%, rgb(3 7 14 / 0.96) 100%)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, transparent 50%, rgb(0 0 0 / 0.55) 100%)" }} />
    </AbsoluteFill>
  );
}

export function Panel({ titulo, top = 560, alto, children }: { titulo: string; top?: number; alto?: number; children: React.ReactNode }) {
  const fr = useCurrentFrame();
  const e = prog(fr, -6, 10, CURVA.impacto);
  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 64,
        top,
        height: alto,
        borderRadius: 30,
        background: "rgb(11 18 32 / 0.86)",
        border: "1px solid rgb(255 255 255 / 0.10)",
        boxShadow: "0 40px 80px rgb(0 0 0 / 0.55)",
        backdropFilter: "blur(14px)",
        overflow: "hidden",
        opacity: e,
        transform: `translateX(${(1 - e) * 60}px)`,
      }}
    >
      <div style={{ height: 56, display: "flex", alignItems: "center", gap: 10, padding: "0 22px", borderBottom: "1px solid rgb(255 255 255 / 0.08)" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
          <span key={c} style={{ width: 13, height: 13, borderRadius: 99, background: c, opacity: 0.85 }} />
        ))}
        <span style={{ marginLeft: 14, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 21, color: COLOR.suave }}>{titulo}</span>
      </div>
      <div style={{ padding: "22px 26px" }}>{children}</div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, background: DEGRADADO }} />
    </div>
  );
}

export function Fila({ desde, icono, texto, valor, color = COLOR.tinta, tag }: { desde: number; icono: string; texto: string; valor?: string; color?: string; tag?: { t: string; c: string } }) {
  const fr = useCurrentFrame();
  const e = prog(fr, desde, 10, CURVA.impacto);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "18px 20px", marginBottom: 14, borderRadius: 18, background: "#111927", borderTop: `3px solid ${color}`, opacity: e, transform: `translateY(${(1 - e) * 24}px)` }}>
      <span style={{ width: 54, height: 54, borderRadius: 14, display: "grid", placeItems: "center", background: `${color}22`, color, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 28 }}>{icono}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 34, color: COLOR.tinta }}>{texto}</div>
        {valor && <div style={{ fontFamily: FUENTE.texto, fontWeight: 500, fontSize: 24, color: COLOR.suave, marginTop: 2 }}>{valor}</div>}
      </div>
      {tag && <span style={{ padding: "6px 14px", borderRadius: 10, background: `${tag.c}26`, border: `1.5px solid ${tag.c}`, color: tag.c, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 19, letterSpacing: "0.08em" }}>{tag.t}</span>}
    </div>
  );
}

export function Sello({ desde, texto, color = CORAL, top, rot = -6 }: { desde: number; texto: string; color?: string; top: number; rot?: number }) {
  const fr = useCurrentFrame();
  const e = prog(fr, desde, 8, CURVA.impacto);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", opacity: e, transform: `scale(${1.5 - 0.5 * e}) rotate(${rot}deg)` }}>
      <span style={{ padding: "12px 30px", borderRadius: 16, border: `5px solid ${color}`, color, background: "rgb(7 9 13 / 0.85)", fontFamily: FUENTE.display, fontWeight: 800, fontSize: 52, letterSpacing: "0.05em", boxShadow: `0 0 40px ${color}55` }}>{texto}</span>
    </div>
  );
}

/* ---------------- escenas ---------------- */

function Gancho({ portada = false }: { portada?: boolean }) {
  const fr = useCurrentFrame();
  // Completo desde el fotograma 0: es la miniatura antes de reproducir.
  const a = 1;
  const nav = en("navidad");
  const b = portada ? 1 : prog(fr, nav, 8, CURVA.impacto);
  const glitch = fr < 10 ? Math.sin(fr * 3) * 8 : 0;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1020, textAlign: "center", transform: `translateX(${glitch}px) scale(${0.85 + 0.15 * a})`, opacity: a }}>
        <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 104, lineHeight: 0.95, color: "#fff", textShadow: "0 8px 40px rgb(0 0 0 / 0.8)", letterSpacing: "-0.02em" }}>TUS DATOS,</div>
        <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 104, lineHeight: 0.95, color: CORAL, textShadow: `0 0 40px ${CORAL}88, 0 8px 40px rgb(0 0 0 / 0.8)`, letterSpacing: "-0.02em" }}>EXPUESTOS</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1265, display: "flex", justifyContent: "center", opacity: b, transform: `scale(${1.3 - 0.3 * b}) rotate(-3deg)` }}>
        <span style={{ padding: "10px 26px", borderRadius: 14, background: MENTA, color: COLOR.base, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 40, letterSpacing: "0.04em" }}>ANTES DE NAVIDAD</span>
      </div>
    </AbsoluteFill>
  );
}

function Ola({ desde }: { desde: number }) {
  const rel = (ms: number) => ms - desde;
  const items = [
    { n: "Redsys", fecha: "Hecho público el 14/12", w: en("redsys", T.ola) },
    { n: "Agencia Tributaria", fecha: "Comunicado el 17/12", w: en("agencia", T.ola) },
    { n: "Renfe", fecha: "Avisos desde el 18/12", w: en("renfe", T.ola) },
    { n: "GLS", fecha: "Comunicado el 18/12", w: en("gls", T.ola) },
  ];
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-servidores.png" oscuro={0.35} />
      <Panel titulo="Incidentes comunicados · diciembre 2026" top={470}>
        {items.map((it, i) => (
          <Fila key={i} desde={i === 0 ? -6 : rel(it.w)} icono="!" texto={it.n} valor={it.fecha} color={CORAL} tag={{ t: "INCIDENTE", c: CORAL }} />
        ))}
      </Panel>
    </AbsoluteFill>
  );
}

function Contador({ desde, hasta = 500000 }: { desde: number; hasta?: number }) {
  const fr = useCurrentFrame();
  const v = interpolate(fr, [desde, desde + 26], [0, hasta], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: CURVA.marca });
  const e = prog(fr, desde, 8, CURVA.impacto);
  return (
    <div style={{ opacity: e, textAlign: "center", marginTop: 10 }}>
      <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 120, color: CORAL, lineHeight: 1, textShadow: `0 0 40px ${CORAL}66` }}>≈{Math.round(v).toLocaleString("es-ES")}</div>
      <div style={{ fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 26, color: COLOR.suave, marginTop: 8 }}>tarjetas · estimación de la OCU</div>
    </div>
  );
}

function Redsys({ desde }: { desde: number }) {
  const r = (fr: number) => fr - desde;
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-compra.png" />
      <Panel titulo="Redsys · datos de tarjetas en compras online" top={500}>
        <Fila desde={-6} icono="#" texto="Número de tarjeta" valor="•••• •••• •••• ••••" color={COLOR.cian} />
        <Fila desde={r(en("tarjetas", T.redsys))} icono="⏱" texto="Caducidad" valor="•• / ••" color={COLOR.cian} />
        <Fila desde={r(en("tarjetas", T.redsys)) + 8} icono="✱" texto="Código de seguridad" valor="•••" color={COLOR.cian} />
        <Contador desde={r(en("ocu", T.redsys))} />
      </Panel>
    </AbsoluteFill>
  );
}

function Renfe({ desde }: { desde: number }) {
  const r = (fr: number) => fr - desde;
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-tren.png" />
      <Panel titulo="Renfe · datos de clientes expuestos" top={560}>
        <Fila desde={-6} icono="@" texto="Correo electrónico" valor="l•••••@••••.com" color={COLOR.violeta} />
        <Fila desde={r(en("telefonos", T.renfe))} icono="☎" texto="Teléfono" valor="6•• ••• •••" color={COLOR.violeta} />
        <Fila desde={r(en("contrasenas", T.renfe))} icono="▣" texto="Contraseña" valor="cifrada · ••••••••••" color={COLOR.violeta} tag={{ t: "CÁMBIALA", c: MENTA }} />
      </Panel>
    </AbsoluteFill>
  );
}

function Gls({ desde }: { desde: number }) {
  const r = (fr: number) => fr - desde;
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-paquete.png" />
      <Panel titulo="GLS · datos de destinatarios" top={560}>
        <Fila desde={-6} icono="A" texto="Nombre" valor="L•••• M••••" color={COLOR.cian} />
        <Fila desde={r(en("direcciones", T.gls))} icono="⌂" texto="Dirección" valor="C/ •••••••, ••" color={COLOR.cian} />
        <Fila desde={r(en("telefonos", T.gls))} icono="☎" texto="Teléfono" valor="6•• ••• •••" color={COLOR.cian} />
      </Panel>
    </AbsoluteFill>
  );
}

function Hacienda() {
  const fr = useCurrentFrame();
  const inicio = -8;
  const filas = 14;
  const desplaz = interpolate(fr, [inicio, inicio + 60], [0, -62 * 8], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-servidores.png" blur={6} oscuro={0.55} />
      <Panel titulo="Agencia Tributaria · consultas masivas (4 al 9/12)" top={520} alto={640}>
        <div style={{ height: 470, overflow: "hidden", position: "relative", maskImage: "linear-gradient(180deg, transparent 0%, #000 12%, #000 86%, transparent 100%)", WebkitMaskImage: "linear-gradient(180deg, transparent 0%, #000 12%, #000 86%, transparent 100%)" }}>
          <div style={{ transform: `translateY(${desplaz}px)` }}>
            {Array.from({ length: filas }, (_, i) => {
              const e = prog(fr, inicio + i * 2, 6, CURVA.impacto);
              return (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "14px 18px", marginBottom: 8, borderRadius: 12, background: "#111927", opacity: e, fontFamily: FUENTE.texto, fontSize: 26, color: COLOR.tinta }}>
                  <span style={{ color: COLOR.suave }}>NIF ••••••{(17 + i * 7) % 10}{"ABCDEFGHJK"[i % 10]}</span>
                  <span style={{ color: CORAL, fontWeight: 600 }}>→ Nombre y apellidos</span>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ marginTop: 8, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 22, color: COLOR.suave }}>Sin declaraciones, cuentas ni contraseñas, según la Agencia</div>
      </Panel>
    </AbsoluteFill>
  );
}

export function Burbuja({ desde, texto, enlace, top }: { desde: number; texto: string; enlace: string; top: number }) {
  const fr = useCurrentFrame();
  const e = prog(fr, desde, 10, CURVA.impacto);
  return (
    <div style={{ position: "absolute", left: 120, right: 120, top, opacity: e, transform: `translateY(${(1 - e) * 30}px) scale(${0.94 + 0.06 * e})` }}>
      <div style={{ padding: "22px 26px", borderRadius: "28px 28px 28px 8px", background: "#1C2433", border: "1px solid rgb(255 255 255 / 0.1)", fontFamily: FUENTE.texto, fontSize: 30, lineHeight: 1.35, color: COLOR.tinta, boxShadow: "0 20px 40px rgb(0 0 0 / 0.5)" }}>
        {texto} <span style={{ color: COLOR.cian, textDecoration: "underline", whiteSpace: "nowrap" }}>{enlace}</span>
      </div>
    </div>
  );
}

function Peligro({ desde }: { desde: number }) {
  const r = (x: number) => x - desde;
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-movil.png" oscuro={0.5} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 22, letterSpacing: "0.16em", color: COLOR.suave }}>MENSAJES · EJEMPLO FICTICIO</div>
      <Burbuja desde={-6} top={440} texto="Hola, Laura. Tu paquete no pudo entregarse. Paga 1,99 € para reprogramar:" enlace="entrega-envio.info" />
      <Burbuja desde={r(en("banco", T.peligro))} top={720} texto="Banco: detectamos un acceso inusual a tu tarjeta. Verifícala aquí:" enlace="seguridad-tarjeta.net" />
      <Sello desde={r(en("banco", T.peligro)) + 9} texto="PARECE REAL. ES FALSO" top={1010} />
    </AbsoluteFill>
  );
}

export function Tres() {
  const fr = useCurrentFrame();
  const e = prog(fr, -4, 8, CURVA.impacto);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1050, textAlign: "center", opacity: e, transform: `scale(${1.3 - 0.3 * e})` }}>
      <span style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 96, color: "#fff", textShadow: "0 8px 40px rgb(0 0 0 / 0.8)" }}>
        3 COSAS <span style={{ color: MENTA }}>HOY</span>
      </span>
    </div>
  );
}

function Uno({ desde }: { desde: number }) {
  const fr = useCurrentFrame();
  const r = (x: number) => x - desde;
  const tipeo = r(en("contrasena", T.uno));
  const n = Math.floor(interpolate(fr, [tipeo, tipeo + 30], [0, 14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const fuerza = interpolate(fr, [tipeo, tipeo + 30], [0.1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ok = prog(fr, r(en("cualquier", T.uno)), 8, CURVA.impacto);
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-tren.png" blur={8} oscuro={0.6} />
      <Panel titulo="Cambiar contraseña" top={520}>
        <div style={{ fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 24, color: COLOR.suave, marginBottom: 10 }}>Nueva contraseña</div>
        <div style={{ padding: "20px 22px", borderRadius: 16, background: "#111927", border: `2px solid ${COLOR.cian}`, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 40, color: COLOR.tinta, letterSpacing: "0.2em", minHeight: 52 }}>
          {"•".repeat(n)}
          {n < 14 && <span style={{ color: COLOR.cian }}>|</span>}
        </div>
        <div style={{ marginTop: 16, height: 12, borderRadius: 8, background: "#1C2433", overflow: "hidden" }}>
          <div style={{ width: `${fuerza * 100}%`, height: "100%", background: fuerza > 0.8 ? MENTA : fuerza > 0.4 ? "#FEBC2E" : CORAL }} />
        </div>
        <div style={{ marginTop: 22, opacity: ok, transform: `translateY(${(1 - ok) * 16}px)` }}>
          <Fila desde={0} icono="✓" texto="Distinta en cada sitio" valor="Si la repetías, cámbiala también allí" color={MENTA} />
        </div>
      </Panel>
    </AbsoluteFill>
  );
}

function Dos({ desde }: { desde: number }) {
  const fr = useCurrentFrame();
  const r = (x: number) => x - desde;
  const raro = r(en("raro", T.dos));
  const banco = r(en("banco", T.dos));
  const pulso = fr > banco ? 1 + 0.04 * Math.sin((fr - banco) / 3) : 1;
  const b = prog(fr, banco, 8, CURVA.impacto);
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-compra.png" blur={8} oscuro={0.6} />
      <Panel titulo="Movimientos de tu tarjeta · ejemplo" top={500}>
        <Fila desde={-6} icono="−" texto="Supermercado" valor="−42,15 €" color={COLOR.cian} />
        <Fila desde={r(en("movimientos", T.dos))} icono="−" texto="Gasolinera" valor="−58,00 €" color={COLOR.cian} />
        <Fila desde={raro} icono="?" texto="Cargo que no reconoces" valor="−49,90 €" color={CORAL} tag={{ t: "RARO", c: CORAL }} />
        <div style={{ marginTop: 10, display: "flex", justifyContent: "center", opacity: b, transform: `scale(${pulso})` }}>
          <span style={{ padding: "18px 40px", borderRadius: 999, background: MENTA, color: COLOR.base, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 36 }}>Llamar a mi banco</span>
        </div>
      </Panel>
    </AbsoluteFill>
  );
}

function TresB({ desde }: { desde: number }) {
  const fr = useCurrentFrame();
  const r = (x: number) => x - desde;
  const tacha = prog(fr, r(en("abras", T.tresb)), 8, CURVA.impacto);
  const entra = r(en("entra", T.tresb));
  const web = "Escribe tú la dirección oficial";
  const n = Math.floor(interpolate(fr, [entra, entra + 20], [0, web.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const nav = prog(fr, entra, 10, CURVA.impacto);
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-movil.png" blur={8} oscuro={0.6} />
      <Burbuja desde={-6} top={470} texto="Tu envío está retenido. Confirma la entrega:" enlace="paquete-entrega.co" />
      <div style={{ position: "absolute", left: 140, right: 140, top: 640, height: 10, borderRadius: 8, background: CORAL, transform: `scaleX(${tacha}) rotate(-4deg)`, transformOrigin: "left center", boxShadow: `0 0 30px ${CORAL}` }} />
      <Sello desde={r(en("abras", T.tresb))} texto="NO HAGAS CLIC" top={720} rot={-4} />
      <div style={{ position: "absolute", left: 90, right: 90, top: 920, opacity: nav, transform: `translateY(${(1 - nav) * 30}px)` }}>
        <div style={{ borderRadius: 24, background: "rgb(11 18 32 / 0.92)", border: "1px solid rgb(255 255 255 / 0.12)", padding: 22, boxShadow: "0 30px 60px rgb(0 0 0 / 0.5)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 20px", borderRadius: 14, background: "#111927", border: `2px solid ${MENTA}` }}>
            <span style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 30, color: MENTA }}>▣</span>
            <span style={{ fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 30, color: COLOR.tinta }}>
              {web.slice(0, n)}
              {n < web.length && <span style={{ color: MENTA }}>|</span>}
            </span>
          </div>
          <div style={{ marginTop: 12, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 24, color: COLOR.suave }}>App o web oficial, nunca el enlace del mensaje</div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function Ayuda() {
  const fr = useCurrentFrame();
  const e = prog(fr, -4, 8, CURVA.impacto);
  const brillo = 0.5 + 0.5 * Math.sin(fr / 6);
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-servidores.png" blur={10} oscuro={0.7} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 520, textAlign: "center", opacity: e, transform: `scale(${0.8 + 0.2 * e})` }}>
        <div style={{ fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 28, letterSpacing: "0.18em", color: COLOR.suave }}>LLAMA GRATIS AL</div>
        <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 300, lineHeight: 1, color: "#fff", textShadow: `0 0 ${40 + 30 * brillo}px ${COLOR.cian}` }}>017</div>
        <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 40, color: COLOR.tinta, marginTop: 10 }}>Ayuda en ciberseguridad</div>
        <div style={{ fontFamily: FUENTE.texto, fontWeight: 500, fontSize: 26, color: COLOR.suave, marginTop: 8 }}>Línea gratuita y confidencial de INCIBE</div>
      </div>
    </AbsoluteFill>
  );
}

function Cta({ desde }: { desde: number }) {
  const fr = useCurrentFrame();
  const r = (x: number) => x - desde;
  const caja = prog(fr, -6, 10, CURVA.impacto);
  const t = r(en("palabra", T.cta));
  const palabra = "ESTAFA";
  const n = Math.floor(interpolate(fr, [t + 4, t + 18], [0, palabra.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const web = prog(fr, r(en("tambien", T.cta)), 10, CURVA.impacto);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 90, right: 90, top: 1000, opacity: caja, transform: `translateY(${(1 - caja) * 40}px)` }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
          <span style={{ padding: "8px 22px", borderRadius: 999, background: MENTA, color: COLOR.base, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 28, letterSpacing: "0.1em" }}>CHECKLIST GRATIS</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 22px", borderRadius: 999, background: "rgb(255 255 255 / 0.95)", boxShadow: "0 20px 50px rgb(0 0 0 / 0.5)" }}>
          <span style={{ flex: 1, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 36, color: n ? "#0A1630" : "#8A94A6" }}>
            {n ? palabra.slice(0, n) : "Añade un comentario…"}
          </span>
          <span style={{ padding: "10px 22px", borderRadius: 999, background: DEGRADADO, color: "#fff", fontFamily: FUENTE.display, fontWeight: 800, fontSize: 26 }}>Publicar</span>
        </div>
        <div style={{ marginTop: 16, textAlign: "center", opacity: web, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 34, color: "#fff", textShadow: "0 4px 20px rgb(0 0 0 / 0.8)" }}>soyluisflores.es/recursos</div>
      </div>
    </AbsoluteFill>
  );
}

/* ---------------- capas fijas ---------------- */

export function Subtitulos({ pal = PAL }: { pal?: Palabra[] }) {
  const fr = useCurrentFrame();
  const ms = (fr / FPS) * 1000;
  // Bloques: corta al final de cada frase o a los 26 caracteres, sin dejar palabras débiles al final.
  const bloques: Palabra[][] = [];
  let act: Palabra[] = [];
  const largo = (ws: Palabra[]) => ws.reduce((n, w) => n + w.text.trim().length + 1, 0);
  const debiles = new Set(["a", "al", "de", "del", "el", "la", "las", "los", "lo", "le", "un", "una", "y", "o", "que", "te", "en", "con", "por", "para", "tu", "tus", "si", "ni", "no", "desde"]);
  pal.forEach((w) => {
    const fin = /[.?!:]$/.test(w.text.trim());
    if (act.length && largo(act) + w.text.trim().length > 26 && !(fin && largo(act) + w.text.trim().length <= 34)) {
      const u = act[act.length - 1];
      if (act.length > 1 && debiles.has(norm(u.text))) {
        act.pop();
        bloques.push(act);
        act = [u];
      } else {
        bloques.push(act);
        act = [];
      }
    }
    act.push(w);
    if (fin) {
      bloques.push(act);
      act = [];
    }
  });
  if (act.length) bloques.push(act);
  const b = bloques.find((bl, i) => ms >= bl[0].startMs - 60 && ms < (bloques[i + 1]?.[0].startMs ?? bl[bl.length - 1].endMs + 600) - 60);
  if (!b) return null;
  const clave = new Set(["datos", "estafadores", "navidad", "redsys", "tributaria", "renfe", "gls", "tarjetas", "quinientas", "contrasenas", "direcciones", "nif", "peligroso", "real", "hoy", "contrasena", "tarjeta", "banco", "enlaces", "oficial", "017", "estafa", "checklist", "dgt", "robados", "inteligencia", "artificial", "incibe", "multas", "multa", "carne", "sigueme", "negocio", "gratis"]);
  return (
    <div style={{ position: "absolute", left: 80, right: 150, top: 1400, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 14px" }}>
      {b.map((w, i) => {
        const sig = b[i + 1]?.startMs ?? w.endMs + 300;
        const activa = ms >= w.startMs - 40 && ms < sig - 40;
        const esClave = clave.has(norm(w.text));
        return (
          <span
            key={i}
            style={{
              fontFamily: FUENTE.display,
              fontWeight: 800,
              fontSize: 60,
              lineHeight: 1.12,
              color: esClave ? (activa ? MENTA : COLOR.cian) : activa ? "#fff" : "rgb(255 255 255 / 0.82)",
              padding: "0 6px",
              borderRadius: 10,
              background: activa ? "rgb(0 194 255 / 0.20)" : "transparent",
              textShadow: "0 4px 18px rgb(0 0 0 / 0.85)",
            }}
          >
            {w.text.trim()}
          </span>
        );
      })}
    </div>
  );
}

export function Cabecera({ duracion = DURACION_CIBER }: { duracion?: number }) {
  const fr = useCurrentFrame();
  const quedan = Math.max(0, Math.ceil((duracion - fr) / FPS));
  const ia = fr < f(4000) ? 1 : interpolate(fr, [f(4000), f(4000) + 10], [1, 0], { extrapolateRight: "clamp" });
  return (
    <>
      <div style={{ position: "absolute", left: 72, top: 150, display: "flex", alignItems: "center", gap: 12, padding: "8px 16px 8px 8px", borderRadius: 999, background: "rgb(7 9 13 / 0.6)" }}>
        <Img src={staticFile("logo/monograma-80.webp")} style={{ width: 40, height: 40, borderRadius: 99 }} />
        <span style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 26, color: "#fff" }}>@soyluisfloresoficial</span>
      </div>
      <div style={{ position: "absolute", right: 150, top: 156, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 28, color: "#fff", padding: "6px 14px", borderRadius: 12, background: "rgb(7 9 13 / 0.6)" }}>0:{String(quedan).padStart(2, "0")}</div>
      <div style={{ position: "absolute", left: 72, right: 150, top: 222, height: 5, borderRadius: 4, background: "rgb(255 255 255 / 0.12)" }}>
        <div style={{ width: `${(fr / duracion) * 100}%`, height: "100%", borderRadius: 4, background: DEGRADADO }} />
      </div>
      <div style={{ position: "absolute", left: 72, top: 250, opacity: ia, padding: "6px 14px", borderRadius: 10, background: "rgb(7 9 13 / 0.6)", fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 20, color: COLOR.suave }}>Avatar y voz generados con IA</div>
    </>
  );
}

export function Capitulo({ texto }: { texto: string }) {
  const fr = useCurrentFrame();
  const e = prog(fr, 0, 8, CURVA.impacto);
  if (!texto) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1300, textAlign: "center", opacity: e }}>
      <span style={{ fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 24, letterSpacing: "0.16em", color: CORAL }}>{texto}</span>
    </div>
  );
}

/* ---------------- composición ---------------- */

export function CiberNavidad({ portada = false }: { portada?: boolean }) {
  cargarFuentes();
  const fr = useCurrentFrame();
  const esc = ESCENAS.find((e) => fr >= e.desde && fr < e.hasta) ?? ESCENAS[ESCENAS.length - 1];
  const avatarVisible = esc.avatar;
  const cuerpo = (id: string, desde: number) => {
    switch (id) {
      case "ola":
        return <Ola desde={desde} />;
      case "redsys":
        return <Redsys desde={desde} />;
      case "renfe":
        return <Renfe desde={desde} />;
      case "gls":
        return <Gls desde={desde} />;
      case "hacienda":
        return <Hacienda />;
      case "peligro":
        return <Peligro desde={desde} />;
      case "uno":
        return <Uno desde={desde} />;
      case "dos":
        return <Dos desde={desde} />;
      case "tresb":
        return <TresB desde={desde} />;
      case "ayuda":
        return <Ayuda />;
      default:
        return null;
    }
  };
  return (
    <AbsoluteFill style={{ background: COLOR.base }}>
      {/* Avatar: siempre montado (es la fuente del audio); visible solo en los momentos clave. */}
      <AbsoluteFill style={{ opacity: avatarVisible ? 1 : 0 }}>
        {fr < FIN_AVATAR ? (
          <OffthreadVideo src={staticFile(AVATAR)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Freeze frame={FIN_AVATAR - 1}>
            <OffthreadVideo src={staticFile(AVATAR)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </Freeze>
        )}
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgb(3 7 14 / 0.35) 0%, transparent 25%, transparent 50%, rgb(3 7 14 / 0.75) 78%, rgb(3 7 14 / 0.92) 100%)" }} />
      </AbsoluteFill>
      {ESCENAS.filter((e) => !e.avatar).map((e) => (
        <Sequence key={e.id} from={e.desde} durationInFrames={e.hasta - e.desde}>
          {cuerpo(e.id, e.desde)}
          <Capitulo texto={e.capitulo} />
          <Audio src={staticFile("sfx/whoosh.wav")} volume={0.12} />
        </Sequence>
      ))}
      <Sequence from={0} durationInFrames={ESCENAS[1].desde}>
        <Gancho portada={portada} />
        <Audio src={staticFile("sfx/impacto.wav")} volume={0.22} />
      </Sequence>
      <Sequence from={ESCENAS[7].desde} durationInFrames={ESCENAS[7].hasta - ESCENAS[7].desde}>
        <Tres />
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.12} />
      </Sequence>
      <Sequence from={ESCENAS[12].desde}>
        <Cta desde={ESCENAS[12].desde} />
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.12} />
      </Sequence>
      {!portada && <Subtitulos />}
      {!portada && <Cabecera />}
      <Audio src={staticFile("medios/musica-ciber.wav")} volume={0.09} />
    </AbsoluteFill>
  );
}
