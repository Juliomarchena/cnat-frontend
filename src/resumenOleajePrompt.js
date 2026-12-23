import { diasDelAviso, fasesDeZona } from './fasesOleaje';

/**
 * resumenOleajePrompt.js — v1.0
 * Arma los datos y las instrucciones del recuadro OLEAJE::ANÁLISIS. Las cuentas se hacen aquí; la IA solo las explica. MICROHELP © 2026
 */
const NIVEL = ['sin oleaje anómalo', 'ligero', 'moderado', 'fuerte', 'muy fuerte'];
const TRAMO = ['madrugada', 'mañana', 'tarde', 'noche'];
const RUMBO = g => ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'][Math.round((g % 360) / 45) % 8];
const lima = t => new Date(t).toLocaleString('es-PE', { timeZone:'America/Lima', weekday:'long', day:'numeric', hour:'2-digit', minute:'2-digit' });
const cm = m => Math.round(Number(m) * 100);

export function promptResumenOleaje({ mar, estaciones, nombre, ahora = Date.now(), limiteCm = 45 }) {
  const avisos = (mar?.avisos_dhn || []).map(a => {
    const dias = diasDelAviso(a), pos = Math.floor((ahora - 5 * 3600000 - dias[0]) / (6 * 3600000));
    const cuando = i => `${new Date(dias[Math.floor(i / 4)]).toLocaleDateString('es-PE', { timeZone:'UTC', weekday:'long', day:'numeric' })}, ${TRAMO[i % 4]}`;
    const zonas = (a.zonas || []).map(z => {
      const f = fasesDeZona(z, dias), d = c => NIVEL[c.v] + (c.x ? ' por momentos' : '');
      if (!f) return `- ${z.zona}: ${z.detalle}`;
      const cambios = f.map((c, i) => ({ c, i })).filter(({ c, i }) => i === 0 || d(c) !== d(f[i - 1])).map(({ c, i }) => `${cuando(i)}: ${d(c)}`);
      const act = pos >= 0 && pos < f.length ? d(f[pos]) : 'fuera del periodo del aviso';
      return `- ${z.zona} (${z.tramo}): AHORA ${act}. Cambios: ${cambios.join('; ')}.`;
    });
    return `Aviso N.° ${a.numero}, válido del ${a.valido_desde} al ${a.valido_hasta}:\n${zonas.join('\n')}`;
  });
  const est = estaciones.map(r => `- ${nombre(r)}: promedio de 24 h ${cm(r.anomalia_m)} cm sobre lo normal; marea más alta de 24 h ${cm(r.exceso_m)} cm sobre su máximo habitual${cm(r.exceso_m) >= limiteCm ? ' (LLEGÓ AL LÍMITE DE ALERTA)' : cm(r.exceso_m) >= limiteCm - 5 ? ' (muy cerca del límite)' : ''}${Number(r.horas_24h) < 20 ? '; datos incompletos' : ''}`);
  const olas = (mar?.puertos || []).filter(p => mar?.olas?.[p.code]).map(p => { const o = mar.olas[p.code]; return `- ${p.nombre}: ahora ${o.ahora.height_m.toFixed(1)} m cada ${Math.round(o.ahora.peak_period_s)} s; momento más fuerte ${lima(o.maximo.valid_time)}, ${o.maximo.height_m.toFixed(1)} m cada ${Math.round(o.maximo.peak_period_s)} s, del ${RUMBO(o.maximo.direction_deg)}`; });
  const abiertas = (mar?.alertas || []).filter(a => !a.fin).map(a => `${a.nombre} (${a.nivel})`);

  return `Eres ARIA, analista de oleaje de OceanWatch. Resume en lenguaje sencillo, para el operador de guardia, lo que está pasando AHORA con el mar en la costa del Perú y lo que viene. Fecha y hora de Lima: ${lima(ahora)}.

Responde EXACTAMENTE con este formato, en español, sin markdown, sin asteriscos y sin el símbolo ">":
🟢, 🟡 o 🔴 ESTADO: [una frase con la situación general]
• AHORA: [qué pasa en este momento en el norte, el centro y el sur]
• LO QUE VIENE: [cuándo sube, cuándo es más fuerte y cuándo baja, y en qué zona]
• NIVEL DEL MAR: [cuánto está sobre lo normal y qué puertos llegaron o están cerca del límite de ${limiteCm} cm]
CONCLUSIÓN: [qué debe vigilar el operador y cuándo, en una línea]

SEMÁFORO:
- 🔴 si hay una alerta de puerto abierta o el aviso indica oleaje fuerte o muy fuerte AHORA
- 🟡 si hay un aviso vigente o el mar está elevado, sin llegar a lo anterior
- 🟢 si no hay aviso vigente y el mar está normal

REGLAS:
1. Usa solo los datos de abajo. No inventes alturas, horas, puertos cerrados ni daños.
2. El límite de alerta se compara SOLO con «marea más alta sobre su máximo habitual», nunca con el promedio.
3. La ola de la NOAA es mar afuera; no digas que esa altura llega a la playa.
4. No digas que El Niño o la luna causan algo salvo que figure en los datos.
5. En LO QUE VIENE nombra las tres zonas con su cambio. No digas que una zona sigue tranquila si sus datos anuncian un cambio.
6. Frases cortas y completas. Máximo 140 palabras en total.

AVISOS DE LA MARINA (DHN) VIGENTES:
${avisos.join('\n') || 'Ninguno.'}

ALERTAS DE PUERTO ABIERTAS: ${abiertas.join(', ') || 'ninguna'}

NIVEL DEL MAR POR PUERTO (mareógrafos):
${est.join('\n') || 'Sin datos.'}

OLAS PREVISTAS MAR AFUERA (NOAA):
${olas.join('\n') || 'Sin datos.'}`;
}
