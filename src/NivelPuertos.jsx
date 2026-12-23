import React from 'react';

/**
 * NivelPuertos.jsx — v1.0
 * Una barra por puerto: la marea más alta de las últimas 24 horas sobre su máximo habitual,
 * con la raya del límite de alerta. Es la misma medida que dispara la alerta por puerto. MICROHELP © 2026
 */

const LEJOS = '#38bdf8', CERCA = '#f59e0b', PASO = '#ef4444';
const h = t => new Date(t).toLocaleString('es-PE', { timeZone:'America/Lima', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' });

export default function NivelPuertos({ filas, nombre, limiteCm = 45 }) {
  const ps = filas.filter(r => r.estado !== 'REVISAR SENSOR' && r.exceso_m != null).map(r => ({ r, v: Math.round(Number(r.exceso_m) * 100) }));
  if (!ps.length) return null;
  const min = Math.min(-10, ...ps.map(p => p.v - 5)), max = Math.max(limiteCm + 15, ...ps.map(p => p.v + 10));
  const x = v => (v - min) / (max - min) * 100;
  const raya = (v, c) => <div style={{ position:'absolute', top:-4, bottom:-4, left:`${x(v)}%`, borderLeft:`2px ${v ? 'dashed' : 'solid'} ${c}` }}/>;
  return (
    <div data-grafico="puertos" style={{ background:'#0a1628', border:'1px solid #1e3a5f', borderRadius:8, padding:16, marginBottom:18 }}>
      <div style={{ fontSize:14, color:'#38bdf8', fontWeight:700, fontFamily:"'Orbitron'" }}>¿QUÉ TAN CERCA ESTÁ CADA PUERTO DE LA ALERTA?</div>
      <div style={{ fontSize:13, color:'#94a3b8', margin:'6px 0 14px' }}>Marea más alta de las últimas 24 horas, en centímetros sobre su máximo habitual</div>
      <div style={{ display:'grid', gridTemplateColumns:'230px 1fr 80px', columnGap:12, rowGap:8, alignItems:'center' }}>
        <div/>
        <div style={{ position:'relative', height:18, fontSize:12, color:'#cbd5e1' }}>
          <span style={{ position:'absolute', left:`${x(0)}%`, transform:'translateX(-50%)', whiteSpace:'nowrap' }}>Máximo habitual</span>
          <span style={{ position:'absolute', left:`${x(limiteCm)}%`, transform:'translateX(-50%)', whiteSpace:'nowrap', fontWeight:700 }}>Límite: {limiteCm} cm</span>
        </div>
        <div/>
        {ps.map(({ r, v }) => {
          const c = v >= limiteCm ? PASO : v >= limiteCm - 15 ? CERCA : LEJOS;
          return (
            <React.Fragment key={r.code}>
              <div style={{ fontSize:14, color:'#e2e8f0' }}>{nombre(r)}{Number(r.horas_24h) < 20 && <div style={{ fontSize:11, color:'#94a3b8' }}>datos hasta {h(r.ultima_hora)}</div>}</div>
              <div style={{ position:'relative', height:22 }} title={`${nombre(r)}: ${v} cm sobre su máximo habitual; límite de alerta ${limiteCm} cm`}>
                <div style={{ position:'absolute', top:2, bottom:2, left:`${x(Math.min(0, v))}%`, width:`${Math.abs(x(v) - x(0))}%`, background:c, borderRadius: v >= 0 ? '0 4px 4px 0' : '4px 0 0 4px' }}/>
                {raya(0, '#64748b')}{raya(limiteCm, '#e2e8f0')}
              </div>
              <div style={{ fontSize:15, fontWeight:700, color:'#e2e8f0', textAlign:'right' }}>{v > 0 ? '+' : ''}{v} cm</div>
            </React.Fragment>
          );
        })}
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'6px 18px', marginTop:14, fontSize:12, color:'#cbd5e1' }}>
        {[[LEJOS, 'Lejos del límite'], [CERCA, 'A 15 cm o menos del límite'], [PASO, 'Llegó al límite o lo pasó']].map(([c, t]) => <span key={t} style={{ display:'inline-flex', alignItems:'center', gap:6 }}>
          <i style={{ width:14, height:14, borderRadius:3, background:c, display:'inline-block' }}/>{t}</span>)}
      </div>
    </div>
  );
}
