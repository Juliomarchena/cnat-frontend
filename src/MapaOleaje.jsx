import React, { useEffect, useRef } from 'react';

/**
 * MapaOleaje.jsx — v1.1
 * Mapa del Perú para OLEAJE (Leaflet, mismo fondo que MAPA y MAREOGRAFO): la costa pintada con la intensidad
 * que anuncia la DHN en el momento elegido y los puertos con la ola que prevé la NOAA. MICROHELP © 2026
 */

const COSTA = {   // [lat, lon] de norte a sur, por zona de la DHN
  norte:  [[-3.40,-80.30],[-3.68,-80.68],[-4.05,-80.98],[-4.27,-81.25],[-4.67,-81.33],[-5.08,-81.15],[-5.40,-80.95],[-5.80,-81.15],[-6.15,-81.15],[-6.05,-80.90],[-6.40,-80.55],[-6.83,-79.98],[-7.40,-79.58],[-7.93,-79.32],[-8.23,-78.99]],
  centro: [[-8.23,-78.99],[-8.75,-78.72],[-9.10,-78.62],[-9.65,-78.33],[-10.07,-78.18],[-10.68,-77.83],[-11.12,-77.63],[-11.60,-77.28],[-12.05,-77.16],[-12.50,-76.80],[-13.03,-76.50],[-13.50,-76.20],[-13.75,-76.24],[-13.90,-76.40],[-14.25,-76.18],[-14.65,-75.98],[-15.10,-75.42],[-15.37,-75.18]],
  sur:    [[-15.37,-75.18],[-15.86,-74.25],[-16.23,-73.70],[-16.50,-73.05],[-16.72,-72.45],[-17.00,-72.11],[-17.25,-71.52],[-17.64,-71.36],[-18.00,-70.90],[-18.35,-70.38]],
};
const ROTULO = { norte:[-7.0,-82.6], centro:[-12.0,-80.3], sur:[-17.6,-75.0] };
const PERU = [[-18.6,-83.2],[-2.8,-69.6]];

export default function MapaOleaje({ estado, niveles, puertos = [], olas = {}, alto = 470 }) {
  const ref = useRef(null), map = useRef(null), capa = useRef(null);

  useEffect(() => {
    if (!ref.current || map.current) return;
    if (!document.getElementById('leaflet-css') && !document.getElementById('leaflet-css-main')) {
      const l = document.createElement('link'); l.id = 'leaflet-css'; l.rel = 'stylesheet';
      l.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(l);
    }
    const L = require('leaflet');
    // Sin zoom con la rueda: así la página se desplaza normalmente al pasar sobre el mapa
    const m = L.map(ref.current, { zoomControl:true, attributionControl:false, scrollWheelZoom:false, zoomSnap:0.25, minZoom:4, maxZoom:10 }).fitBounds(PERU);
    L.tileLayer(`https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${process.env.REACT_APP_CARTO_KEY}`, { subdomains:'abcd', maxZoom:19 }).addTo(m);
    L.control.attribution({ position:'bottomright', prefix:false }).addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>').addTo(m);
    botonPeru(L, m);
    capa.current = L.layerGroup().addTo(m); map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (!map.current) return;
    const L = require('leaflet'), g = capa.current; g.clearLayers();
    Object.keys(COSTA).forEach(k => {
      const c = estado[k], n = c ? niveles[c.v] : null;
      if (c?.v) L.polyline(COSTA[k], { color:n.c, weight:20, opacity:0.25, lineCap:'butt', interactive:false }).addTo(g);
      L.polyline(COSTA[k], { color:n ? (c.v ? n.c : '#5b7ba3') : '#94a3b8', weight:8, opacity:1, lineCap:'butt', dashArray:n ? null : '4 8' })
        .bindTooltip(`<b>Litoral ${k}</b><br/>${n ? n.n + (c.x ? ' por momentos' : '') : 'Lee el detalle del aviso'}`, { className:'cnat-map-tooltip', sticky:true }).addTo(g);
      L.marker(ROTULO[k], { interactive:false, icon:L.divIcon({ className:'', iconSize:[120,44], iconAnchor:[60,22],
        html:`<div style="text-align:center;font-family:'JetBrains Mono',monospace;color:#e2e8f0;text-shadow:0 0 4px #000,0 0 4px #000"><b style="font-size:14px">${k.toUpperCase()}</b><div style="font-size:12px">${n ? (c.v ? n.n : 'Sin anomalía') : 'Ver detalle'}${c?.x ? '<br/>por momentos' : ''}</div></div>` }) }).addTo(g);
    });
    puertos.filter(p => olas[p.code]).forEach(p => {
      const o = olas[p.code].maximo;
      L.circleMarker([p.lat, p.lon], { radius:5, color:'#04121f', weight:2, fillColor:'#ffffff', fillOpacity:1 })
        .bindTooltip(p.nombre, { permanent:true, direction:'right', offset:[8,0], className:'cnat-puerto-ola' })
        .bindPopup(`<b>${p.nombre}</b><br/>Ola ahora: ${olas[p.code].ahora.height_m.toFixed(1)} m<br/>Ola en el momento más fuerte: ${o.height_m.toFixed(1)} m cada ${Math.round(o.peak_period_s)} s<br/>${new Date(o.valid_time).toLocaleString('es-PE', { timeZone:'America/Lima', weekday:'long', day:'numeric', hour:'2-digit', minute:'2-digit' })}`)
        .addTo(g);
    });
  }, [estado, niveles, puertos, olas]);

  return (<>
    <style>{`.cnat-puerto-ola{background:transparent!important;border:0!important;box-shadow:none!important;color:#e2e8f0!important;font:11px 'JetBrains Mono',monospace;padding:0!important;text-shadow:0 0 3px #000,0 0 3px #000}[data-mapa=oleaje] .leaflet-bar a{background:#0d1a2e;color:#fbbf24;border-color:#1e3a5f}.cnat-puerto-ola:before{display:none!important}.cnat-map-tooltip{background:#0d1a2e!important;border:1px solid #1e3a5f!important;color:#e2e8f0!important}`}</style>
    <div ref={ref} data-mapa="oleaje" style={{ width:'100%', height:alto, background:'#262f36', borderRadius:8, position:'relative', zIndex:0 }}/>
  </>);
}

/** Botoncito «Centrar» abajo a la izquierda: centra el mapa en el Perú. Lo usan MAPA y OLEAJE. */
export function botonPeru(L, m) {
  const C = L.Control.extend({ options:{ position:'bottomleft' }, onAdd() {
    const b = L.DomUtil.create('button', 'cnat-boton-peru');
    b.type = 'button'; b.textContent = 'Centrar'; b.title = 'Centrar el mapa en el Perú';
    b.setAttribute('aria-label', b.title);
    // Discreto: colores de los botones de zoom, sin bandera.
    b.style.cssText = "padding:5px 10px;background:#0d1a2e;color:#fbbf24;border:1px solid #1e3a5f;border-radius:4px;font:600 11px 'JetBrains Mono',monospace;cursor:pointer";
    L.DomEvent.disableClickPropagation(b); L.DomEvent.on(b, 'click', () => m.flyToBounds(PERU, { duration:0.8 }));
    return b; } });
  new C().addTo(m);
}
