import React, { useState, useEffect, useRef } from 'react';
import Bandera from './Bandera';
import { activaSirena, esPeru, mismoSismo } from './criterioSirena';
import { sonarSirena, callarSirena, activarSonido, sonidoListo, alCambiarSonido } from './sirena';
import { FUENTE } from './FeedSismico';

/**
 * AlertaSismo.jsx — v1.0
 * Sismo fuerte: suena la sirena, sale el aviso rojo en cualquier pestaña y el mapa vuela al lugar, que parpadea. MICROHELP © 2026
 * Cada sismo avisa una sola vez por navegador, aunque lo informen dos fuentes. Al abrir la página avisa solo si ocurrió hace una hora o menos.
 */
const CLAVE = 'sismos_sirena_vistos', HORA = 3600000;
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; } };
const guardar = v => { try { localStorage.setItem(CLAVE, JSON.stringify(v.slice(-40))); } catch { /* sin almacenamiento */ } };

export default function AlertaSismo({ sismos, onFoco }) {
  const [e, setE] = useState(null);
  const [mudo, setMudo] = useState(false);
  const vistos = useRef(null), foco = useRef(onFoco); foco.current = onFoco;

  useEffect(() => {
    if (!vistos.current) vistos.current = leer();
    const nuevos = sismos.filter(s => activaSirena(s) && Date.now() - new Date(s.event_time) < HORA
      && !vistos.current.some(v => v.id === s.id || mismoSismo(v, s)));
    if (!nuevos.length) return;
    const s = nuevos.sort((a, b) => esPeru(b) - esPeru(a) || b.magnitude - a.magnitude)[0];
    vistos.current = [...vistos.current, ...nuevos.map(({ id, event_time, latitude, longitude }) => ({ id, event_time, latitude, longitude }))];
    guardar(vistos.current); setE(s); setMudo(false); foco.current(s.id);
    sonarSirena(10).then(ok => setMudo(!ok));
  }, [sismos]);

  if (!e) return null;
  const cerrar = () => { callarSirena(); setE(null); };
  const btn = { padding:'9px 16px', borderRadius:6, fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' };
  return (
    <div role="alertdialog" data-aviso="sirena" aria-label="Sismo fuerte" style={{ position:'fixed', top:130, left:'50%', transform:'translateX(-50%)', zIndex:10000, width:'min(480px,92vw)', background:'#1a0505', border:'3px solid #ef4444', borderRadius:12, padding:20, boxShadow:'0 0 60px #ef4444aa', textAlign:'center', color:'#ffffff' }}>
      <div style={{ fontSize:15, fontWeight:700, letterSpacing:2, color:'#fca5a5', animation:'blink 0.8s infinite' }}>🚨 SISMO FUERTE {esPeru(e) ? 'EN EL PERÚ' : ''}</div>
      <div style={{ fontSize:52, fontWeight:700, fontFamily:"'Orbitron'", color:'#ef4444', lineHeight:1.2 }}>M{e.magnitude}</div>
      <div style={{ fontSize:17, display:'flex', gap:8, justifyContent:'center', alignItems:'center' }}><Bandera lugar={e.place} fuente={e.source_id} alto={16}/>{e.place}</div>
      <div style={{ fontSize:14, color:'#e2e8f0', marginTop:6 }}>
        {new Date(e.event_time).toLocaleString('es-PE', { timeZone:'America/Lima', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })} · Profundidad {e.depth_km} km · {FUENTE[e.source_id] || String(e.source_id).toUpperCase()}</div>
      <div style={{ fontSize:13, color:'#fcd34d', marginTop:8 }}>La sirena avisa del sismo; no confirma un tsunami. Revisa ALERTAS y el boletín oficial.</div>
      {mudo && <div style={{ fontSize:13, color:'#fca5a5', marginTop:8 }}>El navegador bloqueó el sonido. Pulsa «Hacer sonar».</div>}
      <div style={{ display:'flex', gap:10, justifyContent:'center', marginTop:14, flexWrap:'wrap' }}>
        {mudo && <button onClick={() => sonarSirena(10).then(ok => setMudo(!ok))} style={{ ...btn, background:'#ef4444', border:'none', color:'#fff' }}>Hacer sonar</button>}
        <button onClick={() => { callarSirena(); foco.current(e.id); setE(null); }} style={{ ...btn, background:'#f59e0b', border:'none', color:'#0a1628' }}>Ver en el mapa</button>
        <button onClick={cerrar} style={{ ...btn, background:'transparent', border:'1px solid #94a3b8', color:'#e2e8f0' }}>Silenciar y cerrar</button>
      </div>
    </div>
  );
}

/** Campanita del encabezado: activa el sonido y deja probar la sirena dos segundos. */
export function BotonSonido() {
  const [listo, setListo] = useState(sonidoListo());
  useEffect(() => {
    const f = () => { if (!sonidoListo()) activarSonido(); };
    const fuera = alCambiarSonido(setListo);
    window.addEventListener('pointerdown', f); window.addEventListener('keydown', f);
    return () => { fuera(); window.removeEventListener('pointerdown', f); window.removeEventListener('keydown', f); };
  }, []);
  return (
    <button data-sonido={listo ? 'listo' : 'bloqueado'} onClick={() => sonarSirena(2).then(setListo)}
      title={listo ? 'Sonido activado. Clic para probar la sirena 2 segundos.' : 'Sonido bloqueado por el navegador. Haz clic para activarlo.'}
      aria-label={listo ? 'Probar la sirena' : 'Activar el sonido'}
      style={{ background:listo ? '#22c55e22' : '#f59e0b22', border:`1px solid ${listo ? '#22c55e' : '#f59e0b'}`, borderRadius:6, padding:'5px 9px', fontSize:15, lineHeight:1, cursor:'pointer' }}>{listo ? '🔔' : '🔕'}</button>
  );
}
