import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

/**
 * RegistroDesbordes.jsx — v1.1
 * Desbordes reales, con puerto, fecha y fuente. De aquí aprenden cada domingo los límites de «¿Podría salirse el mar?».
 * Se llena solo: el servidor lee la prensa dos veces al día y anota lo que cuentan dos medios distintos. Llega como «medios | enlace».
 * Todos los usuarios activos lo ven; un administrador puede agregar o anular, pero no hace falta. Nada se borra. MICROHELP © 2026
 */
const PUERTOS = [['paita','Paita y Colán'], ['salav','Salaverry'], ['chimb','Chimbote'], ['chan','Chancay'], ['call','Callao y La Punta'], ['pisco','Pisco y San Andrés'], ['sjuan','San Juan'], ['mata','Matarani']];
const NOMBRE = Object.fromEntries(PUERTOS);
const f = d => d.split('-').reverse().join('/');
const hoyLima = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
const VACIO = () => ({ puerto:'', desde:hoyLima(), hasta:'', hora:'', lugar:'', fuente:'' });
const campo = { background:'#04121f', color:'#e2e8f0', border:'1px solid #475569', borderRadius:5, padding:'7px 9px', fontSize:14, fontFamily:'inherit', width:'100%', boxSizing:'border-box', colorScheme:'dark' };
const boton = { background:'#0e7490', color:'#fff', border:'none', borderRadius:5, padding:'8px 16px', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' };
const Campo = ({ t, children, ancho }) => <label style={{ fontSize:12, color:'#cbd5e1', gridColumn:ancho }}>{t}<div style={{ marginTop:3 }}>{children}</div></label>;

function Fuente({ t }) {
  const i = t.indexOf('https://');
  if (i < 0) return t;
  const enlace = t.slice(i), medios = t.slice(0, i).replace(/\s*\|\s*$/, '') || enlace.split('/')[2].replace(/^(www|m)\./, '');
  return <a href={enlace} target="_blank" rel="noreferrer" style={{ color:'#38bdf8' }}>{medios} ↗</a>;
}

export default function RegistroDesbordes() {
  const [filas, setFilas] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [n, setN] = useState(null);                 // formulario abierto
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const leer = useCallback(async () => {
    const { data } = await supabase.from('desbordes').select('*').order('desde', { ascending:false }).order('id', { ascending:false }).limit(200);
    setFilas(data || []);
  }, []);
  useEffect(() => { leer(); supabase.rpc('get_mi_role').then(({ data }) => setAdmin(data === 'admin')); }, [leer]);

  const guardar = async ev => {
    ev.preventDefault(); setOcupado(true); setAviso(null);
    const { error } = await supabase.rpc('registrar_desborde', { p_puerto:n.puerto, p_desde:n.desde, p_hasta:n.hasta || null, p_hora:n.hora === '' ? null : Number(n.hora), p_lugar:n.lugar, p_fuente:n.fuente });
    setOcupado(false);
    if (error) { setAviso({ mal:true, t:`No se guardó: ${error.message}` }); return; }
    setN(null); setAviso({ t:'Guardado. Los límites lo tomarán en cuenta el domingo.' }); leer();
  };
  const anular = async r => {
    const { error } = await supabase.rpc('anular_desborde', { p_id:r.id, p_anulado:!r.anulado });
    setAviso(error ? { mal:true, t:`No se cambió: ${error.message}` } : null); if (!error) leer();
  };

  if (!filas) return null;
  const pon = k => ev => setN({ ...n, [k]:ev.target.value });
  const vivos = filas.filter(r => !r.anulado).length;
  return (
    <details data-registro style={{ marginTop:10 }}>
      <summary style={{ cursor:'pointer', fontSize:13, fontWeight:700, color:'#38bdf8', padding:'2px 0' }}>Registro de desbordes reales ({vivos}): de aquí aprenden los límites</summary>
      <div style={{ fontSize:13, color:'#cbd5e1', margin:'8px 0', lineHeight:1.5 }}>
        Se llena solo: dos veces al día el sistema lee la prensa peruana y anota un desborde cuando dos medios distintos lo cuentan. No hay que confirmar nada. Cada domingo compara lo que pronosticó con los días en que el mar se salió de verdad, y ajusta los límites amarillo y rojo solo si no empeoran.</div>
      {admin && !n && <button data-nuevo style={boton} onClick={() => { setN(VACIO()); setAviso(null); }}>+ Agregar un desborde</button>}
      {n && <form onSubmit={guardar} style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))', gap:10, border:'1px solid #475569', borderRadius:6, padding:12 }}>
        <Campo t="Puerto"><select required value={n.puerto} onChange={pon('puerto')} style={campo}><option value="">Elige…</option>{PUERTOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Campo>
        <Campo t="Día"><input type="date" required min="2026-04-01" max={hoyLima()} value={n.desde} onChange={pon('desde')} style={campo}/></Campo>
        <Campo t="Hasta (si duró más)"><input type="date" min={n.desde} max={hoyLima()} value={n.hasta} onChange={pon('hasta')} style={campo}/></Campo>
        <Campo t="Hora (si se sabe)"><select value={n.hora} onChange={pon('hora')} style={campo}><option value="">No se sabe</option>{Array.from({ length:24 }, (_, h) => <option key={h} value={h}>{h % 12 || 12} {h < 12 ? 'a. m.' : 'p. m.'}</option>)}</select></Campo>
        <Campo t="Lugar exacto"><input required minLength={3} maxLength={120} placeholder="Puerto de San Andrés" value={n.lugar} onChange={pon('lugar')} style={campo}/></Campo>
        <Campo t="Quién lo informó (enlace o noticiero)" ancho="1 / -1"><input required minLength={3} maxLength={500} value={n.fuente} onChange={pon('fuente')} style={campo}/></Campo>
        <div style={{ gridColumn:'1 / -1', display:'flex', gap:10 }}><button type="submit" disabled={ocupado} style={boton}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          <button type="button" onClick={() => setN(null)} style={{ ...boton, background:'#334155' }}>Cancelar</button></div>
      </form>}
      {aviso && <div role="status" style={{ marginTop:8, fontSize:13, fontWeight:700, color:aviso.mal ? '#fca5a5' : '#4ade80' }}>{aviso.t}</div>}
      <div style={{ overflowX:'auto', marginTop:10 }}><table style={{ width:'100%', borderCollapse:'collapse', fontSize:13, minWidth:560 }}>
        <thead><tr>{['Fecha', 'Puerto', 'Lugar', 'Fuente', ...(admin ? [''] : [])].map((t, i) => <th key={i} style={{ textAlign:'left', padding:'6px 10px', color:'#fbbf24', borderBottom:'1px solid #1e3a5f' }}>{t}</th>)}</tr></thead>
        <tbody>{filas.map(r => <tr key={r.id} style={{ opacity:r.anulado ? .5 : 1, color:'#e2e8f0' }}>
          <td style={{ padding:'6px 10px', whiteSpace:'nowrap' }}>{f(r.desde)}{r.hasta !== r.desde && ` al ${f(r.hasta)}`}{r.hora != null && `, ${r.hora % 12 || 12} ${r.hora < 12 ? 'a. m.' : 'p. m.'}`}</td>
          <td style={{ padding:'6px 10px' }}>{NOMBRE[r.puerto]}</td><td style={{ padding:'6px 10px' }}>{r.lugar}{r.anulado && ' (anulado)'}</td>
          <td style={{ padding:'6px 10px' }}><Fuente t={r.fuente}/></td>
          {admin && <td style={{ padding:'6px 10px', textAlign:'right' }}><button onClick={() => anular(r)} style={{ background:'none', border:'1px solid #475569', color:'#cbd5e1', borderRadius:4, padding:'2px 9px', fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>{r.anulado ? 'Recuperar' : 'Anular'}</button></td>}
        </tr>)}</tbody></table></div>
    </details>
  );
}
