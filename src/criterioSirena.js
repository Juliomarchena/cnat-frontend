import { paisDe } from './Bandera';

/**
 * criterioSirena.js — v1.1 · Qué sismos hacen sonar la sirena. MICROHELP © 2026
 * Perú y su mar: 5.5 o más. Pacífico: 7 o más. Cualquier lugar: 7.5 o más (el límite crítico que ya existía).
 * La BMKG de Indonesia publica magnitudes preliminares altas (M6.8 cuando fue M5.9): sola no hace sonar la sirena,
 * se espera a que USGS confirme el sismo.
 */
export const MIN_PERU = 5.5, MIN_PACIFICO = 7, MIN_MUNDO = 7.5;

export const esPeru = e => paisDe(e.place, e.source_id) === 'pe'
  || (paisDe(e.place, e.source_id) === null && e.latitude >= -18.5 && e.latitude <= -3.3 && e.longitude >= -84 && e.longitude <= -70);
const esPacifico = e => {
  const { latitude:a, longitude:o } = e;
  return a >= -65 && a <= 66 && (o >= 115 || o <= -67) && !(a > 9 && o > -84 && o <= -67);   // sin el Caribe
};
export const activaSirena = e => {
  if (e.source_id === 'bmkg') return false;
  const m = Number(e.magnitude);
  return m >= MIN_MUNDO || (m >= MIN_PERU && esPeru(e)) || (m >= MIN_PACIFICO && esPacifico(e));
};

/** El mismo sismo informado por dos fuentes: menos de 3 minutos y menos de unos 300 km. */
export const mismoSismo = (a, b) => Math.abs(new Date(a.event_time) - new Date(b.event_time)) < 180000
  && Math.hypot(a.latitude - b.latitude, (a.longitude - b.longitude) * Math.cos(a.latitude * Math.PI / 180)) * 111 < 300;
