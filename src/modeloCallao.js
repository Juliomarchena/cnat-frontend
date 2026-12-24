import M from './modeloCallao.json';

/**
 * modeloCallao.js — v1.1
 * Emulador de la tesis doctoral para el Callao: un proceso gaussiano entrenado con 1000 tsunamis simulados con GeoClaw.
 * Da la altura máxima frente a La Punta (13 m de fondo) y el primer movimiento del mar. Corre aquí mismo, sin servidor.
 * Vale solo donde se entrenó: sismos de contacto entre placas, magnitud 7.5 a 9.0, entre 10° y 14° de latitud sur.
 */
const R = Math.PI / 180;
export const DOMINIO = { mw:[7.5, 9.0], lat:[-14, -10] };
// En 8 de cada 10 simulaciones la altura quedó entre estos factores (400 casos de la serie E, 40 veces cada uno):
// preliminar = una sola agencia (magnitud ±0.2, lugar ±50 km); confirmado = dos agencias (±0.1, ±15 km), con la falla típica.
// Frente a lo que midió el mareógrafo de La Punta el error es mayor: 1966, 0.7 contra 2.0 m; 1974, 2.8 contra 0.9; 2007, 0.9 contra 1.1.
export const MARGEN = { preliminar:[0.45, 2.1], confirmado:[0.6, 1.55] };

const km = (a, b, c, d) => { const s = Math.sin((c - a) * R / 2) ** 2 + Math.cos(a * R) * Math.cos(c * R) * Math.sin((d - b) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
const cuenta = (m, f) => {
  const z = f.map((v, i) => (v - m.media[i]) / m.esc[i]);
  let s = 0;
  for (let j = 0; j < m.a.length; j++) {
    let q = 0; const x = m.x[j];
    for (let i = 0; i < z.length; i++) { const u = (z[i] - x[i]) / m.l[i]; q += u * u; }
    const d = Math.sqrt(3 * q); s += (1 + d) * Math.exp(-d) * m.a[j];
  }
  return Math.exp(m.c * s * m.ys + m.y0);
};
/** Longitud donde el contacto entre las placas está a 25 km de profundidad, en esa latitud */
export const lonContacto = lat => { let i = 0; while (i < M.lat.length - 2 && lat > M.lat[i + 1]) i++; const t = (lat - M.lat[i]) / (M.lat[i + 1] - M.lat[i]); return M.lon25[i] + t * (M.lon25[i + 1] - M.lon25[i]); };
export const enDominio = (mw, lat, lon) => mw >= DOMINIO.mw[0] && mw <= DOMINIO.mw[1] && lat >= DOMINIO.lat[0] && lat <= DOMINIO.lat[1] && Math.abs(lon - lonContacto(lat)) <= 1.2;

export function estimar(mw, lat, lon = lonContacto(lat), prof = 25, margen = 'preliminar') {
  const f = [mw, km(lat, lon, ...M.mareografo), Math.min(50, Math.max(15, prof)), 17.5, 0, 0, 0];   // falla típica del tramo: a los minutos no se conoce la real
  const altura = cuenta(M.altura, f), [a, b] = MARGEN[margen];
  return { altura, min:altura * a, max:altura * b };
}
