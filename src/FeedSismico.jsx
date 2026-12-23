import React from 'react';
import Bandera from './Bandera';

/**
 * FeedSismico.jsx — v1.1
 * Lista de sismos de los últimos 7 días, del más reciente al más antiguo, con la bandera de cada país.
 * Reúne USGS, EMSC, Japón, Indonesia, Australia y los reportes del IGP; los del IGP llevan los colores del Perú. MICROHELP © 2026
 */

export const FRANJA_PERU = 'linear-gradient(180deg,#d91023 0 33.3%,#ffffff 33.3% 66.6%,#d91023 66.6%)';

/** Hora del sismo según el reporte del IGP (hora de Lima); si no viene, la hora en que se publicó. */
const horaIGP = t => {
  const m = /Hora Local:\s*(\d{2})\/(\d{2})\/(\d{4})\s*,\s*(\d{2}:\d{2}:\d{2})/.exec(t.raw_text || '');
  return m ? new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}-05:00`).toISOString() : t.published_at;
};

/** Reportes del IGP con la misma forma que los demás sismos. */
export const sismosIGP = tweets => tweets.filter(t => t.magnitude).map(t => ({
  id:`igp-${t.id}`, source_id:'igp', magnitude:t.magnitude, depth_km:t.depth_km, place:t.lugar, latitude:t.latitude, longitude:t.longitude, event_time:horaIGP(t),
  severity: t.magnitude >= 7.5 ? 'critical' : t.magnitude >= 6 ? 'warning' : t.magnitude >= 4.5 ? 'moderate' : 'normal',
}));

/** Nombre corto de la fuente para la etiqueta */
export const FUENTE = { jma_sismo:'JMA JAPÓN', bmkg:'BMKG INDONESIA', ga:'GEOSCIENCE AUSTRALIA' };
const SEV = { critical:'#ef4444', warning:'#f59e0b', moderate:'#fb923c' };

export default function FeedSismico({ sismos, focusedEqId, onFocus, grande = false }) {
  const p = grande ? 1 : 0;
  return [...sismos]
    .filter(e => (Date.now() - new Date(e.event_time).getTime()) / 86400000 <= 7)
    .sort((a, b) => new Date(b.event_time) - new Date(a.event_time))
    .map(e => {
      const igp = e.source_id === 'igp', c = SEV[e.severity] || '#64748b', foco = e.id === focusedEqId;
      return (
        <div key={e.id} data-fuente={e.source_id} onClick={() => onFocus(e.id)} title="Ver en mapa"
          style={{ position:'relative', padding:grande ? '7px 10px 7px 14px' : '6px 8px 6px 11px', borderRadius:6, marginBottom:4, overflow:'hidden', flexShrink:0, cursor:'pointer', transition:'background 0.2s',
            background: foco ? '#1e3a5f44' : igp ? 'linear-gradient(90deg,#d9102340,#ffffff14)' : '#0d1a2e44', outline: foco ? `1px solid ${c}` : 'none' }}>
          <i style={{ position:'absolute', left:0, top:0, bottom:0, width:igp ? 5 : 3, background:igp ? FRANJA_PERU : c }}/>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <span style={{ fontSize:13 + p, fontWeight:700, color:igp && !SEV[e.severity] ? '#ffffff' : c, fontFamily:"'Orbitron'" }}>M{e.magnitude}</span>
            <span style={{ fontSize:8 + p, color:igp ? '#e2e8f0' : '#94a3b8' }}>{new Date(e.event_time).toLocaleString('es-PE', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })}</span>
          </div>
          <div style={{ display:'flex', gap:6, alignItems:'center', fontSize:9 + p, color:igp ? '#ffffff' : '#cbd5e1', marginTop:2 }}><Bandera lugar={e.place} fuente={e.source_id} alto={11 + p}/>{e.place}</div>
          <div style={{ display:'flex', gap:6, marginTop:2, alignItems:'center' }}>
            <span style={{ fontSize:8 + p, color:igp ? '#e2e8f0' : '#94a3b8' }}>Prof:{e.depth_km}km</span>
            <span style={{ fontSize:8 + p, fontWeight:700, color:igp ? '#ffffff' : '#f59e0b', background:igp ? '#d91023' : '#f59e0b18', padding:'1px 5px', borderRadius:3, letterSpacing:0.5 }}>{FUENTE[e.source_id] || (e.source_id || '?').toUpperCase()}</span>
          </div>
        </div>
      );
    });
}
