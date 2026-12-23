import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';
import { cruzar, resumir, nivelesDHN, nivelDeRazon, DESDE_LIGERO } from './escalaOleaje';
import { NIVELES } from './GraficoOleaje';

/**
 * ComparacionOleaje.jsx — v1.1
 * En OLEAJE: el aviso de la Marina (DHN) frente a los modelos WAVEWATCH III y MFWAM (Copernicus Marine). MICROHELP © 2026
 * MFWAM se muestra solo si viene directo de Copernicus Marine (modelo «mfwam_cmems»), nunca lo leído por Open-Meteo.
 * Mide si coinciden, no quién acertó: ninguna de las tres series es una ola medida.
 */
const MODELOS = [['ww3', 'WAVEWATCH III', 'NOAA / Univ. de Hawái'], ['mfwam_cmems', 'MFWAM', 'Météo-France / Copernicus Marine']];
const ZONAS = ['norte', 'centro', 'sur'];
const TRAMOS = ['madrugada', 'mañana', 'tarde', 'noche'];
const DIA = 86400000, pct = x => x > 0 && x < 0.01 ? 'menos del 1 %' : `${Math.round(x * 100)} %`;
const iso = t => new Date(t).toISOString().slice(0, 10);
const f = (d, o) => new Date(`${d}T00:00:00Z`).toLocaleDateString('es-PE', { timeZone:'UTC', ...o });

async function leerTodo(tabla, modelos, orden) {
  const out = [];
  for (let i = 0; i < 20; i++) {
    let q = supabase.from(tabla).select('*').in('modelo', modelos); orden.forEach(c => { q = q.order(c); });
    const { data, error } = await q.range(i * 1000, i * 1000 + 999);
    if (error) throw error;
    out.push(...(data || [])); if ((data || []).length < 1000) break;
  }
  return out;
}

export default function ComparacionOleaje() {
  const [d, setD] = useState(null), [error, setError] = useState(''), [sel, setSel] = useState(null), [zona, setZona] = useState('todas');
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const filas = await leerTodo('wave_model_zone_day', MODELOS.map(m => m[0]), ['dia', 'modelo', 'zona']);
        const { data, error:e } = await supabase.from('dhn_avisos').select('numero,valido_desde,valido_hasta,texto').eq('tipo', 'oleaje').not('valido_desde', 'is', null).order('valido_desde');
        if (e) throw e;
        if (vivo) setD({ filas, avisos:data || [] });
      } catch (x) { if (vivo) setError(x.message); }
    })();
    return () => { vivo = false; };
  }, []);

  const c = useMemo(() => {
    if (!d?.filas.length) return null;
    const pares = cruzar(d.avisos, d.filas), con = new Set(pares.map(p => p.aviso));
    const idx = {}; const per = {}; d.filas.forEach(x => { const k = `${x.modelo}|${x.zona}|${x.dia}`; idx[k] = x.razones; per[k] = x.periodos; });
    return { pares, dhn:nivelesDHN(d.avisos), idx, per, avisos:d.avisos.filter(a => con.has(a.numero)).reverse(), modelos:MODELOS.filter(([m]) => pares.some(p => p.modelo === m)) };
  }, [d]);

  const caja = { background:'#0a1628', border:'1px solid #1e3a5f', borderRadius:8, padding:16, marginBottom:18 };
  const titulo = <div style={{ fontSize:14, color:'#38bdf8', fontWeight:700, fontFamily:"'Orbitron'" }}>¿COINCIDEN LA MARINA Y LOS MODELOS DE OLAS?</div>;
  if (error || !c?.pares.length) return <div data-comparacion="vacia" style={caja}>{titulo}<div style={{ fontSize:13, color:'#94a3b8', marginTop:8 }}>{error ? `No se pudo leer la comparación: ${error}` : d ? 'Todavía no hay datos de los modelos para comparar.' : 'Leyendo los avisos y los modelos…'}</div></div>;

  const completo = x => c.modelos.every(([m]) => ZONAS.every(z => c.idx[`${m}|${z}|${x.valido_desde}`] && c.idx[`${m}|${z}|${x.valido_hasta}`]));
  const a = c.avisos.find(x => x.numero === sel) || c.avisos.find(completo) || c.avisos[0], dias = [];
  for (let t = Date.parse(a.valido_desde); t <= Date.parse(a.valido_hasta) && dias.length < 14; t += DIA) dias.push(iso(t));
  const celdas = (k, z) => dias.flatMap(x => [0, 1, 2, 3].map(t => {
    if (k === 'dhn') { const v = c.dhn[`${z}|${x}|${t}`]; return v ? { v:v.v } : null; }
    const r = c.idx[`${k}|${z}|${x}`]?.[t]; return r == null ? null : { v:nivelDeRazon(Number(r)), r:Number(r), p:c.per[`${k}|${z}|${x}`]?.[t] };
  }));
  const sub = c.pares.filter(p => zona === 'todas' || p.zona === zona);
  const porTramo = {}; sub.forEach(p => { const k = `${p.zona}|${p.dia}|${p.t}`; (porTramo[k] = porTramo[k] || []).push(p.mod); });
  const dobles = Object.values(porTramo).filter(x => x.length === 2), entreSi = dobles.length ? dobles.filter(x => x[0] === x[1]).length / dobles.length : null;
  const chip = on => ({ background:on ? '#38bdf8' : 'transparent', color:on ? '#050b18' : '#cbd5e1', border:'1px solid #38bdf8', borderRadius:14, padding:'4px 12px', fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit' });
  const PARTES = [['igual', 'mismo nivel', '#22c55e'], ['cerca', 'un nivel de diferencia', '#7dd3fc'], ['lejos', 'dos niveles o más', '#ef4444']];

  return (
    <div data-comparacion="oleaje" style={caja}>
      {titulo}
      <div style={{ fontSize:13, color:'#cbd5e1', margin:'6px 0 12px', lineHeight:1.6 }}>
        La Marina anuncia el oleaje con días de anticipación. Aquí se compara, cada 6 horas, el nivel que anunció con el que calculan los modelos.
        <b style={{ color:'#fbbf24' }}> Coincidir no es acertar:</b> ninguna de estas series es una ola medida.
      </div>

      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:10 }}>{['todas', ...ZONAS].map(z => <button key={z} onClick={() => setZona(z)} style={chip(zona === z)}>{z === 'todas' ? 'Todo el litoral' : `Litoral ${z}`}</button>)}</div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(380px,1fr))', gap:14 }}>
        {c.modelos.map(([m, n, q]) => {
          const r = resumir(sub.filter(p => p.modelo === m)); if (!r) return null;
          const v = { igual:r.igual, cerca:r.cerca, lejos:1 - r.igual - r.cerca };
          return (
            <div key={m} data-modelo={m} style={{ background:'#0d1a2e', border:'1px solid #1e3a5f', borderRadius:8, padding:12 }}>
              <div style={{ fontSize:14, color:'#e2e8f0' }}><b>Marina y {n}</b> <span style={{ color:'#94a3b8', fontSize:12 }}>{q}</span></div>
              <div style={{ display:'flex', gap:2, height:26, margin:'8px 0' }}>{PARTES.map(([k, t, col]) => v[k] > 0.004 && <div key={k} title={`${t}: ${pct(v[k])}`} style={{ flex:v[k], background:col, borderRadius:4, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:700, color:k === 'lejos' ? '#fff' : '#050b18', overflow:'hidden' }}>{v[k] > 0.07 && pct(v[k])}</div>)}</div>
              <div style={{ fontSize:13, color:'#cbd5e1', lineHeight:1.6 }}>
                El modelo quedó <b>por debajo</b> de la Marina el {pct(r.menor)} de las veces; <b>por encima</b>, {r.mayor >= 0.01 && "el "}{pct(r.mayor)}.
                <span style={{ color:'#94a3b8' }}> {r.n.toLocaleString('es-PE')} tramos de 6 horas{r.kappa != null && ` · concordancia corregida por azar (kappa): ${r.kappa.toFixed(2)}, donde 0 es lo que daría el azar y 1 es igualdad total`}.</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'4px 16px', margin:'8px 0 16px', fontSize:12, color:'#cbd5e1' }}>{PARTES.map(([k, t, col]) => <span key={k} style={{ display:'inline-flex', gap:6, alignItems:'center' }}><i style={{ width:12, height:12, borderRadius:3, background:col }}/>{t}</span>)}</div>
      {entreSi != null && <div data-entre-modelos style={{ fontSize:13, color:'#cbd5e1', margin:'-8px 0 16px' }}>Entre ellos, los dos modelos dan el mismo nivel el <b>{pct(entreSi)}</b> de las veces.</div>}

      {c.modelos.some(([m]) => m === 'mfwam_cmems') && <div data-credito="copernicus" style={{ fontSize:13, color:'#cbd5e1', margin:'0 0 16px' }}>Generated using E.U. Copernicus Marine Service Information; <a href="https://doi.org/10.48670/moi-00017" target="_blank" rel="noopener noreferrer" style={{ color:'#38bdf8' }}>https://doi.org/10.48670/moi-00017</a></div>}

      <div style={{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap', marginBottom:8 }}>
        <label style={{ fontSize:13, color:'#fbbf24', fontWeight:700 }}>Ver un aviso:{' '}
          <select value={a.numero} onChange={e => setSel(e.target.value)} style={{ background:'#0d1a2e', color:'#e2e8f0', border:'1px solid #38bdf8', borderRadius:4, padding:'5px 8px', fontSize:13, fontFamily:'inherit' }}>
            {c.avisos.map(x => <option key={x.numero} value={x.numero}>N.° {x.numero} · {f(x.valido_desde, { day:'numeric', month:'short' })} al {f(x.valido_hasta, { day:'numeric', month:'short', year:'numeric' })}</option>)}
          </select></label>
      </div>
      <div style={{ overflowX:'auto' }}>
        <div style={{ minWidth:640 }}>
          <div style={{ display:'grid', gridTemplateColumns:`170px repeat(${dias.length},1fr)`, fontSize:12, color:'#e2e8f0', fontWeight:700 }}><span/>{dias.map(x => <span key={x} style={{ textAlign:'center', borderLeft:'1px solid #1e3a5f' }}>{f(x, { weekday:'short', day:'numeric' })}</span>)}</div>
          {ZONAS.map(z => (
            <div key={z} style={{ marginTop:8 }}>
              {[['dhn', 'Marina'], ...c.modelos].map(([k, n]) => (
                <div key={k} style={{ display:'grid', gridTemplateColumns:'170px 1fr', alignItems:'center', marginBottom:2 }}>
                  <span style={{ fontSize:12, color:'#cbd5e1' }}>{k === 'dhn' ? <b style={{ color:'#fbbf24' }}>{z.toUpperCase()} · {n}</b> : n}</span>
                  <div style={{ display:'grid', gridTemplateColumns:`repeat(${dias.length * 4},1fr)`, gap:1, height:18 }}>
                    {celdas(k, z).map((x, i) => <div key={i} title={`${n}, litoral ${z}, ${f(dias[Math.floor(i / 4)], { weekday:'long', day:'numeric' })}, ${TRAMOS[i % 4]}: ${x ? NIVELES[x.v].n + (x.r ? ` (${x.r.toFixed(2)} veces lo normal${x.p ? `, período de ${Number(x.p).toFixed(0)} s` : ''})` : '') : 'sin dato'}`}
                      style={{ background:x ? NIVELES[x.v].c : 'transparent', border:x ? 'none' : '1px dashed #475569', borderRadius:2 }}/>)}
                  </div>
                </div>))}
            </div>))}
        </div>
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'4px 16px', marginTop:10, fontSize:12, color:'#cbd5e1' }}>{NIVELES.map(v => <span key={v.n} style={{ display:'inline-flex', gap:6, alignItems:'center' }}><i style={{ width:12, height:12, borderRadius:3, background:v.c }}/>{v.n}</span>)}</div>
      <details style={{ marginTop:10, fontSize:12, color:'#94a3b8', lineHeight:1.7 }}>
        <summary style={{ cursor:'pointer', color:'#38bdf8' }}>Cómo se hace la comparación</summary>
        La altura de cada modelo se divide entre lo normal del mismo puerto y mes (promedio de 2022 a 2025; en MFWAM, de 2023 a 2025, porque su archivo empieza en noviembre de 2022) y se pasa a la escala de la Marina: ligero hasta 1.5 veces lo normal, moderado hasta 2, fuerte hasta 3 y muy fuerte más de 3.
        La Marina no publica desde cuánto empieza «ligero»; aquí se usa {DESDE_LIGERO} veces lo normal. La zona toma el valor del medio de sus puertos.
        La altura no refleja la duración de la ola: una ola baja y muy larga golpea más de lo que su altura indica, y ahí los modelos pueden parecer más bajos que el aviso.
        El archivo de WAVEWATCH III tiene reinicios en los que el modelo arranca con el mar en calma; ese dato y los 14 días siguientes no se usan y aparecen con borde punteado.
        Fuentes: DHN; WAVEWATCH III (PacIOOS, Universidad de Hawái, con vientos de la NOAA); MFWAM (Météo-France, producto GLOBAL_ANALYSISFORECAST_WAV_001_027 de Copernicus Marine).
      </details>
    </div>
  );
}
