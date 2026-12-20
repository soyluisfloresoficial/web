# Recursos gratis de los CTA (videos y carruseles)

Desde el 17/11/2026, cada recurso que se ofrece en un CTA («Comenta FLUJO…») se descarga desde la web:

- **Página del recurso:** `https://soyluisflores.es/recursos/<slug>` → es el enlace que se manda por ManyChat o WhatsApp.
- **PDF directo:** `https://soyluisflores.es/recursos/<slug>.pdf`
- **Todos los recursos:** `https://soyluisflores.es/recursos` (enlazada en el pie, columna «Recursos»).
- **Buscador por palabra (04/12/2026):** en `/recursos` la persona escribe la palabra del video y ve su recurso ahí mismo, con el PDF. Enlace directo con la palabra: `https://soyluisflores.es/recursos?g=CHAT` (también vale `?palabra=`). Sirve para la bio, las historias o un único enlace de ManyChat. No distingue mayúsculas, tildes ni espacios. Si la palabra no tiene recurso, ofrece pedirlo por WhatsApp. Lee las fichas de `src/data/recursos.ts`, así que no hay nada más que mantener.

La página muestra el contenido para leerlo en el celular, el botón «Descargar PDF» (sin pedir correo), la guía gratis del servicio relacionado (con su formulario y la serie de correos de `EMAIL-MARKETING.md`) y la llamada de diagnóstico.

## Cómo se añade un recurso nuevo

1. **Contenido:** `video/recursos/<slug>.md` con este formato:
   - `# Título` (titular del PDF y de la página).
   - Una línea de subtítulo («Recurso gratuito de soyluisflores.es · Episodio NN …»).
   - `## Sección` y, dentro, en el orden que quieras: casillas `- [ ] …`, viñetas `- …`, subtítulos `### …`, párrafos y peticiones para copiar con `> …` (varias líneas `>` seguidas forman una sola petición; en la web llevan botón «Copiar» y en el PDF la caja «COPIA Y PEGA»).
   - Los párrafos sueltos al final de la última sección son la nota de cierre.
   - Nivel exigido (regla del 20/11/2026): aplicable el mismo día, con pasos concretos, prompts listos, un ejemplo resuelto (marcado como ficticio si lo es), criterios para decidir y cómo medir si funcionó.
2. **PDF:** `node tools/generar-recursos.mjs <slug>` → `public/recursos/<slug>.pdf` (marca SOYLUISFLORES, A4). Necesita Edge o Chrome; en la nube, `NAVEGADOR=<ruta>`.
3. **Ficha:** añade el recurso en `src/data/recursos.ts` (título, descripción de 70 a 160 caracteres, formato, origen, palabra clave, servicio relacionado y fecha).
4. **Publicar:** `npm run build`, `node tools/auditar-dist.mjs` con 0 problemas, commit y push a `main` (regla de `CLAUDE.md`).
5. **ManyChat:** la automatización de la palabra clave envía `https://soyluisflores.es/recursos/<slug>`. Probarla antes de publicar el video o el carrusel.

## Medición

Al descargar un PDF se envía el evento `file_download` con `file_name` (el slug) y `cta_location` (ver `src/components/Medicion.astro`). En GA4 se ve qué recurso se descarga y desde dónde.

Al pulsar «Copiar» en una petición se envía al `dataLayer` el evento `copiar_prompt` con `recurso` (el slug). Para verlo en GA4 hace falta una etiqueta de evento en Google Tag Manager con ese activador personalizado.

Al buscar una palabra se envía al `dataLayer` el evento `buscar_recurso` con `palabra`, `encontrado` (sí o no), `recurso` (el slug) y `origen` (`url` o `formulario`). Las palabras buscadas sin recurso son ideas de contenido. Para verlo en GA4 hace falta su etiqueta en Google Tag Manager, igual que `copiar_prompt`.

## Recursos publicados

| Recurso | Palabra | Origen | Página |
|---|---|---|---|
| Checklist anti-estafas tras las filtraciones de datos | ESTAFA | Video «Ciberataques antes de Navidad» | `/recursos/checklist-estafas-filtraciones` |
| Tu agente de IA para WhatsApp, paso a paso | WHATSAPP | Reel 01 | `/recursos/guia-agente-whatsapp` |
| 25 puntos para que tu web venda | WEB | Reel 02 | `/recursos/checklist-web` |
| Tu CRM conectado a WhatsApp en una semana | CRM | Reel 03 | `/recursos/guia-crm-whatsapp` |
| Make o n8n: comparativa con precios | MAKE | Reel 04 | `/recursos/comparativa-make-n8n` |
| Mapa del embudo de ventas en 4 etapas | EMBUDO | Reel 05 | `/recursos/mapa-embudo-4-etapas` |
| Agente de voz para tu negocio | LLAMADAS | Reel 06 | `/recursos/guia-agente-voz` |
| Estructura de una landing que convierte | LANDING | Reel 07 | `/recursos/plantilla-landing` |
| Cobros y facturas automáticas con Stripe | COBROS | Reel 08 | `/recursos/flujo-cobros-stripe` |
| 12 preguntas para cualificar leads con IA | FILTRO | Reel 09 | `/recursos/preguntas-cualificar-leads` |
| Dashboard con los 5 números de tu negocio | PANEL | Reel 10 | `/recursos/plantilla-dashboard-5-numeros` |
| 4 correos después de tu lead magnet | CORREOS | Reel 11 | `/recursos/secuencia-4-correos` |
| Tablero de ventas en Airtable | VENTAS | Reel 12 | `/recursos/plantilla-tablero-ventas` |
| 1 idea, 10 piezas de contenido: prompts | CONTENIDO | Reel 13 | `/recursos/prompts-contenido-1-a-10` |
| Qué automatizar primero | PRIORIDAD | Reel 14 | `/recursos/plantilla-que-automatizar-primero` |
| Analiza las preguntas de tus clientes con IA | Enlace del perfil | Video · Episodio 04 | `/recursos/plantilla-preguntas-de-clientes` |
| Diseña tu primera automatización en 5 pasos | FLUJO | Video · Episodio 03 | `/recursos/plantilla-primera-automatizacion` |
| Organiza tus archivos antes de conectarlos a una IA | DOCUMENTOS | Video · Episodio 01 | `/recursos/checklist-organizar-archivos` |
