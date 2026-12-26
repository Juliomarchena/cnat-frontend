# CHANGELOG — cnat-frontend
**Repositorio:** github.com/Juliomarchena/cnat-frontend  
**URL producción:** https://cnat-frontend.vercel.app  
**Stack:** React 18 + Create React App + Recharts + Leaflet + Vercel

---

## [v3.13.2] — 25/12/2026 · Pantalla adaptable (responsive)
- OceanWatch se acomoda al ancho de la pantalla (`useAnchoVentana.js` v1.0). En un monitor grande (1900 px o más) todo queda exactamente igual.
- En laptop, el panel derecho del MAPA ocupa la mitad de la pantalla (antes medía siempre 1020 px y dejaba el mapa en una franja angosta); en las demás pestañas, entre 300 y 420 px.
- En celular, todo va en una sola columna: encabezado en varias líneas, mapa arriba y paneles debajo.
- Se reacomodan cuando no caben: analítica, boyas, mareógrafo, el panel derecho de TSUNAMI, las tarjetas de alertas DHN y de fuentes IGP, y la pantalla de ingreso.
- No cambian letras, colores ni contenidos.

## [v3.13.1] — 24/12/2026 · Gráfico y mapa alineados
- El gráfico y el mapa del Callao quedan a la misma altura en cualquier pantalla (`EstimacionCallao.jsx` v2.1, `MapaInundacion.jsx` v1.2).
- La magnitud se mueve con una barra sobre el eje del gráfico, la profundidad con otra barra debajo, en violeta, y el lugar del sismo y la zona del mapa se eligen en listas desplegables.
- Los 17 refugios de La Punta están siempre a la vista; 15 aparecen en verde al acercar el mapa (`refugiosLaPunta.js` v1.0).

## [v3.13.0] — 24/12/2026 · Mapa de inundación del Callao
- TSUNAMI: el modelo de la tesis (`EstimacionCallao.jsx` v2.0) pasa debajo del simulador, con el gráfico a la izquierda y a la derecha un mapa de Santa Rosa a Conchán (`MapaInundacion.jsx` v1.0) que muestra hasta dónde entraría el mar y desde qué minuto.
- El mapa tiene botones para acercarse a cada zona. Los controles quedan siempre a la vista, también con un sismo real.
- El lugar del sismo se elige con botones; se agrega la profundidad. Con un sismo real se llena solo y distingue dato preliminar (una agencia) de confirmado (dos).
- Los niveles por altura ya no se llaman Aviso, Alerta y Alarma: la alarma la define la tabla de la Marina, y se dice en el cuadro.
- Se muestra cuánto se ha equivocado el modelo con los tsunamis reales de 1966, 1974 y 2007.

## [v3.12.0] — 23/12/2026 · El modelo de la tesis en TSUNAMI
- TSUNAMI: «¿Qué llegaría al Callao?» (`EstimacionCallao.jsx` v1.0, `modeloCallao.js` v1.0, `modeloCallao.json`). Emulador de la tesis doctoral, entrenado con 1000 simulaciones. Se llena solo con un sismo real fuerte y, mientras, permite probar.
- El simulador de Tohoku, Iquique y los demás queda igual. No enciende la sirena ni manda avisos.

## [v3.11.1] — 23/12/2026
- El registro de desbordes explica que se llena solo con la prensa y muestra los medios de cada caso (`RegistroDesbordes.jsx` v1.1).

## [v3.11.0] — 23/12/2026 · Registro de desbordes
- «Registro de desbordes reales», plegado al final del pronóstico de OceanWatch (`RegistroDesbordes.jsx` v1.0). Un administrador agrega o anula; nada se borra.
- Los límites amarillo y rojo llegan del servidor, que los aprende cada domingo.

## [v3.10.0] — 23/12/2026 · ¿Podría salirse el mar?
- OLEAJE: recuadro «¿Podría salirse el mar?» en la franja de OceanWatch, con los puertos, los días y las horas en que la marea alta coincide con la ola larga (`EstimacionOleaje.jsx` v2.2).
- La franja pasa a semáforo: verde cuando no pasa nada, amarillo y rojo; cada parte lleva su leyenda.
- Un solo cuadro a la vista: tres líneas en el tiempo (norte, centro y sur), hora por hora, que cambian de color al cruzar cada límite, y debajo el cuadro por puerto con día y hora. Lo demás pasa a «Ver el detalle».
- El pronóstico de OceanWatch pasa debajo del aviso de la Marina y de la tabla de la NOAA (`PanelOlas.jsx` v1.3).
- No enciende la sirena ni manda avisos.

## [v3.9.1] — 23/12/2026 · La ola larga y su efecto en la costa

### Agregado
- `EstimacionOleaje.jsx` v2.1: agitación del agua en la costa frente a lo habitual, por zona y a 5 días. Necesita el backend v2.8.0; sin él, la franja se ve como antes.

---

## [v3.9.0] — 23/12/2026 · Pronóstico de oleaje de OceanWatch

### Agregado
- `EstimacionOleaje.jsx` v2.0: franja debajo del aviso de la Marina con la ola esperada en metros y frente a lo normal, hoy y 5 días, por zona. Necesita el backend v2.7.0; si no hay dato reciente, no se muestra.

---

## [función vigia v5] — 23/12/2026 · VIGÍA incluye los sismos del IGP

### Corregido
- Decía «no hubo sismos en el Perú» porque solo miraba los 50 más fuertes del mundo y nunca los reportes del IGP. Ahora busca aparte los del Perú, suma el IGP, quita repetidos y usa la hora de Lima.

---

## [v3.8.2] — 23/12/2026 · La IA solo responde con sesión iniciada

### Seguridad
- `llamarIA.js` v1.0: todas las consultas a ARIA envían la sesión del usuario.
- Funciones `aria` v5 y `vigia` v4: exigen un usuario activo; `aria` limita el tamaño de cada pedido.
- `supabase/sql/seguridad_v1_0.sql`: solo el servidor escribe en la base de datos; quien se registre entra como solo lectura e inactivo. Incluye el archivo para volver atrás.

### Orden para publicar
1. Página. 2. Funciones. 3. SQL.

---

## [v3.8.1] — 23/12/2026 · Colores del mapa de temperatura

### Modificado
- Escala como la de los mapas de noticias (celeste, blanco, amarillo, naranja, rojo) con franjas de medio grado, y leyenda en barra de color.

---

## [v3.8.0] — 23/12/2026 · Temperatura del mar

### Agregado
- Pestaña TEMPERATURA (`ModuloTemperatura.jsx`, `temperaturaMar.js` v1.0): mapamundi centrado en el Pacífico con la temperatura del mar por franjas, frente a lo normal o en °C. Zonas Niño 1+2 y Niño 3.4, seis puertos, valor al tocar el mar y comparación con hace 1, 2 y 3 meses.
- Fuente: NASA GIBS, análisis diario GHRSST MUR v4.1. Libre y sin llave. Las franjas y los números salen del valor de cada píxel, según la tabla de colores de la NASA.

### Modificado
- Las pestañas ocupan menos ancho para que quepa la nueva.
- ARIA::OLEAJE escribe casi tres veces más lento, para leer mientras escribe.

---

## [v3.7.0] — 23/12/2026 · Más fuentes oficiales del Pacífico

Requiere el backend v2.6.0.

### Agregado
- FEED SÍSMICO, mapa y ARIA reciben sismos de Japón (JMA), Indonesia (BMKG) y Australia, con su bandera.
- ALERTAS y ARIA reciben los boletines de tsunami de Japón (JMA), Ecuador (INOCAR) y Colombia (DIMAR).

### Modificado
- El número rojo de ALERTAS cuenta solo avisos de tsunami vigentes; los boletines informativos se ven en la pestaña, en gris.
- FUENTES: cada fuente figura EN LÍNEA según su propio ritmo de lectura, y las retiradas ya no se muestran. Nuevo estado: SIN DATOS RECIENTES.
- `criterioSirena.js` v1.1: un sismo informado solo por Indonesia no hace sonar la sirena, porque sus magnitudes preliminares suelen ser altas; se espera a USGS.

---

## [v3.6.0] — 23/12/2026 · Simulador: la ola y el reloj llegan juntos

### Corregido
- `TsunamiTracker.jsx` v4.1 — el dibujo de la ola, el reloj, los km restantes y el aviso «LLEGÓ» usaban cálculos distintos (en Tohoku la ola dibujada tocaba el Callao unas 2 horas simuladas antes que el reloj, y el aviso verde salía unas 2 horas después). Ahora comparten una sola velocidad y la distancia sobre la Tierra redonda. Las horas estimadas de llegada y las alturas no cambian.
- La ola se dibuja solo sobre el mar y su primera cresta alcanza todos los puertos peruanos.
- Iquique y Maule se abren con el Perú dentro del encuadre.
- `ResumenOleaje.jsx` v1.1 — ARIA::OLEAJE escribe letra por letra cada vez que se entra a OLEAJE; no pide otro texto a la IA por eso.

---

## [v3.5.1] — 22/12/2026 · Botoncito Centrar

### Cambiado
- El botón que centra el mapa en el Perú pasa a ser pequeño, dice «Centrar», no lleva bandera y va abajo a la izquierda del mapa (MAPA y OLEAJE).

---

## [v3.5.0] — 22/12/2026 · Sirena de sismos fuertes

### Agregado
- `AlertaSismo.jsx`, `sirena.js` y `criterioSirena.js` (v1.0) — sirena de 10 segundos, aviso rojo y el mapa vuela al lugar, que parpadea. Límites: 5.5 en el Perú, 7 en el Pacífico y 7.5 en cualquier parte. Una vez por sismo, aunque lo informen dos fuentes.
- Campanita en el encabezado: muestra si el navegador permite el sonido y prueba la sirena.

### Corregido
- El sonido no se reactivaba cuando el navegador lo bloqueaba. Los sismos del IGP nunca activaban la alarma.
- TSUNAMI: SIMULAR sin sismo elegido inicia la demostración marcada; antes el mapa quedaba negro.
- TSUNAMI: el mapamundi se ve desde que se abre la pestaña, aunque no haya un sismo elegido.
- TSUNAMI: el mapa de continentes se guarda en `public/geo`; antes se bajaba de una página externa y podía no aparecer.
- TSUNAMI: la flecha y el frente principal de la ola van hacia el océano; antes apuntaban al continente. Tiempos y alturas no cambian.

---

## [v3.4.0] — 22/12/2026 · Mapa de oleaje, botón PERÚ y marca

### Agregado
- `MapaOleaje.jsx` (v1.0) — en OLEAJE: mapa del Perú con la costa pintada según la intensidad que anuncia la DHN y los puertos con la ola prevista (NOAA).
- `ResumenOleaje.jsx` y `resumenOleajePrompt.js` (v1.0) — recuadro ARIA::OLEAJE al lado del mapa: la IA resume qué pasa ahora, qué viene y qué vigilar. Se renueva cada hora y al cambiar el aviso o las alertas; las cuentas se hacen en el código.
- `FeedSismico.jsx` (v1.0) — FEED SÍSMICO incluye los reportes del IGP de 7 días, en rojo y blanco y con la hora real del sismo; también salen en el mapa. Antes la lista los excluía.
- `Bandera.jsx` (v1.0) — bandera del país en cada sismo (`public/flags`, flag-icons, MIT). Probado con 1714 lugares: 1701 con bandera; el resto es alta mar.
- Botón «PERÚ», rojo y blanco, en MAPA y en OLEAJE: centra el mapa en el Perú.
- `Marca.jsx` (v1.0) — «OceanWatch» en cursiva (Pacifico, licencia OFL) y dos colores, con el logotipo oficial de MICROHELP. Se usa en el encabezado y en el ingreso.

### Modificado
- Encabezado: MICROHELP a la izquierda, OceanWatch al centro y los seis indicadores en pequeño, tres a cada lado. «OPERATIVO» pasa a ser un foquito verde o rojo. Todas las pestañas ganan unos 100 píxeles de alto.
- `AutoReport.jsx` — el recuadro de la primera página se llama ARIA::ANÁLISIS: ARIA analiza lo que pasa ahora; VIGÍA busca en el historial.
- `ModuloOleaje.jsx` (v1.3) — la franja de situación y conteo de estaciones queda en una sola línea bajo el título.
- La lista ya no se corta en 100 sismos: muestra los 7 días. Requiere backend v2.5.2 para los IGP de toda la semana; con uno anterior muestra los últimos cinco.
- `GraficoOleaje.jsx` (v1.1) — la silueta de la costa pasa a ser el mapa.
- Ícono de la pestaña del navegador: `favicon.svg`. `oceanwatch-logo.png` queda en `public/` sin uso.

---

## [v3.3.0] — 22/12/2026 · El aviso de oleaje de un vistazo

### Agregado
- `GraficoOleaje.jsx` (v1.0) — en OLEAJE, dentro del aviso de la DHN: costa pintada por zonas y línea de tiempo por tramos de 6 horas, con la hora actual.
- `NivelPuertos.jsx` (v1.0) — en OLEAJE: una barra por puerto con la marea más alta de 24 horas sobre su máximo habitual y la raya del límite de alerta (45 cm).
- `fasesOleaje.js` (v1.0) — lee la intensidad y las fechas del texto del aviso. Probado con 59 avisos: 145 de 147 zonas entendidas; las que no se entienden remiten al detalle, nunca aparecen como normales.

### Modificado
- `PanelOlas.jsx` (v1.1) — incluye el gráfico. Requiere backend v2.5.1 para los avisos de texto largo.

---

## [v3.2.0] — 22/12/2026 · Estado del mar en MAPA

### Agregado
- `AvisoMar.jsx` (v1.0) — ventana celeste en todas las pestañas: nivel del mar alto por puerto (abre su mareógrafo) y aviso especial de oleaje vigente de la DHN (abre OLEAJE). Una vez por aviso.
- `PanelOlas.jsx` (v1.0) — en OLEAJE: aviso oficial por zonas, olas previstas de la NOAA y subida estimada en playa.
- MAPA: puertos peruanos con punto cuadrado según el nivel del mar; al tocarlo se abre su mareógrafo.

### Modificado
- `ModuloOleaje.jsx` (v1.1) — lo normal pasa a ser agosto 2025 – febrero 2026, antes de El Niño. La referencia anterior, desde abril de 2026, ya venía elevada.
- Recalculo mensual de lo normal (migración `mar_v1_3`, día 2 de cada mes, 3:30 a. m. de Lima): usa los últimos 24 meses normales de cada puerto y deja fuera los que se apartan más de 10 cm de la referencia fija. Historial en `sea_level_months` y `sea_level_params_hist`.
- Migraciones en Supabase: `mar_v1_0`, `mar_v1_1`, `mar_v1_2` (tablas `dhn_avisos`, `wave_forecast`, `sea_level_reference`, `sea_level_params`, `sea_level_alerts`).

---

## [v3.1.1] — 22/12/2026 · Aviso de sismos IGP en todas las pestañas

### Corregido
- `AvisoIGP.jsx` (v1.0) — la ventana «IGP — SISMO DETECTADO» sale de `PanelIGP.jsx` y se monta en `App.js`: aparece en todas las pestañas, incluidas MAPA, TSUNAMI, MAREOGRAFO y OLEAJE.
- Reconoce cada tweet nuevo por su identificador. Antes comparaba la cantidad de la lista, que siempre es 5, y no avisaba de los nuevos.
- Cada sismo se avisa una sola vez por navegador; cambiar de pestaña ya no repite avisos. El aviso muestra también la fecha.

---

## [v3.1.0] — 26/11/2026 · Pestaña 🌊 OLEAJE

### Agregado
- `ModuloOleaje.jsx` (v1.0) — pestaña **🌊 OLEAJE**, ubicada junto a MAREOGRAFO:
  - Tabla de estaciones mareográficas peruanas (norte → sur) con la subida del nivel medio de las últimas 24 h y la pleamar frente al máximo habitual (percentil 99) de cada estación.
  - Estados: MUY ELEVADO, ELEVADO, NORMAL, REVISAR SENSOR y SIN DATOS (criterio de pantalla, no aviso oficial).
  - Botón **📄 PEDIR REPORTE DE OLEAJE**: ARIA redacta el reporte por sectores (norte, centro, sur) vía la Edge Function `aria`.
  - Botones **⧉ COPIAR** e **🖨 IMPRIMIR / PDF** para el reporte.
  - Lectura automática cada 10 minutos y botón ↻ ACTUALIZAR.
- `supabase/nivel_mar_comparado_v1.0.sql` — función de solo lectura `public.nivel_mar_comparado()` (SECURITY INVOKER, ejecutable solo por usuarios autenticados). Ya aplicada en Supabase el 26/11/2026.

### Modificado
- `App.js` — import de `ModuloOleaje`, pestaña `oleaje` en la barra, color `#38bdf8`, ancho completo.

---

## [v3.0.0] — 26-27/05/2026

### Agregado
- `ModuloIGP.jsx` — Módulo de inteligencia IGP con 3 vistas:
  - **⚡ Comparativa cruzada** — mismo sismo en IGP vs USGS con delta de magnitud y estado CONFIRMADO/DISCREPANCIA/SOLO IGP
  - **📡 Canales IGP** — tarjetas de estado para Web, Twitter x2, Telegram, USGS
  - **🐦 Tweets en vivo** — feed de tweets IGP parseados con magnitud, lugar, coordenadas
  - KPIs: tweets IGP, sismos locales, fuente USGS, cruces OK, sin cruce
  - Auto-refresh cada 30s
- `PanelIGP.jsx` — Panel sidebar con tweets IGP, blink animado y popup emergente con barra de cierre automático 10s
- `App.js` actualizado:
  - Import `ModuloIGP` y `PanelIGP`
  - `setInterval(fetchData, 30000)` — auto-refresh de datos cada 30 segundos
  - `FuentesTab` con botón toggle **◈ INTELIGENCIA IGP** que muestra `ModuloIGP`
  - `PanelIGP` en ambos sidebars (MAPA y otras tabs)
  - `API_BASE` como constante separada para pasarla a `ModuloIGP`

### Commits
| Commit | Descripción |
|--------|-------------|
| `4233fce` | feat: ModuloIGP integrado en FUENTES - comparativa cruzada IGP/USGS |
| `1ef603a` | fix: quitar simbolos > de cada linea ARIA |
| `f0f9539` | feat: ARIA v3.3 orden cronologico + panel ampliado 360px |
| `66cea22` | fix: eliminar horasAtras duplicado |
| `cfcd80f` | feat: AutoReport v3.2 formato tabla + blink 3 dias |

---

## [v2.2.0] — 22/05/2026

### Agregado
- `FuentesTab` — componente completo con estados inteligentes:
  - `EN LÍNEA` (⚙️ girando + pulso verde)
  - `EN ESPERA` (⏳ animado amarillo)
  - `ERROR` (⛔ rojo + botón EJECUTAR)
  - `EN CONSTRUCCIÓN` (🔧 gris)
  - Orden visual por prioridad de estado
  - Botón **EJECUTAR NOTICIAS** para BBC/NYT/WaPo
  - Botón **FETCH GENERAL**
  - Botón **RESUMEN VIGÍA**
  - Muestra `descripcion` y `fetch_mode` de cada fuente desde Supabase
- `VigiaResumenCRT` — componente CRT:
  - Fondo negro, letras verdes fosforescentes Courier New
  - Scanlines con CSS repeating-linear-gradient
  - Efecto typewriter a 10ms/carácter con cursor █ parpadeante
  - Animación PROCESANDO con puntos suspensivos en amarillo
  - Borde cambia verde→amarillo durante procesamiento
  - Fecha/hora exacta de emisión del boletín
  - Score de relevancia con color semáforo

### Commits
| Commit | Descripción |
|--------|-------------|
| `04c0173` | FASE 2: Pestaña FUENTES actualizada |
| `556a133` | FASE 2: Fuentes con iconos animados y estados inteligentes |
| `63d5f45` | FASE 2: VIGÍA typewriter real + fecha/hora emisión |
| `1f70bb2` | FASE 2: VIGÍA estilo CRT + ejecutar noticias |
| `ca92641` | VIGÍA: typewriter 10ms, interlineado compacto 1.4 |
| `(último)` | VIGÍA: procesando inmediato con puntos animados |

---

## [v2.1.0] — 19-21/05/2026

### Agregado
- `ModuloAlertasDHN` — módulo alertas con clasificación DHN
- `ModuloVIGIA` — asistente VIGÍA con Edge Function swift-worker
- `ModuloARIA` — asistente ARIA con prompt jerárquico primera plana
- `AutoReport` — mini-reporte CRT auto-refresh 5min, exportado como named export
- `TsunamiTracker` — mapa SVG proyección Pacífico con datos USGS reales
- `TideGaugeMap` — mapa Leaflet mareógrafo con IOC/SLSMF API
- `PacificMapLeaflet` — mapa Leaflet reemplazando SVG estático. CartoDB dark, marcadores pulsantes
- Helper `apiFetch()` centralizado con JWT Supabase
- Autenticación completa con roles: admin / operador / readonly
- Tab USUARIOS con gestión de roles
- Tab TSUNAMI con modelo de propagación
- Tab MAREOGRAFO con curva de nivel del mar por estación

### Estado al 22/05/2026
- 18/20 fuentes activas
- Sistema CNAT v2.2.0 en producción

---

## Módulos actuales en src/

| Archivo | Descripción |
|---------|-------------|
| `App.js` | Componente principal. Todos los tabs y sidebar |
| `ModuloARIA.jsx` | Asistente ARIA (IA conversacional) |
| `ModuloVIGIA.jsx` | Asistente VIGÍA (Edge Function) |
| `ModuloAlertasDHN.jsx` | Alertas con clasificación DHN |
| `ModuloIGP.jsx` | Inteligencia fuentes IGP ← NUEVO |
| `PanelIGP.jsx` | Panel sidebar tweets IGP ← NUEVO |
| `AutoReport.jsx` | Mini-reporte CRT automático |
| `TsunamiTracker.jsx` | Simulador propagación tsunami |
| `TideGaugeMap.jsx` | Mapa mareógrafo Pacífico |
| `supabaseClient.js` | Cliente Supabase |

---

## Pendientes prioritarios

1. 🔴 ARIA auto-regeneración — `useEffect` con deps en `data` prop (20 min)
2. 🟡 `ModuloIGP` — mostrar datos cuando lleguen tweets reales del IGP (automático al resolver backend)
3. 🟢 Indicador visual de último refresh en header (30 min)
