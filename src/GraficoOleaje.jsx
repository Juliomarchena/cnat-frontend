import React, { useState } from 'react';
import { diasDelAviso, fasesDeZona } from './fasesOleaje';

/**
 * GraficoOleaje.jsx — v1.0
 * El aviso de oleaje de la DHN de un vistazo: costa pintada por zonas y línea de tiempo por tramos de 6 horas.
 * Al pasar o tocar un tramo, la costa muestra ese momento. MICROHELP © 2026
 */

export const NIVELES = [
  { n:'Sin oleaje anómalo', corto:'',           c:'#1e3a5f', t:'#94a3b8' },
  { n:'Ligero',             corto:'LIGERO',     c:'#fde047', t:'#050b18', d:'hasta 50 % más de lo normal' },
  { n:'Moderado',           corto:'MODERADO',   c:'#fb923c', t:'#050b18', d:'hasta el doble de lo normal' },
  { n:'Fuerte',             corto:'FUERTE',     c:'#dc2626', t:'#ffffff', d:'de dos a tres veces lo normal' },
  { n:'Muy fuerte',         corto:'MUY FUERTE', c:'#c026d3', t:'#ffffff', d:'más de tres veces lo normal' },
];
const TRAMOS = ['madrugada', 'mañana', 'tarde', 'noche'];
const COSTA = {   // [lat, lon] de norte a sur, por zona de la DHN
  norte:  [[-3.4,-80.3],[-3.7,-80.7],[-4.25,-81.25],[-4.6,-81.3],[-5.08,-81.12],[-5.8,-81.15],[-6.4,-80.6],[-6.8,-79.95],[-7.7,-79.4],[-8.22,-78.98]],
  centro: [[-8.22,-78.98],[-9.08,-78.6],[-10.07,-78.17],[-11.12,-77.62],[-12.05,-77.15],[-13.03,-76.5],[-13.72,-76.22],[-14.2,-76.25],[-15.37,-75.17]],
  sur:    [[-15.37,-75.17],[-15.87,-74.25],[-16.22,-73.65],[-17,-72.1],[-17.64,-71.35],[-18.35,-70.4]],
};
const PUERTOS = [['Paita',-5.08,-81.12],['Salaverry',-8.22,-78.98],['Callao',-12.05,-77.15],['Marcona',-15.37,-75.17],['Ilo',-17.64,-71.35]];
const X = lon => (lon + 82) * 23 + 8, Y = lat => (-lat - 3) * 19 + 8;
const pts = z => COSTA[z].map(([a, b]) => `${X(b).toFixed(1)},${Y(a).toFixed(1)}`).join(' ');
const clave = z => String(z.zona).split(/\s+/).pop().toLowerCase();
const fecha = (t, o) => new Date(t).toLocaleDateString('es-PE', { timeZone:'UTC', ...o });

export default function GraficoOleaje({ aviso, ahora = Date.now() }) {
  const [sel, setSel] = useState(null);
  const dias = diasDelAviso(aviso);
  const zonas = (aviso.zonas || []).map(z => ({ ...z, k: clave(z), f: fasesDeZona(z, dias) }));
  if (!dias.length || !zonas.some(z => z.f)) return null;
  const n = dias.length * 4;
  const pos = (ahora - 5 * 3600000 - dias[0]) / (6 * 3600000);     // momento actual en hora de Lima
  const hoy = pos >= 0 && pos < n ? Math.floor(pos) : null;
  const i = sel ?? hoy ?? 0;
  const momento = `${fecha(dias[Math.floor(i / 4)], { weekday:'long', day:'numeric' })}, ${TRAMOS[i % 4]}`;
  const de = k => { const z = zonas.find(q => q.k === k); return z?.f ? z.f[i] : null; };
  // Une los tramos iguales y seguidos en un solo bloque
  const bloques = f => f.reduce((o, c, j) => { const u = o[o.length - 1]; if (u && u.v === c.v && u.x === c.x) u.l++; else o.push({ ...c, a:j, l:1 }); return o; }, []);
  const relleno = c => c.x ? `repeating-linear-gradient(135deg, ${NIVELES[c.v].c} 0 12px, ${NIVELES[c.v].c}bb 12px 18px)` : NIVELES[c.v].c;

  return (
    <div data-grafico="oleaje" style={{ display:'flex', flexWrap:'wrap', gap:20, marginTop:14, alignItems:'flex-start' }}>
      {/* ── Costa ── */}
      <div style={{ flex:'0 0 290px' }}>
        <div style={{ fontSize:13, color:'#fbbf24', fontWeight:700 }}>{sel === null && hoy !== null ? 'AHORA · ' : ''}{momento}</div>
        <svg viewBox="0 0 290 310" width="290" height="310" role="img" aria-label={`Intensidad del oleaje por zona: ${momento}`}>
          {['norte', 'centro', 'sur'].map(k => { const c = de(k);
            return <polyline key={k} points={pts(k)} fill="none" stroke={c ? NIVELES[c.v].c : '#64748b'} strokeDasharray={c ? undefined : '4 5'} strokeWidth="11" strokeLinejoin="round" strokeLinecap="butt"/>; })}
          {PUERTOS.map(([p, a, b]) => (
            <g key={p}><circle cx={X(b)} cy={Y(a)} r="4" fill="#e2e8f0" stroke="#04121f" strokeWidth="2"/>
              <text x={X(b) + 12} y={Y(a) - 3} fontSize="11" fill="#cbd5e1">{p}</text></g>
          ))}
          {[['norte', 150, 40], ['centro', 6, 190], ['sur', 70, 275]].map(([k, x, y]) => { const c = de(k);
            return <text key={k} x={x} y={y} fontSize="13" fontWeight="700" fill="#e2e8f0">{k.toUpperCase()}
              <tspan x={x} dy="16" fontSize="12" fontWeight="400" fill="#cbd5e1">{c ? (c.v ? NIVELES[c.v].n : 'Sin anomalía') : 'Ver detalle'}</tspan>
              {c?.x && <tspan x={x} dy="14" fontSize="11" fontWeight="400" fill="#94a3b8">por momentos</tspan>}</text>; })}
        </svg>
      </div>

      {/* ── Línea de tiempo ── */}
      <div style={{ flex:'1 1 560px', minWidth:0 }}>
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
          Cada día tiene cuatro tramos: madrugada, mañana, tarde y noche.{hoy !== null && ' La línea celeste marca la hora actual.'} Toca un tramo y la costa muestra ese momento.
          Gráfico armado por OceanWatch a partir del texto del aviso; ante cualquier duda, vale el aviso oficial.
        </div>
      </div>
    </div>
  );
}
