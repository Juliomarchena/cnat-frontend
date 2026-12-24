import D from './inundacionCallao.json';

/**
 * inundacionCallao.js — v1.0
 * Hasta dónde entraría el mar entre Santa Rosa y Conchán, y en cuántos minutos. Sale de 44 simulaciones hechas con la física
 * del estudio de la tesis, sobre el relieve de la costa a 120 m (DeltaDTM y Copernicus) y el fondo marino de GEBCO.
 * Comprobado con las simulaciones de la tesis (1.68 contra 1.63 m) y con Adriano y otros, 2013 (con 11 m entra 2.3 km; ellos, 2.1 con 10 m).
 */
export const LUGARES = [[-10.07, 'Huarmey', 'Huarmey'], [-10.75, 'Barranca', 'Barranca'], [-11.1, 'Huacho', 'Huacho'], [-12.05, 'Callao', 'Callao'], [-13.08, 'Cañete', 'Canete'], [-13.71, 'Pisco', 'Pisco']];
export const lugarDe = lat => LUGARES.reduce((a, b) => (Math.abs(b[0] - lat) < Math.abs(a[0] - lat) ? b : a));
export const CAJA = [[D.caja[0], D.caja[1]], [D.caja[2], D.caja[3]]];

function entrada(clave, h) {
  const l = D.lugares[clave];
  return D.zonas.map((nombre, i) => {
    const z = l.z[i], k = l.h.findIndex(v => v >= h), b = k < 0 ? l.h.length - 1 : k, a = Math.max(0, b - 1);
    if (!z[b] || (!z[a] && h < (l.h[a] + l.h[b]) / 2) || (b === 0 && h < l.h[0] * 0.7)) return { nombre };
    const t = z[a] && a !== b ? Math.min(1, Math.max(0, (h - l.h[a]) / (l.h[b] - l.h[a]))) : 1, de = z[a] || z[b];
    return { nombre, min:Math.round(de[0] + t * (z[b][0] - de[0])), km:de[1] + t * (z[b][1] - de[1]) };
  });
}

/** Por zona, con la ola esperada (h) y la más alta del rango (max): si entra, si podría entrar, y desde qué minuto (se da siempre el menor) */
export function zonas(clave, h, max) {
  const a = entrada(clave, h), b = entrada(clave, max);
  return a.map((z, i) => ({ nombre:z.nombre, entra:z.min != null, podria:b[i].min != null, min:z.min != null || b[i].min != null ? Math.min(z.min ?? 999, b[i].min ?? 999) : null }));
}

/** Dibuja la inundación: azul, lo esperado; amarillo, hasta dónde podría llegar en el extremo del rango */
const cargadas = {};
export function pintar(clave, h, max) {
  const l = D.lugares[clave];
  const p = cargadas[clave] || (cargadas[clave] = new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = l.png; }));
  return p.then(img => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), v = d.data;
    for (let i = 0; i < v.length; i += 4) {
      const q = v[i], n = q === 255 ? 0 : q <= h * 10 ? 1 : q <= max * 10 ? 2 : 0;
      v[i] = n === 1 ? 0 : 255; v[i + 1] = n === 1 ? 140 : 214; v[i + 2] = n === 1 ? 255 : 0; v[i + 3] = n === 1 ? 205 : n === 2 ? 200 : 0;
    }
    x.putImageData(d, 0, 0); return c.toDataURL();
  });
}
