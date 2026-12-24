import React from 'react';
import { NIVELES } from './GraficoOleaje';
import { diasDelAviso, fasesDeZona } from './fasesOleaje';

/**
 * EstimacionOleaje.jsx — v2.2
 * Franja «Pronóstico de OceanWatch»: ola esperada mar afuera para hoy y 5 días, en metros y frente a lo normal, por zona.
 * Sale del pronóstico de la NOAA corregido con olas medidas por satélite (Copernicus). Va debajo del aviso de la Marina y
 * nunca lo reemplaza. No enciende la sirena ni manda avisos. MICROHELP © 2026
 *
 * Debajo, la agitación del agua en la costa frente a lo habitual: una ola baja pero muy larga casi no se nota mar afuera y
 * empuja mucha agua en la orilla. La estima un segundo modelo que aprendió de los mareógrafos; llega como [veces lo habitual, 0-2, puerto],
 * con el puerto que más se agitará en cada zona. «Medido ahora» son los mareógrafos, no el modelo.
 *
 * «¿Podría salirse el mar?» junta la marea alta con la ola larga, por puerto. Cada día llega como
 * [índice en metros, 0-2, hora del máximo, desde, hasta, cm sobre su marea alta habitual], en hora de Lima.
 *
 * Cada tramo de 6 horas llega como [metros, veces lo normal, nivel, nivel al que podría llegar por momentos].
 */
const DIA = 86400000, TRAMO = 6 * 3600000;
const TRAMOS = ['madrugada', 'mañana', 'tarde', 'noche'];
const dia = (t, o) => new Date(t).toLocaleDateString('es-PE', { timeZone:'UTC', ...o });
const fechaCorta = s => dia(Date.parse(`${s}T00:00:00Z`), { day:'numeric', month:'long', year:'numeric' });
const COSTA = [{ n:'Habitual', c:'#1e3a5f', t:'#cbd5e1' }, { n:'Agitado', c:'#fb923c', t:'#1c0d02' }, { n:'Muy agitado', c:'#dc2626', t:'#fff' }];
const PUERTO = { paita:'Paita', lobos:'Lobos de Afuera', salav:'Salaverry', chimb:'Chimbote', chan:'Chancay', call:'Callao', pisco:'Pisco', sjuan:'San Juan', mata:'Matarani' };
const LUGAR = { pisco:'Pisco y San Andrés', paita:'Paita y Colán', call:'Callao y La Punta' };
const SALIDA = [{ n:'No se espera', c:'#1e3a5f' }, { n:'Podría salirse', c:'#fb923c' }, { n:'Es probable', c:'#dc2626' }];
const h12 = h => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const rango = (a, b) => (a === b ? h12(a) : (a < 12) === (b < 12) ? `${a % 12 || 12} a ${h12(b)}` : `${h12(a)} a ${h12(b)}`);
const pct = r => { const p = Math.round((r - 1) * 100); return p > 3 ? `${p} % sobre lo normal` : p < -3 ? `${-p} % bajo lo normal` : 'en lo normal'; };

export default function EstimacionOleaje({ e, avisos = [], ahora = Date.now() }) {
  if (!e?.zonas) return null;
  const inicio = Date.parse(`${e.desde}T00:00:00Z`), n = e.zonas.norte.length, dias = n / 4;
  const pos = (ahora - 5 * 3600000 - inicio) / TRAMO;                 // hora de Lima
  if (pos < 0 || pos > n - 8) return null;                            // cálculo atrasado: no se muestra
  const cuando = j => `${dia(inicio + Math.floor(j / 4) * DIA, { weekday:'long' })} en la ${TRAMOS[j % 4]}`;
  const tono = c => !c ? 'transparent' : c[3] > c[2] && c[3] >= 2 ? `repeating-linear-gradient(135deg, ${NIVELES[c[2]].c} 0 10px, ${NIVELES[c[3]].c} 10px 16px)` : NIVELES[c[2]].c;
  // Lo más fuerte que viene, en una frase
  let max = null;
  Object.entries(e.zonas).forEach(([z, f]) => f.forEach((c, j) => { if (c && j >= Math.floor(pos) && (!max || c[1] > max.c[1])) max = { z, j, c }; }));
  const momentos = Object.values(e.zonas).some(f => f.some((c, j) => c && j >= Math.floor(pos) && c[3] > c[2] && c[3] >= 2));
  // Zonas donde la Marina avisa un nivel mayor que este pronóstico, de ahora en adelante: ahí manda su aviso, y se dice
  const masFuerte = new Set();
  avisos.forEach(a => { const ds = diasDelAviso(a); (a.zonas || []).forEach(z => {
    const k = String(z.zona).split(/\s+/).pop().toLowerCase(), f = fasesDeZona(z, ds);
    (f || []).forEach((c, i) => { const j = Math.round((ds[0] - inicio) / DIA) * 4 + i, p = e.zonas[k]?.[j]; if (j >= Math.floor(pos) && p && c.v >= 2 && c.v > p[2]) masFuerte.add(k); });
  }); });
  const zonasM = ['norte', 'centro', 'sur'].filter(z => masFuerte.has(z));
  // Lo más agitado que viene en la costa
  let agita = null;
  Object.entries(e.costa || {}).forEach(([z, f]) => f.forEach((c, j) => { if (c && j >= Math.floor(pos) && (!agita || c[0] > agita.c[0])) agita = { z, j, c }; }));
  const movidos = (e.medido || []).filter(m => m[1] >= 1.3);
  // Puertos donde el mar podría salirse, de ahora en adelante; hoy cuenta mientras no haya pasado la hora
  const hoyD = Math.floor(pos / 4), horaL = pos * 6 - hoyD * 24;
  const viene = (c, d) => c && c[1] > 0 && (d > hoyD || (d === hoyD && c[4] + 1 > horaL));
  const salidas = Object.entries(e.desborde || {}).filter(([, f]) => f.some((c, d) => c && c[1] > 0 && d >= hoyD));
  let sale = null;
  salidas.forEach(([p, f]) => f.forEach((c, d) => { if (viene(c, d) && (!sale || c[0] > sale.c[0])) sale = { p, d, c }; }));
  const s = e.medidas?.semana;
  return (
    <section data-estimacion style={{ border:'1px solid #475569', borderRadius:8, background:'#0a1628', padding:'10px 16px 12px', marginBottom:14 }}>
      <style>{'@media(max-width:760px){.ow-est-x{display:none}}'}</style>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 14px', alignItems:'baseline', marginBottom:8 }}>
        <b style={{ color:'#e2e8f0', fontSize:14, fontFamily:"'Orbitron'" }}>PRONÓSTICO DE OCEANWATCH · 5 DÍAS</b>
        {max && <span data-frase style={{ fontSize:14, color:'#fbbf24' }}>Lo más fuerte: olas de {max.c[0].toFixed(1)} m en el {max.z}, el {cuando(max.j)} ({pct(max.c[1])}).</span>}
        {!zonasM.length && <span style={{ marginLeft:'auto', fontSize:13, color:'#cbd5e1' }}>No reemplaza el aviso de la Marina</span>}
      </div>
      {zonasM.length > 0 && <div data-manda role="note" style={{ border:'1px solid #f59e0b', borderRadius:6, padding:'6px 12px', marginBottom:8, fontSize:14, color:'#fde68a' }}>
        <b>Sigue el aviso de la Marina.</b> Para {zonasM.length === 3 ? 'todo el litoral' : `el ${zonasM.join(' y el ')}`} avisa oleaje más fuerte que este pronóstico, que estima la ola mar afuera y no su efecto en la playa.</div>}
      {e.desborde && <div data-salida style={{ border:`1px solid ${sale ? SALIDA[sale.c[1]].c : '#1e3a5f'}`, borderRadius:6, padding:'8px 12px', marginBottom:10 }}>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 14px', alignItems:'baseline' }}>
          <b style={{ color:'#e2e8f0', fontSize:14 }}>¿PODRÍA SALIRSE EL MAR?</b>
          <span data-salida-frase style={{ fontSize:14, color:sale ? '#fbbf24' : '#4ade80' }}>{sale
            ? `${sale.c[1] === 2 ? 'Es probable' : 'Podría pasar'} en ${LUGAR[sale.p] || PUERTO[sale.p]}, el ${dia(inicio + sale.d * DIA, { weekday:'long' })} de ${rango(sale.c[3], sale.c[4])}.`
            : 'No se espera en ningún puerto en los próximos 5 días.'}</span>
        </div>
        {salidas.length > 0 && <div style={{ display:'grid', gridTemplateColumns:`minmax(74px,150px) repeat(${dias},1fr)`, gap:3, marginTop:7, alignItems:'center' }}>
          <div/>
          {Array.from({ length:dias }, (_, d) => <div key={d} style={{ textAlign:'center', fontSize:12, fontWeight:700, color:d === hoyD ? '#38bdf8' : '#cbd5e1' }}>{dia(inicio + d * DIA, { weekday:'short' }).replace('.', '')} {dia(inicio + d * DIA, { day:'numeric' })}</div>)}
          {salidas.map(([p, f]) => <React.Fragment key={p}>
            <div style={{ fontSize:13, fontWeight:700, color:'#e2e8f0' }}>{LUGAR[p] || PUERTO[p]}</div>
            {f.map((c, d) => { const v = c && c[1] > 0, paso = v && !viene(c, d); return (
              <div key={d} title={c ? `${SALIDA[c[1]].n}. Marea alta a las ${h12(c[2])}: ${c[5] >= 0 ? `${c[5]} cm sobre` : `${-c[5]} cm bajo`} su máximo habitual` : 'Sin dato'}
                style={{ textAlign:'center', fontSize:12, fontWeight:700, borderRadius:4, padding:'4px 2px', minHeight:16, background:c ? SALIDA[c[1]].c : 'transparent', color:c?.[1] === 1 ? '#1c0d02' : v ? '#fff' : '#94a3b8', opacity:paso ? .5 : 1 }}>
                {v ? <>{rango(c[3], c[4])}{paso && <span className="ow-est-x" style={{ fontWeight:400 }}> · ya pasó</span>}</> : '—'}</div>); })}
          </React.Fragment>)}
        </div>}
        <div style={{ fontSize:12, color:'#94a3b8', marginTop:6, lineHeight:1.45 }}>
          Junta la marea alta con la ola larga y con lo alto que está el mar por El Niño. {salidas.length > 0 && 'Naranja: podría salirse. Rojo: es probable. '}No conoce la altura del malecón de cada lugar y no es un aviso oficial: sigue a la Marina y a la Capitanía.</div>
      </div>}
      <div style={{ display:'grid', gridTemplateColumns:'70px 1fr', rowGap:5 }}>
        <div/>
        <div style={{ display:'grid', gridTemplateColumns:`repeat(${dias},1fr)` }}>
          {Array.from({ length:dias }, (_, d) => <div key={d} style={{ textAlign:'center', fontSize:13, fontWeight:700, color:d === Math.floor(pos / 4) ? '#38bdf8' : '#e2e8f0', borderLeft:'1px solid #1e3a5f' }}>
            {dia(inicio + d * DIA, { weekday:'short' }).replace('.', '')} {dia(inicio + d * DIA, { day:'numeric' })}{d === Math.floor(pos / 4) && <span className="ow-est-x"> · HOY</span>}</div>)}
        </div>
        {['norte', 'centro', 'sur'].map(z => (
          <React.Fragment key={z}>
            <div style={{ fontSize:13, fontWeight:700, color:'#e2e8f0', alignSelf:'center' }}>{z.toUpperCase()}</div>
            <div data-zona={z} style={{ position:'relative', height:30, display:'grid', gridTemplateColumns:`repeat(${n},1fr)`, borderRadius:4, overflow:'hidden' }}>
              {e.zonas[z].map((c, j) => <div key={j} title={c ? `${cuando(j)}: ${c[0].toFixed(1)} m, ${pct(c[1])}. ${NIVELES[c[2]].n}${c[3] > c[2] && c[3] >= 2 ? `; podría llegar a ${NIVELES[c[3]].n.toLowerCase()} por momentos` : ''}` : 'Sin dato'}
                style={{ gridColumn:j + 1, gridRow:1, background:tono(c) }}/>)}
              {/* La ola más alta de cada día, con fondo propio para que se lea sobre cualquier color */}
              {Array.from({ length:dias }, (_, d) => { const f = e.zonas[z].slice(d * 4, d * 4 + 4).filter(Boolean); if (!f.length) return null; const c = f.reduce((a, b) => (b[1] > a[1] ? b : a)); return (
                <div key={`d${d}`} style={{ gridColumn:`${d * 4 + 1} / span 4`, gridRow:1, display:'flex', alignItems:'center', justifyContent:'center', borderLeft:d ? '2px solid #0a1628' : 'none', pointerEvents:'none', zIndex:1 }}>
                  <span style={{ background:'#020617d9', color:'#fff', borderRadius:4, padding:'2px 7px', fontSize:13, fontWeight:700, whiteSpace:'nowrap' }}>{c[0].toFixed(1)}<span className="ow-est-x"> m</span><span className="ow-est-x" style={{ fontWeight:400 }}> · {NIVELES[c[2]].corto.toLowerCase() || 'normal'}</span></span></div>); })}
              <div style={{ position:'absolute', top:0, bottom:0, left:`${pos / n * 100}%`, width:3, background:'#38bdf8', boxShadow:'0 0 0 1px #04121f', pointerEvents:'none' }}/>
            </div>
          </React.Fragment>
        ))}
      </div>
      {agita && <div data-costa style={{ marginTop:10 }}>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 14px', alignItems:'baseline', marginBottom:5 }}>
          <b style={{ color:'#e2e8f0', fontSize:13 }}>AGITACIÓN DEL AGUA EN LA COSTA</b>
          <span style={{ fontSize:13, color:agita.c[1] ? '#fbbf24' : '#cbd5e1' }}>{agita.c[1] ? `Se espera hasta ${agita.c[0].toFixed(1)} veces lo habitual en ${PUERTO[agita.c[2]]}, el ${cuando(agita.j)}.` : 'Se espera lo habitual.'}</span>
          {e.medido?.length > 0 && <span data-medido style={{ marginLeft:'auto', fontSize:13, color:movidos.length ? '#fb923c' : '#4ade80', fontWeight:700 }}>● Medido ahora: {movidos.length ? movidos.slice(0, 4).map(m => `${PUERTO[m[0]]} ×${m[1].toFixed(1)}`).join(' · ') : 'todo en lo habitual'}</span>}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'70px 1fr', rowGap:4 }}>
          {['norte', 'centro', 'sur'].map(z => (
            <React.Fragment key={z}>
              <div style={{ fontSize:13, fontWeight:700, color:'#e2e8f0', alignSelf:'center' }}>{z.toUpperCase()}</div>
              <div data-costa-zona={z} style={{ position:'relative', height:22, display:'grid', gridTemplateColumns:`repeat(${n},1fr)`, borderRadius:4, overflow:'hidden' }}>
                {(e.costa[z] || []).map((c, j) => <div key={j} title={c ? `${cuando(j)}: ${c[0].toFixed(1)} veces lo habitual en ${PUERTO[c[2]]}. ${COSTA[c[1]].n}` : 'Sin dato'} style={{ gridColumn:j + 1, gridRow:1, background:c ? COSTA[c[1]].c : 'transparent' }}/>)}
                {Array.from({ length:dias }, (_, d) => { const f = (e.costa[z] || []).slice(d * 4, d * 4 + 4).filter(Boolean); if (!f.length) return null; const c = f.reduce((a, b) => (b[0] > a[0] ? b : a)); return (
                  <div key={`d${d}`} style={{ gridColumn:`${d * 4 + 1} / span 4`, gridRow:1, display:'flex', alignItems:'center', justifyContent:'center', borderLeft:d ? '2px solid #0a1628' : 'none', pointerEvents:'none', zIndex:1 }}>
                    <span style={{ background:'#020617d9', color:'#fff', borderRadius:4, padding:'1px 7px', fontSize:12, fontWeight:700, whiteSpace:'nowrap' }}>×{c[0].toFixed(1)}<span className="ow-est-x" style={{ fontWeight:400 }}> · {c[1] ? PUERTO[c[2]] : 'habitual'}</span></span></div>); })}
                <div style={{ position:'absolute', top:0, bottom:0, left:`${pos / n * 100}%`, width:3, background:'#38bdf8', boxShadow:'0 0 0 1px #04121f', pointerEvents:'none' }}/>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>}
      <div style={{ fontSize:12, color:'#cbd5e1', marginTop:8, lineHeight:1.5 }}>
        Altura de ola mar afuera, en metros, en el momento más fuerte de cada día, con los colores del aviso de la Marina.{momentos && ' Rayado: podría subir de nivel por momentos.'}{agita && ' Agitación: cuánto se moverá el agua en el puerto frente a lo habitual, por la ola larga; naranja desde ×1.3 y rojo desde ×1.8. La estima un modelo que aprendió de los mareógrafos; no es una medida oficial.'}{' '}
        <span style={{ color:'#94a3b8' }}>Pronóstico de la NOAA corregido con {Number(e.pares).toLocaleString('es-PE')} mediciones de satélite (Copernicus), hasta el {fechaCorta(e.hasta)}.
          {' '}{s?.tramos >= 20 ? `La última semana se equivocó en ${Math.round(s.error_cm)} cm en promedio, con 5 días de anticipación.` : 'Error medio con 5 días de anticipación: 17 cm.'}</span>
      </div>
    </section>
  );
}
