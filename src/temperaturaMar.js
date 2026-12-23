/**
 * temperaturaMar.js — v1.0 · Temperatura de la superficie del mar medida por satélite. MICROHELP © 2026
 *
 * Fuente: NASA GIBS, análisis diario GHRSST MUR v4.1 (JPL/PO.DAAC), 1 km. Libre, sin llave.
 *   temp:  temperatura en °C, en pasos de 0.15 °C
 *   anom:  diferencia con el promedio 2003-2014 de ese mismo día del año, en pasos de 0.1 °C.
 *          La NASA la entrega cortada en -3 y +3: más allá solo se sabe «3 o más».
 * Cada color de la tesela equivale a un intervalo de temperatura según la tabla que publica la NASA.
 * Aquí se lee ese valor y se pinta de nuevo por franjas: la leyenda y los números salen del dato, no de la vista.
 */
const GIBS = 'https://gibs.earthdata.nasa.gov/';
/** Pide a la NASA con tope de espera y dos reintentos: a ratos responde lento o corta la conexión. */
async function pedir(ruta, leer) {
  for (let i = 0; ; i++) {
    const corte = new AbortController(), id = setTimeout(() => corte.abort(), 15000);
    try {
      const r = await fetch(GIBS + ruta, { signal:corte.signal });
      if (r.ok) return await leer(r);
      if (r.status === 404 || i === 2) throw Object.assign(new Error(`NASA ${r.status}`), { fin:true });
    } catch (e) { if (e.fin || i === 2) throw e; } finally { clearTimeout(id); }
    await new Promise(ok => setTimeout(ok, 700 * (i + 1)));
  }
}
export const CAPA = {
  anom: { id:'GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies', tabla:'GHRSST_Sea_Surface_Temperature_Anomalies' },
  temp: { id:'GHRSST_L4_MUR_Sea_Surface_Temperature', tabla:'GHRSST_Sea_Surface_Temperature' },
};
/** Franjas: [desde, color, texto]. La última va sin tope. */
export const FRANJAS = {
  anom: [[-99,'#08306b','3 o más bajo lo normal'],[-2.999,'#2171b5','de 2 a 3 menos'],[-2,'#4aa8e0','de 1 a 2 menos'],[-1,'#a5e3f7','de 0.5 a 1 menos'],
    [-0.5,'#eef1f4','casi normal'],[0.5,'#ffe94d','de 0.5 a 1 más'],[1,'#ff9f1c','de 1 a 2 más'],[2,'#e02b1d','de 2 a 3 más'],[2.999,'#7f0000','3 o más sobre lo normal']],
  temp: [[-99,'#1e2a78','menos de 5'],[5,'#2c5fb3','5 a 10'],[10,'#3f93cf','10 a 15'],[15,'#6fd3f2','15 a 18'],[18,'#8fdcae','18 a 21'],[21,'#d3ec7a','21 a 24'],
    [24,'#ffe94d','24 a 26'],[26,'#ffab2e','26 a 28'],[28,'#ee5a24','28 a 30'],[30,'#a50f15','más de 30']],
};
const RGB = {};
Object.keys(FRANJAS).forEach(k => { RGB[k] = FRANJAS[k].map(f => [1,3,5].map(i => parseInt(f[1].slice(i, i + 2), 16))); });
const franja = (modo, v) => { const F = FRANJAS[modo]; let i = F.length - 1; while (i > 0 && v < F[i][0]) i--; return i; };
export const colorDe = (modo, v) => FRANJAS[modo][franja(modo, v)][1];

/** «+1.4», «−0.6», «+3 o más», «24.1» */
export function textoValor(modo, v, corto = false) {
  if (modo === 'temp') return v.toFixed(1);
  if (v >= 3)  return corto ? '+3 o más' : '3 °C o más sobre lo normal';
  if (v <= -3) return corto ? '−3 o más' : '3 °C o más bajo lo normal';
  const t = Math.abs(v).toFixed(1);
  if (corto) return (t === '0.0' ? '' : v > 0 ? '+' : '−') + t;
  return t === '0.0' ? 'igual a lo normal' : `${t} °C ${v > 0 ? 'sobre' : 'bajo'} lo normal`;
}

// ─── Tabla de colores de la NASA → valor ───
const tablas = {};
export function tabla(modo) {
  if (!tablas[modo]) {
    tablas[modo] = pedir(`colormaps/v1.3/${CAPA[modo].tabla}.xml`, r => r.text())
      .then(t => {
        const m = new Map();
        for (const e of new DOMParser().parseFromString(t, 'text/xml').getElementsByTagName('ColorMapEntry')) {
          const [a, b] = (e.getAttribute('value') || '').replace(/[[\])(]/g, '').split(',').map(x => x.includes('INF') ? NaN : Number(x));
          if (e.getAttribute('transparent') === 'true' || a === undefined || b === undefined) continue;
          const v = Number.isNaN(a) ? b : Number.isNaN(b) ? a : (a + b) / 2;     // centro del intervalo; en las puntas, el límite
          const [r, g, bl] = e.getAttribute('rgb').split(',').map(Number);
          if (Number.isFinite(v)) m.set((r << 16) | (g << 8) | bl, v);
        }
        if (m.size < 20) throw new Error('tabla de colores no reconocida');
        return m;
      });
    tablas[modo].catch(() => { delete tablas[modo]; });          // permite reintentar
  }
  return tablas[modo];
}

// ─── Fechas disponibles ───
const DIA = 86400000, iso = t => new Date(t).toISOString().slice(0, 10);
/** Última fecha publicada y las de hace 1, 2 y 3 meses. Si falta un día, usa el anterior que exista. */
export async function fechas(ahora = Date.now()) {
  const xml = await pedir(`wmts/epsg3857/best/1.0.0/${CAPA.anom.id}/default/GoogleMapsCompatible_Level7/all/${iso(ahora - 130 * DIA)}.xml`, r => r.text());
  const d = new DOMParser().parseFromString(xml, 'text/xml').getElementsByTagName('Domain')[0]?.textContent || '';
  const tramos = d.split(',').map(x => x.trim().split('/')).filter(x => /^\d{4}-\d\d-\d\d$/.test(x[0])).map(x => [Date.parse(x[0]), Date.parse(x[1] || x[0])]);
  if (!tramos.length) throw new Error('sin fechas');
  const ultima = Math.max(...tramos.map(x => x[1]));
  const cercana = t => { for (let k = 0; k < 12; k++) if (tramos.some(([a, b]) => t - k * DIA >= a && t - k * DIA <= b)) return iso(t - k * DIA); return null; };
  const meses = n => { const u = new Date(ultima), f = new Date(Date.UTC(u.getUTCFullYear(), u.getUTCMonth() - n, 1));   // 31 de mayo → 28 de febrero
    const tope = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate(); return f.setUTCDate(Math.min(u.getUTCDate(), tope)); };
  return [3, 2, 1, 0].map(n => ({ n, fecha:n ? cercana(meses(n)) : iso(ultima) })).filter(x => x.fecha);
}

// ─── Teselas ya convertidas a valores (las comparten el mapa, los números y los clics) ───
const cache = new Map(), MAX = 220;
export function valores(modo, fecha, z, x, y) {
  const k = `${modo}/${fecha}/${z}/${y}/${x}`;
  if (cache.has(k)) { const v = cache.get(k); cache.delete(k); cache.set(k, v); return v; }
  const p = (async () => {
    const [m, b] = await Promise.all([tabla(modo), pedir(`wmts/epsg3857/best/${CAPA[modo].id}/default/${fecha}/GoogleMapsCompatible_Level7/${z}/${y}/${x}.png`, r => r.blob())]);
    const im = await createImageBitmap(b, { colorSpaceConversion:'none', premultiplyAlpha:'none' });
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d', { willReadFrequently:true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, 256, 256).data, out = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) { const j = i * 4; out[i] = d[j + 3] < 255 ? NaN : m.get((d[j] << 16) | (d[j + 1] << 8) | d[j + 2]) ?? NaN; }
    return out;
  })();
  cache.set(k, p); p.catch(() => cache.delete(k));
  if (cache.size > MAX) cache.delete(cache.keys().next().value);
  return p;
}

export function pintar(canvas, modo, v) {
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d'), im = g.createImageData(256, 256), P = RGB[modo];
  for (let i = 0; i < 65536; i++) {
    if (Number.isNaN(v[i])) continue;                            // tierra o sin dato: transparente
    const c = P[franja(modo, v[i])], j = i * 4;
    im.data[j] = c[0]; im.data[j + 1] = c[1]; im.data[j + 2] = c[2]; im.data[j + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}

const px = (lat, lon, z) => { const n = 256 * 2 ** z, s = Math.sin(lat * Math.PI / 180), w = ((lon + 180) % 360 + 360) % 360;
  return [w / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };

/** Valor en el mar más cercano a un punto (hasta `radio` píxeles). null si ahí hay tierra. */
export async function valorEn(modo, fecha, lat, lon, z = 5, radio = 3) {
  const n = 256 * 2 ** z, [X, Y] = px(lat, lon, z).map(Math.floor);
  let mejor = null, dist = Infinity;
  const vec = []; for (let a = -radio; a <= radio; a++) for (let b = -radio; b <= radio; b++) vec.push([a * a + b * b, (X + a + n) % n, Y + b]);
  for (const [d, x, y] of vec.sort((p, q) => p[0] - q[0])) {
    if (d >= dist || y < 0 || y >= n) continue;
    const v = (await valores(modo, fecha, z, x >> 8, y >> 8))[(y & 255) * 256 + (x & 255)];
    if (!Number.isNaN(v)) { mejor = v; dist = d; }
  }
  return mejor;
}

/** Promedio de una zona [sur, norte, oeste, este]. `corte`: hubo puntos en el tope de ±3 y el promedio real es mayor. */
export async function promedio(modo, fecha, [s, n, o, e], z = 3) {
  const [x0, y0] = px(n, o, z).map(Math.floor), [x1, y1] = px(s, e, z).map(Math.floor);
  let suma = 0, peso = 0, corte = false;
  for (let ty = y0 >> 8; ty <= y1 >> 8; ty++) for (let tx = x0 >> 8; tx <= x1 >> 8; tx++) {
    const v = await valores(modo, fecha, z, tx, ty);
    for (let y = Math.max(y0, ty * 256); y < Math.min(y1, ty * 256 + 256); y++) {
      const w = Math.cos(Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / (256 * 2 ** z))))) ** 2;   // área real de cada píxel
      for (let x = Math.max(x0, tx * 256); x < Math.min(x1, tx * 256 + 256); x++) {
        const k = v[(y & 255) * 256 + (x & 255)];
        if (Number.isNaN(k)) continue;
        suma += k * w; peso += w; if (modo === 'anom' && k >= 3) corte = true;
      }
    }
  }
  return peso ? { v:suma / peso, corte } : null;
}
