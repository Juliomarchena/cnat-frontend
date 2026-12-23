import React from 'react';
import { NIVELES } from './GraficoOleaje';

/**
 * EstimacionOleaje.jsx — v1.0
 * Franja «Estimación de OceanWatch»: nivel de oleaje que el modelo propio espera para hoy y los próximos 5 días, por zona.
 * Va debajo del aviso de la Marina y nunca lo reemplaza. No enciende la sirena ni manda avisos. MICROHELP © 2026
 */
const DIA = 86400000, TRAMO = 6 * 3600000;
const TRAMOS = ['madrugada', 'mañana', 'tarde', 'noche'];
const dia = (t, o) => new Date(t).toLocaleDateString('es-PE', { timeZone:'UTC', ...o });

export default function EstimacionOleaje({ e, ahora = Date.now() }) {
  if (!e?.zonas) return null;
  const inicio = Date.parse(`${e.desde}T00:00:00Z`), n = e.zonas.norte.length, dias = n / 4;
  const pos = (ahora - 5 * 3600000 - inicio) / TRAMO;                 // hora de Lima
  if (pos < 0 || pos > n - 8) return null;                            // cálculo atrasado: no se muestra
  const bloques = f => f.reduce((o, v, j) => { const u = o[o.length - 1]; if (u && u.v === v) u.l++; else o.push({ v, a:j, l:1 }); return o; }, []);
  // Lo más fuerte que viene, en una frase
  const picos = Object.entries(e.zonas).map(([z, f]) => { const v = Math.max(...f.slice(Math.floor(pos)).map(x => x || 0)); return { z, v }; });
  const max = Math.max(...picos.map(p => p.v)), donde = picos.filter(p => p.v === max).map(p => p.z);
  const frase = max === 0 ? 'No se espera oleaje anómalo.' : `Lo más fuerte: ${NIVELES[max].n.toLowerCase()} en ${donde.length === 3 ? 'todo el litoral' : `el ${donde.join(' y el ')}`}.`;
  return (
    <section data-estimacion style={{ border:'1px solid #475569', borderRadius:8, background:'#0a1628', padding:'10px 16px 12px', marginBottom:14 }}>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 14px', alignItems:'baseline', marginBottom:8 }}>
        <b style={{ color:'#e2e8f0', fontSize:14, fontFamily:"'Orbitron'" }}>ESTIMACIÓN DE OCEANWATCH · 5 DÍAS</b>
        <span style={{ fontSize:14, color:'#fbbf24' }}>{frase}</span>
        <span style={{ marginLeft:'auto', fontSize:13, color:'#cbd5e1' }}>No reemplaza el aviso de la Marina</span>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'90px 1fr', rowGap:4 }}>
        <div/>
        <div style={{ display:'grid', gridTemplateColumns:`repeat(${dias},1fr)` }}>
          {Array.from({ length:dias }, (_, d) => <div key={d} style={{ textAlign:'center', fontSize:13, fontWeight:700, color:d === Math.floor(pos / 4) ? '#38bdf8' : '#e2e8f0', borderLeft:'1px solid #1e3a5f' }}>
            {dia(inicio + d * DIA, { weekday:'short' }).replace('.', '')} {dia(inicio + d * DIA, { day:'numeric' })}{d === Math.floor(pos / 4) && ' · HOY'}</div>)}
        </div>
        {['norte', 'centro', 'sur'].map(z => (
          <React.Fragment key={z}>
            <div style={{ fontSize:13, fontWeight:700, color:'#e2e8f0', alignSelf:'center' }}>{z.toUpperCase()}</div>
            <div data-zona={z} style={{ position:'relative', height:24, display:'grid', gridTemplateColumns:`repeat(${n},1fr)` }}>
              {bloques(e.zonas[z]).map(b => { const v = NIVELES[b.v ?? 0], fin = b.a + b.l - 1, cuando = j => `${dia(inicio + Math.floor(j / 4) * DIA, { weekday:'long', day:'numeric' })}, ${TRAMOS[j % 4]}`; return (
                <div key={b.a} title={`${b.v == null ? 'Sin dato' : v.n}: de ${cuando(b.a)} a ${cuando(fin)}`}
                  style={{ gridColumn:`${b.a + 1} / span ${b.l}`, gridRow:1, background:b.v == null ? 'transparent' : v.c, color:v.t, borderRadius:4, marginRight:2, overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, whiteSpace:'nowrap' }}>
                  {b.l > 1 && b.v != null && v.corto}</div>); })}
              <div style={{ position:'absolute', top:-2, bottom:-2, left:`${pos / n * 100}%`, width:3, background:'#38bdf8', boxShadow:'0 0 0 1px #04121f', pointerEvents:'none' }}/>
            </div>
          </React.Fragment>
        ))}
      </div>
      <div style={{ fontSize:12, color:'#94a3b8', marginTop:8, lineHeight:1.5 }}>
        Modelo que aprendió de 158 avisos de la Marina, con el pronóstico de olas de la NOAA. En la prueba detectó 7 de cada 10 oleajes moderados o fuertes con 5 días de anticipación; 3 de cada 10 veces marcó de más.
      </div>
    </section>
  );
}
