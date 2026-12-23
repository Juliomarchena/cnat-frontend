import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { promptResumenOleaje } from './resumenOleajePrompt';

/**
 * ResumenOleaje.jsx — v1.1
 * Recuadro negro ARIA::OLEAJE: la IA resume qué pasa con el mar ahora y qué viene. MICROHELP © 2026
 * Se renueva cada hora, al cambiar el aviso de la Marina o las alertas, y con el botón REFRESH.
 * El último texto se guarda en el navegador para no pedirlo otra vez al cambiar de pestaña;
 * cada vez que se entra a OLEAJE se escribe de nuevo letra por letra, como ARIA::ANÁLISIS en MAPA.
 */
const ENDPOINT = 'https://zgcjggfbdpfbmivwqjvt.supabase.co/functions/v1/aria';
const CLAVE = 'oleaje_resumen_v1', HORA_MS = 3600000;
const MONO = "'Courier New',monospace";
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)); } catch { return null; } };
const guardar = v => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

export default function ResumenOleaje({ mar, estaciones, nombre }) {
  const [r, setR] = useState(leer);            // { texto, hora, firma }
  const [estado, setEstado] = useState('');    // '', 'pidiendo' o mensaje de error
  const datos = useRef(null); datos.current = { mar, estaciones, nombre };
  const ocupado = useRef(false), falloEn = useRef(0);
  const listo = !!mar && estaciones.length > 0;
  const firma = JSON.stringify([(mar?.avisos_dhn || []).map(a => a.id), (mar?.alertas || []).filter(a => !a.fin).map(a => a.id)]);

  const pedir = useCallback(async () => {
    if (ocupado.current) return;
    ocupado.current = true; setEstado('pidiendo');
    try {
      const x = await fetch(ENDPOINT, { method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ messages:[{ role:'user', content:promptResumenOleaje(datos.current) }], max_tokens:700 }) });
      const d = await x.json(), texto = String(d.response || '').trim();
      if (!x.ok || !texto || texto.startsWith('{')) throw new Error('respuesta no válida');
      const v = { texto:texto.split('\n').filter(l => l.trim()).join('\n'), hora:Date.now(), firma };
      guardar(v); setR(v); setEstado('');
    } catch (e) { falloEn.current = Date.now(); setEstado('No se pudo generar el resumen. Usa REFRESH para intentarlo otra vez.'); }
    ocupado.current = false;
  }, [firma]);

  useEffect(() => {
    if (!listo) return;
    const revisar = () => {
      const u = leer();
      if (Date.now() - falloEn.current < 5 * 60000) return;      // tras un error espera 5 minutos
      if (!u || u.firma !== firma || Date.now() - u.hora > HORA_MS) pedir();
    };
    revisar(); const id = setInterval(revisar, 60000);
    return () => clearInterval(id);
  }, [listo, firma, pedir]);

  // Efecto de máquina de escribir: al entrar a la pestaña y con cada resumen nuevo
  const letras = useMemo(() => Array.from(r?.texto || ''), [r]);   // Array.from no parte los emojis
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0); let i = 0;
    const id = setInterval(() => { i++; setN(i); if (i >= letras.length) clearInterval(id); }, 45);          // ritmo de máquina de escribir: se puede leer mientras escribe
    return () => clearInterval(id);
  }, [letras]);

  const pidiendo = estado === 'pidiendo';
  return (
    <div data-resumen="oleaje" style={{ background:'#000', border:'1px solid #00ff0055', borderRadius:6, padding:14, marginTop:14, boxShadow:'inset 0 0 60px rgba(0,255,0,0.03), 0 0 10px rgba(0,255,0,0.1)' }}>
      <div style={{ display:'flex', flexWrap:'wrap', gap:8, justifyContent:'space-between', alignItems:'center' }}>
        <span style={{ fontSize:14, color:'#00ff00', letterSpacing:3, fontWeight:700, fontFamily:MONO, textShadow:'0 0 8px rgba(0,255,0,0.5)' }}>ARIA::OLEAJE</span>
        <span style={{ display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ fontSize:12, color:'#00cc00', fontFamily:MONO }}>{pidiendo ? 'GENERANDO…' : r ? new Date(r.hora).toLocaleString('es-PE', { timeZone:'America/Lima', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : ''}</span>
          <button onClick={pedir} disabled={pidiendo || !listo} style={{ background:'#00ff0022', border:'1px solid #00ff0077', borderRadius:3, color:'#00ff00', fontSize:12, padding:'4px 12px', fontFamily:MONO, fontWeight:700, cursor:pidiendo ? 'default' : 'pointer', opacity:pidiendo ? 0.5 : 1 }}>⟳ REFRESH</button>
        </span>
      </div>
      <div style={{ borderTop:'1px solid #00ff0033', marginTop:8, paddingTop:8, fontSize:14, color:'#00ff00', lineHeight:1.55, whiteSpace:'pre-wrap', fontFamily:MONO, minHeight:90 }}>
        {estado && !pidiendo && <div style={{ color:'#fbbf24' }}>{estado}</div>}
        {r && !pidiendo ? <>
          <span data-escrito="">{letras.slice(0, n).join('')}</span>
          {n < letras.length && <span aria-hidden="true" style={{ position:'absolute', textShadow:'0 0 8px #00ff00' }}>█</span>}
          {/* el resto ocupa su lugar, invisible, para que la pantalla no salte mientras escribe */}
          <span style={{ visibility:'hidden' }}>{letras.slice(n).join('')}</span>
        </> : (estado ? (pidiendo ? 'Leyendo el aviso de la Marina, los mareógrafos y las olas…' : '') : 'Esperando datos…')}
      </div>
      <div style={{ borderTop:'1px solid #00ff0022', marginTop:8, paddingTop:6, fontSize:11, color:'#00aa00', fontFamily:MONO }}>Resumen redactado por IA con los datos de esta pantalla · se renueva cada hora · ante cualquier duda, vale el aviso oficial</div>
    </div>
  );
}
