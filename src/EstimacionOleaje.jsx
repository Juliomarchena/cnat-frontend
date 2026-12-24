import React from 'react';
import { NIVELES as NIVELES_MARINA } from './GraficoOleaje';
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
// Semáforo de la franja: verde cuando no pasa nada; los demás colores de la ola son los del aviso de la Marina
const VERDE = '#4ade80', AMARILLO = '#ffd600', ROJO = '#ff2424';
const NIVELES = NIVELES_MARINA.map((x, i) => ({ ...x, c:[VERDE, AMARILLO, x.c, ROJO][i] || x.c }));
const COSTA = [{ n:'Habitual', c:VERDE }, { n:'Agitado', c:AMARILLO }, { n:'Muy agitado', c:ROJO }];
const Leyenda = ({ v }) => <span data-leyenda style={{ display:'inline-flex', flexWrap:'wrap', gap:'2px 12px', fontSize:12, color:'#e2e8f0' }}>
  {v.map(([c, t]) => <span key={t} style={{ whiteSpace:'nowrap' }}><i style={{ display:'inline-block', width:12, height:12, borderRadius:3, background:c, marginRight:5, verticalAlign:-1 }}/>{t}</span>)}</span>;
const PUERTO = { paita:'Paita', lobos:'Lobos de Afuera', salav:'Salaverry', chimb:'Chimbote', chan:'Chancay', call:'Callao', pisco:'Pisco', sjuan:'San Juan', mata:'Matarani' };
const LUGAR = { pisco:'Pisco y San Andrés', paita:'Paita y Colán', call:'Callao y La Punta' };
const SALIDA = [{ n:'No se espera', c:VERDE }, { n:'Podría salirse', c:AMARILLO }, { n:'Es probable', c:ROJO }];
const DE_NORTE_A_SUR = ['paita', 'salav', 'chimb', 'chan', 'call', 'pisco', 'sjuan', 'mata'];      // Lobos de Afuera es una isla sin población
const h12 = h => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const rango = (a, b) => (a === b ? h12(a) : (a < 12) === (b < 12) ? `${a % 12 || 12} a ${h12(b)}` : `${h12(a)} a ${h12(b)}`);
// Las tres zonas de la Marina: el centro va desde el sur de Salaverry hasta San Juan de Marcona
const ZONA_DE = { NORTE:['paita', 'salav'], CENTRO:['chimb', 'chan', 'call', 'pisco', 'sjuan'], SUR:['mata'] };
const LIM = [0.45, 0.55], TOPE = 0.75;         // los mismos límites de desborde.py

const CELESTE = '#22d3ee';
const Hora = ({ x, y, h }) => <g transform={`translate(${x} ${y})`}><rect x="-27" y="-11.5" width="54" height="23" rx="6" fill={CELESTE} stroke="#04121f" strokeWidth="2.5"/><text y="5" textAnchor="middle" fontSize="14.5" fontWeight="700" fill="#04121f">{h % 12 || 12} {h < 12 ? 'am' : 'pm'}</text></g>;
/**
 * Un solo gráfico con dos ejes: a la izquierda, el nivel de peligro (la barra); a la derecha, la hora (la etiqueta celeste y su franja).
 * Tres barras por día: norte, centro y sur, cada una con el puerto más expuesto de la zona.
 */
function BarrasSalida({ datos, inicio, hoyD, viene }) {
  const X0 = 96, X1 = 1306, Y0 = 312, ALTO = [110, 80, 90], CORTE = [0, ...LIM, TOPE], n = datos[0].d.length, paso = (X1 - X0) / n, an = 46, sep = paso / 3 - 5;
  // Las tres franjas ocupan un alto parecido, para que se vea el paso de una a otra; en rojo la barra siempre asoma
  const y = v => Y0 - ALTO.reduce((t, a, i) => t + a * Math.max(0, Math.min(1, (v - CORTE[i]) / (CORTE[i + 1] - CORTE[i]))), 0);
  // Eje de la hora: si todo el peligro cae de mediodía a medianoche, el eje muestra solo esas horas y se lee mejor
  const pel = datos.flatMap(x => x.d).filter(m => m && m.c[1] > 0).map(m => m.c), H0 = pel.length && pel.every(c => c[3] >= 12) ? 12 : 0, cada = H0 ? 1 : 3;
  const yh = h => Y0 - (h - H0) / (24 - H0) * (Y0 - y(TOPE));
  const tramo = (v, a, b, c) => v > a && <rect y={y(Math.min(v, b))} height={y(a) - y(Math.min(v, b))} width={an} fill={c}/>;
  return (
    <div style={{ overflowX:'auto', marginTop:8 }}>
      <svg data-barras viewBox="0 0 1400 390" style={{ width:'100%', minWidth:860, display:'block' }} role="img" aria-label="Nivel de peligro y hora en que el mar podría salirse, por día y por zona" fontFamily="inherit" fontSize="14">
        {[[0, LIM[0], 'Tranquilo', VERDE], [LIM[0], LIM[1], 'Podría', AMARILLO], [LIM[1], TOPE, 'Probable', '#ff6b6b']].map(([a, b, t, c]) => <g key={t}>
          <rect x={X0} y={y(b)} width={X1 - X0} height={y(a) - y(b)} fill={c} opacity=".08"/>
          <text x={X0 - 10} y={(y(a) + y(b)) / 2 + 5} textAnchor="end" fontWeight="700" fill={c}>{t}</text></g>)}
        <text x="0" y="16" fontSize="13" fontWeight="700" fill="#e2e8f0">PELIGRO DE DESBORDE</text>
        {[['Zona', 18], ['Puerto', 35], ['Día', 66]].map(([t, dy]) => <text key={t} x={X0 - 10} y={Y0 + dy} textAnchor="end" fontSize="13" fontWeight="700" fill="#94a3b8">{t}</text>)}
        {pel.length > 0 && <g data-eje-hora>
          <text x={X1 + 14} y="16" fontSize="13" fontWeight="700" fill={CELESTE}>HORA</text>
          <line x1={X1} x2={X1} y1={y(TOPE)} y2={Y0} stroke={CELESTE} strokeWidth="2"/>
          {Array.from({ length:(24 - H0) / cada + 1 }, (_, i) => H0 + i * cada).map(h => <g key={h}>
            <line x1={X1} x2={X1 + 7} y1={yh(h)} y2={yh(h)} stroke={CELESTE} strokeWidth="2"/>
            <text x={X1 + 13} y={yh(h) + 5} fontWeight="700" fill={CELESTE}>{h === 12 ? '12 m.' : h12(h % 24)}</text></g>)}
        </g>}
        {LIM.map((l, i) => <line key={l} x1={X0} x2={X1} y1={y(l)} y2={y(l)} stroke={i ? ROJO : AMARILLO} strokeWidth="2" strokeDasharray="8 5"/>)}
        {Array.from({ length:n }, (_, d) => { const x0 = X0 + paso * d, t = inicio + d * DIA; return (
          <g key={d}>
            {d > 0 && <line x1={x0} x2={x0} y1={y(TOPE)} y2={Y0 + 74} stroke="#334155"/>}
            {datos.map(({ z, d:f }, k) => { const m = f[d]; if (!m) return null;
              const c = m.c, v = c[1] > 0, ya = v && !viene(c, d), cx = x0 + 8 + sep * k + sep / 2, alto = v ? Math.max(c[0], LIM[c[1] - 1] + [0.02, 0.04][c[1] - 1]) : c[0]; return (
              <g key={z} opacity={ya ? .5 : 1}>
                <title>{`${dia(t, { weekday:'long' })}, ${z.toLowerCase()} (${PUERTO[m.p]}): ${SALIDA[c[1]].n.toLowerCase()}. ${v ? `De ${rango(c[3], c[4])}` : `Marea alta a las ${h12(c[2])}`}`}</title>
                <g transform={`translate(${cx - an / 2} 0)`}>{tramo(alto, 0, LIM[0], VERDE)}{tramo(alto, LIM[0], LIM[1], AMARILLO)}{tramo(alto, LIM[1], TOPE, ROJO)}</g>
                {v && [['#04121f', 15], [CELESTE, 9]].map(([q, w]) => <line key={q} x1={cx} x2={cx} y1={yh(c[3])} y2={yh(c[4])} stroke={q} strokeWidth={w} strokeLinecap="round"/>)}
                {v && <Hora x={cx} y={yh(c[2])} h={c[2]}/>}
                <text x={cx} y={Y0 + 18} textAnchor="middle" fontWeight="700" fill="#e2e8f0">{z[0] + z.slice(1).toLowerCase()}</text>
                <text x={cx} y={Y0 + 35} textAnchor="middle" fontSize="12.5" fill="#cbd5e1">{v ? PUERTO[m.p] : ''}</text>
              </g>); })}
            <text x={x0 + paso / 2} y={Y0 + 66} textAnchor="middle" fontSize="16" fontWeight="700" fill={d === hoyD ? '#38bdf8' : '#fff'}>{dia(t, { weekday:'long' })} {dia(t, { day:'numeric' })}{d === hoyD && ' · hoy'}</text>
          </g>); })}
        <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke="#94a3b8"/><line x1={X0} x2={X0} y1={y(TOPE)} y2={Y0} stroke="#94a3b8"/>
      </svg>
    </div>);
}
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
  const salidas = DE_NORTE_A_SUR.map(p => [p, e.desborde?.[p] || []]).filter(([, f]) => f.some((c, d) => c && c[1] > 0 && d >= hoyD));
  // La frase dice primero lo más grave y, dentro de eso, el día más próximo
  let sale = null;
  salidas.forEach(([, f]) => f.forEach((c, d) => { if (viene(c, d) && (!sale || c[1] > sale.v || (c[1] === sale.v && d < sale.d))) sale = { v:c[1], d }; }));
  const donde = sale ? salidas.filter(([, f]) => viene(f[sale.d], sale.d) && f[sale.d][1] === sale.v).map(([p, f]) => `${LUGAR[p] || PUERTO[p]} (${rango(f[sale.d][3], f[sale.d][4])})`) : [];
  const cuandoSale = sale && (sale.d === hoyD ? 'Hoy' : sale.d === hoyD + 1 ? 'Mañana' : `El ${dia(inicio + sale.d * DIA, { weekday:'long' })}`);
  const s = e.medidas?.semana;
  return (
    <section data-estimacion style={{ border:'1px solid #475569', borderRadius:8, background:'#0a1628', padding:'10px 16px 12px', marginBottom:14 }}>
      <style>{'.ow-est-m{display:none}@media(max-width:760px){.ow-est-x{display:none}.ow-est-m{display:inline;font-size:10px;letter-spacing:-.3px;white-space:nowrap}}'}</style>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 14px', alignItems:'baseline', marginBottom:8 }}>
        <b style={{ color:'#e2e8f0', fontSize:14, fontFamily:"'Orbitron'" }}>PRONÓSTICO DE OCEANWATCH · 5 DÍAS</b>
        {!zonasM.length && <span style={{ marginLeft:'auto', fontSize:13, color:'#cbd5e1' }}>No reemplaza el aviso de la Marina</span>}
      </div>
      {zonasM.length > 0 && <div data-manda role="note" style={{ marginBottom:8, fontSize:14, color:'#fde68a' }}>
        <b>Sigue el aviso de la Marina.</b> Para {zonasM.length === 3 ? 'todo el litoral' : `el ${zonasM.join(' y el ')}`} avisa oleaje más fuerte que el que OceanWatch calcula mar afuera.</div>}
      {e.desborde && <div data-salida style={{ marginBottom:10 }}>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 14px', alignItems:'baseline' }}>
          <b style={{ color:'#e2e8f0', fontSize:14 }}>¿PODRÍA SALIRSE EL MAR?</b>
          <span data-salida-frase style={{ fontSize:14, color:sale ? '#fbbf24' : '#4ade80' }}>{sale
            ? `${cuandoSale} ${sale.v === 2 ? 'es probable' : 'podría pasar'} en ${donde.length > 1 ? `${donde.slice(0, -1).join(', ')} y en ${donde[donde.length - 1]}` : donde[0]}.`
            : 'No se espera en ningún puerto en los próximos 5 días.'}</span>
        </div>
        <BarrasSalida inicio={inicio} hoyD={hoyD} viene={viene} datos={Object.entries(ZONA_DE).map(([z, ps]) => ({ z,
          d:Array.from({ length:dias }, (_, d) => ps.map(p => ({ p, c:e.desborde[p]?.[d] })).filter(m => m.c).reduce((a, b) => (a && a.c[0] >= b.c[0] ? a : b), null)) }))}/>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 16px', fontSize:12, color:'#e2e8f0', marginTop:4 }}><Leyenda v={SALIDA.map(x => [x.c, x.n])}/>{salidas.length > 0 && <span style={{ color:CELESTE, fontWeight:700 }}><i style={{ display:'inline-block', width:12, height:12, borderRadius:3, background:CELESTE, marginRight:5, verticalAlign:-1 }}/>Hora de mayor peligro; la franja va desde que empieza hasta que termina (eje derecho)</span>}</div>
        <div style={{ fontSize:12, color:'#94a3b8', marginTop:4, lineHeight:1.45 }}>
          Cada barra es el puerto más expuesto de la zona ese día. Junta la marea alta con la ola larga y con lo alto que está el mar por El Niño. En las pruebas de abril a diciembre, uno de cada dos días en rojo terminó en desborde; en amarillo, uno de cada diez. No conoce la altura del malecón de cada lugar y no es un aviso oficial: sigue a la Marina y a la Capitanía.</div>
      </div>}
      {/* Un solo cuadro a la vista: el sustento (altura mar afuera y agitación) se abre si alguien lo pide */}
      <details data-detalle open={!e.desborde}>
      <summary style={{ cursor:'pointer', fontSize:13, fontWeight:700, color:'#38bdf8', padding:'2px 0' }}>Ver el detalle: puerto por puerto, altura de la ola y agitación del agua</summary>
      {salidas.length > 0 && <div style={{ margin:'8px 0 12px' }}><b style={{ color:'#e2e8f0', fontSize:13 }}>¿PODRÍA SALIRSE EL MAR? PUERTO POR PUERTO</b>
        {salidas.length > 0 && <div style={{ display:'grid', gridTemplateColumns:`minmax(78px,max-content) repeat(${dias},minmax(0,1fr))`, gap:3, marginTop:7, alignItems:'center' }}>
          <div/>
          {Array.from({ length:dias }, (_, d) => <div key={d} style={{ textAlign:'center', fontSize:12, fontWeight:700, color:d === hoyD ? '#38bdf8' : '#cbd5e1' }}>{dia(inicio + d * DIA, { weekday:'short' }).replace('.', '')} {dia(inicio + d * DIA, { day:'numeric' })}</div>)}
          {salidas.map(([p, f]) => <React.Fragment key={p}>
            <div style={{ fontSize:13, fontWeight:700, color:'#e2e8f0', paddingRight:8 }}>{PUERTO[p]}<span className="ow-est-x">{(LUGAR[p] || '').slice(PUERTO[p].length)}</span></div>
            {f.map((c, d) => { const v = c && c[1] > 0, paso = v && !viene(c, d); return (
              <div key={d} title={c ? `${SALIDA[c[1]].n}. Marea alta a las ${h12(c[2])}: ${c[5] >= 0 ? `${c[5]} cm sobre` : `${-c[5]} cm bajo`} su máximo habitual` : 'Sin dato'}
                style={{ textAlign:'center', fontSize:12, fontWeight:700, borderRadius:4, padding:'4px 2px', minHeight:16, background:c ? SALIDA[c[1]].c : 'transparent', color:c?.[1] === 2 ? '#fff' : '#04210f', opacity:paso ? .5 : 1 }}>
                {v ? <><span className="ow-est-x">{rango(c[3], c[4])}</span><span className="ow-est-m">{c[3] % 12 || 12}{c[4] > c[3] && `-${c[4] % 12 || 12}`}<br/>{c[4] < 12 ? 'a. m.' : 'p. m.'}</span>{paso && <span className="ow-est-x" style={{ fontWeight:400 }}> · ya pasó</span>}</> : c ? 'no' : 'sin dato'}</div>); })}
          </React.Fragment>)}
        </div>}
      <div style={{ marginTop:6 }}><Leyenda v={SALIDA.map(x => [x.c, x.n])}/></div></div>}
      <div style={{ margin:'8px 0 6px' }}><b style={{ color:'#e2e8f0', fontSize:13, marginRight:14 }}>ALTURA DE LA OLA MAR AFUERA</b>
{max && <span data-frase style={{ fontSize:13, color:'#fbbf24' }}>Lo más fuerte: olas de {max.c[0].toFixed(1)} m en el {max.z}, el {cuando(max.j)} ({pct(max.c[1])}).</span>}</div>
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
      <div style={{ marginTop:6 }}><Leyenda v={NIVELES.map((x, i) => [x.c, i ? x.n : 'Ola normal'])}/></div>
      {agita && <div data-costa style={{ marginTop:10 }}>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'2px 14px', alignItems:'baseline', marginBottom:5 }}>
          <b style={{ color:'#e2e8f0', fontSize:13 }}>AGITACIÓN DEL AGUA EN LA COSTA</b>
          <span style={{ fontSize:13, color:agita.c[1] ? '#fbbf24' : '#cbd5e1' }}>{agita.c[1] ? `Se espera hasta ${agita.c[0].toFixed(1)} veces lo habitual en ${PUERTO[agita.c[2]]}, el ${cuando(agita.j)}.` : 'Se espera lo habitual.'}</span>
          {e.medido?.length > 0 && <span data-medido style={{ marginLeft:'auto', fontSize:13, color:movidos.some(m => m[1] >= 1.8) ? '#f87171' : movidos.length ? AMARILLO : '#4ade80', fontWeight:700 }}>● Medido ahora: {movidos.length ? movidos.slice(0, 4).map(m => `${PUERTO[m[0]]} ×${m[1].toFixed(1)}`).join(' · ') : 'todo en lo habitual'}</span>}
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
        <div style={{ marginTop:6 }}><Leyenda v={[[VERDE, 'Habitual'], [AMARILLO, 'Agitado (desde ×1.3)'], [ROJO, 'Muy agitado (desde ×1.8)']]}/></div>
      </div>}
      <div style={{ fontSize:12, color:'#cbd5e1', marginTop:8, lineHeight:1.5 }}>
        Altura de ola mar afuera, en metros, en el momento más fuerte de cada día, con los colores del aviso de la Marina.{momentos && ' Rayado: podría subir de nivel por momentos.'}{agita && ' Agitación: cuánto se moverá el agua en el puerto frente a lo habitual, por la ola larga. La estima un modelo que aprendió de los mareógrafos; no es una medida oficial.'}{' '}
        <span style={{ color:'#94a3b8' }}>Pronóstico de la NOAA corregido con {Number(e.pares).toLocaleString('es-PE')} mediciones de satélite (Copernicus), hasta el {fechaCorta(e.hasta)}.
          {' '}{s?.tramos >= 20 ? `La última semana se equivocó en ${Math.round(s.error_cm)} cm en promedio, con 5 días de anticipación.` : 'Error medio con 5 días de anticipación: 17 cm.'}</span>
      </div>
      </details>
    </section>
  );
}
