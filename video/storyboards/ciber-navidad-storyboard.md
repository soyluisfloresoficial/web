# Storyboard · «Ciberataques antes de Navidad» (20/12/2026)

Composición `LF-CiberNavidad` (`src/lf/videos/CiberNavidad.tsx`). Avatar de Luis en HeyGen («Luis Carlos in modern living», voz «Luis Flores -- 16»), pausas comprimidas a 0,15 s y voz al 106 %: 57,9 s. Imágenes generadas con IA en HeyGen (sin marcas ni personas reales). Música propia de síntesis.

| Tiempo | Voz | Escena |
|---|---|---|
| 0 a 3,5 s | «Tus datos pueden estar en manos de estafadores. Y justo antes de Navidad.» | Avatar + «TUS DATOS, EXPUESTOS» + pegatina «ANTES DE NAVIDAD» |
| 3,5 a 10,2 s | Los cuatro casos | Servidores + panel con Redsys, Agencia Tributaria, Renfe y GLS (fecha de comunicación de cada uno) |
| 10,2 a 15,4 s | Redsys y la OCU | Compra online + campos de tarjeta + contador «≈500.000 · estimación de la OCU» |
| 15,4 a 19,2 s | Renfe | Estación + correo, teléfono y contraseña cifrada |
| 19,2 a 23,2 s | GLS | Paquetes + nombre, dirección y teléfono |
| 23,2 a 26,2 s | Hacienda | Lista de consultas NIF → nombre (4 al 9/12) |
| 26,2 a 31,5 s | «Lo peligroso viene ahora…» | Celular + SMS falsos (ejemplo ficticio) + sello «PARECE REAL. ES FALSO» |
| 31,5 a 32,8 s | «Tres cosas que puedes hacer hoy» | Avatar + «3 COSAS HOY» |
| 32,8 a 45,5 s | Pasos 1 a 3 | Cambio de contraseña, movimientos de tarjeta y enlace tachado + «Escribe tú la dirección oficial» |
| 45,5 a 50 s | 017 | «017 · Ayuda en ciberseguridad · INCIBE» |
| 50 a 58,6 s | CTA | Avatar + comentario «ESTAFA» + «CHECKLIST GRATIS» + soyluisflores.es/recursos |

Fuentes: Estrella Digital (20/12/2026), Diario de Avisos (19/12/2026), El Independiente (19/12/2026).

## V2 · otra voz y otro avatar (24/12/2026)

Mismo guion, escenas y datos. Avatar «Luis the podcast host» (estudio con micrófono) y voz «Luis - Voz», la más expresiva de las seis clonadas (tono de 79 a 122 Hz, frente a 81-99 Hz de la anterior). Pausas en 0,15 s, sin acelerar. El titular del gancho se ve completo desde el primer fotograma y los paneles entran ya montados.

Cortes (s): 0,0, 3,1, 8,8, 13,3, 17,2, 20,9, 24,0, 29,1, 30,8, 34,5, 38,8, 43,7, 48,4. Las escenas se ligan a la posición de su primera palabra en el guion (`INICIO` en `CiberNavidad.tsx`): para otra voz basta con `herramientas/ritmo.py` y `herramientas/alinear.py`.

## Actualización · «Ahora, la DGT» (25/12/2026, LF-CiberDGT)
Mismo avatar y misma voz que la V2, 51,8 s. Escenas ligadas a frases del guion (`frase()`), así que un cambio de voz no obliga a tocar tiempos.
Gancho (avatar) → DGT (carretera y panel) → resto de entidades → «¿Y la IA?» (avatar) → cita del INCIBE → mensajes falsos → «3 cosas hoy» (avatar) → multas, contraseñas, carné y tarjeta → 017 → CTA doble: comentar ESTAFA y seguir.
No se afirma: robo de datos en la DGT ni uso de IA en su ataque (sin confirmar a 25/12/2026).
