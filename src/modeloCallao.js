import M from './modeloCallao.json';

/**
 * modeloCallao.js — v1.0
 * Emulador de la tesis doctoral para el Callao: un proceso gaussiano entrenado con 1000 tsunamis simulados con GeoClaw.
 * Da la altura máxima frente a La Punta (13 m de fondo) y el primer movimiento del mar. Corre aquí mismo, sin servidor.
 * Vale solo donde se entrenó: sismos de contacto entre placas, magnitud 7.5 a 9.0, entre 10° y 14° de latitud sur.
 */
const R = Math.PI / 180;
export const DOMINIO = { mw:[7.5, 9.0], lat:[-14, -10] };
// Con lo que se sabe a los pocos minutos (magnitud ±0.2, lugar ±50 km), en 8 de cada 10 casos la altura quedó entre estos factores
export const RANGO = [0.42, 2.1];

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

export function estimar(mw, lat, lon = lonContacto(lat)) {
  const f = [mw, km(lat, lon, ...M.mareografo), 25, 17.5, 0, 0, 0];          // falla típica del tramo: a los minutos no se conoce la real
  const altura = cuenta(M.altura, f), o = M.ola_mayor_min[Math.min(M.ola_mayor_min.length - 1, Math.max(0, Math.floor((mw - 7.5) / 0.25)))];
  return { altura, min:altura * RANGO[0], max:altura * RANGO[1], llegada:cuenta(M.llegada, f), olaMayor:[o[1], o[2]] };
}
