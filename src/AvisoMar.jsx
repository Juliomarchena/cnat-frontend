import React, { useState, useEffect, useRef, useCallback } from 'react';

/**
 * AvisoMar.jsx — v1.0
 * Ventana emergente celeste del estado del mar, visible en TODAS las pestañas
 * MICROHELP © 2026
 *
 * - «NIVEL DEL MAR ALTO»: un puerto superó su límite. Al tocarla abre su mareógrafo.
 * - «AVISO DE OLEAJE — MARINA»: aviso especial vigente de la DHN. Al tocarla abre OLEAJE.
 * - Cada aviso sale una sola vez por navegador; dura 20 segundos.
 * - Se ubica a la izquierda del aviso de sismos del IGP, para que nunca se tapen.
 */

const CLAVE_VISTOS = 'mar_avisos_vistos';
const DURACION_MS  = 20000;
const CELESTE      = '#38bdf8';

const leerVistos = () => {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE_VISTOS)) || []); }
  catch { return new Set(); }
};
const guardarVistos = v => {
  try { localStorage.setItem(CLAVE_VISTOS, JSON.stringify([...v].slice(-80))); }
  catch { /* sin almacenamiento: funciona igual en esta sesión */ }
};
const hora  = iso => iso ? new Date(iso).toLocaleString('es-PE', { timeZone:'America/Lima', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '';
const fecha = f => f ? f.split('-').reverse().slice(0, 2).join('/') : '';

const armarAvisos = mar => [
  ...(mar?.alertas || []).filter(a => !a.fin).map(a => ({
    id: `nivel-${a.id}-${a.nivel}`, destino: { tipo:'puerto', code:a.station_code },
    titulo: a.nivel === 'EXTREMO' ? 'LECTURA EXTREMA DEL MAR' : 'NIVEL DEL MAR ALTO',
    grande: a.nombre, color: a.nivel === 'EXTREMO' ? '#ef4444' : CELESTE,
    texto: a.nivel === 'EXTREMO'
      ? `El mar marca ${Math.round(a.sobre_max_m * 100)} cm sobre su máximo habitual. Verificar de inmediato: puede ser un tsunami o una falla del sensor.`
      : `Cuidado: el mar está ${Math.round(a.sobre_max_m * 100)} cm sobre su máximo habitual. Posible inundación costera en zonas bajas.`,
    pie: `Desde ${hora(a.inicio)}`, accion: 'Ver mareógrafo →',
  })),
  ...(mar?.avisos_dhn || []).map(a => ({
    id: `dhn-${a.id}`, destino: { tipo:'oleaje' }, titulo: 'AVISO DE OLEAJE — MARINA', grande: `N.° ${a.numero || ''}`, color: CELESTE,
    texto: `Aviso especial de la DHN, válido del ${fecha(a.valido_desde)} al ${fecha(a.valido_hasta)}${a.zonas?.length ? `: ${a.zonas.map(z => z.zona.replace('Litoral ', '').toLowerCase()).join(', ')} del litoral` : ''}.`,
    pie: 'Dirección de Hidrografía y Navegación', accion: 'Ver detalle en OLEAJE →',
  })),
];

export default function AvisoMar({ mar, onAbrir }) {
  const [cola, setCola] = useState([]);
  const vistosRef = useRef(null);
  const aviso     = cola[0] || null;
  const avisoId   = aviso?.id;
  const cerrar    = useCallback(() => setCola(c => c.slice(1)), []);

  useEffect(() => {
    if (!mar) return;
    if (!vistosRef.current) vistosRef.current = leerVistos();
    const nuevos = armarAvisos(mar).filter(a => !vistosRef.current.has(a.id));
    if (!nuevos.length) return;
    nuevos.forEach(a => vistosRef.current.add(a.id));
    guardarVistos(vistosRef.current);
    setCola(c => [...c, ...nuevos]);
  }, [mar]);

  useEffect(() => {
    if (!avisoId) return;
    const t = setTimeout(cerrar, DURACION_MS);
    return () => clearTimeout(t);
  }, [avisoId, cerrar]);

  if (!aviso) return null;
  const abrir = () => { onAbrir?.(aviso.destino); cerrar(); };

  return (
    <div key={aviso.id} role="alert" data-aviso="mar" onClick={abrir} style={{
      position:'fixed', top:80, right:360, zIndex:9998, width:320, background:'#04121f', cursor:'pointer',
      border:`2px solid ${aviso.color}`, borderRadius:10, padding:16, boxShadow:`0 0 30px ${aviso.color}66`,
      animation:'mar-entra 0.4s ease',
    }}>
      <style>{`@keyframes mar-entra{from{transform:translateY(-20px);opacity:0}to{transform:translateY(0);opacity:1}}@keyframes mar-cierra{from{width:100%}to{width:0%}}`}</style>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
        <span style={{ fontSize:12, fontWeight:700, color:aviso.color, letterSpacing:1.5, fontFamily:"'Courier New'" }}>🌊 {aviso.titulo}</span>
        <button aria-label="Cerrar" onClick={e => { e.stopPropagation(); cerrar(); }}
          style={{ background:'transparent', border:'none', color:'#64748b', fontSize:16, cursor:'pointer', lineHeight:1 }}>✕</button>
      </div>
      <div style={{ fontSize:24, fontWeight:700, color:aviso.color, fontFamily:"'Orbitron'", textAlign:'center', marginBottom:8 }}>{aviso.grande}</div>
      <div style={{ fontSize:13, color:'#e2e8f0', lineHeight:1.6 }}>{aviso.texto}</div>
      <div style={{ marginTop:10, paddingTop:8, borderTop:'1px solid #1e3a5f', display:'flex', justifyContent:'space-between', gap:8, fontSize:10, color:'#94a3b8' }}>
        <span>{aviso.pie}</span><span style={{ color:aviso.color, fontWeight:700, whiteSpace:'nowrap' }}>{aviso.accion}</span>
      </div>
      <div style={{ marginTop:8, height:2, background:'#1e1e1e', borderRadius:2, overflow:'hidden' }}>
        <div style={{ height:'100%', background:aviso.color, width:'100%', animation:`mar-cierra ${DURACION_MS / 1000}s linear forwards` }}/>
      </div>
    </div>
  );
}
