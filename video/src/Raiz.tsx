import { Composition } from "remotion";
import { Piloto, DURACION } from "./Piloto";
import { ComposicionesLF } from "./lf/Composiciones";
import { CiberNavidad, DURACION_CIBER } from "./lf/videos/CiberNavidad";
import { CiberDGT, DURACION_DGT } from "./lf/videos/CiberDGT";
import { AyCaramba, DURACION as DURACION_AYCARAMBA } from "./clientes/AyCaramba";

/**
 * Composiciones del proyecto. El piloto (27/10/2026) cuenta la misma historia
 * que la sección «Por dentro» de la portada, en 15 segundos.
 *
 * - Piloto: 16:9, para la web.
 * - PilotoVertical: 9:16, para Instagram, TikTok y anuncios.
 * - PilotoWeb y PilotoVerticalWeb: las mismas, sin logo ni aviso dentro
 *   (28/10/2026). En la web ya salen encima del video y se repetían.
 */
export const Raiz = () => (
  <>
    <Composition id="LF-CiberDGT" component={CiberDGT} durationInFrames={DURACION_DGT} fps={30} width={1080} height={1920} />
    <Composition id="LF-CiberDGT-Portada" component={CiberDGT} defaultProps={{ portada: true }} durationInFrames={DURACION_DGT} fps={30} width={1080} height={1920} />
    <Composition id="LF-CiberNavidad" component={CiberNavidad} durationInFrames={DURACION_CIBER} fps={30} width={1080} height={1920} />
    <Composition id="LF-CiberNavidad-Portada" component={CiberNavidad} defaultProps={{ portada: true }} durationInFrames={DURACION_CIBER} fps={30} width={1080} height={1920} />
    <Composition id="AyCaramba" component={AyCaramba} durationInFrames={DURACION_AYCARAMBA} fps={30} width={1080} height={1920} />
    <Composition
      id="Piloto"
      component={Piloto}
      durationInFrames={DURACION}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ vertical: false }}
    />
    <Composition
      id="PilotoVertical"
      component={Piloto}
      durationInFrames={DURACION}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ vertical: true }}
    />
    <Composition
      id="PilotoWeb"
      component={Piloto}
      durationInFrames={DURACION}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ vertical: false, marca: false }}
    />
    <Composition
      id="PilotoVerticalWeb"
      component={Piloto}
      durationInFrames={DURACION}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ vertical: true, marca: false }}
    />
    {/* LF Motion System (13/11/2026): reels con avatar de HeyGen. Ver LF-MOTION.md */}
    <ComposicionesLF />
  </>
);
