import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';
import { cruzar, resumir, nivelesDHN, nivelDeRazon, DESDE_LIGERO } from './escalaOleaje';
import { NIVELES } from './GraficoOleaje';

/**
 * ComparacionOleaje.jsx — v1.2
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

  const caja = { background:'#0a1628', border:'1px solid #1e3a5f', borderRadius:8, padding:'12px 16px', marginBottom:18 };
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
      <div style={{ display:'flex', gap:'6px 16px', flexWrap:'wrap', alignItems:'center', marginBottom:10 }}>
        {titulo}
        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>{['todas', ...ZONAS].map(z => <button key={z} onClick={() => setZona(z)} style={chip(zona === z)}>{z === 'todas' ? 'Todo' : z[0].toUpperCase() + z.slice(1)}</button>)}</div>
      </div>
      {c.modelos.map(([m, n, q]) => {
        const r = resumir(sub.filter(p => p.modelo === m)); if (!r) return null;
        const v = { igual:r.igual, cerca:r.cerca, lejos:1 - r.igual - r.cerca };
        return (
          <div key={m} data-modelo={m} title={`${n} (${q}): ${r.n.toLocaleString('es-PE')} tramos de 6 horas; más alto que la Marina: ${pct(r.mayor)}; kappa ${r.kappa == null ? 'sin dato' : r.kappa.toFixed(2)}`}
            style={{ display:'flex', flexWrap:'wrap', gap:'2px 12px', alignItems:'center', marginBottom:6, fontSize:13, color:'#e2e8f0' }}>
            <b style={{ width:130 }}>{n}</b>
            <div style={{ flex:'1 1 260px', display:'flex', gap:2, height:22 }}>{PARTES.map(([k, t, col]) => v[k] > 0.004 && <div key={k} title={`${t}: ${pct(v[k])}`} style={{ flex:v[k], background:col, borderRadius:4, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, color:k === 'lejos' ? '#fff' : '#050b18', overflow:'hidden' }}>{v[k] > 0.07 && pct(v[k])}</div>)}</div>
            <span style={{ width:225, color:'#cbd5e1' }}>más bajo que la Marina: <b>{pct(r.menor)}</b></span>
          </div>
        );
      })}
      <div style={{ display:'flex', flexWrap:'wrap', gap:'4px 16px', margin:'8px 0', fontSize:12, color:'#cbd5e1' }}>{PARTES.map(([k, t, col]) => <span key={k} style={{ display:'inline-flex', gap:6, alignItems:'center' }}><i style={{ width:12, height:12, borderRadius:3, background:col }}/>{t}</span>)}
        <span><b style={{ color:'#fbbf24' }}>Coincidir no es acertar:</b> nada de esto es una ola medida.</span></div>
      {c.modelos.some(([m]) => m === 'mfwam_cmems') && <div data-credito="copernicus" style={{ fontSize:12, color:'#cbd5e1', marginBottom:8 }}>Generated using E.U. Copernicus Marine Service Information; <a href="https://doi.org/10.48670/moi-00017" target="_blank" rel="noopener noreferrer" style={{ color:'#38bdf8' }}>https://doi.org/10.48670/moi-00017</a></div>}

      <details data-detalle="avisos" style={{ marginBottom:6 }}>
      <summary style={{ cursor:'pointer', color:'#38bdf8', fontSize:13 }}>Ver aviso por aviso</summary>
      <div style={{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap', margin:'8px 0' }}>
        <label style={{ fontSize:13, color:'#fbbf24', fontWeight:700 }}>Aviso:{' '}
          <select value={a.numero} onChange={e => setSel(e.target.value)} style={{ background:'#0d1a2e', color:'#e2e8f0', border:'1px solid #38bdf8', borderRadius:4, padding:'5px 8px', fontSize:13, fontFamily:'inherit' }}>
            {c.avisos.map(x => <option key={x.numero} value={x.numero}>N.° {x.numero} · {f(x.valido_desde, { day:'numeric', month:'short' })} al {f(x.valido_hasta, { day:'numeric', month:'short', year:'numeric' })}</option>)}
          </select></label>
      </div>
      <div style={{ overflowX:'auto' }}>
        <div style={{ minWidth:640 }}>
          <div style={{ display:'grid', gridTemplateColumns:`170px repeat(${dias.length},1fr)`, fontSize:12, color:'#e2e8f0', fontWeight:700 }}><span/>{dias.map(x => <span key={x} style={{ textAlign:'center', borderLeft:'1px solid #1e3a5f' }}>{f(x, { weekday:'short', day:'numeric' })}</span>)}</div>
          {ZONAS.filter(z => zona === 'todas' || z === zona).map(z => (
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
      </details>
      <details style={{ fontSize:12, color:'#94a3b8', lineHeight:1.7 }}>
        <summary style={{ cursor:'pointer', color:'#38bdf8' }}>Cómo se compara</summary>
        Cada 6 horas, la altura del modelo se divide entre lo normal del puerto y del mes, y se pasa a la escala de la Marina: ligero desde {DESDE_LIGERO} veces lo normal (corte nuestro: la Marina no lo publica), moderado desde 1.5, fuerte desde 2 y muy fuerte más de 3.
        Una ola baja y muy larga golpea más de lo que dice su altura: ahí el modelo puede parecer bajo.
        {entreSi != null && <span data-entre-modelos> Los dos modelos coinciden entre sí el {pct(entreSi)} de las veces.</span>}
        {' '}Borde punteado: sin dato. Fuentes: DHN; WAVEWATCH III (NOAA y Universidad de Hawái); MFWAM (Météo-France, por Copernicus Marine).
      </details>
    </div>
  );
}
