/**
 * sirena.js — v1.0 · Sonido de alerta de OceanWatch. MICROHELP © 2026
 * El navegador no deja sonar una página hasta que la persona hace clic o pulsa una tecla en ella:
 * se activa con el primer clic y avisa a la pantalla si el sonido está listo.
 */
let ctx = null, notas = [];
const oyentes = new Set();
const motor = () => {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A(); ctx.onstatechange = () => oyentes.forEach(f => f(sonidoListo()));
  }
  return ctx;
};
export const sonidoListo = () => !!ctx && ctx.state === 'running';
export const alCambiarSonido = f => { oyentes.add(f); return () => oyentes.delete(f); };
export async function activarSonido() { try { await motor()?.resume(); } catch { /* sin audio */ } return sonidoListo(); }
export function callarSirena() { notas.forEach(o => { try { o.stop(); } catch { /* ya terminó */ } }); notas = []; }

/** Sirena de dos tonos que sube y baja. Devuelve false si el navegador bloqueó el sonido. */
export async function sonarSirena(segundos = 10) {
  // resume() puede quedar pendiente si nadie hizo clic: no se espera más de medio segundo
  await Promise.race([activarSonido(), new Promise(r => setTimeout(r, 500))]);
  if (!sonidoListo()) return false;
  callarSirena();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = 'sawtooth'; o.connect(g); g.connect(ctx.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.1);
  o.frequency.setValueAtTime(600, t);
  for (let i = 0; i < segundos; i++) { o.frequency.linearRampToValueAtTime(1200, t + i + 0.5); o.frequency.linearRampToValueAtTime(600, t + i + 1); }
  g.gain.setValueAtTime(0.25, t + segundos - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + segundos);
  o.start(t); o.stop(t + segundos); notas.push(o);
  return true;
}

/** Pitido corto de cinco segundos al tocar un sismo de la lista. */
export async function sonarPitidos() {
  if (!(await activarSonido())) return;
  callarSirena();
  for (let i = 0; i < 9; i++) {
    const t = ctx.currentTime + i * 0.6, o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.type = 'sine';
    o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.2);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.start(t); o.stop(t + 0.4); notas.push(o);
  }
}
