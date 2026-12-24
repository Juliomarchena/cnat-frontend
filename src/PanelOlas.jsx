import React from 'react';
import GraficoOleaje from './GraficoOleaje';
import EstimacionOleaje from './EstimacionOleaje';

/**
 * PanelOlas.jsx — v1.3
 * Aviso vigente de la Marina (DHN) y olas previstas mar afuera de cada puerto (NOAA)
 * Se muestra arriba en la pestaña «🌊 OLEAJE». MICROHELP © 2026
 */

const ESTADO_C = { EXTREMO:'#ef4444', ALERTA:'#38bdf8', 'MUY ELEVADO':'#ef4444', ELEVADO:'#f59e0b', NORMAL:'#22c55e' };
const RUMBO = g => ['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'][Math.round((g % 360) / 45) % 8];
const hora  = t => t ? new Date(t).toLocaleString('es-PE', { timeZone:'America/Lima', weekday:'short', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '—';
const f     = d => d ? d.split('-').reverse().join('/') : '—';
const td    = { padding:'9px 12px', fontSize:14, color:'#e2e8f0', borderBottom:'1px solid #13233d' };
const th    = { padding:'9px 12px', fontSize:12, color:'#fbbf24', fontWeight:700, textAlign:'left', borderBottom:'2px solid #1e3a5f' };

export default function PanelOlas({ mar, resumen = null }) {
  if (!mar) return null;
  const puertos = (mar.puertos || []).filter(p => mar.olas?.[p.code]);
  return (
    <div style={{ marginBottom:18 }}>
      {(mar.avisos_dhn || []).length === 0
        ? <div style={{ padding:12, border:'1px solid #22c55e66', borderRadius:8, color:'#86efac', fontSize:14, marginBottom:14 }}>La Marina no tiene un aviso especial de oleaje vigente.</div>
        : mar.avisos_dhn.map((a, i) => (
          <div key={a.id} style={{ border:'2px solid #38bdf8', borderRadius:8, background:'#04121f', padding:16, marginBottom:14 }}>
            <div style={{ display:'flex', gap:12, flexWrap:'wrap', alignItems:'baseline' }}>
              <b style={{ color:'#38bdf8', fontSize:16, fontFamily:"'Orbitron'" }}>AVISO DE LA MARINA N.° {a.numero}</b>
              <span style={{ color:'#fbbf24', fontSize:14 }}>Válido del {f(a.valido_desde)} al {f(a.valido_hasta)}</span>
              <a href="https://www.dhn.mil.pe/portal/avisos-especiales" target="_blank" rel="noreferrer" style={{ marginLeft:'auto', color:'#38bdf8', fontSize:13 }}>Ver aviso oficial ↗</a>
            </div>
            <GraficoOleaje aviso={a} mar={mar}>{i === 0 ? resumen : null}</GraficoOleaje>
            {(a.zonas || []).map(z => (
              <div key={z.zona} style={{ marginTop:10, fontSize:14, color:'#e2e8f0', lineHeight:1.6 }}>
                <b style={{ color:'#fbbf24' }}>{z.zona}</b> <span style={{ color:'#94a3b8' }}>{z.tramo && `(${z.tramo})`}</span><br/>{z.detalle}
              </div>
            ))}
          </div>
        ))}

      {(mar.avisos_dhn || []).length === 0 && resumen && <div style={{ marginBottom:14 }}>{resumen}</div>}

      {puertos.length > 0 && (
        <div style={{ background:'#0a1628', border:'1px solid #1e3a5f', borderRadius:8, overflow:'hidden' }}>
          <div style={{ padding:'10px 14px', fontSize:14, color:'#38bdf8', fontWeight:700, fontFamily:"'Orbitron'" }}>OLAS PREVISTAS MAR AFUERA · PRÓXIMOS DÍAS (NOAA)</div>
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <thead><tr style={{ background:'#070e1f' }}>
              {['PUERTO','NIVEL DEL MAR','OLA AHORA','MOMENTO MÁS FUERTE','OLA EN ESE MOMENTO','SUBIDA ESTIMADA EN PLAYA (FÓRMULA DE STOCKDON)'].map(t => <th key={t} style={th}>{t}</th>)}
            </tr></thead>
            <tbody>{puertos.map(p => {
              const o = mar.olas[p.code];
              return (
                <tr key={p.code}>
                  <td style={{ ...td, fontWeight:700 }}>{p.nombre}</td>
                  <td style={{ ...td, color:ESTADO_C[p.estado] || '#64748b', fontWeight:700 }}>{p.estado}{p.anomalia_24h_m != null && p.activo && ` · ${Math.round(p.anomalia_24h_m * 100)} cm`}</td>
                  <td style={td}>{o.ahora.height_m.toFixed(1)} m · {Math.round(o.ahora.peak_period_s)} s</td>
                  <td style={td}>{hora(o.maximo.valid_time)}</td>
                  <td style={td}>{o.maximo.height_m.toFixed(1)} m · {Math.round(o.maximo.peak_period_s)} s · del {RUMBO(o.maximo.direction_deg)}</td>
                  <td style={{ ...td, fontWeight:700, color:'#38bdf8' }}>{o.subida_playa_m[0].toFixed(1)} a {o.subida_playa_m[1].toFixed(1)} m</td>
                </tr>
              );
            })}</tbody>
          </table>
          <div style={{ padding:'10px 14px', fontSize:12, color:'#94a3b8', lineHeight:1.7 }}>
            «Momento más fuerte» considera la altura y la duración de la ola: una ola larga (20 segundos o más) empuja más agua aunque no se vea alta.
            «Subida estimada en playa» es cuánto treparía el agua, en vertical, sobre el nivel del mar de ese momento (fórmula de Stockdon, 2006),
            es decir, altura y no metros tierra adentro, suponiendo playas de arena con pendiente de 5 % a 10 %. Es una referencia: no indica cuántas cuadras entra el mar ni sirve para malecones o playas de piedra.
            Fuente: modelo WAVEWATCH III de la NOAA, con celdas de unos 55 km.
          </div>
        </div>
      )}

      {/* Nuestro pronóstico, debajo del aviso de la Marina y de la tabla de la NOAA */}
      <div style={{ marginTop:14 }}><EstimacionOleaje e={mar.estimacion} avisos={mar.avisos_dhn || []} /></div>
    </div>
  );
}
