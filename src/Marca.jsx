import React from 'react';

/** Marca.jsx — v1.0 · Nombre «OceanWatch» en cursiva y dos colores, y logotipo oficial de MICROHELP (sin fondo). */
export const NombreOceanWatch = ({ size = 28 }) => (
  <span style={{ fontFamily:"'Pacifico', cursive", fontSize:size, fontWeight:400, lineHeight:1.45, whiteSpace:'nowrap' }}>
    <span style={{ color:'#38bdf8' }}>Ocean</span><span style={{ color:'#f59e0b' }}>Watch</span>
  </span>
);
export const LogoMicrohelp = ({ height = 46, style }) => <img src="/logo-microhelp.png" alt="MICROHELP — Cognitive IA Services" style={{ height, display:'block', ...style }}/>;
