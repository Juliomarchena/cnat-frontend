import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabaseClient';
import PanelOlas from './PanelOlas';
import NivelPuertos from './NivelPuertos';

/**
 * ModuloOleaje.jsx — versión 1.2 (22/12/2026)
 * Pestaña «🌊 OLEAJE» de OceanWatch
 * MICROHELP © 2026
 *
 * - Muestra, para cada estación mareográfica peruana, cuánto está el nivel del mar
 *   por encima de lo habitual (función Supabase nivel_mar_comparado v1.1, con referencia anterior a El Niño).
 * - Botón «PEDIR REPORTE DE OLEAJE»: ARIA redacta el reporte con esas lecturas
 *   (llamada segura por la Edge Function "aria"; la llave no viaja al navegador).
 * - El reporte se puede copiar o imprimir / guardar como PDF.
 *
 * Importante: los mareógrafos miden el nivel del mar, no la altura de cada ola.
 * La altura de ola la informa el aviso oficial de la DHN.
 */

const ARIA_ENDPOINT = 'https://zgcjggfbdpfbmivwqjvt.supabase.co/functions/v1/aria';
const REFRESCO_MS   = 10 * 60 * 1000;   // vuelve a leer cada 10 minutos

// ─── Nombres legibles de las estaciones ───
const NOMBRES = {
  lacr:'La Cruz (Tumbes)', tala2:'Talara (Piura)', tala:'Talara (Piura)', paita:'Paita (Piura)', pait2:'Paita (Piura)',
  bayo:'Bayóvar (Piura)', lobos:'Isla Lobos (Lambayeque)', lobo2:'Isla Lobos (Lambayeque)',
  salav:'Salaverry (La Libertad)', sala2:'Salaverry (La Libertad)', chimb:'Chimbote (Áncash)', chim2:'Chimbote (Áncash)',
  huarm:'Huarmey (Áncash)', huach:'Huacho (Lima)', chan:'Chancay (Lima)', IsHor:'Isla Hormiga (Lima)',
  call:'Callao – La Punta', cazul:'Cerro Azul (Lima)', pisco:'Pisco (Ica)', pisc2:'Pisco (Ica)',
  sjuan:'San Juan de Marcona (Ica)', sjua2:'San Juan de Marcona (Ica)', chala:'Chala (Arequipa)', atic:'Atico (Arequipa)',
  mata:'Matarani (Arequipa)', mata2:'Matarani (Arequipa)', ilom:'Ilo (Moquegua)', ilom2:'Ilo (Moquegua)', pgrau:'Puerto Grau (Tacna)',
};
const nombre = (r) => NOMBRES[r.code] || String(r.name || r.code).replace(/[_ ,]*PE$/,'').replace(/_/g,' ').trim();

// ─── Sectores del litoral (los mismos que usa la DHN en sus avisos) ───
const sector = (lat) => lat > -8.3 ? 'NORTE (Tumbes – Salaverry)' : lat > -15.4 ? 'CENTRO (Salaverry – San Juan de Marcona)' : 'SUR (San Juan de Marcona – Tacna)';

// ─── Colores por estado (paleta de alertas de OceanWatch) ───
const ESTADO = {
  'MUY ELEVADO':    { c:'#ef4444', txt:'MUY ELEVADO' },
  'ELEVADO':        { c:'#f59e0b', txt:'ELEVADO' },
  'NORMAL':         { c:'#22c55e', txt:'NORMAL' },
  'REVISAR SENSOR': { c:'#a78bfa', txt:'REVISAR SENSOR' },
  'SIN DATOS':      { c:'#64748b', txt:'SIN DATOS' },
};

const cm   = (m) => m == null ? '—' : `${Number(m) >= 0 ? '+' : ''}${Math.round(Number(m) * 100)} cm`;
const mts  = (m) => m == null ? '—' : Number(m).toFixed(2);
const hora = (t) => t ? new Date(t).toLocaleString('es-PE', { timeZone:'America/Lima', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '—';
const esc  = (s) => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

// ─── Prompt de ARIA para el reporte de oleaje ───
function construirPrompt(conDatos, sinDatos, generado) {
  const filas = conDatos.map(r => ({
    estacion: nombre(r), sector: sector(r.lat), estado: r.estado,
    subida_nivel_medio_cm: Math.round(Number(r.anomalia_m) * 100),
    pleamar_sobre_maximo_habitual_cm: Math.round(Number(r.exceso_m) * 100),
    tendencia_ultima_semana_cm: r.media_7d != null ? Math.round((Number(r.media_7d) - Number(r.media_hab)) * 100) : null,
    horas_con_datos_24h: r.horas_24h, ultima_hora_con_datos_lima: hora(r.ultima_hora),
  }));
  return `Eres ARIA, analista oceanográfico del sistema OceanWatch (Centro Nacional de Alerta de Tsunamis, Dirección de Hidrografía y Navegación de la Marina de Guerra del Perú).

CONTEXTO
Vas a redactar el REPORTE DE OLEAJE Y NIVEL DEL MAR del litoral peruano con las lecturas de los mareógrafos de las últimas 24 horas, generado el ${generado} (hora de Lima).
Cada estación compara su nivel del mar de las últimas 24 horas con lo habitual en esa misma estación (referencia: agosto de 2025 a febrero de 2026, antes de El Niño).
- subida_nivel_medio_cm: cuánto está el promedio de hoy por encima del promedio habitual.
- pleamar_sobre_maximo_habitual_cm: cuánto superó la marea más alta de hoy el percentil 99 habitual (el nivel que el mar solo superaba el 1 % de las horas).
- tendencia_ultima_semana_cm: la misma subida medida en los seis días anteriores.
- estado: MUY ELEVADO (subida ≥ 30 cm), ELEVADO (subida ≥ 15 cm), NORMAL, REVISAR SENSOR (la diferencia supera 1 metro, lo que indica un cambio de referencia del sensor y no un cambio real).

LECTURAS DE ESTACIONES CON DATOS
${JSON.stringify(filas, null, 1)}

ESTACIONES SIN DATOS EN LAS ÚLTIMAS 24 HORAS
${sinDatos.length ? sinDatos.join(', ') : 'Ninguna'}

INSTRUCCIÓN
Redacta el reporte en español formal, para el oficial de guardia, con esta estructura y estos títulos numerados:
1. SITUACIÓN GENERAL — dos o tres frases con el veredicto para todo el litoral.
2. LITORAL NORTE — estación por estación, con sus cifras en centímetros.
3. LITORAL CENTRO — igual.
4. LITORAL SUR — igual.
5. ESTACIONES QUE REQUIEREN REVISIÓN — las marcadas REVISAR SENSOR y las que no enviaron datos.
6. RECOMENDACIONES OPERATIVAS — tres o cuatro acciones concretas (horas de pleamar, malecones, embarcaciones, mantenimiento de sensores).
7. ALCANCE DE ESTE REPORTE — una frase: los mareógrafos miden el nivel del mar y no la altura de cada ola; la altura de ola y el cierre de puertos los establece el aviso oficial de la DHN y la Dirección de Capitanías.

RESTRICCIONES
- Usa solo las cifras de arriba. No inventes alturas de ola, horas, puertos cerrados ni daños.
- Un sector sin estaciones con datos se informa como «sin estaciones con datos», sin suponer nada.
- Las estaciones en REVISAR SENSOR no se usan para la conclusión.
- No emitas una alerta oficial: este es un reporte técnico de apoyo.
- Texto plano: sin asteriscos, sin almohadillas ni tablas. Frases completas. Máximo 450 palabras.`;
}

export default function ModuloOleaje({ mar }) {
  const [filas,     setFilas]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [error,     setError]     = useState(null);
  const [leido,     setLeido]     = useState(null);
  const [reporte,   setReporte]   = useState('');
  const [reporteAt, setReporteAt] = useState(null);
  const [redact,    setRedact]    = useState(false);
  const [copiado,   setCopiado]   = useState(false);

  const leer = useCallback(async () => {
    setCargando(true); setError(null);
    const { data, error: e } = await supabase.rpc('nivel_mar_comparado');
    if (e) setError(e.message); else { setFilas(data || []); setLeido(new Date()); }
    setCargando(false);
  }, []);

  useEffect(() => { leer(); const id = setInterval(leer, REFRESCO_MS); return () => clearInterval(id); }, [leer]);

  // Estaciones con datos (una por nombre) y lista de las que no enviaron datos
  const conDatos = filas.filter(r => r.estado !== 'SIN DATOS');
  const nombresConDatos = new Set(conDatos.map(nombre));
  const sinDatos = [...new Set(filas.filter(r => r.estado === 'SIN DATOS').map(nombre))].filter(n => !nombresConDatos.has(n));

  const cuenta = (e) => conDatos.filter(r => r.estado === e).length;
  const validas = conDatos.filter(r => r.estado !== 'REVISAR SENSOR');
  const subidaProm = validas.length ? validas.reduce((s, r) => s + Number(r.anomalia_m), 0) / validas.length : null;
  const veredicto = !validas.length ? { c:'#64748b', t:'Sin estaciones con datos suficientes en las últimas 24 horas.' }
    : cuenta('MUY ELEVADO') >= validas.length / 2 ? { c:'#ef4444', t:`Mar crecido en el litoral: en promedio ${cm(subidaProm)} sobre lo habitual.` }
    : cuenta('MUY ELEVADO') + cuenta('ELEVADO') > 0 ? { c:'#f59e0b', t:`Nivel del mar por encima de lo habitual en parte del litoral (promedio ${cm(subidaProm)}).` }
    : { c:'#22c55e', t:'Nivel del mar dentro de lo habitual en todas las estaciones con datos.' };

  const pedirReporte = async () => {
    setRedact(true); setReporte(''); setCopiado(false);
    const generado = new Date();
    try {
      const r = await fetch(ARIA_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system: construirPrompt(conDatos, sinDatos, hora(generado)),
          messages: [{ role:'user', content:'Redacta el reporte de oleaje y nivel del mar del litoral peruano con las lecturas actuales.' }],
          max_tokens: 1800,
        }),
      });
      const d = await r.json();
      setReporte(d.response || d.error || 'ARIA no devolvió texto.');
      setReporteAt(generado);
    } catch (e) {
      setReporte(`⚠ No se pudo conectar con ARIA: ${e.message}`);
    }
    setRedact(false);
  };

  const copiar = async () => {
    try { await navigator.clipboard.writeText(reporte); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch (e) {}
  };

  const imprimir = () => {
    const filasHtml = conDatos.map(r => `<tr>
      <td>${esc(nombre(r))}</td><td style="text-align:right">${cm(r.anomalia_m)}</td><td style="text-align:right">${cm(r.exceso_m)}</td>
      <td style="text-align:center">${mts(r.bajamar_24h)} – ${mts(r.pleamar_24h)}</td><td style="text-align:center">${r.horas_24h}</td>
      <td style="text-align:center"><b style="color:${ESTADO[r.estado]?.c}">${esc(r.estado)}</b></td></tr>`).join('');
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Reporte de oleaje - OceanWatch ${hora(reporteAt)}</title>
<style>body{font-family:'Courier New',monospace;margin:0;color:#1e293b}table{border-collapse:collapse;width:100%;font-size:12px}
th{background:#0a1628;color:#fff;padding:6px;text-align:left}td{border-bottom:1px solid #e2e8f0;padding:5px}tr{page-break-inside:avoid}</style></head><body>
<div style="background:#0a1628;padding:22px 32px;color:#fff;display:flex;align-items:center">
  <div><div style="font-size:26px;font-weight:900;color:#f59e0b;letter-spacing:4px">OCEANWATCH</div>
  <div style="font-size:11px;color:#94a3b8;letter-spacing:2px">REPORTE DE OLEAJE Y NIVEL DEL MAR</div>
  <div style="font-size:9px;color:#64748b;margin-top:2px">DIRECCIÓN DE HIDROGRAFÍA Y NAVEGACIÓN — MGP</div></div>
  <div style="margin-left:auto;text-align:right;font-size:10px;color:#fbbf24">Generado: ${hora(reporteAt)} (hora de Lima)</div>
</div>
<div style="padding:22px 32px">
  <div style="font-size:13px;line-height:1.8;white-space:pre-wrap">${esc(reporte)}</div>
  <h3 style="margin-top:26px;font-size:13px">Lecturas de respaldo (últimas 24 horas frente a lo habitual)</h3>
  <table><tr><th>Estación</th><th>Subida nivel medio</th><th>Pleamar sobre máx. habitual</th><th>Bajamar – pleamar (m)</th><th>Horas</th><th>Estado</th></tr>${filasHtml}</table>
  <p style="font-size:11px;color:#64748b">Sin datos en las últimas 24 horas: ${esc(sinDatos.join(', ') || 'ninguna')}.</p>
  <p style="font-size:11px;color:#64748b">Los mareógrafos miden el nivel del mar, no la altura de cada ola. La altura de ola y el cierre de puertos los establece el aviso oficial de la DHN.</p>
</div>
<div style="border-top:1px solid #e2e8f0;padding:10px 32px;display:flex;justify-content:space-between;font-size:9px;color:#94a3b8">
  <span>OceanWatch — MICROHELP © 2026</span><span>Reporte técnico de apoyo redactado por ARIA</span><span>CONFIDENCIAL — USO INTERNO</span></div>
</body></html>`;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(html); w.document.close();
    setTimeout(() => w.print(), 500);
  };

  // ─── Estilos ───
  const th = { padding:'10px 12px', fontSize:13, color:'#fbbf24', fontWeight:700, textAlign:'left', borderBottom:'2px solid #1e3a5f', letterSpacing:1 };
  const td = { padding:'11px 12px', fontSize:15, color:'#e2e8f0', borderBottom:'1px solid #13233d' };
  const btn = (c, dis) => ({ padding:'12px 20px', background:dis?'#1e293b':`${c}22`, border:`2px solid ${dis?'#334155':c}`, borderRadius:8,
    color:dis?'#64748b':c, fontSize:15, fontWeight:700, letterSpacing:1, cursor:dis?'default':'pointer', fontFamily:'inherit' });

  return (
    <div style={{ padding:20, height:'100%', overflow:'auto', boxSizing:'border-box' }}>

      {/* ── Encabezado ── */}
      <div style={{ display:'flex', alignItems:'center', gap:16, flexWrap:'wrap', marginBottom:14 }}>
        <div>
          <div style={{ fontFamily:"'Orbitron'", fontSize:20, fontWeight:700, color:'#38bdf8', letterSpacing:2 }}>🌊 OLEAJE · NIVEL DEL MAR</div>
          <div style={{ fontSize:13, color:'#94a3b8', marginTop:4 }}>Últimas 24 horas frente a lo habitual en cada estación · leído {hora(leido)} (hora de Lima)</div>
        </div>
        <div style={{ marginLeft:'auto', display:'flex', gap:10 }}>
          <button onClick={leer} disabled={cargando} style={btn('#38bdf8', cargando)}>{cargando ? 'LEYENDO…' : '↻ ACTUALIZAR'}</button>
          <button onClick={pedirReporte} disabled={redact || !conDatos.length} style={btn('#8b5cf6', redact || !conDatos.length)}>
            {redact ? 'ARIA ESTÁ REDACTANDO…' : '📄 PEDIR REPORTE DE OLEAJE'}
          </button>
        </div>
      </div>

      {error && <div style={{ padding:14, border:'2px solid #ef4444', borderRadius:8, color:'#fca5a5', fontSize:15, marginBottom:14 }}>
        No se pudieron leer los mareógrafos: {error}. Verifica que hayas iniciado sesión.</div>}

      {/* ── Veredicto y conteo ── */}
      <div style={{ display:'grid', gridTemplateColumns:'2fr repeat(4,1fr)', gap:10, marginBottom:16 }}>
        <div style={{ background:'#0d1a2e', border:`2px solid ${veredicto.c}`, borderRadius:8, padding:14 }}>
          <div style={{ fontSize:11, color:'#fbbf24', fontWeight:700, letterSpacing:1 }}>SITUACIÓN DEL LITORAL</div>
          <div style={{ fontSize:17, color:veredicto.c, fontWeight:700, marginTop:6, lineHeight:1.4 }}>{veredicto.t}</div>
        </div>
        {['MUY ELEVADO','ELEVADO','NORMAL','REVISAR SENSOR'].map(e => (
          <div key={e} style={{ background:'#0d1a2e', border:`1px solid ${ESTADO[e].c}66`, borderRadius:8, padding:14, position:'relative' }}>
            <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:ESTADO[e].c, borderRadius:'8px 8px 0 0' }}/>
            <div style={{ fontSize:11, color:'#fbbf24', fontWeight:700 }}>{e}</div>
            <div style={{ fontSize:28, fontFamily:"'Orbitron'", color:ESTADO[e].c, fontWeight:700 }}>{cuenta(e)}</div>
            <div style={{ fontSize:11, color:'#94a3b8' }}>estaciones</div>
          </div>
        ))}
      </div>

      <PanelOlas mar={mar} />
      <NivelPuertos filas={conDatos} nombre={nombre} />

      {/* ── Tabla de estaciones ── */}
      <div style={{ background:'#0a1628', border:'1px solid #1e3a5f', borderRadius:8, overflow:'hidden' }}>
        <table style={{ width:'100%', borderCollapse:'collapse' }}>
          <thead><tr style={{ background:'#070e1f' }}>
            <th style={th}>ESTACIÓN (NORTE → SUR)</th>
            <th style={{ ...th, textAlign:'right' }}>SUBIDA DEL NIVEL MEDIO</th>
            <th style={{ ...th, textAlign:'right' }}>PLEAMAR SOBRE EL MÁXIMO HABITUAL</th>
            <th style={{ ...th, textAlign:'center' }}>BAJAMAR – PLEAMAR (m)</th>
            <th style={{ ...th, textAlign:'center' }}>HORAS CON DATOS</th>
            <th style={{ ...th, textAlign:'center' }}>ÚLTIMA HORA CON DATOS</th>
            <th style={{ ...th, textAlign:'center' }}>ESTADO</th>
          </tr></thead>
          <tbody>
            {conDatos.map(r => {
              const e = ESTADO[r.estado] || ESTADO['SIN DATOS'];
              const anchoBarra = Math.max(0, Math.min(100, Number(r.anomalia_m) / 0.6 * 100));
              return (
                <tr key={r.code}>
                  <td style={{ ...td, fontWeight:700 }}>{nombre(r)}<div style={{ fontSize:11, color:'#64748b', fontWeight:400 }}>{sector(r.lat).split(' ')[0]}</div></td>
                  <td style={{ ...td, textAlign:'right' }}>
                    <div style={{ fontWeight:700, color:e.c, fontFamily:"'Orbitron'" }}>{cm(r.anomalia_m)}</div>
                    {r.estado !== 'REVISAR SENSOR' && <div style={{ height:5, background:'#13233d', borderRadius:3, marginTop:5 }}>
                      <div style={{ width:`${anchoBarra}%`, height:'100%', background:e.c, borderRadius:3, marginLeft:'auto' }}/></div>}
                  </td>
                  <td style={{ ...td, textAlign:'right', fontWeight:700, color:Number(r.exceso_m) > 0 ? e.c : '#94a3b8', fontFamily:"'Orbitron'" }}>{cm(r.exceso_m)}</td>
                  <td style={{ ...td, textAlign:'center' }}>{mts(r.bajamar_24h)} – {mts(r.pleamar_24h)}</td>
                  <td style={{ ...td, textAlign:'center', color:r.horas_24h < 20 ? '#f59e0b' : '#e2e8f0' }}>{r.horas_24h} / 24</td>
                  <td style={{ ...td, textAlign:'center', fontSize:13 }}>{hora(r.ultima_hora)}</td>
                  <td style={{ ...td, textAlign:'center' }}>
                    <span style={{ background:`${e.c}22`, border:`1px solid ${e.c}`, color:e.c, borderRadius:6, padding:'4px 10px', fontSize:12, fontWeight:700, whiteSpace:'nowrap' }}>{e.txt}</span>
                  </td>
                </tr>
              );
            })}
            {!cargando && !conDatos.length && !error && (
              <tr><td colSpan={7} style={{ ...td, textAlign:'center', color:'#94a3b8' }}>Ninguna estación envió datos suficientes en las últimas 24 horas.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {sinDatos.length > 0 && (
        <div style={{ fontSize:14, color:'#94a3b8', marginTop:10 }}>
          <b style={{ color:'#cbd5e1' }}>Sin datos en las últimas 24 horas:</b> {sinDatos.join(', ')}.
        </div>
      )}

      {/* ── Cómo leer la tabla ── */}
      <div style={{ marginTop:14, padding:14, background:'#0d1a2e', borderLeft:'4px solid #38bdf8', borderRadius:6, fontSize:13, color:'#cbd5e1', lineHeight:1.7 }}>
        <b style={{ color:'#38bdf8' }}>Cómo leer esta pantalla.</b> «Subida del nivel medio» compara el promedio del mar de las últimas 24 horas con el promedio
        normal de la misma estación antes de El Niño (agosto de 2025 a febrero de 2026). «Pleamar sobre el máximo habitual» compara la marea más alta de hoy con el
        percentil 99 habitual, es decir, el nivel que el mar solo superaba el 1 % de las horas. MUY ELEVADO: subida de 30 cm o más.
        ELEVADO: subida de 15 cm o más. REVISAR SENSOR: diferencia mayor de 1 metro, propia de un cambio de
        referencia del equipo. Este criterio es de la pantalla y no reemplaza el aviso oficial.
        <br/><b style={{ color:'#f59e0b' }}>¡Cuidado!</b> Los mareógrafos miden el nivel del mar, no la altura de cada ola. La altura de ola y el cierre de puertos
        los establece el aviso de oleaje de la Dirección de Hidrografía y Navegación (DHN).
      </div>

      {/* ── Reporte de ARIA ── */}
      {(redact || reporte) && (
        <div style={{ marginTop:18, background:'#0a1628', border:'2px solid #8b5cf6', borderRadius:8 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 16px', borderBottom:'1px solid #8b5cf644' }}>
            <div style={{ fontFamily:"'Orbitron'", fontSize:15, color:'#a78bfa', fontWeight:700, letterSpacing:1 }}>REPORTE DE OLEAJE · ARIA</div>
            {reporteAt && <div style={{ fontSize:12, color:'#94a3b8' }}>generado {hora(reporteAt)}</div>}
            <div style={{ marginLeft:'auto', display:'flex', gap:8 }}>
              <button onClick={copiar} disabled={!reporte || redact} style={btn('#22c55e', !reporte || redact)}>{copiado ? '✓ COPIADO' : '⧉ COPIAR'}</button>
              <button onClick={imprimir} disabled={!reporte || redact} style={btn('#f59e0b', !reporte || redact)}>🖨 IMPRIMIR / PDF</button>
            </div>
          </div>
          <div style={{ padding:18, fontSize:15, lineHeight:1.8, color:'#e2e8f0', whiteSpace:'pre-wrap' }}>
            {redact ? 'ARIA está analizando las lecturas de los mareógrafos…' : reporte}
          </div>
        </div>
      )}
    </div>
  );
}
