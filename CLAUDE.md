# manya-landing-performance

Landing de Manya en Next.js 14 (App Router). La página principal de campañas es `/mapa-de-fugas`
(`app/mapa-de-fugas/MapaDeFugas.jsx`): embudo interactivo + agenda conectada a Supabase, Google Calendar
y un webhook de Make (`lib/agenda/`).

## Comandos

- `npm run dev`: servidor de desarrollo (puerto 3000).
- `npm test`: tests de `tests/**/*.test.mjs` (node:test).
- **No correr `next build` mientras `npm run dev` está abierto**: los dos escriben en `.next` y el
  servidor de desarrollo empieza a dar 404 en `/_next/static/...`. Si pasa: detener dev, borrar `.next`,
  volver a arrancar.

---

## PENDIENTE: migrar el embudo del laboratorio a `/mapa-de-fugas`

> **Estado: esperando aprobación del equipo. NO migrar hasta que el usuario lo confirme explícitamente.**
> Mientras tanto, los cambios del embudo se prueban solo en el laboratorio.

### Dónde está la versión nueva

- Ruta: `/mapa-de-fugas/lab` (`noindex`, sin enlaces desde el sitio). Ya está en `main` (se integró desde
  la rama `feat/mapa-fugas-lab`); la página real `/mapa-de-fugas` todavía usa el embudo anterior.
- `app/mapa-de-fugas/lab/FunnelLab.jsx`: componente (solo la tarjeta del embudo; no envía eventos ni abre la agenda).
- `app/mapa-de-fugas/lab/stages.js`: textos de las 18 etapas (`J`, `JOURNEY_LABELS`) e íconos por etapa (`STAGE_ICONS`).
- `app/mapa-de-fugas/lab/icons.js`: formas de íconos Lucide (ISC), copiadas de `lucide-static@0.460.0`;
  `shopping-cart-x` es propio.
- `app/mapa-de-fugas/lab/funnel-lab.css`: estilos `.lab-*`; reutiliza tokens y piezas de `../mapa-de-fugas.css`.
- **Versión 3 (la que se muestra en `/lab` y se presenta para aprobar):** `lab/FunnelLabV3.jsx` + `lab/funnel-lab-v3.css`
  (clases `.l3-*`). Parte de la versión 1 (que queda en el repo sin mostrarse) y agrega: etapa abierta como
  tarjeta (el trapecio se endereza) con el resto atenuado; selector «Pierdes / Ganas la venta» centrado, con
  pulso en «Ganas»; pregunta «¿Pierdes la venta en esta etapa?» → «Sí, pierdo la venta» / «No, siguiente etapa»;
  íconos que se dibujan, anillos y punto que recorre la línea; con 2+ fugas, «Revisar mis N fugas gratis» dentro
  de la etapa; gota que cae sobre el contador; mapa del paso 3 como embudo solo con las fugas y qué se revisa en
  cada una. Si se aprueba, migrar desde esta versión en lugar de `FunnelLab.jsx`.
  Ojo al migrar: `app/globals.css` aplica `section { padding: 6rem 5% }`; el paso 3 lo anula con `.l3-sum`.
  Y `dangerouslySetInnerHTML` necesita objetos estables (ver `html()` en `FunnelLabV3.jsx`) o los íconos se
  reescriben en cada render y su animación se reinicia.

### Qué cambia respecto del embudo actual (decisiones ya aprobadas por el usuario)

Lectura y estructura:
- Título y bajada en la tarjeta («¿Dónde se te frena la venta?») y pasos numerados: **1** ¿Cómo te compran?,
  **2** Revisa cada etapa, **3** Tu mapa de fugas (aparece al terminar).
- Progreso: solo la barra de 6 segmentos (rosa = fuga, azul = abierta, gris azulado = revisada) + píldora
  «N fugas» cuando hay al menos una. El texto «Etapa X de 6» queda solo para lectores de pantalla.
- Todas las etapas numeradas; estado en el encabezado: navy = abierta, rosa claro + «Fuga» = marcada, ✓ = revisada.
- Una sola decisión por etapa: «¿Te pasa algo parecido?» → **Sí, me pasa** (marca y se queda: muestra
  «En el prediagnóstico: …» + «Siguiente etapa →» + «Quitar marca») / **No, siguiente etapa** (avanza).
  Se eliminan la casilla «Esta se parece a mi caso» y el botón por etapa que abría la agenda.
- La agenda se abre solo desde el paso 3 («Revisar mis N fugas gratis») o desde los CTA generales de la página.
- Una etapa abierta a la vez; al avanzar, scroll suave a la siguiente y el foco del teclado la acompaña.

Panel de cada etapa:
- Sin pregunta larga repetida (el encabezado ya nombra la etapa), sin borde lateral rosa, sin líneas divisorias.
- Pestañas «Pierdes la venta:» / «Ganas la venta:» (subrayado solo en la activa; sin círculos ✕/✓ bajo 380 px).
- Tres pasos sin etiquetas de texto, con ícono de escena por paso. Paso 2 («Pero…») en rosa y negrita con
  insignia «!»; paso 3 en rosa sin negrita. En «Ganas»: paso 2 («Y…») azul negrita, paso 3 verde sin negrita.
- Escritorio (contenedor ≥ 470 px): pasos en 3 columnas alineadas a la izquierda; móvil: en vertical.

Textos:
- Títulos con sujeto claro y frases que se leen como una historia (situación → «Pero…»/«Y…» → desenlace).
  Fuente única: `lab/stages.js`. Las claves `k` de las etapas NO cambiaron.

Movimiento (todo dentro de `prefers-reduced-motion: no-preference`):
- Abrir/cerrar etapa: `grid-template-rows` 0fr⇄1fr (~0.36 s). Se eligió en vez de `interpolate-size` /
  `::details-content` porque esos solo animan en Chromium y el tráfico de iPhone importa.
- Al abrir: el encabezado destella azul → navy y el título sube (ancla la vista); luego los pasos aparecen
  uno por uno con la línea dibujándose (paso 2 ≈ 1.45 s, paso 3 ≈ 2.15 s). Al cambiar de pestaña no hay espera del título.

### Cómo migrar (cuando haya aprobación)

1. Trabajar en una rama nueva desde `main`. Llevar a `MapaDeFugas.jsx` la sección `#embudo` (`.fn-wrap`)
   con la estructura de `FunnelLab.jsx`, conservando: `id="embudo"` (ancla de la sección; el enlace
   «Ver el embudo →» y su animación `flash` ya se quitaron del hero), el parámetro `?recorrido=` y el estado `marked`/`leaks` que usa el resto de la página.
2. Mover textos e íconos (`stages.js`, `icons.js`) junto al componente real y borrar el `J` antiguo de
   `MapaDeFugas.jsx`. Pasar los estilos `.lab-*` a `mapa-de-fugas.css` con nombres definitivos, sin pisar
   las clases existentes (`.stage`, `.panel`, `.tabs2`, etc.) que se dejen de usar: eliminarlas.
3. Conectar el paso 3 a `openBook(...)` (hoy en el lab solo muestra un aviso). `leaks` sigue alimentando
   el contador del sheet, el texto «Llegas con tu mapa:» y `lead.fugas`.
4. **Analítica** (regla del archivo: «No se agregan eventos nuevos» sin aprobación):
   - Mantener `mdf_stage_tab_view` con `stage: s.k` al abrir cada etapa (las claves no cambiaron).
   - `mdf_cta_click` con `location: 'fuga'` deja de existir (se quitó el botón por etapa). Proponer al
     equipo la `location` del CTA del paso 3 (p. ej. `'mapa'`) y avisar que hay que revisar los triggers de GTM.
   - El lab no envía eventos; no copiar eso.
5. **Datos que cambian de valor** con los títulos nuevos (avisar antes de publicar):
   - `lead.fugas` = títulos de las etapas marcadas → llega así al webhook de Make (`mapa_de_fugas_lead` y
     `mapa_de_fugas_booking`), a la descripción del evento de Calendar y al `lead` guardado en Supabase.
     Revisar filtros o rutas de Make que comparen esos textos (p. ej. «¿Te ven?» → «¿Ven tu anuncio?»).
   - Las tarjetas de casos (`CASES[].tag`: «Fuga en ¿Te ven?», «¿Te contactan?», «¿Llegan a la cita?»,
     «¿La reunión avanza?») deben usar los títulos nuevos.
6. Decidir con el usuario si la primera etapa empieza abierta (lab) o cerrada (página actual).
7. Probar en móvil (360 y 400 px) y escritorio: el embudo vive en la columna derecha del hero (sticky
   ≥ 1000 px), más angosta que el lab entre 1000 y 1200 px. Recorrer los 3 recorridos hasta el paso 3 y
   agendar de punta a punta (lead + booking llegan a Make). `npm test` en verde.
8. Al terminar, borrar `app/mapa-de-fugas/lab/` (la ruta del laboratorio es pública aunque no se indexe).
