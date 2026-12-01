# Centro de redes en Base44: planificar, producir, publicar y responder

Creado el 01/12/2026. Convierte el ecosistema de `REDES-SOCIALES.md` en una
app de Base44 que planifica, produce con IA, programa, mide y responde.
Sirve para tus tres marcas (Luis Flores, Nova Funnels y Smilbot) sin mezclar
identidades: todo lleva el campo «marca».

---

## 1. Qué hace la app

- **Planificador**: calendario semanal por marca y red, con los pilares
  (enseñar, demostrar, opinar, tú) y el banco de ideas.
- **Estudio IA**: de una idea saca guion de reel, carrusel, post de LinkedIn,
  caption y hashtags en la voz de cada marca. Genera el video de tu avatar en
  HeyGen y guarda el resultado.
- **Aprobación**: nada se publica sin tu visto bueno (botón «Aprobar»).
- **Publicador**: manda lo aprobado a Metricool, que publica en Instagram,
  TikTok, LinkedIn y Facebook a la hora elegida.
- **Contestadora**: recibe comentarios y DM desde ManyChat, responde lo que
  puede con IA, entrega la guía o el enlace de diagnóstico y te pasa lo
  delicado.
- **Panel de control**: publicaciones de la semana, estado de cada pieza,
  alcance, guardados, leads por red y qué formato funciona.

---

## 2. Arquitectura y por qué

Base44 es la **torre de control**: datos, pantallas, agentes y funciones.
Lo que ya hacen bien otras herramientas de tu stack no se reconstruye:

- **Publicar** → API de Metricool. Ya lo usas y evita pasar por la revisión
  de apps de Meta, TikTok y LinkedIn, que tarda semanas y puede rechazarse.
- **DM y comentarios de Instagram y Facebook** → ManyChat, que ya tiene el
  permiso de Meta. ManyChat llama a la app y la app decide la respuesta.
- **Video con tu avatar** → API de HeyGen.
- **Textos** → la IA integrada de Base44 (InvokeLLM) o Claude por API si
  quieres el mismo modelo que Flora.
- **Leads** → tu panel o GoHighLevel por webhook.

```
Idea ─▶ Estudio IA (guion, carrusel, caption) ─▶ HeyGen (video)
   ─▶ Aprobación (tú) ─▶ Metricool (publica en 4 redes)
   ─▶ Métricas diarias ─▶ Panel ─▶ Analista propone la semana siguiente

Comentario o DM ─▶ ManyChat ─▶ función de la app ─▶ agente Contestador
   ─▶ respuesta / guía / diagnóstico / pasar a Luis ─▶ lead al CRM
```

---

## 3. MCP, plugins, skills y agentes: dónde vive cada cosa

Base44 no instala MCP, plugins ni skills de Claude dentro de la app. Lo que
Base44 tiene son **agentes dentro de la app**, **funciones de backend** y
**conectores**. Los MCP y las skills viven en Claude, que es quien construye
y opera la app. Reparto:

**Dentro de Base44**
- Agentes de la app (sección 6): leen y escriben las tablas y llaman a las
  funciones.
- Funciones de backend (sección 5): hablan con HeyGen, Metricool, ManyChat,
  Anthropic y tu CRM con claves guardadas como secretos.
- Conectores con inicio de sesión: Google Drive (guardar videos), Gmail
  (aviso diario), Google Calendar (bloques de grabación).
- Automatizaciones programadas: métricas cada día, resumen semanal.

**En Claude (para construir y operar)**
- MCP de Base44: construir la app, editar tablas y cargar datos.
- MCP de Metricool: revisar programación y métricas desde el chat.
- MCP de HeyGen (HyperFrames) y Higgsfield: video y piezas visuales.
- MCP de Canva: carruseles con tu plantilla.
- Skills: `viral-social-content`, `reels-soyluisflores`, `carrusel-motion`,
  `voz-luis-flores`, `reel-efectos-motion`, `ig-*` y `campaign-plan`.

Así no duplicas nada. La app hace el trabajo diario sola y Claude te ayuda a
crear piezas especiales o cambiar la app.

---

## 4. Tablas (entidades)

**Marca**: nombre, dominio, voz (texto), público, pilares, colores, CTA
principal, enlace de guía, enlace de diagnóstico, hashtags base, palabras
prohibidas, activo.

**Cuenta**: marca, red (instagram, tiktok, linkedin, facebook), usuario,
id en Metricool, conectada (sí/no), último error.

**Idea**: marca, pilar, título, ángulo, servicio al que lleva, origen
(banco, comentario, tendencia, analista), usada (sí/no).

**Pieza**: marca, idea, formato (reel, carrusel, post, historia), red(es),
gancho, guion (escenas), texto en pantalla, caption, hashtags, CTA,
palabra clave de ManyChat, grabación (yo, HeyGen), id de video de HeyGen,
URL del video, láminas del carrusel, fecha y hora, estado (idea, guion,
producción, lista para revisar, aprobada, programada, publicada, error),
id en Metricool, etiqueta de IA (sí/no), notas.

**Métrica**: pieza, red, fecha, alcance, reproducciones, retención media,
me gusta, comentarios, guardados, compartidos, clics, leads.

**Conversación**: marca, red, usuario, canal (comentario, DM), mensaje,
intención (pregunta, interés, precio, queja, spam, otro), respuesta,
quién respondió (IA, Luis), estado (respondida, pendiente de Luis,
cerrada), lead creado (sí/no), fecha.

**Lead**: marca, nombre, usuario, correo o teléfono si lo dio,
consentimiento (sí/no y texto), origen (red, pieza, palabra clave),
enviado al CRM (sí/no), fecha.

**Respuesta fija**: marca, palabra clave o intención, texto, enlace con UTM.

**Registro**: fecha, función o agente, acción, resultado, error. Sirve para
ver qué falló sin adivinar.

---

## 5. Funciones de backend

- `generarContenido(piezaId)`: con la voz de la marca y el formato, escribe
  gancho, guion, texto en pantalla, caption, hashtags y CTA. Rechaza cifras o
  casos que no estén en la marca.
- `crearVideoHeygen(piezaId)`: manda el guion al avatar y la voz de HeyGen,
  guarda el id y deja la pieza en «producción».
- `revisarVideosHeygen()` (cada 10 minutos): consulta los videos pendientes,
  guarda la URL al terminar y pasa la pieza a «lista para revisar».
- `programarEnMetricool(piezaId)`: solo si está aprobada; crea la
  publicación con fecha, red y archivo; guarda el id. Con error, pasa a
  «error» y escribe en Registro.
- `sincronizarMetricas()` (cada día a las 07:00 de Madrid): trae las
  métricas de las publicaciones de los últimos 30 días.
- `webhookManychat()` (URL pública con secreto): recibe comentario o DM,
  llama al agente Contestador y devuelve el texto a ManyChat en el formato
  de bloque dinámico.
- `enviarLeadCRM(leadId)`: webhook firmado a tu panel o a GoHighLevel, sin
  duplicados (clave: usuario + red o correo).
- `resumenSemanal()` (lunes 08:00): correo con lo publicado, lo que mejor
  funcionó y la propuesta de la semana.

Cada función: reintento una vez, registro del error y aviso si falla dos
veces seguidas.

---

## 6. Agentes de la app

Todos: nunca inventan precios, horarios, disponibilidad, cifras ni clientes.
Si no está en Marca o Respuesta fija, lo dicen y ofrecen la llamada.

**Estratega (coordinador)**: arma la semana con el calendario fijo, los
pilares y las ideas sin usar, y reparte el trabajo a los demás.
Herramientas: Idea, Pieza, Métrica. No aprueba ni publica.

**Guionista**: escribe reels, carruseles y posts con
`generarContenido`. Gancho en los 2 primeros segundos, una idea por pieza,
CTA con palabra clave. Herramientas: Marca, Idea, Pieza.

**Productor**: decide qué piezas van con HeyGen (máximo 3 de cada 5) y
cuáles graba Luis, y lanza `crearVideoHeygen`. Marca la etiqueta de IA en
las de avatar.

**Publicador**: programa solo piezas aprobadas con
`programarEnMetricool`. Nunca cambia el texto aprobado.

**Analista**: cada lunes compara las piezas por retención, guardados y
leads; propone 3 variantes de lo que superó el doble de la media y retira
lo que lleva 3 semanas por debajo.

**Contestador**: responde comentarios y DM. Agradece, responde dudas con
la información de la marca, envía la guía o el diagnóstico con UTM y pide
consentimiento antes de guardar correo o teléfono.
Pasa a Luis (estado «pendiente de Luis») si: pide precio cerrado, se queja,
habla de salud o datos personales, es un posible cliente grande, o la IA no
está segura. Primer mensaje: avisa de que es un asistente con IA.

**Guardián de marca**: antes de «lista para revisar» comprueba voz de la
marca, palabras prohibidas, cifras sin respaldo, tics de IA y que no se
mezclen marcas. Si falla, devuelve la pieza al Guionista con el motivo.

---

## 7. Claves que necesitas (solo nombres)

Se guardan en Base44 → Configuración de la app → Secretos. Nunca en el chat.

- `HEYGEN_API_KEY` y `HEYGEN_AVATAR_ID`, `HEYGEN_VOICE_ID`
- `METRICOOL_API_TOKEN`, `METRICOOL_USER_ID` y el id de cada marca
- `MANYCHAT_WEBHOOK_SECRET` (lo inventas tú; lo pegas también en ManyChat)
- `ANTHROPIC_API_KEY` (solo si usas Claude en vez de la IA de Base44)
- `CRM_WEBHOOK_URL` y `CRM_WEBHOOK_SECRET`

---

## 8. Prompts para construirla en Base44 (por fase)

Pega cada fase en el chat de Base44 (o pídeme que lo haga yo con el MCP de
Base44 cuando vuelvas a conectarlo). No pases a la siguiente sin probar la
anterior.

### Fase 1 · Base de datos y pantallas

```
Crea una app llamada "Centro de Redes" en español para gestionar las redes de tres marcas: Luis Flores (marca personal, IA y automatización para negocios), Nova Funnels (agencia de IA y funnels) y Smilbot (recepcionista IA para clínicas dentales).

Entidades: Marca, Cuenta, Idea, Pieza, Métrica, Conversación, Lead, RespuestaFija y Registro, con estos campos:
[PEGA AQUÍ LA SECCIÓN 4 DE BASE44-REDES.md]

Pantallas:
1. Panel: piezas de la semana por estado, publicadas, en error, conversaciones pendientes de Luis y leads de los últimos 7 días, con filtro por marca.
2. Calendario: vista semanal por día y red, arrastrar para cambiar fecha.
3. Ideas: lista con filtro por marca y pilar, botón "Crear pieza".
4. Pieza: editor con gancho, guion por escenas, texto en pantalla, caption, hashtags y CTA; vista previa vertical; botones "Generar con IA", "Crear video HeyGen", "Aprobar" y "Programar".
5. Bandeja: conversaciones con filtro "pendiente de Luis" y botón para responder a mano.
6. Leads: tabla con origen y estado de envío al CRM.
7. Ajustes: marcas, cuentas, respuestas fijas y registro de errores.

Diseño: móvil primero, sobrio, navy y degradado azul a violeta para Luis Flores; cada marca con su color en las etiquetas. Solo el usuario administrador puede entrar.
```

### Fase 2 · Cargar marcas, respuestas e ideas

```
Carga estos datos iniciales:
- Marca "Luis Flores": dominio soyluisflores.es, guía https://soyluisflores.es/guia, diagnóstico https://soyluisflores.es/diagnostico, voz directa de quien implementa, tuteo, español latino neutro, sin promesas garantizadas ni urgencia artificial, sin cifras ni casos inventados. Pilares: enseñar 40, demostrar 30, opinar 20, tú 10.
- Marcas "Nova Funnels" y "Smilbot" con los campos vacíos marcados [COMPLETAR].
- Respuestas fijas para las palabras GUIA, AGENTE y AUTOMATIZAR con enlaces con utm_source=instagram&utm_medium=dm&utm_campaign=manychat.
- Las 30 ideas del banco:
[PEGA AQUÍ LA SECCIÓN 8 DE REDES-SOCIALES.md]
```

### Fase 3 · Estudio IA y agentes

```
Crea la función generarContenido y los agentes Estratega, Guionista, Productor, Publicador, Analista, Contestador y Guardián de marca con estas reglas:
[PEGA AQUÍ LAS SECCIONES 5 Y 6 DE BASE44-REDES.md]
Conecta el botón "Generar con IA" de la pantalla Pieza a generarContenido y haz que el Guardián de marca revise antes de pasar a "lista para revisar".
Prueba con la idea "3 tareas que no deberías hacer a mano" y enséñame el resultado.
```

### Fase 4 · Video con HeyGen

```
Crea las funciones crearVideoHeygen y revisarVideosHeygen usando la API de HeyGen (formato vertical 9:16, subtítulos activados) con los secretos HEYGEN_API_KEY, HEYGEN_AVATAR_ID y HEYGEN_VOICE_ID. revisarVideosHeygen corre cada 10 minutos. Guarda la URL del video en la pieza y copia el archivo a Google Drive en la carpeta "Centro de Redes/Videos". Marca la etiqueta de IA en la pieza.
Antes de crear el video muestra el costo estimado y pide confirmación.
```

### Fase 5 · Publicar con Metricool

```
Crea la función programarEnMetricool con la API de Metricool (METRICOOL_API_TOKEN, METRICOOL_USER_ID y el id de marca de cada Marca). Solo programa piezas con estado "aprobada". Guarda el id de Metricool, pasa la pieza a "programada" y, si falla, a "error" con el mensaje en Registro.
Crea sincronizarMetricas, diaria a las 07:00 hora de Madrid, que guarda alcance, reproducciones, retención, guardados, compartidos, comentarios y clics en Métrica.
```

### Fase 6 · Contestadora con ManyChat

```
Crea la función pública webhookManychat que:
1. Comprueba el secreto MANYCHAT_WEBHOOK_SECRET en la cabecera; si no coincide, responde 401.
2. Guarda la Conversación y llama al agente Contestador.
3. Devuelve la respuesta en el formato de bloque dinámico de ManyChat (versión v2, mensaje de texto y, si hay enlace, un botón).
4. Si el Contestador decide pasar a Luis, responde "Te escribe Luis en persona en cuanto pueda" y marca la conversación "pendiente de Luis".
5. Si la persona da correo o teléfono con consentimiento, crea el Lead y llama a enviarLeadCRM.
Dame la URL de la función y el paso a paso para configurarla en ManyChat.
```

### Fase 7 · Panel, avisos y pruebas

```
Completa el Panel con: publicaciones por semana y red, retención media por formato, guardados por pilar, leads por red y pieza, conversaciones respondidas por IA frente a Luis. Crea resumenSemanal (lunes 08:00, correo con Gmail) y un aviso por correo si una función falla dos veces seguidas.
Después ejecuta estas pruebas y dime el resultado de cada una:
[PEGA AQUÍ LA SECCIÓN 10 DE BASE44-REDES.md]
```

---

## 9. Lo que haces tú en los paneles

1. **HeyGen**: crea tu gemelo digital y tu voz; en Settings → API copia la
   clave y apunta el id del avatar y de la voz. La API se paga aparte de la
   suscripción web.
2. **Metricool**: conecta Instagram, TikTok (cuenta de empresa), LinkedIn y
   Facebook en cada marca; en Ajustes → API copia el token y tu id de
   usuario. Comprueba que tu plan incluye API y LinkedIn.
3. **ManyChat** (plan Pro): en Automatización → Respuesta por defecto y en
   las palabras clave, añade la acción «Solicitud externa» (External
   Request) con método POST, la URL de `webhookManychat`, la cabecera del
   secreto y el cuerpo con usuario, mensaje y canal; activa «respuesta
   dinámica».
4. **Base44**: guarda las claves de la sección 7 en Secretos y conecta
   Google Drive y Gmail.

---

## 10. Pruebas antes de soltarla

- Generar una pieza de cada formato para cada marca: voz correcta, sin cifras
  inventadas, sin mezclar marcas.
- Una pieza sin aprobar no se puede programar.
- Video de HeyGen de 30 segundos de principio a fin.
- Programar en Metricool una publicación de prueba y borrarla.
- DM «¿cuánto cuesta?» → no da precio, ofrece diagnóstico.
- DM con insulto → no responde con IA, pasa a Luis.
- DM «me duele una muela» (Smilbot) → no da consejo médico, pasa a Luis.
- DM «GUIA» → envía el enlace con UTM.
- Webhook con secreto incorrecto → 401.
- Mismo usuario escribe dos veces → un solo lead.
- Apagar la clave de Metricool → la pieza queda en «error» y llega el aviso.

---

## 11. Costos y riesgos (verificado el 01/12/2026)

- **HeyGen API**: pago por uso en dólares, separado de la suscripción web.
  Las fuentes no coinciden: entre 1 y 4 dólares por minuto de avatar según
  el motor. [VERIFICAR en heygen.com/api antes de producir en serie.] La
  app pide confirmación antes de cada video.
- **Metricool**: la API y LinkedIn no están en el plan gratis.
  [VERIFICAR el plan exacto en metricool.com/pricing.]
- **ManyChat Pro**: necesario para la Solicitud externa. [VERIFICAR precio.]
- **Base44**: funciones, conectores y agentes están en todos los planes,
  pero el uso de IA consume créditos. [VERIFICAR tu plan.]
- **Meta**: solo puedes responder por DM dentro de las 24 horas desde el
  último mensaje de la persona. Fuera de eso, ManyChat no envía.
- **TikTok**: la publicación por API exige cuenta de empresa conectada en
  Metricool.
- **Etiqueta de IA**: obligatoria en los videos con tu avatar.
- **RGPD**: las conversaciones y leads son datos personales. Añade a tu
  política de privacidad que los mensajes de redes se procesan con IA y se
  guardan en la app. En Smilbot no se guardan datos de salud: el agente los
  deriva y no los registra. Que lo revise un abogado.
- **Publicación automática**: por defecto nada sale sin tu aprobación. Si
  algún día la quitas, que sea solo para piezas que ya pasaron el Guardián.

Fuentes: [Base44 conectores](https://docs.base44.com/Integrations/Connectors),
[Base44 integraciones](https://docs.base44.com/Integrations/Using-integrations),
[Base44 novedades](https://docs.base44.com/changelog/product),
[Metricool API](https://metricool.com/metricool-api/),
[Metricool requisitos de publicación](https://help.metricool.com/scheduling-and-publishing-options-and-requirements-crtqp),
[HeyGen API precios](https://www.heygen.com/api),
[HeyGen ayuda API](https://help.heygen.com/en/articles/10060327-heygen-api-liveavatar-pricing-subscriptions-explained).
