# App de carreras: instrucciones para Claude

Esta carpeta es una app independiente de la web (Worker `carreras` en Cloudflare, base de datos D1 `carreras`).

**Antes de tocar nada, lee y cumple `REGLAS.md`.** Resumen obligatorio:
- Publica **solo** con `npm run publicar`, después de hacer commit. Nunca uses `wrangler deploy` directamente.
- Si `npm run verificar` falla, no publiques: arregla el código. Prohibido saltar o borrar pruebas.
- Migraciones **solo aditivas** (nada de DROP, RENAME ni reconstruir tablas).
- Cada función nueva lleva su prueba en `scripts/pruebas.mjs` y capturas revisadas.
- Ningún secreto en el repositorio.
- Cada cambio termina con 2 o 3 sugerencias de mejora para el titular.
