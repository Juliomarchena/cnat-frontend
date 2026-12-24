import React, { useMemo, useState } from 'react';
import { DOMINIO, MARGEN, enDominio, estimar } from './modeloCallao';
import { LUGARES, lugarDe, zonas } from './inundacionCallao';
import MapaInundacion from './MapaInundacion';
import REFUGIOS from './refugiosLaPunta';

/**
 * EstimacionCallao.jsx — v2.1
 * El modelo de la tesis doctoral en TSUNAMI: a la izquierda, qué altura tendría la ola en el Callao; a la derecha, hasta dónde
 * entraría el mar y en cuántos minutos. Con un sismo real fuerte entre Huarmey y Pisco se llena solo y se recalcula con cada corrección.
 * No enciende la sirena ni manda avisos: es una estimación de apoyo. MICROHELP © 2026
 */
const NIVELES = [[0, 'Muy baja', '#4ade80'], [0.3, 'Moderada', '#ffd600'], [1, 'Alta', '#fb923c'], [3, 'Muy alta', '#ff2424']];
const nivel = h => [...NIVELES].reverse().find(n => h >= n[0]);
const m1 = h => (h < 10 ? h.toFixed(1) : Math.round(h));
const hora = t => new Date(t).toLocaleTimeString('es-PE', { hour:'2-digit', minute:'2-digit', timeZone:'America/Lima' });
const AG = { igp:'IGP', usgs:'USGS', emsc:'EMSC', jma_sismo:'JMA', ga:'Geoscience Australia' };
const X0 = 58, X1 = 560, Y0 = 300, H = 262, TOPE = 14;
const px = mw => X0 + (mw - DOMINIO.mw[0]) / (DOMINIO.mw[1] - DOMINIO.mw[0]) * (X1 - X0);
const py = h => Y0 - Math.sqrt(Math.min(h, TOPE) / TOPE) * H;            // raíz: así se distinguen las olas de menos de 3 m
const PASOS = Array.from({ length:31 }, (_, i) => 7.5 + i * 0.05);

/** El sismo real más fuerte de las últimas 24 horas que el modelo puede calcular, con las agencias que ya lo reportaron */
export function sismoReal(sismos, ahora) {
  const s = sismos.filter(q => ahora - Date.parse(q.event_time) < 86400000 && q.latitude != null && enDominio(q.magnitude, q.latitude, q.longitude) && (q.depth_km == null || q.depth_km <= 60));
  if (!s.length) return null;
  const a = [...s].sort((x, y) => y.magnitude - x.magnitude)[0];
  const mismo = s.filter(q => Math.abs(Date.parse(q.event_time) - Date.parse(a.event_time)) < 180000 && Math.abs(q.latitude - a.latitude) < 1.5 && Math.abs(q.longitude - a.longitude) < 1.5);
  const base = mismo.find(q => q.source_id === 'usgs') || mismo.find(q => q.source_id === 'igp') || a;      // la magnitud del USGS es la más afinada en sismos grandes
  return { ...base, agencias:[...new Set(mismo.map(q => AG[q.source_id] || String(q.source_id).toUpperCase()))] };
}
const Dato = ({ t, v, d, c = '#fff' }) => <div style={{ flex:'1 1 150px', borderLeft:`4px solid ${c}`, paddingLeft:12 }}>
  <div style={{ fontSize:13, color:'#cbd5e1' }}>{t}</div><div style={{ fontSize:25, fontWeight:700, color:c, lineHeight:1.25 }}>{v}</div><div style={{ fontSize:13, color:'#cbd5e1' }}>{d}</div></div>;
const barra = { width:'100%', margin:'2px 0', accentColor:'#38bdf8', cursor:'pointer' };
const lista = { fontFamily:'inherit', fontSize:15, fontWeight:700, padding:'6px 10px', borderRadius:6, border:'1px solid #38bdf8', background:'#0d1a2e', color:'#fff' };

export default function EstimacionCallao({ sismos = [], ahora = Date.now() }) {
  const [mw, setMw] = useState(8.5), [lat, setLat] = useState(-12.05), [prof, setProf] = useState(25), [probar, setProbar] = useState(false);
  const hay = useMemo(() => sismoReal(sismos, ahora), [sismos, ahora]), real = probar ? null : hay;   // «probar» deja mover los controles aunque haya un sismo real
  const M = real ? real.magnitude : mw, L = real ? real.latitude : lat, G = real ? real.longitude : undefined, P = real ? real.depth_km || 25 : prof;
  const tipo = real && real.agencias.length > 1 ? 'confirmado' : 'preliminar', [, lugar, clave] = lugarDe(L);
  const r = useMemo(() => estimar(M, L, G, P, tipo), [M, L, G, P, tipo]);
  const curva = useMemo(() => PASOS.map(m => [m, estimar(m, L, G, P, tipo)]), [L, G, P, tipo]);
  const Z = useMemo(() => zonas(clave, r.altura, r.max), [clave, r.altura, r.max]);
  const punta = Z[0], cerca = Math.min(50, Math.max(15, Math.round(P)));
  // Al mover un control con un sismo real en pantalla se pasa a prueba, partiendo de los datos de ese sismo
  const mover = f => { if (real) { setMw(M); setLat(LUGARES.find(l => l[2] === clave)[0]); setProf(cerca); setProbar(true); } f(); };
  const [, nombre, color] = nivel(r.altura), [a, b] = MARGEN[tipo];
  const linea = k => curva.map(([m, e]) => `${px(m).toFixed(1)},${py(e[k]).toFixed(1)}`);
  return (
    <section data-callao style={{ border:`1px solid ${real ? color : '#475569'}`, borderRadius:8, background:'#0a1628', padding:'12px 18px 14px', margin:'14px 0', color:'#e2e8f0', fontFamily:"'JetBrains Mono',monospace" }}>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'4px 14px', alignItems:'baseline' }}>
        <b style={{ fontSize:15, fontFamily:"'Orbitron'" }}>¿QUÉ LLEGARÍA AL CALLAO?</b>
        <span style={{ fontSize:13, color:'#cbd5e1' }}>Modelo de la tesis doctoral de Julio Marchena</span>
        <span data-estado style={{ marginLeft:'auto', fontSize:14, fontWeight:700, color:real ? '#ff6b6b' : '#38bdf8' }}>{real ? `● SISMO REAL frente a ${lugar}: magnitud ${M.toFixed(1)}, ${hora(real.event_time)}` : hay ? 'PRUEBA: estos no son los datos del sismo real' : 'PRUEBA: no hay un sismo así ahora'}</span>
      </div>
      <div data-marina style={{ margin:'10px 0', padding:'8px 12px', borderRadius:6, border:'1px solid #ff2424', background:'#ff242422', fontSize:14, lineHeight:1.45 }}>
        <b>Según la tabla de la Marina, un sismo así es ALARMA de tsunami.</b> Si el sismo fue fuerte o largo, aléjate de la costa de inmediato, sin esperar este cálculo.</div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,430px),1fr))', gap:20 }}>
        <div style={{ minWidth:0 }}>
          <div style={{ display:'flex', flexWrap:'wrap', gap:'14px 18px', margin:'6px 0 12px' }}>
            <Dato t="Ola frente al Callao" v={`${m1(r.altura)} m`} d={`${nombre}: entre ${m1(r.min)} y ${m1(r.max)} m`} c={color}/>
            <Dato t={punta.entra ? 'El agua entraría a La Punta' : 'La Punta'} v={punta.min != null ? `${punta.entra ? 'desde los' : 'podría,'} ${punta.min} min` : 'en riesgo'} d={punta.min == null ? 'en 1966 el mar la inundó' : `${real ? `hacia las ${hora(Date.parse(real.event_time) + punta.min * 60000)}; ` : ''}otros estudios dan desde 22 min`}/>
          </div>
          <div data-margen style={{ fontSize:14, lineHeight:1.5, border:'1px solid #38bdf8', borderRadius:6, padding:'8px 12px', marginBottom:12 }}>
            <b style={{ color:'#38bdf8' }}>{real ? `Dato ${tipo === 'confirmado' ? 'confirmado' : 'preliminar'} de ${real.agencias.join(' y ')}.` : 'Con datos preliminares.'}</b> Puede variar hasta {Math.round((1 - a) * 100)} % menos o {Math.round((b - 1) * 100)} % más; ese rango acierta en 8 de cada 10 simulaciones.{tipo === 'preliminar' && ` Cuando lo confirma otra agencia, baja a ${Math.round((1 - MARGEN.confirmado[0]) * 100)} % menos o ${Math.round((MARGEN.confirmado[1] - 1) * 100)} % más.`} <b>Con tsunamis reales el error ha sido mayor:</b> en 1966 la ola fue tres veces lo calculado, en 1974 fue un tercio y en 2007 casi igual.</div>
          <div style={{ maxWidth:1040 }}><svg viewBox="0 0 660 322" style={{ width:'100%', display:'block' }} fontFamily="inherit" fontSize="14" role="img" aria-label="Altura estimada de la ola en el Callao según la magnitud del sismo">
            <text x="0" y="16" fontWeight="700" fill="#e2e8f0">ALTURA DE LA OLA EN EL CALLAO</text>
            {NIVELES.map(([h, n, c], i) => { const y1 = py(h), y0 = i < 3 ? py(NIVELES[i + 1][0]) : py(TOPE); return <g key={n}><rect x={X0} y={y0} width={X1 - X0} height={y1 - y0} fill={c} opacity=".14"/>
              {h > 0 && <><line x1={X0} x2={X1} y1={y1} y2={y1} stroke={c} strokeDasharray="8 5"/><text x={X0 - 8} y={y1 + 5} textAnchor="end" fill={c} fontWeight="700">{h} m</text></>}
              <text x={X1 + 10} y={(y0 + y1) / 2 + 5} fill={c} fontWeight="700">{n}</text></g>; })}
            <polygon points={[...linea('min'), ...linea('max').reverse()].join(' ')} fill="#38bdf8" opacity=".24"/>
            <polyline points={linea('altura').join(' ')} fill="none" stroke="#38bdf8" strokeWidth="3.5"/>
            <line x1={px(M)} x2={px(M)} y1={py(r.altura)} y2={Y0} stroke="#fff" strokeDasharray="3 4"/>
            <circle cx={px(M)} cy={py(r.altura)} r="7" fill="#fff" stroke="#04121f" strokeWidth="2.5"/>
            <text x={px(M) - 12} y={py(r.altura) - 12} textAnchor={M < 7.7 ? 'start' : 'end'} fontSize="17" fontWeight="700" fill="#fff" stroke="#0a1628" strokeWidth="5" paintOrder="stroke">{m1(r.altura)} m</text>
            <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke="#94a3b8"/>
            {[7.5, 8, 8.5, 9].map(m => <text key={m} x={px(m)} y={Y0 + 18} textAnchor="middle" fill="#e2e8f0">{m.toFixed(1)}</text>)}
          </svg>
          {/* La barra va justo bajo el eje: moverla es mover el punto del gráfico */}
          <div style={{ marginLeft:`calc(${X0 / 6.6}% - 8px)`, width:`calc(${(X1 - X0) / 6.6}% + 16px)`, textAlign:'center', fontSize:14, fontWeight:700 }}>
            <label style={{ display:'block' }}><input data-mw type="range" min="7.5" max="9" step="0.1" value={M} onChange={e => mover(() => setMw(+e.target.value))} style={barra}/>
              MAGNITUD DEL SISMO: <span style={{ color:'#38bdf8', fontSize:19 }}>{M.toFixed(1)}</span></label>
            <label style={{ display:'block', marginTop:12 }}><input data-prof type="range" min="15" max="50" step="1" value={cerca} onChange={e => mover(() => setProf(+e.target.value))} style={{ ...barra, accentColor:'#d08bff' }}/>
              PROFUNDIDAD DEL SISMO: <span style={{ color:'#d08bff', fontSize:19 }}>{cerca} km</span></label>
          </div>
          <div style={{ display:'flex', flexWrap:'wrap', gap:'10px 28px', alignItems:'center', justifyContent:'center', marginLeft:`calc(${X0 / 6.6}% - 8px)`, width:`calc(${(X1 - X0) / 6.6}% + 16px)`, marginTop:14, fontSize:14, fontWeight:700 }}>
            <label>SISMO FRENTE A <select data-lugar value={clave} onChange={e => { const l = LUGARES.find(q => q[2] === e.target.value); mover(() => setLat(l[0])); }} style={lista}>{LUGARES.map(l => <option key={l[2]} value={l[2]}>{l[1]}</option>)}</select></label>
            {hay && probar && <button type="button" data-volver onClick={() => setProbar(false)} style={{ ...lista, background:'#ff2424', borderColor:'#ff2424', color:'#fff', cursor:'pointer' }}>Volver al sismo real</button>}
          </div></div>
        </div>
        <div style={{ minWidth:0, display:'flex', flexDirection:'column' }}>
          <div style={{ fontSize:14, fontWeight:700, margin:'6px 0' }}>HASTA DÓNDE ENTRARÍA EL MAR Y EN CUÁNTO TIEMPO</div>
          <MapaInundacion clave={clave} altura={r.altura} max={r.max} zonas={Z}/>
          <div style={{ display:'flex', flexWrap:'wrap', gap:'4px 18px', fontSize:13, marginTop:8 }}>
            <span><i style={{ display:'inline-block', width:13, height:13, borderRadius:'50%', background:'#22ff66', marginRight:7, verticalAlign:-2 }}/>Refugio (al acercarte a La Punta)</span>
            <span><i style={{ display:'inline-block', width:14, height:14, background:'#008cff', marginRight:7, verticalAlign:-2 }}/>Se inundaría</span>
            <span><i style={{ display:'inline-block', width:14, height:14, background:'#ffd600', marginRight:7, verticalAlign:-2 }}/>Podría inundarse si la ola es la más alta del rango</span>
          </div>
        </div>
      </div>
      <div data-refugios style={{ fontSize:13, lineHeight:1.6, marginTop:12 }}><b style={{ color:'#4ade80', fontSize:14 }}>Refugios en altura de La Punta ({REFUGIOS.length}, lista de la Municipalidad):</b> {REFUGIOS.map(q => q[0]).join(' · ')}</div>
      <div style={{ fontSize:12, color:'#94a3b8', lineHeight:1.5, marginTop:8 }}>
        Es un aproximado y no reemplaza los mapas de inundación ni los avisos de la Marina. Vale para sismos de magnitud 7.5 a 9.0 entre Huarmey y Pisco. Los minutos se cuentan desde el sismo y pueden ser menos: no esperes a que se cumplan. El relieve se mide cada 120 metros: no se ven calles ni muros, y no se suma la marea.</div>
    </section>
  );
}
