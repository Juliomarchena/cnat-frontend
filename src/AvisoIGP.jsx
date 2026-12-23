import React, { useState, useEffect, useRef, useCallback } from 'react';

/**
 * AvisoIGP.jsx — v1.0
 * Ventana emergente «IGP — SISMO DETECTADO», visible en TODAS las pestañas
 * MICROHELP © 2026
 *
 * - Se monta una sola vez en App.js, fuera de las pestañas
 * - Avisa una vez por cada tweet nuevo, reconocido por su id (no por la cantidad)
 * - Al abrir el sistema avisa del último sismo solo si es de las últimas 24 h
 *   y este navegador todavía no lo mostró
 * - Si llegan varios, los muestra uno tras otro, 10 segundos cada uno
 */

const CLAVE_VISTOS = 'igp_avisos_vistos';
const DURACION_MS  = 10000;
const VENTANA_MS   = 24 * 60 * 60 * 1000;

const leerVistos = () => {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE_VISTOS)) || []); }
  catch { return new Set(); }
};
const guardarVistos = vistos => {
  try { localStorage.setItem(CLAVE_VISTOS, JSON.stringify([...vistos].slice(-50))); }
  catch { /* sin almacenamiento: el aviso sigue funcionando en esta sesión */ }
};

export default function AvisoIGP({ tweets = [] }) {
  const [cola, setCola] = useState([]);
  const vistosRef  = useRef(null);
  const primeraRef = useRef(true);
  const popup      = cola[0] || null;
  const popupId    = popup?.id;

  const cerrar = useCallback(() => setCola(c => c.slice(1)), []);

  // ── Detecta tweets nuevos por su id ──
  useEffect(() => {
    if (!tweets.length) return;
    if (!vistosRef.current) vistosRef.current = leerVistos();
    const vistos = vistosRef.current;
    let nuevos = tweets.filter(t => t.id && !vistos.has(t.id));
    if (primeraRef.current) {
      primeraRef.current = false;
      nuevos = nuevos.filter(t => t === tweets[0] && Date.now() - new Date(t.published_at).getTime() < VENTANA_MS);
    }
    tweets.forEach(t => { if (t.id) { vistos.delete(t.id); vistos.add(t.id); } });
    guardarVistos(vistos);
    if (nuevos.length) setCola(c => [...c, ...nuevos.reverse()]);
  }, [tweets]);

  // ── Cierre automático de cada aviso ──
  useEffect(() => {
    if (!popupId) return;
    const t = setTimeout(cerrar, DURACION_MS);
    return () => clearTimeout(t);
  }, [popupId, cerrar]);

  // ── Color según magnitud ──
  const magColor = mag => {
    if (!mag) return '#64748b';
    if (mag >= 7.0) return '#ef4444';
    if (mag >= 6.0) return '#f59e0b';
    if (mag >= 5.0) return '#fb923c';
    return '#22c55e';
  };

  // ── Formatea hora del tweet ──
  const fmtFechaHora = iso => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch { return ''; }
  };

  if (!popup) return null;

  return (
    <>
      <style>{`
        @keyframes igp-slide { from{transform:translateY(-20px);opacity:0} to{transform:translateY(0);opacity:1} }
        @keyframes igp-pulse { 0%,100%{box-shadow:0 0 0 0 #ef444488} 50%{box-shadow:0 0 0 8px #ef444400} }
      `}</style>
      <div key={popup.id} role="alert" style={{
        position:     'fixed',
        top:          80,
        right:        20,
        zIndex:       9999,
        width:        320,
        background:   '#0a0000',
        border:       `2px solid ${magColor(popup.magnitude)}`,
        borderRadius: 10,
        padding:      16,
        boxShadow:    `0 0 30px ${magColor(popup.magnitude)}66`,
        animation:    'igp-slide 0.4s ease, igp-pulse 1s 3',
      }}>
        {/* Header popup */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{
              width:10, height:10, borderRadius:'50%',
              background: magColor(popup.magnitude),
              animation: 'blink 0.5s infinite',
              boxShadow: `0 0 8px ${magColor(popup.magnitude)}`,
            }}/>
            <span style={{
              fontSize:    12,
              fontWeight:  700,
              color:       '#ef4444',
              letterSpacing: 2,
              fontFamily:  "'Courier New'",
            }}>
              🚨 IGP — SISMO DETECTADO
            </span>
          </div>
          <button
            onClick={cerrar}
            style={{
              background: 'transparent',
              border:     'none',
              color:      '#64748b',
              fontSize:   16,
              cursor:     'pointer',
              lineHeight: 1,
            }}
          >✕</button>
        </div>

        {/* Magnitud grande */}
        {popup.magnitude && (
          <div style={{
            fontSize:   32,
            fontWeight: 700,
            color:      magColor(popup.magnitude),
            fontFamily: "'Orbitron'",
            textAlign:  'center',
            marginBottom: 8,
            textShadow: `0 0 20px ${magColor(popup.magnitude)}`,
            animation:  'blink 0.6s 4',
          }}>
            M{popup.magnitude}
          </div>
        )}

        {/* Datos */}
        <div style={{ fontSize:12, color:'#e2e8f0', lineHeight:1.8 }}>
          {popup.lugar && <div>📍 {popup.lugar}</div>}
          {popup.depth_km && <div style={{ color:'#8b5cf6' }}>⬇ Profundidad: {popup.depth_km} km</div>}
          {popup.intensidad && <div style={{ color:'#fbbf24' }}>📊 Intensidad: {popup.intensidad}</div>}
          {popup.reporte_id && (
            <div style={{ fontSize:9, color:'#475569', fontFamily:"'Courier New'", marginTop:4 }}>
              IGP/CENSIS/RS {popup.reporte_id}
            </div>
          )}
        </div>

        {/* Hora */}
        <div style={{
          marginTop:  10,
          paddingTop: 8,
          borderTop:  '1px solid #1e1e1e',
          fontSize:   9,
          color:      '#475569',
          fontFamily: "'Courier New'",
          display:    'flex',
          justifyContent: 'space-between',
        }}>
          <span>@Sismos_Peru_IGP</span>
          <span>{fmtFechaHora(popup.published_at)}</span>
        </div>

        {/* Barra de cierre automático */}
        <div style={{
          marginTop:    8,
          height:       2,
          background:   '#1e1e1e',
          borderRadius: 2,
          overflow:     'hidden',
        }}>
          <div style={{
            height:     '100%',
            background: magColor(popup.magnitude),
            animation:  'igp-close 10s linear forwards',
            width:      '100%',
          }}/>
        </div>
        <style>{`
          @keyframes igp-close {
            from { width: 100%; }
            to   { width: 0%; }
          }
        `}</style>
      </div>
    </>
  );
}
