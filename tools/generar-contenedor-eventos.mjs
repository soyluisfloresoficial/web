// Genera gtm/contenedor-eventos.json: solo los eventos que la web ya envía y
// Tag Manager todavía no recoge (26/12/2026). Sin Meta ni Google Ads, así se
// puede importar sin tocar lo publicado. Pasos en gtm/LEEME.md.
// Uso: node tools/generar-contenedor-eventos.mjs
import fs from "node:fs";

const base = { accountId: "0", containerId: "0" };
const T = (key, value) => ({ type: "TEMPLATE", key, value });
const B = (key, value) => ({ type: "BOOLEAN", key, value: String(value) });

const EVENTOS = [
  { nombre: "chat_*", regla: ["MATCH_REGEX", "^chat_"], etiqueta: "{{Event}}", campos: ["chat_method", "chat_option", "chat_turn", "page_path"] },
  { nombre: "file_download", regla: ["EQUALS", "file_download"], etiqueta: "file_download", campos: ["file_name", "cta_location", "page_path"] },
  { nombre: "buscar_recurso", regla: ["EQUALS", "buscar_recurso"], etiqueta: "buscar_recurso", campos: ["palabra", "encontrado", "recurso", "origen"] },
  { nombre: "copiar_prompt", regla: ["EQUALS", "copiar_prompt"], etiqueta: "copiar_prompt", campos: ["recurso"] },
];
const campos = [...new Set(EVENTOS.flatMap((e) => e.campos))];

const contenedor = {
  exportFormatVersion: 2,
  exportTime: "2026-12-26 12:00:00",
  containerVersion: {
    path: "accounts/0/containers/0/versions/0",
    ...base,
    containerVersionId: "0",
    container: { path: "accounts/0/containers/0", ...base, name: "soyluisflores.es", publicId: "GTM-XXXXXXX", usageContext: ["WEB"] },
    variable: campos.map((campo, i) => ({
      ...base,
      variableId: String(100 + i),
      name: `DLV - ${campo}`,
      type: "v",
      parameter: [{ type: "INTEGER", key: "dataLayerVersion", value: "2" }, B("setDefaultValue", false), T("name", campo)],
    })),
    trigger: EVENTOS.map((e, i) => ({
      ...base,
      triggerId: String(120 + i),
      name: `Evento - ${e.nombre}`,
      type: "CUSTOM_EVENT",
      customEventFilter: [{ type: e.regla[0], parameter: [T("arg0", "{{_event}}"), T("arg1", e.regla[1])] }],
    })),
    tag: EVENTOS.map((e, i) => ({
      ...base,
      tagId: String(130 + i),
      name: e.nombre === "chat_*" ? "GA4 - Eventos del chat" : `GA4 - Evento ${e.nombre}`,
      type: "gaawe",
      parameter: [
        B("sendEcommerceData", false),
        T("eventName", e.etiqueta),
        T("measurementIdOverride", "{{GA4 - ID de medición}}"),
        {
          type: "LIST",
          key: "eventSettingsTable",
          list: e.campos.map((c) => ({ type: "MAP", map: [T("parameter", c), T("parameterValue", `{{DLV - ${c}}}`)] })),
        },
      ],
      firingTriggerId: [String(120 + i)],
      tagFiringOption: "ONCE_PER_EVENT",
    })),
    builtInVariable: [{ ...base, type: "EVENT", name: "Event" }],
  },
};

fs.writeFileSync("gtm/contenedor-eventos.json", `${JSON.stringify(contenedor, null, 2)}\n`);
console.log("gtm/contenedor-eventos.json listo");
