# Carreras: control de carreras, cobros y fiados

> **Publicar:** `npm run publicar` (nunca `wrangler deploy`). Reglas obligatorias en [`REGLAS.md`](REGLAS.md). Pruebas: `npm run verificar`.

App web (PWA, móvil primero) con dos roles. **Administrador** (tú): clientes, carreras, pagos, recordatorios y CSV. **Cliente**: ve solo lo suyo (saldo, carreras con recogida y destino, pendientes/pagadas con fecha, historial de pagos, avisos).

Stack: Cloudflare Worker + D1 (SQLite) + Hono. Correo con Resend. WhatsApp con la API oficial de Meta. Importes en euros, guardados en céntimos.

## Roles
- **Administrador (dueño):** todo. Alta de clientes y conductores, asignar carreras, liquidar cajas, finanzas, gastos y configuración.
- **Conductor:** en la base de datos es `role='admin'` con `staff='driver'`, pero el servidor lo trata como rol `driver` y le cierra todo `/api/admin/*`. Ve sus carreras, las solicitudes abiertas, cambia el estado (Programada → En camino → En curso → Completada), registra carreras, cobros y gastos, y ve su caja y sus ganancias (si tiene comisión).
- **Cliente:** solo sus datos. Ve en vivo el estado de su carrera con conductor, vehículo y matrícula.
- **Caja:** cada pago guarda quién lo cobró (`received_by`). Los cobros del conductor quedan «por liquidar» hasta que el admin pulsa «Marcar como entregado».

## Reglas de negocio
- Un pago se aplica a las carreras más antiguas primero (o a una concreta). No se acepta un pago mayor que lo pendiente.
- Anular un pago deja sus carreras otra vez pendientes. Una carrera con pagos aplicados no se borra.
- Cada carrera y cada pago avisa al cliente en la app (y por correo/WhatsApp si lo tiene activo). Puedes desmarcar «Avisar».
- Recordatorio automático cada lunes a las 08:00 UTC (09:00 en invierno en España): avisa a quien tenga carreras sin pagar con más de `REMINDER_DAYS` días (7 por defecto), como mucho una vez por semana. Cámbialo en `wrangler.jsonc` (`triggers.crons` y `vars.REMINDER_DAYS`).
- Informe mensual por cliente en Inicio, estado de cuenta imprimible o en PDF (tú y el cliente), buscador de clientes y autocompletado de lugares frecuentes.
- Contraseñas con PBKDF2, sesión por cookie HttpOnly, bloqueo tras 8 intentos fallidos en 15 minutos.

## Direcciones y mapas
- Sugerencias de direcciones y «Mi ubicación» con Photon (datos de OpenStreetMap), consultado desde el servidor (el proveedor no ve la IP del cliente). Sin clave ni costo; uso razonable.
- Mapa con Leaflet (incluido en la app) y teselas de tile.openstreetmap.org con su atribución. Si el uso crece mucho, cambia a un proveedor de teselas con plan (MapTiler, Stadia…).
- Se guardan coordenadas de recogida y destino; distancia por carretera estimada = línea recta × factor (1,3 por defecto).
- Tarifa orientativa en «Mi cuenta» (bajada de bandera, € por km, mínimo). Sugiere el importe; el precio final lo decides tú. Opcionalmente se muestra al cliente.
- En local, el simulador no tiene salida a internet en algunos entornos: `node scripts/geo-dev-proxy.mjs` y `GEO_BASE=http://127.0.0.1:8798` en `.dev.vars`.

## Avisos push, sin cobertura y tarifas
- **Push:** claves VAPID. La pública está en `wrangler.jsonc` (`VAPID_PUBLIC`) y la privada es un secreto (`npx wrangler secret put VAPID_PRIVATE`). El push va sin contenido: el móvil recibe un «toque» y el service worker (`public/sw.js`) lee el último aviso con la sesión del usuario. En iPhone solo funciona con la app añadida a la pantalla de inicio (iOS 16.4 o superior).
- **Sin cobertura (conductor):** las acciones del conductor (estado, cobro, carrera, gasto, cierre) se guardan en el móvil y se envían solas al volver la señal. Cada una lleva `client_key` para que el servidor no la duplique. Sus pantallas muestran los últimos datos guardados.
- **Tarifas:** recargo nocturno (franja configurable), de fin de semana y zonas (centro y radio) con precio fijo o suplemento. Se calculan en el navegador como precio orientativo.

## Copias de seguridad
1. **Automática cada lunes** (mismo cron que los recordatorios): copia completa en el KV `carreras-copias`. Se guardan las 8 últimas.
2. **Manual:** Perfil → Copias de seguridad → «Descargar copia ahora» (guárdala fuera: Drive o correo) o «Crear copia».
3. **Time Travel de D1** (incluido por Cloudflare): `npx wrangler d1 time-travel info carreras` y `restore` a un momento concreto.

Restaurar una copia descargada (borra los datos actuales de esas tablas y cierra todas las sesiones):
```
node scripts/restaurar.mjs carreras-copia-AAAA-MM-DD.json > restaurar.sql
npx wrangler d1 execute carreras --remote --file restaurar.sql
```
La copia incluye datos personales y las contraseñas cifradas: trátala como un documento confidencial.

## Puesta en marcha (una vez)
1. `cd carreras-app && npm install`
2. `npx wrangler login`
3. `npx wrangler d1 create carreras` y copia el `database_id` en `wrangler.jsonc`.
4. `npm run migrate:remote` (repítelo cada vez que haya una migración nueva en `migrations/`)
5. Secreto de alta: `npx wrangler secret put SETUP_TOKEN` (inventa uno largo).
6. `npm run deploy`. Te da una URL `*.workers.dev`; después puedes asignar un dominio (por ejemplo `carreras.soyluisflores.es`) en el panel de Cloudflare.
7. Crea tu cuenta de administrador, una sola vez (solo funciona si no hay usuarios):
```
curl -X POST https://TU-URL/api/setup -H "Content-Type: application/json" \
  -d '{"token":"TU_SETUP_TOKEN","name":"Luis","email":"tu@correo.es","password":"MINIMO10CARACTERES"}'
```
8. Entra, ve a Clientes → Nuevo cliente y entrégales su correo y contraseña inicial.
9. Cuando termines el alta, borra el secreto: `npx wrangler secret delete SETUP_TOKEN`.

## Avisos por correo (Resend)
`npx wrangler secret put RESEND_API_KEY` y cambia `EMAIL_FROM` en `wrangler.jsonc` por un remitente de un dominio verificado en Resend. Sin la clave, solo hay avisos dentro de la app.

## Avisos por WhatsApp (Meta Cloud API)
1. Número de WhatsApp Business en Meta, con plantilla de utilidad aprobada llamada `aviso_carreras` (idioma `es`) con **un solo parámetro** `{{1}}`. Texto sugerido: `Aviso de tu conductor: {{1}}`.
2. `npx wrangler secret put WHATSAPP_TOKEN` y `npx wrangler secret put WHATSAPP_PHONE_ID`.
3. El teléfono del cliente va con prefijo, sin signos (ej. `34600111222`).
- Los mensajes iniciados por ti fuera de la ventana de 24 h solo pueden ser plantillas aprobadas y Meta los cobra por mensaje: [VERIFICAR la tarifa vigente para España en la web de Meta].

## Pruebas en local
`echo "SETUP_TOKEN=prueba" > .dev.vars && npm run migrate && npm run dev` y abre `http://localhost:8787`.
Para probar el recordatorio: `npx wrangler dev --test-scheduled` y abre `http://localhost:8787/cdn-cgi/handler/scheduled?cron=0+8+*+*+1`.

## RGPD
- Marca «El cliente aceptó recibir avisos» al crearlo; queda la fecha de consentimiento.
- Los datos son personales (nombre, correo, teléfono, trayectos). Añade política de privacidad y deja claro que hay un tratamiento de datos. Si tienes clientes que son particulares, que lo revise un abogado.
- Los trayectos revelan ubicaciones: no los uses para nada que no sea el cobro.

## Pendiente para una v2
Panel de gastos del vehículo, recuperación de contraseña por correo, pagos con Stripe.
