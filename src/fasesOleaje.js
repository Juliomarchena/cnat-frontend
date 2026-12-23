/**
 * fasesOleaje.js — v1.0
 * Convierte el texto de cada zona del aviso de la DHN en tramos de 6 horas
 * (madrugada, mañana, tarde y noche) con su intensidad. MICROHELP © 2026
 *
 * Niveles: 0 sin oleaje anómalo · 1 ligero · 2 moderado · 3 fuerte · 4 muy fuerte.
 * Si el texto no se entiende devuelve null: la pantalla remite al detalle y nunca lo muestra como «normal».
 */
const NIVEL  = { 'muy fuerte':4, fuerte:3, moderado:2, moderada:2, ligero:1, ligera:1 };
const TRAMO  = { madrugada:0, 'mañana':1, tarde:2, noche:3 };
const DIA_MS = 86400000;
const RE = /(?<nivel>muy fuerte|fuerte|moderad[oa]|liger[oa]|condiciones normales)|(?:(?<t1>madrugada|mañana|tarde|noche)\s+(?:del?\s+)?(?:l?a?\s*)?)?(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\s+(?<dia>\d{1,2})|(?<t2>madrugada|mañana|tarde|noche)(?<mismo>\s+del\s+mismo\s+d[ií]a)?/gi;

const utc = s => Date.parse(`${s}T00:00:00Z`);

/** Días del aviso, en milisegundos UTC. */
export function diasDelAviso(a) {
  const d = utc(a.valido_desde), h = utc(a.valido_hasta), out = [];
  for (let t = d; t <= h && out.length < 14; t += DIA_MS) out.push(t);
  return out;
}

function parseTexto(texto, dias) {
  const n = dias.length * 4, desde = dias[0];
  // Número de día → posición respecto del inicio (cubre cambios de mes)
  const posDia = num => { for (let k = 0; k <= 20; k++) for (const s of [k, -k]) if (new Date(desde + s * DIA_MS).getUTCDate() === num && s >= -10) return s; return null; };
  const ev = []; let dia = null;
  for (const m of texto.matchAll(RE)) {
    const g = m.groups;
    if (g.nivel) {
      const antes = texto.slice(Math.max(0, m.index - 45), m.index).toLowerCase();
      ev.push({ k:'n', v: NIVEL[g.nivel.toLowerCase()] || 0, inter: /intermiten|episodio|por momentos/.test(antes.split(',').pop()) });
    } else {
      if (g.dia) dia = posDia(Number(g.dia));
      const tr = (g.t1 || g.t2 || '').toLowerCase();
      if (dia === null) continue;
      const antes = texto.slice(Math.max(0, m.index - 14), m.index).toLowerCase();
      ev.push({ k:'t', ini: dia * 4 + (tr ? TRAMO[tr] : 0), fin: dia * 4 + (tr ? TRAMO[tr] : 3), hasta: /(hasta|\sy)\s+(el|la)?\s*$/.test(antes), sigue: /(desde|partir de)\s+(el|la)?\s*$/.test(antes) });
    }
  }
  if (!ev.some(e => e.k === 'n')) return null;
  // Cada celda: v = intensidad, x = true si es intermitente
  const celdas = Array.from({ length:n }, () => ({ v:0, x:false })); let ultimo = 0;
  const pinta = (a, b, v, x = false) => { for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) celdas[i] = { v, x }; };
  for (let i = 0; i < ev.length; i++) {
    if (ev[i].k !== 'n') continue;
    const ts = []; for (let j = i + 1; j < ev.length && ev[j].k === 't'; j++) ts.push(ev[j]);
    // «moderado, con intermitencia de fuerte, desde…»: el momento vale para las dos intensidades
    if (!ts.length && ev[i + 1]?.inter) for (let j = i + 2; j < ev.length && ev[j].k === 't'; j++) ts.push(ev[j]);
    const ini = ts.find(t => !t.hasta), fin = ts.find(t => t.hasta);
    const primero = !ev.slice(0, i).some(e => e.k === 'n');
    if (!ini && !primero && !fin && !ev[i].inter) return null;          // intensidad sin momento: no se adivina
    const persiste = primero && /persist|contin|mantien/i.test(texto.slice(0, 60));
    const a = persiste || !ini ? (primero ? 0 : ultimo) : ini.ini;
    if (ev[i].inter) pinta(a, fin ? fin.fin : ini && !ini.sigue ? ini.fin : n - 1, ev[i].v, true);
    else { pinta(a, n - 1, ev[i].v); if (fin) pinta(fin.fin + 1, n - 1, 0); }
    ultimo = Math.max(ultimo, a);
  }
  return celdas;
}

/** Intensidad por tramo de 6 horas para una zona. Si el aviso la divide en sectores, manda el más fuerte. */
export function fasesDeZona(zona, dias) {
  const partes = String(zona.detalle || '').split(/(?:^|\s+)(?:[?•o]\s+)?(?=Al sur de )/).filter(s => s.trim().length > 8);
  const r = partes.map(p => parseTexto(p, dias));
  if (!r.length || r.some(x => !x)) return null;
  return r[0].map((_, i) => r.map(x => x[i]).reduce((m, c) => (c.v > m.v ? c : m)));
}
