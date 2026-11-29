# Reglas estrictas de la app de carreras

Estas reglas son obligatorias para cualquier cambio, lo haga una persona o Claude. Su objetivo: que la app publicada **funcione siempre** y que **nunca se pierdan datos**.

## 1. Publicar

1. **Solo se publica con `npm run publicar`.** El antiguo `npm run deploy` está bloqueado a propósito. `deploy:sin-controles` es solo para emergencias y deja constancia de que se saltaron los controles.
2. `publicar` hace, en este orden, y **se detiene al primer fallo** sin tocar producción:
   1. Comprueba que todo está guardado en git: lo publicado tiene que coincidir con un commit.
   2. Ejecuta `npm run verificar`:
      - tipos de TypeScript estrictos;
      - sintaxis del JavaScript del navegador;
      - migraciones solo aditivas;
      - base de datos de prueba desde cero;
      - las pruebas de extremo a extremo.
   3. Guarda el marcador de la base de datos de producción (Time Travel), para poder restaurarla.
   4. Aplica las migraciones pendientes en producción.
   5. Despliega.
   6. **Comprobación de salud:** `/api/health` tiene que responder `ok` con la versión recién publicada, y la portada con 200.
   7. Si la salud falla, hace **vuelta atrás automática** del código (`wrangler rollback`) y muestra el comando para restaurar la base con el marcador.
   8. Anota la publicación en `DESPLIEGUES.md`, que luego se guarda con un commit.
3. **Nunca se publica con pruebas en rojo.** Si una prueba falla, se arregla el código. **Prohibido** borrar, saltar o rebajar una prueba para que pase.
4. Después de publicar, se abre la app en el móvil y se comprueba a mano: el acceso, «Hoy» del conductor y el inicio del cliente.

## 2. Base de datos

1. **Migraciones solo aditivas:** `CREATE TABLE`, `CREATE INDEX` o `ALTER TABLE … ADD COLUMN`. **Prohibido** `DROP`, `RENAME` o reconstruir tablas. `verificar` lo comprueba y bloquea la publicación.
   - Motivo: varias tablas borran en cascada los datos relacionados. Reconstruir la tabla `users` borraría los avisos, las fotos y las invitaciones.
2. Cada migración nueva lleva el número siguiente (`0009_…sql`) y **nunca se edita una ya aplicada**.
3. Los importes van **en céntimos** (enteros), nunca con decimales.
4. Una columna nueva debe tener un valor por defecto que sirva para las filas antiguas.

## 3. Copias de seguridad

1. Copia automática cada lunes en el KV `carreras-copias`. Se guardan las 8 últimas.
2. **Antes de una migración que cambie datos** (un `UPDATE` masivo): «Crear copia» en *Perfil → Copias de seguridad* y descargarla.
3. Una vez al mes, descargar una copia y guardarla fuera de Cloudflare (Drive o correo).
4. Para restaurar, seguir el `README.md`. Restaurar cierra la sesión de todos los usuarios.

## 4. Seguridad y privacidad

1. **Ningún secreto en el repositorio:** ni claves, ni tokens, ni contraseñas. Los secretos van en `wrangler secret put` y los locales en `.dev.vars`, que está en `.gitignore`.
2. **Cada ruta nueva de la API** debe:
   - ir bajo `/api/admin/*` (solo dueño), `/api/drv/*` (solo conductor) o `/api/client/*` (filtrando siempre por el usuario que inició sesión);
   - tener una prueba de permisos en `scripts/pruebas.mjs`.
3. Un cliente **nunca** puede ver datos de otro cliente. Un conductor **nunca** puede ver finanzas, gastos, configuración, copias ni el registro de cambios.
4. La ubicación del conductor **solo** se guarda mientras tiene una carrera «En camino» o «En curso», y se borra al finalizar o al cerrar la jornada.
5. Todo texto que viene del usuario se escapa al mostrarlo (`esc()` en el navegador).
6. No se toca la política de seguridad (CSP) sin una razón y una prueba.

## 5. Código

1. El servidor está en `src/worker.ts`. El navegador está en `public/` y se incrusta en el Worker con `scripts/embed.mjs`. **No se edita `src/static.ts` a mano.**
2. Cualquier función nueva lleva:
   - su prueba en `scripts/pruebas.mjs`;
   - capturas revisadas en móvil (390 px) y en computador.
3. Textos en español, tuteo y sin promesas.
4. Las direcciones y los mapas usan OpenStreetMap (Photon y teselas) con su atribución visible. Si el uso crece mucho, se cambia a un proveedor con plan.

## 6. Si algo falla en producción

1. **Código:** `npx wrangler rollback`, que vuelve a la versión anterior, o el panel: *Worker carreras → Implementaciones*.
2. **Datos:** `npx wrangler d1 time-travel restore carreras --bookmark=<marcador de DESPLIEGUES.md>`.
3. Apuntar qué pasó y añadir una prueba que lo habría detectado.
