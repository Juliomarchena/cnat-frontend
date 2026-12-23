import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FRANJAS, fechas, valores, pintar, valorEn, promedio, textoValor, colorDe } from './temperaturaMar';
import { botonPeru } from './MapaOleaje';

/**
 * ModuloTemperatura.jsx — v1.0
 * Pestaña TEMPERATURA: mapamundi centrado en el Pacífico con la temperatura del mar por franjas (satélite, NASA).
 * Se abre en «frente a lo normal»: en grados, el trópico siempre es lo más caliente y no se nota qué cambió. MICROHELP © 2026
 */
const MONO = "'JetBrains Mono',monospace";
const MODOS = [['anom', 'Frente a lo normal'], ['temp', 'Temperatura en °C']];
const PACIFICO = [[-42,-245],[42,-68]], TROPICAL = [[-22,-205],[14,-72]];
// El mapa va de 40° E hacia el oeste (−320 a 40): así el Pacífico queda entero, sin corte en la línea de cambio de fecha
const enMapa = lon => (lon > 40 ? lon - 360 : lon);
const ZONAS = [
  { id:'12', n:'Niño 1+2', d:'frente a Perú y Ecuador', c:[-10,0,-90,-80] },
  { id:'34', n:'Niño 3.4', d:'Pacífico central', c:[-5,5,-170,-120] },
];
const PUERTOS = [['Paita',-5.08,-81.11],['Salaverry',-8.23,-78.98],['Chimbote',-9.08,-78.61],['Callao',-12.07,-77.17],['San Juan',-15.36,-75.16],['Ilo',-17.64,-71.35]];
const PAISES = [['PERÚ',-10,-75.5,1],['ECUADOR',-0.5,-76],['COLOMBIA',4.5,-73],['BRASIL',-10,-53],['CHILE',-34,-69],['ARGENTINA',-37,-65],['MÉXICO',24,-103],['EE. UU.',40,-100],['CANADÁ',58,-110],
  ['JAPÓN',38,140],['CHINA',34,105],['RUSIA',62,110],['INDIA',22,79],['INDONESIA',-1,113],['AUSTRALIA',-25,134],['NUEVA ZELANDA',-46,172],['ÁFRICA',5,22],['ALASKA',65,-153]];
const PUNTOS = [[0,-175],[0,-155],[0,-135],[0,-115],[0,-98],[0,160],[8,140],[-12,-160],[-12,-125],[-12,-98],[-22,-85],[-30,-110],[-30,-150],[-30,175],[-42,-90],[15,-120],[15,-150],[15,170],[28,-130],[28,-160],[28,165],[42,-140],[42,175],[-20,75],[0,65],[0,-25],[25,-50],[-25,-20],[45,-35]];
const largo = f => new Date(`${f}T12:00:00Z`).toLocaleDateString('es-PE', { timeZone:'UTC', day:'numeric', month:'long', year:'numeric' });
const corto = f => new Date(`${f}T12:00:00Z`).toLocaleDateString('es-PE', { timeZone:'UTC', day:'numeric', month:'short' }).replace('.', '');
const CUANDO = ['Más reciente', 'Hace 1 mes', 'Hace 2 meses', 'Hace 3 meses'];
const textoCorto = v => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
// Números bajo la barra de color: cada uno va en el borde de su franja; el cero, al centro de la franja blanca
const borde = (k, v) => FRANJAS[k].findIndex(f => Math.abs(f[0] - v) < 0.01) * 100 / FRANJAS[k].length;
const MARCAS = { anom:[-3, -2, -1, 0, 1, 2, 3].map(v => [v ? textoCorto(v) : '0', v ? borde('anom', v) : 50]), temp:FRANJAS.temp.slice(1).map(f => [f[0], borde('temp', f[0])]) };
const ENFEN = 'https://www.gob.pe/institucion/senamhi/colecciones/1308-comunicados-enfen';

// Fondo oscuro propio: el número se lee igual sobre una franja clara que sobre una roja
const numero = (modo, v, nombre = '') => `<div style="text-align:center"><span data-numero style="font:700 13px ${MONO};color:#fff;background:#020617c4;padding:1px 5px;border-radius:3px;white-space:nowrap">${nombre && `${nombre} `}${textoValor(modo, v, true).replace(/^(.3) o más$/, '≥ $1')}</span></div>`;
const boton = on => ({ padding:'8px 14px', background:on ? '#1e3a5f' : '#0d1a2e', color:on ? '#fbbf24' : '#e2e8f0', border:`1px solid ${on ? '#fbbf24' : '#1e3a5f'}`, borderRadius:6, font:`700 13px ${MONO}`, cursor:'pointer', whiteSpace:'nowrap' });

export default function ModuloTemperatura() {
  const ref = useRef(null), map = useRef(null), capas = useRef(new Set()), numeros = useRef(null), turno = useRef(0);
  const [modo, setModo] = useState('anom');
  const [lista, setLista] = useState([]);          // [{ n: meses atrás, fecha }], de la más antigua a la última
  const [fecha, setFecha] = useState(null);
  const [vista, setVista] = useState(null);        // { modo, fecha } que ya terminó de pintarse
  const [error, setError] = useState('');
  const [andando, setAndando] = useState(false);
  const [zonas, setZonas] = useState({}), [puertos, setPuertos] = useState({});
  const elegido = useRef({}); elegido.current = { modo, fecha };

  const cargarFechas = useCallback(() => {
    setError('');
    fechas().then(l => { setLista(l); setFecha(l[l.length - 1].fecha); }).catch(() => setError('No se pudo leer la temperatura del mar de la NASA.'));
  }, []);
  useEffect(cargarFechas, [cargarFechas]);

  // ── Mapa ──
  useEffect(() => {
    if (!ref.current || map.current) return;
    if (!document.getElementById('leaflet-css') && !document.getElementById('leaflet-css-main')) {
      const l = document.createElement('link'); l.id = 'leaflet-css'; l.rel = 'stylesheet';
      l.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(l);
    }
    const L = require('leaflet');
    const minimo = () => Math.ceil(Math.log2(ref.current.clientWidth / 256) * 4) / 4;      // el mundo nunca más angosto que el recuadro
    const m = L.map(ref.current, { zoomControl:true, attributionControl:false, scrollWheelZoom:false, zoomSnap:0.25, minZoom:minimo(), maxZoom:8, fadeAnimation:false, maxBounds:[[-72,-320],[76,40]], maxBoundsViscosity:1 });
    m.fitBounds(PACIFICO);
    L.control.attribution({ position:'bottomright', prefix:false }).addAttribution('Satélite: NASA EOSDIS GIBS · GHRSST MUR v4.1 (JPL)').addTo(m);
    [['tierra', 150], ['costa', 300], ['rotulos', 640]].forEach(([p, z]) => { m.createPane(p).style.zIndex = z; m.getPane(p).style.pointerEvents = 'none'; });
    fetch('/geo/world.geojson').then(r => r.json()).then(g => {
      if (!map.current) return;
      [['tierra', { stroke:false, fillColor:'#1b2a41', fillOpacity:1 }], ['costa', { fill:false, color:'#0b1220', weight:1.2, opacity:0.9 }]].forEach(([pane, st]) => {
        const renderer = L.canvas({ pane, padding:0.3 });
        [0, -360].forEach(d => L.geoJSON(g, { pane, renderer, interactive:false, style:st, coordsToLatLng:c => L.latLng(c[1], c[0] + d) }).addTo(m));
      });
    }).catch(() => {});                              // sin contornos el mapa igual sirve: la tierra se ve vacía
    PAISES.forEach(([n, a, o, yo]) => L.marker([a, enMapa(o)], { pane:'rotulos', interactive:false, icon:L.divIcon({ className:'', iconSize:[140, 16], iconAnchor:[70, 8],
      html:`<div style="text-align:center;font:700 ${yo ? 14 : 12}px ${MONO};color:${yo ? '#fbbf24' : '#e2e8f0'};text-shadow:0 0 3px #000,0 0 3px #000">${n}</div>` }) }).addTo(m));
    ZONAS.forEach(z => {
      const [s, n, o, e] = z.c;
      L.rectangle([[s, o], [n, e]], { fill:false, color:'#020617', weight:4, opacity:0.9, interactive:false }).addTo(m);
      L.rectangle([[s, o], [n, e]], { fill:false, color:'#ffffff', weight:2, dashArray:'6 4', interactive:false }).addTo(m);
      L.marker([n, (o + e) / 2], { pane:'rotulos', interactive:false, icon:L.divIcon({ className:'', iconSize:[110, 18], iconAnchor:[55, 21],
        html:`<div style="text-align:center"><span style="font:700 12px ${MONO};color:#fff;background:#020617d9;padding:1px 6px;border-radius:3px">${z.n}</span></div>` }) }).addTo(m);
    });
    botonPeru(L, m);
    const T = L.Control.extend({ options:{ position:'bottomleft' }, onAdd() {
      const d = L.DomUtil.create('div'); L.DomEvent.disableClickPropagation(d);
      [['Pacífico tropical', TROPICAL], ['Todo el Pacífico', PACIFICO]].forEach(([t, b]) => {
        const x = L.DomUtil.create('button', 'cnat-boton-vista', d); x.type = 'button'; x.textContent = t;
        x.style.cssText = "display:block;margin-top:5px;padding:5px 10px;background:#0d1a2e;color:#fbbf24;border:1px solid #1e3a5f;border-radius:4px;font:600 11px 'JetBrains Mono',monospace;cursor:pointer";
        L.DomEvent.on(x, 'click', () => m.flyToBounds(b, { duration:0.8 }));
      });
      return d; } });
    new T().addTo(m);
    numeros.current = L.layerGroup().addTo(m);
    m.on('click', async e => {
      const { fecha:f } = elegido.current; if (!f) return;
      const { lat, lng } = e.latlng, z = Math.min(7, Math.max(3, Math.round(m.getZoom())));
      const pop = L.popup({ className:'cnat-temp-pop' }).setLatLng(e.latlng).setContent('Leyendo…').openOn(m);
      try {
        const [t, a] = await Promise.all([valorEn('temp', f, lat, lng, z, 2), valorEn('anom', f, lat, lng, z, 2)]);
        pop.setContent(t === null ? 'Aquí hay tierra. Toca el mar.' : `<b style="font-size:17px">${textoValor('temp', t)} °C</b>${a === null ? '' : `<br/>${textoValor('anom', a)}`}<br/><span style="color:#94a3b8">${largo(f)}</span>`);
      } catch { pop.setContent('No se pudo leer este punto.'); }
    });
    const ro = new ResizeObserver(() => { if (ref.current?.clientWidth) { m.invalidateSize(); m.setMinZoom(minimo()); } }); ro.observe(ref.current);
    map.current = m;
    return () => { ro.disconnect(); m.remove(); map.current = null; capas.current.clear(); };
  }, []);

  // ── Capa por franjas: la nueva se pinta encima y recién entonces sale la anterior ──
  useEffect(() => {
    const m = map.current; if (!m || !fecha) return;
    m.closePopup();                                  // el globo es de la fecha anterior
    const L = require('leaflet'), yo = ++turno.current; let bien = 0, mal = 0;
    const G = L.GridLayer.extend({ createTile(c, listo) {
      const t = document.createElement('canvas');
      valores(modo, fecha, c.z, c.x, c.y).then(v => { pintar(t, modo, v); bien++; listo(null, t); }, e => { mal++; listo(e, t); });
      return t; } });
    const nueva = new G({ tileSize:256, minZoom:0, maxZoom:8, maxNativeZoom:7, updateWhenZooming:false, keepBuffer:1 });
    capas.current.add(nueva);
    nueva.on('load', () => {
      if (yo !== turno.current) return;
      capas.current.forEach(c => { if (c !== nueva) { m.removeLayer(c); capas.current.delete(c); } });
      if (!bien) { setAndando(false); setError(`No cargó la imagen del ${largo(fecha)}.`); return; }
      setError(mal > bien ? 'Faltan partes de la imagen: la NASA no respondió todas.' : ''); setVista({ modo, fecha });
    });
    nueva.addTo(m);
  }, [modo, fecha]);

  // ── Números sobre el mar ──
  useEffect(() => {
    const m = map.current; if (!m || !fecha) return;
    const L = require('leaflet'); let vivo = true;
    Promise.all(PUNTOS.map(([a, o]) => valorEn(modo, fecha, a, o, 3, 1).catch(() => null))).then(v => {
      if (!vivo || !numeros.current) return;
      numeros.current.clearLayers();
      PUNTOS.forEach(([a, o], i) => v[i] !== null && L.marker([a, enMapa(o)], { pane:'rotulos', interactive:false, icon:L.divIcon({ className:'', iconSize:[70, 18], iconAnchor:[35, 9],
        html:numero(modo, v[i]) }) }).addTo(numeros.current));
    });
    return () => { vivo = false; };
  }, [modo, fecha]);

  // De cerca, el mismo número en cada puerto
  useEffect(() => {
    const m = map.current; if (!m) return;
    const L = require('leaflet'), g = L.layerGroup();
    PUERTOS.forEach(([n, a, o]) => { const x = puertos[n], v = x && (modo === 'temp' ? x.t : x.a);
      if (typeof v === 'number') L.marker([a, o], { pane:'rotulos', interactive:false, icon:L.divIcon({ className:'', iconSize:[150, 18], iconAnchor:[156, 9], html:numero(modo, v, n).replace('center', 'right') }) }).addTo(g); });
    const ver = () => (m.getZoom() >= 4.5 ? g.addTo(m) : g.remove());
    ver(); m.on('zoomend', ver);
    return () => { m.off('zoomend', ver); g.remove(); };
  }, [modo, puertos]);

  // ── Zonas y puertos: siempre las dos lecturas ──
  useEffect(() => {
    if (!fecha) return; let vivo = true;
    const dos = async f => { const [t, a] = await Promise.all([f('temp'), f('anom')]); return { t, a }; };
    setZonas({}); setPuertos({});
    ZONAS.forEach(z => dos(k => promedio(k, fecha, z.c)).then(r => vivo && setZonas(s => ({ ...s, [z.id]:r })), () => vivo && setZonas(s => ({ ...s, [z.id]:null }))));
    PUERTOS.forEach(([n, a, o]) => dos(k => valorEn(k, fecha, a, o, 6, 8)).then(r => vivo && setPuertos(s => ({ ...s, [n]:r })), () => vivo && setPuertos(s => ({ ...s, [n]:null }))));
    return () => { vivo = false; };
  }, [fecha]);

  // ── Reproducir: pasa a la fecha siguiente cuando la actual ya se ve completa ──
  useEffect(() => {
    if (!andando || !vista || vista.fecha !== fecha || vista.modo !== modo) return;
    const i = lista.findIndex(x => x.fecha === fecha);
    if (i === lista.length - 1) { setAndando(false); return; }
    const id = setTimeout(() => setFecha(lista[i + 1].fecha), 1600);
    return () => clearTimeout(id);
  }, [andando, vista, fecha, modo, lista]);
  const reproducir = () => { if (andando) { setAndando(false); return; } setFecha(lista[0].fecha); setAndando(true); };

  const celda = r => r === undefined ? '…' : !r || !r.t ? 'sin dato' : null;
  const dif = a => a === null ? '' : typeof a === 'number' ? textoValor('anom', a, true) : textoValor('anom', Math.max(-2.99, Math.min(2.99, a.v)), true) + (a.corte ? ' o más' : '');
  const tono = a => { const v = a === null ? 0 : typeof a === 'number' ? a : a.v; return v >= 0.5 ? '#fca5a5' : v <= -0.5 ? '#93c5fd' : '#e2e8f0'; };
  const titulo = { fontSize:13, fontWeight:700, color:'#fbbf24', letterSpacing:1, margin:'0 0 4px' };
  const cambiando = fecha && !error && (!vista || vista.fecha !== fecha || vista.modo !== modo);

  return (
    <div data-modulo="temperatura" style={{ padding:'10px 20px 12px', height:'100%', boxSizing:'border-box', overflow:'auto', display:'flex', flexDirection:'column', gap:10 }}>
      <style>{`.cnat-temp-cuerpo{display:flex;gap:14px;flex:1 1 auto;min-height:440px}@media(max-width:900px){.cnat-temp-cuerpo{flex-direction:column}.cnat-temp-cuerpo>*{flex:none!important;width:100%}}[data-mapa=temperatura] canvas.leaflet-tile{width:256.6px!important;height:256.6px!important}[data-mapa=temperatura] .leaflet-bar a{background:#0d1a2e;color:#fbbf24;border-color:#1e3a5f}.cnat-temp-pop .leaflet-popup-content-wrapper,.cnat-temp-pop .leaflet-popup-tip{background:#0d1a2e;color:#e2e8f0;border:1px solid #1e3a5f}.cnat-temp-pop .leaflet-popup-content{font:14px/1.5 ${MONO};margin:10px 14px}`}</style>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'8px 18px', alignItems:'center' }}>
        <div style={{ marginRight:'auto' }}>
          <div style={{ fontFamily:"'Orbitron'", fontSize:18, fontWeight:700, color:'#38bdf8', letterSpacing:2 }}>TEMPERATURA DEL MAR</div>
          <div data-fecha style={{ fontSize:15, fontWeight:700, color:'#fbbf24', marginTop:3 }}>{fecha ? `Medida del ${largo(fecha)}` : error ? '' : 'Buscando la última medida…'}{cambiando && <span style={{ color:'#cbd5e1', fontWeight:400 }}> · cargando…</span>}</div>
        </div>
        <div role="group" aria-label="Qué se muestra" style={{ display:'flex', gap:6 }}>
          {MODOS.map(([k, t]) => <button key={k} onClick={() => setModo(k)} aria-pressed={modo === k} style={boton(modo === k)}>{t}</button>)}
        </div>
        <div role="group" aria-label="Fecha" style={{ display:'flex', gap:6 }}>
          {lista.map(x => <button key={x.fecha} title={CUANDO[x.n]} aria-label={`${CUANDO[x.n]}, ${largo(x.fecha)}`} onClick={() => { setAndando(false); setFecha(x.fecha); }} aria-pressed={fecha === x.fecha} style={{ ...boton(fecha === x.fecha), padding:'4px 12px', lineHeight:1.25 }}>{x.n ? CUANDO[x.n] : 'Última'}<br/><span style={{ fontWeight:400, fontSize:12 }}>{corto(x.fecha)}</span></button>)}
          {lista.length > 1 && <button onClick={reproducir} style={boton(andando)}>{andando ? '⏸ Pausar' : '▶ Reproducir'}</button>}
        </div>
      </div>

      {error && <div role="alert" style={{ display:'flex', gap:14, alignItems:'center', padding:'8px 14px', border:'2px solid #ef4444', borderRadius:8, color:'#fca5a5', fontSize:14 }}>
        <span style={{ flex:1 }}>{error} El mapa no muestra datos hasta que responda.</span>
        <button onClick={() => { if (!lista.length) cargarFechas(); else { const f = fecha; setError(''); setFecha(null); setTimeout(() => setFecha(f), 50); } }} style={boton(false)}>Reintentar</button></div>}

      <div className="cnat-temp-cuerpo">
        <div ref={ref} data-mapa="temperatura" style={{ flex:'1 1 0', minWidth:0, minHeight:440, background:'#0a1628', borderRadius:8, position:'relative', zIndex:0 }}/>
        <div style={{ flex:'0 0 292px', boxSizing:'border-box', overflowY:'auto', scrollbarWidth:'thin', paddingRight:6, fontSize:13, color:'#e2e8f0', display:'flex', flexDirection:'column', gap:11 }}>
          <div data-leyenda={modo}>
            <p style={titulo}>{modo === 'anom' ? '°C FRENTE A LO NORMAL' : 'TEMPERATURA EN °C'}</p>
            <div style={{ display:'flex', height:22, border:'1px solid #475569' }}>{FRANJAS[modo].map(([d, c]) => <span key={d} style={{ flex:1, background:c }}/>)}</div>
            <div style={{ position:'relative', height:20, fontWeight:700 }}>{MARCAS[modo].map(([t, x]) => <span key={t} style={{ position:'absolute', left:`${x}%`, transform:'translateX(-50%)' }}>{t}</span>)}</div>
            <div style={{ display:'flex', justifyContent:'space-between', color:'#cbd5e1' }}><span>más frío</span>{modo === 'anom' && <span>normal</span>}<span>más caliente</span></div>
          </div>
          <div>
            <p style={titulo}>ZONAS QUE VIGILA EL NIÑO</p>
            {ZONAS.map(z => { const r = zonas[z.id], x = celda(r); return (
              <div key={z.id} data-zona={z.id} style={{ marginBottom:6, lineHeight:1.4 }}><b>{z.n}</b> <span style={{ color:'#cbd5e1' }}>{z.d}</span><br/>
                {x || <span style={{ fontSize:15, fontWeight:700 }}>{textoValor('temp', r.t.v)} °C <span style={{ color:tono(r.a) }}>({dif(r.a)})</span></span>}</div>); })}
          </div>
          <div>
            <p style={titulo}>MAR FRENTE A LOS PUERTOS</p>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}><tbody>
              {PUERTOS.map(([n]) => { const r = puertos[n], x = celda(r); return (
                <tr key={n} data-puerto={n}><td style={{ padding:'1px 0' }}>{n}</td>{x ? <td colSpan={2} style={{ textAlign:'right', color:'#94a3b8' }}>{x}</td> : <>
                  <td style={{ textAlign:'right', fontWeight:700 }}>{textoValor('temp', r.t)} °C</td><td style={{ textAlign:'right', color:tono(r.a), fontWeight:700, whiteSpace:'nowrap' }}>{dif(r.a)}</td></>}</tr>); })}
            </tbody></table>
          </div>
          <div style={{ fontSize:12, color:'#cbd5e1', lineHeight:1.5 }}>
            Normal: promedio de 2003 a 2014 para el mismo día. Toca el mar para ver su temperatura.<br/>
            Los valores de las zonas son promedios de esta imagen, no el índice oficial de El Niño.<br/>
            Si hay o no un evento El Niño lo declara el ENFEN, la comisión oficial del Perú: <a href={ENFEN} target="_blank" rel="noopener noreferrer" style={{ color:'#38bdf8' }}>ver sus comunicados</a>.
          </div>
        </div>
      </div>
    </div>
  );
}
