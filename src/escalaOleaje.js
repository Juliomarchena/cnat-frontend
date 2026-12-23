import { diasDelAviso, fasesDeZona } from './fasesOleaje';

/**
 * escalaOleaje.js — v1.0 · Cruce del aviso de la DHN con los modelos de olas, por zona y tramo de 6 horas. MICROHELP © 2026
 * Método fijado en docs/METODO_comparacion_oleaje_v1.2.txt. Se mide coincidencia entre pronóstico y modelos, no acierto.
 */
export const DESDE_LIGERO = 1.15;
export const nivelDeRazon = (r, ligero = DESDE_LIGERO) => r == null ? null : r < ligero ? 0 : r < 1.5 ? 1 : r < 2 ? 2 : r <= 3 ? 3 : 4;
const dia = t => new Date(t).toISOString().slice(0, 10);
const zonaDe = z => String(z.zona).split(/\s+/).pop().toLowerCase();

/** Mismo recorte que usa el servidor: «a) Litoral Norte (…): …» */
export function zonasDelTexto(texto) {
  return [...String(texto || '').matchAll(/[a-c]\)\s*(Litoral\s+\w+)\s*(\([^)]*\))?\s*:?\s*(.*?)(?=\s[a-c]\)\s*Litoral|\s\d\.\s|$)/g)]
    .map(m => ({ zona:m[1], tramo:(m[2] || '').replace(/[()]/g, ''), detalle:m[3].trim().slice(0, 1200) }));
}

/** Nivel de la DHN por zona, día y tramo. Si dos avisos cubren un tramo manda el que empezó después. */
export function nivelesDHN(avisos) {
  const out = {};
  [...avisos].filter(a => a.valido_desde && a.valido_hasta && a.valido_hasta >= a.valido_desde).sort((a, b) => (a.valido_desde < b.valido_desde ? -1 : 1)).forEach(a => {
    const dias = diasDelAviso(a);
    (a.zonas || zonasDelTexto(a.texto)).forEach(z => {
      const f = fasesDeZona(z, dias), k = zonaDe(z);
      dias.forEach((d, i) => { for (let t = 0; t < 4; t++) out[`${k}|${dia(d)}|${t}`] = f ? { v:f[i * 4 + t].v, aviso:a.numero } : null; });
    });
  });
  return out;
}

/** filas: [{ modelo, zona, dia, razones:[4] }] → pares comparables. */
export function cruzar(avisos, filas, ligero) {
  const d = nivelesDHN(avisos), pares = [];
  filas.forEach(f => (f.razones || []).forEach((r, t) => {
    const a = d[`${f.zona}|${f.dia}|${t}`], m = nivelDeRazon(r == null ? null : Number(r), ligero);
    if (a && m != null) pares.push({ modelo:f.modelo, zona:f.zona, dia:f.dia, t, dhn:a.v, mod:m, aviso:a.aviso });
  }));
  return pares;
}

/** Resumen de coincidencia. kappa: ponderado cuadrático (0 = lo que daría el azar, 1 = iguales). */
export function resumir(pares) {
  const n = pares.length; if (!n) return null;
  const c = f => pares.filter(f).length, K = 5, O = Array.from({ length:K }, () => Array(K).fill(0));
  pares.forEach(p => { O[p.dhn][p.mod]++; });
  const fila = O.map(r => r.reduce((a, b) => a + b, 0)), col = O[0].map((_, j) => O.reduce((a, r) => a + r[j], 0));
  let num = 0, den = 0;
  for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) { const w = (i - j) ** 2; num += w * O[i][j]; den += w * fila[i] * col[j] / n; }
  return { n, igual:c(p => p.dhn === p.mod) / n, cerca:c(p => Math.abs(p.dhn - p.mod) === 1) / n, menor:c(p => p.mod < p.dhn) / n, mayor:c(p => p.mod > p.dhn) / n, kappa:den ? 1 - num / den : null, tabla:O };
}
