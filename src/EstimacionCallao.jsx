import React, { useMemo, useState } from 'react';
import { DOMINIO, enDominio, estimar } from './modeloCallao';

/**
 * EstimacionCallao.jsx — v1.0
 * El modelo de la tesis doctoral dentro de TSUNAMI: qué altura tendría el tsunami en el Callao y en cuánto tiempo.
 * Con un sismo real fuerte frente al centro del Perú se llena solo; mientras no lo haya, sirve para probar magnitudes.
 * No enciende la sirena ni manda avisos: es una estimación de apoyo. MICROHELP © 2026
 */
const NIVELES = [[0, 'Sin amenaza', '#4ade80'], [0.3, 'Aviso', '#ffd600'], [1, 'Alerta', '#fb923c'], [3, 'Alarma', '#ff2424']];
const nivel = h => [...NIVELES].reverse().find(n => h >= n[0]);
const LUGARES = [[-10, 'Huarmey'], [-10.75, 'Barranca'], [-11.1, 'Huacho'], [-12.05, 'Lima'], [-13.08, 'Cañete'], [-13.71, 'Pisco']];
const frente = lat => LUGARES.reduce((a, b) => (Math.abs(b[0] - lat) < Math.abs(a[0] - lat) ? b : a))[1];
const m1 = h => (h < 10 ? h.toFixed(1) : Math.round(h));
const dura = t => { const n = Math.round(t); return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`; };
const X0 = 58, X1 = 690, Y0 = 232, H = 200, TOPE = 14;
const px = mw => X0 + (mw - DOMINIO.mw[0]) / (DOMINIO.mw[1] - DOMINIO.mw[0]) * (X1 - X0);
const py = h => Y0 - Math.sqrt(Math.min(h, TOPE) / TOPE) * H;            // raíz: así se distinguen las olas de menos de 3 m
const PASOS = Array.from({ length:31 }, (_, i) => 7.5 + i * 0.05);

const Dato = ({ t, v, d, c = '#fff' }) => <div style={{ flex:'1 1 170px', borderLeft:`4px solid ${c}`, paddingLeft:12 }}>
  <div style={{ fontSize:13, color:'#cbd5e1' }}>{t}</div><div style={{ fontSize:26, fontWeight:700, color:c, lineHeight:1.25 }}>{v}</div><div style={{ fontSize:13, color:'#cbd5e1' }}>{d}</div></div>;

export default function EstimacionCallao({ sismos = [], ahora = Date.now() }) {
  const [mw, setMw] = useState(8.5), [lat, setLat] = useState(-12);
  // El sismo real más fuerte de las últimas 24 horas dentro de lo que el modelo aprendió
  const real = useMemo(() => sismos.filter(s => ahora - Date.parse(s.event_time) < 86400000 && enDominio(s.magnitude, s.latitude, s.longitude) && (s.depth_km == null || s.depth_km <= 60))
    .sort((a, b) => b.magnitude - a.magnitude)[0], [sismos, ahora]);
  const M = real ? real.magnitude : mw, L = real ? real.latitude : lat, G = real ? real.longitude : undefined;
  const r = useMemo(() => estimar(M, L, G), [M, L, G]);
  const curva = useMemo(() => PASOS.map(m => [m, estimar(m, L, G)]), [L, G]);
  const [, nombre, color] = nivel(r.altura);
  const linea = k => curva.map(([m, e]) => `${px(m).toFixed(1)},${py(e[k]).toFixed(1)}`);
  const control = { width:'100%', accentColor:'#38bdf8', cursor:'pointer' };
  return (
    <section data-callao style={{ border:`1px solid ${real ? color : '#475569'}`, borderRadius:8, background:'#0a1628', padding:'12px 18px 14px', marginBottom:14, color:'#e2e8f0', fontFamily:"'JetBrains Mono',monospace" }}>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'4px 14px', alignItems:'baseline' }}>
        <b style={{ fontSize:15, fontFamily:"'Orbitron'" }}>¿QUÉ LLEGARÍA AL CALLAO?</b>
        <span style={{ fontSize:13, color:'#cbd5e1' }}>Modelo de la tesis doctoral de Julio Marchena</span>
        <span data-estado style={{ marginLeft:'auto', fontSize:13, fontWeight:700, color:real ? '#ff6b6b' : '#38bdf8' }}>{real ? `● SISMO REAL: magnitud ${M.toFixed(1)}, ${real.place || `frente a ${frente(L)}`}` : 'PRUEBA: no hay un sismo así ahora'}</span>
      </div>
      {!real && <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))', gap:'8px 28px', margin:'12px 0 4px' }}>
        <label style={{ fontSize:14 }}>Magnitud del sismo: <b style={{ fontSize:18, color:'#38bdf8' }}>{mw.toFixed(1)}</b>
          <input data-mw type="range" min="7.5" max="9" step="0.1" value={mw} onChange={e => setMw(+e.target.value)} style={control}/></label>
        <label style={{ fontSize:14 }}>Lugar: <b style={{ fontSize:18, color:'#38bdf8' }}>frente a {frente(lat)}</b>
          <input data-lat type="range" min="10" max="14" step="0.25" value={-lat} onChange={e => setLat(-e.target.value)} style={control}/>
          <span style={{ display:'flex', justifyContent:'space-between', fontSize:12, color:'#94a3b8' }}><span>Norte</span><span>Sur</span></span></label>
      </div>}
      <div style={{ display:'flex', flexWrap:'wrap', gap:'14px 22px', margin:'14px 0 10px' }}>
        <Dato t="Altura del tsunami en el Callao" v={`${m1(r.altura)} m`} d={`podría ser de ${m1(r.min)} a ${m1(r.max)} m`} c={color}/>
        <Dato t="Nivel" v={nombre} d="según la altura estimada" c={color}/>
        <Dato t="El mar empieza a moverse" v={dura(Math.max(1, r.llegada))} d="después del sismo"/>
        <Dato t="La ola más alta llega" v={`de ${dura(r.olaMayor[0])} a ${dura(Math.ceil(r.olaMayor[1] / 5) * 5)}`} d="después, en 8 de cada 10 simulaciones"/>
      </div>
      <div style={{ overflowX:'auto' }}><svg viewBox="0 0 860 278" style={{ width:'100%', maxWidth:1100, minWidth:560, display:'block' }} fontFamily="inherit" fontSize="13" role="img" aria-label="Altura estimada del tsunami en el Callao según la magnitud del sismo">
        <text x="0" y="16" fontWeight="700" fill="#e2e8f0">ALTURA EN EL CALLAO</text>
        {NIVELES.map(([h, n, c], i) => { const b = py(h), a = i < 3 ? py(NIVELES[i + 1][0]) : py(TOPE); return <g key={n}><rect x={X0} y={a} width={X1 - X0} height={b - a} fill={c} opacity=".12"/>
          {h > 0 && <><line x1={X0} x2={X1} y1={b} y2={b} stroke={c} strokeDasharray="8 5"/><text x={X0 - 8} y={b + 4} textAnchor="end" fill={c} fontWeight="700">{h} m</text></>}
          <text x={X1 + 12} y={(a + b) / 2 + 5} fill={c} fontWeight="700">{n}</text></g>; })}
        <polygon points={[...linea('min'), ...linea('max').reverse()].join(' ')} fill="#38bdf8" opacity=".22"/>
        <polyline points={linea('altura').join(' ')} fill="none" stroke="#38bdf8" strokeWidth="3.5"/>
        <line x1={px(M)} x2={px(M)} y1={py(r.altura)} y2={Y0} stroke="#fff" strokeDasharray="3 4"/>
        <circle cx={px(M)} cy={py(r.altura)} r="7" fill="#fff" stroke="#04121f" strokeWidth="2.5"/>
        <text x={px(M) + (M > 8.6 ? -12 : 12)} y={py(r.altura) - 10} textAnchor={M > 8.6 ? 'end' : 'start'} fontSize="16" fontWeight="700" fill="#fff" stroke="#0a1628" strokeWidth="5" paintOrder="stroke">{m1(r.altura)} m</text>
        <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke="#94a3b8"/>
        {[7.5, 8, 8.5, 9].map(m => <text key={m} x={px(m)} y={Y0 + 18} textAnchor="middle" fill="#e2e8f0">{m.toFixed(1)}</text>)}
        <text x={(X0 + X1) / 2} y={Y0 + 38} textAnchor="middle" fontWeight="700" fill="#e2e8f0">MAGNITUD DEL SISMO</text>
      </svg></div>
      <div style={{ fontSize:12, color:'#94a3b8', lineHeight:1.5, marginTop:4 }}>
        La línea es la altura esperada y la franja celeste, lo que podría variar con los datos de los primeros minutos. Aprendió de 1000 tsunamis simulados para el Callao. Con los datos exactos del sismo, su error típico frente a la simulación es de 8 %; con los primeros datos, de 40 %.
        Vale para sismos de magnitud 7.5 a 9.0 frente a la costa entre Huarmey y Pisco. Altura del mar en el mareógrafo de La Punta, no metros que entra a tierra. Es un apoyo y no un aviso oficial: la alerta la da la Marina.</div>
    </section>
  );
}
