import React, { useEffect, useRef, useState } from 'react';
import { CAJA, pintar } from './inundacionCallao';

/** MapaInundacion.jsx — v1.1. Mapa del Callao y alrededores con lo que se inundaría y el minuto de llegada a cada zona. */
const PUNTO = { 'La Punta':[-12.0735, -77.166, 'left', 12], 'Puerto del Callao':[-12.053, -77.15, 'left'], 'Boca del Rímac':[-12.022, -77.143, 'left', -14], 'Oquendo y Márquez':[-11.955, -77.137, 'left'],
  'Ventanilla':[-11.875, -77.152, 'left'], 'Santa Rosa':[-11.8, -77.178, 'right'], 'Costa Verde':[-12.122, -77.045, 'right'], 'Chorrillos y Villa':[-12.21, -77.0, 'left'], 'Conchán':[-12.262, -76.92, 'left'] };
const TODO = [[-12.29, -77.24], [-11.77, -76.88]];
export default function MapaInundacion({ clave, altura, max, zonas }) {
  const ref = useRef(null), mapa = useRef(null), capa = useRef(null), rot = useRef(null), [falla, setFalla] = useState(false), [cual, setCual] = useState(null);
  const ir = n => { setCual(n); if (n) mapa.current.flyTo([PUNTO[n][0], PUNTO[n][1]], 14, { duration:0.8 }); else mapa.current.flyToBounds(TODO, { duration:0.8 }); };
  useEffect(() => {
    if (!document.getElementById('leaflet-css-main')) { const l = document.createElement('link'); l.id = 'leaflet-css-main'; l.rel = 'stylesheet'; l.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(l); }
    const L = require('leaflet');
    const m = L.map(ref.current, { zoomControl:true, attributionControl:false, scrollWheelZoom:false, zoomSnap:0.25, minZoom:9, maxZoom:16 }).fitBounds(TODO);
    L.tileLayer(`https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${process.env.REACT_APP_CARTO_KEY}`, { subdomains:'abcd', maxZoom:19 }).addTo(m);
    L.control.attribution({ position:'bottomright', prefix:false }).addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a> · Relieve: DeltaDTM, Copernicus').addTo(m);
    m.on('zoomend', () => capa.current && capa.current.setOpacity(m.getZoom() >= 12 ? 0.55 : 1));      // de cerca se ven las calles debajo
    rot.current = L.layerGroup().addTo(m); mapa.current = m;
    const o = new ResizeObserver(() => m.invalidateSize()); o.observe(ref.current);
    return () => { o.disconnect(); m.remove(); mapa.current = null; capa.current = null; };
  }, []);
  useEffect(() => {
    let vivo = true; const L = require('leaflet');
    pintar(clave, altura, max).then(u => { if (!vivo || !mapa.current) return; setFalla(false); if (capa.current) capa.current.setUrl(u); else capa.current = L.imageOverlay(u, CAJA, { opacity:1, className:'inundacion' }).addTo(mapa.current); }).catch(() => vivo && setFalla(true));
    return () => { vivo = false; };
  }, [clave, altura, max]);
  useEffect(() => {
    const L = require('leaflet'); rot.current.clearLayers();
    zonas.forEach(z => { const p = PUNTO[z.nombre], si = z.entra, chico = ref.current.clientWidth < 520, lado = chico ? (p[1] > -77.05 ? 'left' : 'right') : p[2];
      L.circleMarker([p[0], p[1]], { radius:si ? 5 : 3, color:'#04121f', weight:2, fillColor:si ? '#fff' : '#94a3b8', fillOpacity:1 }).bindTooltip(`<b>${z.nombre}</b><br>${si ? `desde los ${z.min} min` : z.podria ? `podría entrar, ${z.min} min` : 'evacuar la orilla'}`, { permanent:true, direction:lado, offset:[lado === 'left' ? -6 : 6, p[3] || 0], className:si ? 'zona-si' : 'zona-no' }).addTo(rot.current); });
  }, [zonas]);
  return (<div style={{ position:'relative' }}>
    <div data-zonas style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:8 }}>{[null, ...Object.keys(PUNTO)].map(n => <button key={n || 'todo'} type="button" aria-pressed={cual === n} onClick={() => ir(n)} style={{ fontFamily:'inherit', fontSize:13, padding:'5px 9px', borderRadius:6, cursor:'pointer', border:`1px solid ${cual === n ? '#38bdf8' : '#475569'}`, background:cual === n ? '#38bdf8' : '#0d1a2e', color:cual === n ? '#04121f' : '#e2e8f0' }}>{n || 'Ver todo'}</button>)}</div>
    <style>{`.leaflet-tooltip{position:absolute;white-space:nowrap}.inundacion{image-rendering:pixelated}.zona-si,.zona-no{background:#04121fdd!important;border:1px solid #38bdf8!important;color:#fff!important;font-family:'JetBrains Mono',monospace;font-size:12px;line-height:1.3;padding:2px 7px!important;box-shadow:none!important}.zona-no{border-color:#475569!important;color:#cbd5e1!important;font-size:11px}.zona-si::before,.zona-no::before{display:none}.leaflet-control-zoom a{background:#0d1a2e!important;color:#fbbf24!important;border-color:#1e3a5f!important}.leaflet-control-attribution{background:#0d1a2ecc!important;color:#94a3b8!important;font-size:9px!important}`}</style>
    <div ref={ref} data-mapa-callao style={{ height:560, borderRadius:6, border:'1px solid #475569', background:'#050b18', zIndex:0 }}/>
    {falla && <div style={{ position:'absolute', inset:'auto 10px 10px', background:'#7f1d1d', padding:8, fontSize:13 }}>No se pudo dibujar la inundación. Recarga la página.</div>}
  </div>);
}
