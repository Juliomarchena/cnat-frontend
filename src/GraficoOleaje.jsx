import React, { useState } from 'react';
import MapaOleaje from './MapaOleaje';
import { diasDelAviso, fasesDeZona } from './fasesOleaje';

/**
 * GraficoOleaje.jsx — v1.1
 * El aviso de oleaje de la DHN de un vistazo: mapa con la costa pintada por zonas y línea de tiempo por tramos de 6 horas.
 * Al pasar o tocar un tramo, el mapa muestra ese momento. MICROHELP © 2026
 */

export const NIVELES = [
  { n:'Sin oleaje anómalo', corto:'',           c:'#1e3a5f', t:'#94a3b8' },
  { n:'Ligero',             corto:'LIGERO',     c:'#fde047', t:'#050b18', d:'hasta 50 % más de lo normal' },
  { n:'Moderado',           corto:'MODERADO',   c:'#fb923c', t:'#050b18', d:'hasta el doble de lo normal' },
  { n:'Fuerte',             corto:'FUERTE',     c:'#dc2626', t:'#ffffff', d:'de dos a tres veces lo normal' },
  { n:'Muy fuerte',         corto:'MUY FUERTE', c:'#c026d3', t:'#ffffff', d:'más de tres veces lo normal' },
];
const SIN = [], SIN_OLAS = {};
const TRAMOS = ['madrugada', 'mañana', 'tarde', 'noche'];
const clave = z => String(z.zona).split(/\s+/).pop().toLowerCase();
const fecha = (t, o) => new Date(t).toLocaleDateString('es-PE', { timeZone:'UTC', ...o });

export default function GraficoOleaje({ aviso, mar, children = null, ahora = Date.now() }) {
  const [sel, setSel] = useState(null);
  const dias = diasDelAviso(aviso);
  const zonas = (aviso.zonas || []).map(z => ({ ...z, k: clave(z), f: fasesDeZona(z, dias) }));
  if (!dias.length || !zonas.some(z => z.f)) return children;
  const n = dias.length * 4;
  const pos = (ahora - 5 * 3600000 - dias[0]) / (6 * 3600000);     // momento actual en hora de Lima
  const hoy = pos >= 0 && pos < n ? Math.floor(pos) : null;
  const i = sel ?? hoy ?? 0;
  const momento = `${fecha(dias[Math.floor(i / 4)], { weekday:'long', day:'numeric' })}, ${TRAMOS[i % 4]}`;
  const de = k => { const z = zonas.find(q => q.k === k); return z?.f ? z.f[i] : null; };
  const estado = { norte:de('norte'), centro:de('centro'), sur:de('sur') };
  // Une los tramos iguales y seguidos en un solo bloque
  const bloques = f => f.reduce((o, c, j) => { const u = o[o.length - 1]; if (u && u.v === c.v && u.x === c.x) u.l++; else o.push({ ...c, a:j, l:1 }); return o; }, []);
  const relleno = c => c.x ? `repeating-linear-gradient(135deg, ${NIVELES[c.v].c} 0 12px, ${NIVELES[c.v].c}bb 12px 18px)` : NIVELES[c.v].c;

  return (
    <div data-grafico="oleaje" style={{ display:'flex', flexWrap:'wrap', gap:20, marginTop:14, alignItems:'flex-start' }}>
      {/* ── Costa ── */}
      <div style={{ flex:'1 1 400px', minWidth:0 }}>
        <div style={{ fontSize:13, color:'#fbbf24', fontWeight:700, marginBottom:6 }}>{sel === null && hoy !== null ? 'AHORA · ' : ''}{momento}</div>
        <MapaOleaje estado={estado} niveles={NIVELES} puertos={mar?.puertos || SIN} olas={mar?.olas || SIN_OLAS} />
      </div>

      {/* ── Línea de tiempo ── */}
      <div style={{ flex:'2 1 600px', minWidth:0 }}>
        <div style={{ display:'grid', gridTemplateColumns:'90px 1fr', rowGap:8 }}>
          <div/>
          <div style={{ display:'grid', gridTemplateColumns:`repeat(${dias.length},1fr)` }}>
            {dias.map((t, d) => <div key={t} style={{ textAlign:'center', fontSize:14, fontWeight:700, color: hoy !== null && Math.floor(hoy / 4) === d ? '#38bdf8' : '#e2e8f0', borderLeft:'1px solid #1e3a5f' }}>
              {fecha(t, { weekday:'short' }).replace('.', '')} {fecha(t, { day:'numeric' })}{hoy !== null && Math.floor(hoy / 4) === d && ' · HOY'}</div>)}
          </div>
          {zonas.map(z => (
            <React.Fragment key={z.zona}>
              <div style={{ fontSize:14, fontWeight:700, color:'#e2e8f0', alignSelf:'center' }}>{z.k.toUpperCase()}</div>
              {z.f ? (
                <div style={{ position:'relative', height:46 }} onMouseLeave={() => setSel(null)}>
                  <div style={{ position:'absolute', inset:0, display:'grid', gridTemplateColumns:`repeat(${n},1fr)` }}>
                    {bloques(z.f).map(b => (
                      <div key={b.a} style={{ gridColumn:`${b.a + 1} / span ${b.l}`, gridRow:1, background: relleno(b), color: NIVELES[b.v].t, borderRadius:4, marginRight:2, overflow:'hidden',
                        display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, lineHeight:1.2, whiteSpace:'nowrap' }}>
                        {b.l > 1 && NIVELES[b.v].corto}{b.l > 2 && b.x && <span style={{ fontSize:11, fontWeight:400 }}>por momentos</span>}
                      </div>
                    ))}
                  </div>
                  {/* Zonas sensibles: un tramo de 6 horas cada una */}
                  <div style={{ position:'absolute', inset:0, display:'grid', gridTemplateColumns:`repeat(${n},1fr)` }}>
                    {z.f.map((c, j) => <div key={j} data-tramo={`${z.k}-${j}`} onMouseEnter={() => setSel(j)} onClick={() => setSel(j)}
                      title={`${z.zona} · ${fecha(dias[Math.floor(j / 4)], { weekday:'long', day:'numeric' })}, ${TRAMOS[j % 4]}: ${NIVELES[c.v].n}${c.x ? ' por momentos' : ''}`}
                      style={{ cursor:'pointer', outline: j === sel ? '2px solid #e2e8f0' : 'none', outlineOffset:-2, borderRadius:4 }}/>)}
                  </div>
                  {hoy !== null && <div style={{ position:'absolute', top:-5, bottom:-5, left:`${pos / n * 100}%`, width:3, background:'#38bdf8', boxShadow:'0 0 0 1px #04121f', pointerEvents:'none' }}/>}
                </div>
              ) : <div style={{ height:46, display:'flex', alignItems:'center', paddingLeft:12, border:'1px dashed #64748b', borderRadius:4, fontSize:13, color:'#cbd5e1' }}>El aviso no permite dibujar esta zona: lee el detalle debajo.</div>}
            </React.Fragment>
          ))}
        </div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'6px 18px', marginTop:14, fontSize:12, color:'#cbd5e1' }}>
          {NIVELES.map(v => <span key={v.n} style={{ display:'inline-flex', alignItems:'center', gap:6 }}>
            <i style={{ width:14, height:14, borderRadius:3, background:v.c, display:'inline-block' }}/>{v.n}{v.d && <span style={{ color:'#94a3b8' }}>({v.d})</span>}</span>)}
        </div>
        <div style={{ fontSize:12, color:'#94a3b8', marginTop:8, lineHeight:1.6 }}>
          Cada día tiene cuatro tramos: madrugada, mañana, tarde y noche.{hoy !== null && ' La línea celeste marca la hora actual.'} Toca un tramo y el mapa muestra ese momento.
          Gráfico armado por OceanWatch a partir del texto del aviso; ante cualquier duda, vale el aviso oficial.
        </div>
        {children}
      </div>
    </div>
  );
}
