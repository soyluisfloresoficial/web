/**
 * Reel «Ahora, la DGT» (25/12/2026): actualización del reel de ciberataques.
 * Fuentes: DGT (comunicado del 21/12, vía Open Security, Vozpópuli y Motor.es): incidente de
 * ciberseguridad con miDGT y la sede electrónica limitadas; no aclara si hay datos robados (la copia
 * de archivos de denuncias solo la citan fuentes anónimas y no se menciona). IA: Félix Barrio,
 * director del INCIBE, en Diario de León (22/12); en el caso de la DGT no está confirmado (el de Renfe y Adif de septiembre es discutido: El Español
 * y Maldita.es difieren), por eso el guion solo lo afirma de la DGT.
 * Las escenas se ligan a frases del guion: al cambiar la voz se recalculan solas.
 */
import { AbsoluteFill, Audio, Freeze, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { COLOR, CURVA, DEGRADADO, FUENTE, cargarFuentes } from "../marca";
import { prog } from "../util";
import { Ayuda, Burbuja, Cabecera, Capitulo, Fila, Foto, Panel, Sello, Subtitulos, Tres, norm, type Palabra } from "./CiberNavidad";
import subtitulos from "./subtitulos/ciber-dgt.json";

const PAL = subtitulos as Palabra[];
const f = (ms: number) => Math.round((ms / 1000) * 30);
const AVATAR = "medios/ciber-dgt-avatar.mp4";
const FIN = PAL[PAL.length - 1].endMs;
const FIN_AVATAR = f(FIN + 150);
export const DURACION_DGT = f(FIN + 1300);
const CORAL = COLOR.peligro;
const MENTA = COLOR.cta;
const AMBAR = "#FFC15E";

/** Milisegundo en que empieza una frase del guion. */
const frase = (txt: string) => {
  const b = txt.split(" ").map(norm);
  const i = PAL.findIndex((_, k) => b.every((w, j) => PAL[k + j] && norm(PAL[k + j].text) === w));
  if (i < 0) throw new Error(`Falta la frase «${txt}»`);
  return PAL[i].startMs;
};
const T = {
  gancho: 0,
  dgt: frase("El 21 de"),
  ola: frase("Y no es"),
  pregunta: frase("Y la inteligencia"),
  ia: frase("El director del"),
  peligro: frase("Lo peligroso viene"),
  tres: frase("Tres cosas que"),
  uno: frase("Uno no pagues"),
  dos: frase("Dos cambia las"),
  tresb: frase("Tres lleva el"),
  ayuda: frase("Y si tienes"),
  cta: frase("Comenta la palabra"),
};
type Id = keyof typeof T;
const CAPITULO: Partial<Record<Id, string>> = {
  dgt: "01 · LA DGT",
  ola: "02 · NO ES LA ÚNICA",
  ia: "03 · ¿ES COSA DE LA IA?",
  peligro: "04 · EL RIESGO REAL",
  uno: "PASO 1 · MULTAS",
  dos: "PASO 2 · CONTRASEÑAS",
  tresb: "PASO 3 · CARNÉ Y TARJETA",
  ayuda: "SI TIENES DUDAS",
};
const CON_AVATAR = new Set<Id>(["gancho", "pregunta", "tres", "cta"]);
const IDS = Object.keys(T) as Id[];
const ESC = IDS.map((id, i) => ({ id, desde: Math.max(0, f(T[id]) - 2), hasta: i + 1 < IDS.length ? f(T[IDS[i + 1]]) - 2 : DURACION_DGT }));
const inicio = (id: Id) => ESC[IDS.indexOf(id)].desde;

/** Fotograma, relativo a la escena, en que se dice la palabra. */
const en = (id: Id, txt: string) => {
  const w = PAL.find((p) => p.startMs >= T[id] && norm(p.text).startsWith(norm(txt)));
  if (!w) throw new Error(`Falta «${txt}» en ${id}`);
  return f(w.startMs) - inicio(id);
};

function Gancho({ portada }: { portada: boolean }) {
  const fr = useCurrentFrame();
  const b = portada ? 1 : prog(fr, en("gancho", "dgt"), 8, CURVA.impacto);
  const glitch = fr < 10 ? Math.sin(fr * 3) * 8 : 0;
  const linea = { fontFamily: FUENTE.display, fontWeight: 800, fontSize: 104, lineHeight: 0.95, letterSpacing: "-0.02em" } as const;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1020, textAlign: "center", transform: `translateX(${glitch}px)` }}>
        <div style={{ ...linea, color: "#fff", textShadow: "0 8px 40px rgb(0 0 0 / 0.8)" }}>TUS DATOS,</div>
        <div style={{ ...linea, color: CORAL, textShadow: `0 0 40px ${CORAL}88, 0 8px 40px rgb(0 0 0 / 0.8)` }}>EXPUESTOS</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1262, display: "flex", justifyContent: "center", opacity: b, transform: `scale(${1.3 - 0.3 * b}) rotate(-3deg)` }}>
        <span style={{ padding: "10px 28px", borderRadius: 14, background: MENTA, color: COLOR.base, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 44, letterSpacing: "0.04em" }}>AHORA, LA DGT</span>
      </div>
    </AbsoluteFill>
  );
}

function Dgt() {
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-carretera.png" oscuro={0.35} />
      <Panel titulo="DGT · comunicado del 21 de diciembre" top={540}>
        <Fila desde={-6} icono="!" texto="Incidente confirmado" valor="«Incidente de ciberseguridad»" color={CORAL} tag={{ t: "DGT", c: CORAL }} />
        <Fila desde={en("dgt", "limito")} icono="▣" texto="App miDGT" valor="Funcionamiento limitado" color={AMBAR} tag={{ t: "LIMITADA", c: AMBAR }} />
        <Fila desde={en("dgt", "aplicacion") + 8} icono="⌂" texto="Sede electrónica" valor="Trámites en línea" color={AMBAR} tag={{ t: "LIMITADA", c: AMBAR }} />
        <Fila desde={en("dgt", "no")} icono="?" texto="¿Datos robados?" valor="La DGT no lo ha aclarado" color={COLOR.cian} tag={{ t: "SIN CONFIRMAR", c: COLOR.cian }} />
      </Panel>
    </AbsoluteFill>
  );
}

function Ola() {
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-servidores.png" oscuro={0.35} />
      <Panel titulo="También en diciembre de 2026" top={540}>
        <Fila desde={-6} icono="!" texto="Redsys" valor="Datos de tarjetas de compras online" color={CORAL} tag={{ t: "INCIDENTE", c: CORAL }} />
        <Fila desde={en("ola", "renfe")} icono="!" texto="Renfe" valor="Correo, teléfono y contraseña cifrada" color={CORAL} tag={{ t: "INCIDENTE", c: CORAL }} />
        <Fila desde={en("ola", "gls")} icono="!" texto="GLS" valor="Nombre, dirección y teléfono" color={CORAL} tag={{ t: "INCIDENTE", c: CORAL }} />
        <Fila desde={en("ola", "agencia")} icono="!" texto="Agencia Tributaria" valor="Nombres asociados a NIF" color={CORAL} tag={{ t: "INCIDENTE", c: CORAL }} />
      </Panel>
    </AbsoluteFill>
  );
}

function Pregunta() {
  const fr = useCurrentFrame();
  const e = prog(fr, -4, 8, CURVA.impacto);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1060, textAlign: "center", opacity: e, transform: `scale(${1.25 - 0.25 * e})`, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 120, color: "#fff", textShadow: "0 8px 40px rgb(0 0 0 / 0.85)" }}>
      ¿Y LA <span style={{ color: COLOR.cian }}>IA</span>?
    </div>
  );
}

function Ia() {
  const fr = useCurrentFrame();
  const pero = prog(fr, en("ia", "pero"), 10, CURVA.impacto);
  const marca = prog(fr, en("ia", "destapando"), 16, CURVA.marca);
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-ia.png" oscuro={0.35} />
      <Panel titulo="Félix Barrio, director del INCIBE" top={600}>
        <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 40, lineHeight: 1.28, color: COLOR.tinta }}>
          «Todos los ataques han sido a través de webs que tienen vulnerabilidades que{" "}
          <span style={{ backgroundImage: `linear-gradient(${COLOR.cian}55, ${COLOR.cian}55)`, backgroundRepeat: "no-repeat", backgroundSize: `${marca * 100}% 100%`, borderRadius: 6 }}>la inteligencia artificial ha ido revelando</span>»
        </div>
        <div style={{ margin: "14px 0 20px", fontFamily: FUENTE.texto, fontWeight: 500, fontSize: 23, color: COLOR.suave }}>Diario de León · 22/12/2026</div>
        <div style={{ padding: "18px 20px", borderRadius: 18, background: `${AMBAR}1F`, border: `2px solid ${AMBAR}`, opacity: pero, transform: `translateY(${(1 - pero) * 24}px)`, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 32, lineHeight: 1.25, color: AMBAR }}>En el caso de la DGT, sin confirmar</div>
      </Panel>
    </AbsoluteFill>
  );
}

function Peligro() {
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-movil.png" oscuro={0.5} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 350, textAlign: "center", fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 22, letterSpacing: "0.16em", color: COLOR.suave }}>MENSAJES · EJEMPLOS FICTICIOS</div>
      <Burbuja desde={-6} top={400} texto="Tráfico: tienes una multa pendiente. Paga hoy con descuento:" enlace="pago-multas.info" />
      <Burbuja desde={en("peligro", "paquetes")} top={600} texto="Tu paquete no pudo entregarse. Reprograma la entrega:" enlace="entrega-envio.info" />
      <Burbuja desde={en("peligro", "paquetes") + 14} top={800} texto="Banco: detectamos un acceso inusual. Verifica tu tarjeta:" enlace="seguridad-tarjeta.net" />
      <Sello desde={en("peligro", "banco") - 4} texto="TODOS SON FALSOS" top={1060} rot={-4} />
    </AbsoluteFill>
  );
}

function Uno() {
  const fr = useCurrentFrame();
  const tacha = prog(fr, en("uno", "enlace"), 8, CURVA.impacto);
  const entra = en("uno", "entra");
  const nav = prog(fr, entra - 2, 10, CURVA.impacto);
  const web = "Escribe tú la dirección oficial";
  const n = Math.floor(interpolate(fr, [entra, entra + 20], [0, web.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-carretera.png" blur={8} oscuro={0.6} />
      <Burbuja desde={-6} top={490} texto="Tráfico: tienes una multa pendiente. Paga hoy con descuento:" enlace="pago-multas.info" />
      <div style={{ position: "absolute", left: 140, right: 140, top: 668, height: 10, borderRadius: 8, background: CORAL, transform: `rotate(-3deg) scaleX(${tacha})`, transformOrigin: "left center", boxShadow: `0 0 30px ${CORAL}` }} />
      <Sello desde={en("uno", "enlace")} texto="NO PAGUES DESDE AQUÍ" top={735} rot={-4} />
      <div style={{ position: "absolute", left: 90, right: 90, top: 940, opacity: nav, transform: `translateY(${(1 - nav) * 30}px)`, borderRadius: 24, background: "rgb(11 18 32 / 0.92)", border: "1px solid rgb(255 255 255 / 0.12)", padding: 22 }}>
        <div style={{ padding: "18px 22px", borderRadius: 14, background: "#111927", border: `2px solid ${MENTA}`, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 34, color: COLOR.tinta }}>
          {web.slice(0, n)}
          {n < web.length && <span style={{ color: MENTA }}>|</span>}
        </div>
        <div style={{ marginTop: 12, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 25, color: COLOR.suave }}>App o web oficial, nunca el enlace del mensaje</div>
      </div>
    </AbsoluteFill>
  );
}

function Dos() {
  const fr = useCurrentFrame();
  const t = en("dos", "contrasenas") - 8;
  const p = interpolate(fr, [t, t + 28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-tren.png" blur={6} oscuro={0.55} />
      <Panel titulo="Cambiar contraseña" top={540}>
        <div style={{ fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 24, color: COLOR.suave, marginBottom: 10 }}>Nueva contraseña</div>
        <div style={{ padding: "20px 22px", borderRadius: 16, background: "#111927", border: `2px solid ${COLOR.cian}`, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 40, color: COLOR.tinta, letterSpacing: "0.2em", minHeight: 52 }}>
          {"•".repeat(Math.floor(p * 14))}
          {p < 1 && <span style={{ color: COLOR.cian }}>|</span>}
        </div>
        <div style={{ margin: "16px 0 22px", height: 12, borderRadius: 8, background: "#1C2433", overflow: "hidden" }}>
          <div style={{ width: `${10 + p * 90}%`, height: "100%", background: p > 0.75 ? MENTA : p > 0.35 ? "#FEBC2E" : CORAL }} />
        </div>
        <Fila desde={en("dos", "repites")} icono="✓" texto="Distinta en cada sitio" valor="Una sola filtración ya no abre las demás" color={MENTA} />
        <Fila desde={en("dos", "empezando") + 4} icono="1" texto="Empieza por Renfe" valor="Sus contraseñas cifradas quedaron expuestas" color={COLOR.violeta} />
      </Panel>
    </AbsoluteFill>
  );
}

function TresB() {
  return (
    <AbsoluteFill>
      <Foto src="medios/ciber-compra.png" blur={6} oscuro={0.55} />
      <Panel titulo="Hoy mismo" top={560}>
        <Fila desde={-6} icono="✓" texto="Carné físico contigo" valor="Mientras la app miDGT esté limitada" color={MENTA} />
        <Fila desde={en("tresb", "revisa")} icono="✓" texto="Movimientos de tu tarjeta" valor="Revisa las últimas semanas" color={MENTA} />
        <Fila desde={en("tresb", "movimientos") + 10} icono="?" texto="¿Un cargo que no reconoces?" valor="Llama a tu banco" color={CORAL} tag={{ t: "ACTÚA YA", c: CORAL }} />
      </Panel>
    </AbsoluteFill>
  );
}

function Cta() {
  const fr = useCurrentFrame();
  const e = prog(fr, -6, 10, CURVA.impacto);
  const t = en("cta", "estafa");
  const n = Math.floor(interpolate(fr, [t - 6, t + 6], [0, 6], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const s = prog(fr, en("cta", "sigueme") - 3, 10, CURVA.impacto);
  const sale = prog(fr, en("cta", "sigueme") - 9, 5, CURVA.marca);
  const toque = en("cta", "noticias");
  const siguiendo = fr >= toque;
  const pulso = siguiendo ? 1 + 0.12 * Math.max(0, 1 - (fr - toque) / 10) : 1 + 0.03 * Math.sin(fr / 4);
  return (
    <AbsoluteFill>
      {/* 1) Comentario */}
      <div style={{ position: "absolute", left: 90, right: 90, top: 1030, opacity: e * (1 - sale), transform: `translateY(${(1 - e) * 40 - sale * 40}px)` }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
          <span style={{ padding: "8px 22px", borderRadius: 999, background: MENTA, color: COLOR.base, fontFamily: FUENTE.display, fontWeight: 800, fontSize: 30, letterSpacing: "0.1em" }}>CHECKLIST GRATIS</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 22px", borderRadius: 999, background: "rgb(255 255 255 / 0.96)", boxShadow: "0 20px 50px rgb(0 0 0 / 0.5)" }}>
          <span style={{ flex: 1, fontFamily: FUENTE.texto, fontWeight: 600, fontSize: 38, color: n ? "#0A1630" : "#8A94A6" }}>{n ? "ESTAFA".slice(0, n) : "Añade un comentario…"}</span>
          <span style={{ padding: "10px 22px", borderRadius: 999, background: DEGRADADO, color: "#fff", fontFamily: FUENTE.display, fontWeight: 800, fontSize: 26 }}>Publicar</span>
        </div>
      </div>
      {/* 2) Seguir, con el motivo */}
      <div style={{ position: "absolute", left: 80, right: 80, top: 985, opacity: s, transform: `translateY(${(1 - s) * 60}px)`, borderRadius: 34, padding: "26px 28px", background: "rgb(7 9 13 / 0.90)", border: `2px solid ${COLOR.cian}66`, boxShadow: `0 30px 70px rgb(0 0 0 / 0.6), 0 0 50px ${COLOR.cian}33` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Img src={staticFile("logo/monograma-80.webp")} style={{ width: 92, height: 92, borderRadius: 99, boxShadow: `0 0 0 4px ${COLOR.cian}` }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: FUENTE.display, fontWeight: 800, fontSize: 35, color: "#fff" }}>@soyluisfloresoficial</div>
            <div style={{ fontFamily: FUENTE.texto, fontWeight: 500, fontSize: 25, color: COLOR.suave, marginTop: 4 }}>soyluisflores.es/recursos</div>
          </div>
          <span style={{ padding: "18px 30px", borderRadius: 18, background: siguiendo ? MENTA : DEGRADADO, color: siguiendo ? COLOR.base : "#fff", fontFamily: FUENTE.display, fontWeight: 800, fontSize: 32, transform: `scale(${pulso})` }}>{siguiendo ? "Siguiendo ✓" : "Seguir"}</span>
        </div>
        <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid rgb(255 255 255 / 0.12)", textAlign: "center", fontFamily: FUENTE.display, fontWeight: 800, fontSize: 40, lineHeight: 1.2, color: "#fff" }}>
          Noticias de IA <span style={{ color: COLOR.cian }}>explicadas claro</span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

const CUERPO: Record<Id, React.FC> = { gancho: () => null, dgt: Dgt, ola: Ola, pregunta: Pregunta, ia: Ia, peligro: Peligro, tres: Tres, uno: Uno, dos: Dos, tresb: TresB, ayuda: Ayuda, cta: Cta };

export function CiberDGT({ portada = false }: { portada?: boolean }) {
  cargarFuentes();
  const fr = useCurrentFrame();
  const esc = ESC.find((e) => fr >= e.desde && fr < e.hasta) ?? ESC[ESC.length - 1];
  return (
    <AbsoluteFill style={{ background: COLOR.base }}>
      {/* Avatar siempre montado: es la fuente del audio. Visible solo en los momentos clave. */}
      <AbsoluteFill style={{ opacity: CON_AVATAR.has(esc.id) ? 1 : 0 }}>
        {fr < FIN_AVATAR ? (
          <OffthreadVideo src={staticFile(AVATAR)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Freeze frame={FIN_AVATAR - 1}>
            <OffthreadVideo src={staticFile(AVATAR)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </Freeze>
        )}
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgb(3 7 14 / 0.35) 0%, transparent 25%, transparent 50%, rgb(3 7 14 / 0.75) 78%, rgb(3 7 14 / 0.92) 100%)" }} />
      </AbsoluteFill>
      {ESC.map(({ id, desde, hasta }) => {
        const C = CUERPO[id];
        return (
          <Sequence key={id} from={desde} durationInFrames={hasta - desde}>
            {id === "gancho" ? <Gancho portada={portada} /> : <C />}
            <Capitulo texto={CAPITULO[id] ?? ""} />
            <Audio src={staticFile(id === "gancho" ? "sfx/impacto.wav" : "sfx/whoosh.wav")} volume={id === "gancho" ? 0.22 : 0.12} />
          </Sequence>
        );
      })}
      {!portada && <Subtitulos pal={PAL} />}
      {!portada && <Cabecera duracion={DURACION_DGT} />}
      <Audio src={staticFile("medios/musica-ciber.wav")} volume={0.09} />
    </AbsoluteFill>
  );
}
