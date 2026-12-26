// useAnchoVentana v1.0 — ancho de la ventana en píxeles, actualizado al cambiar su tamaño.
// Base del diseño adaptable (responsive) de OceanWatch: cada pantalla decide su
// distribución según este ancho, en lugar de usar anchos fijos pensados para un
// monitor grande.
import { useState, useEffect } from 'react';

export const ANCHO_GRANDE  = 1900; // monitor grande: diseño original, sin cambios
export const ANCHO_MEDIANO = 1100; // laptop: columnas proporcionales
                                   // por debajo: tablet o celular, todo en una columna

export function tipoPantalla(ancho) {
  if (ancho >= ANCHO_GRANDE)  return 'grande';
  if (ancho >= ANCHO_MEDIANO) return 'mediana';
  return 'compacta';
}

export default function useAnchoVentana() {
  const [ancho, setAncho] = useState(
    typeof window !== 'undefined' ? window.innerWidth : ANCHO_GRANDE
  );
  useEffect(() => {
    const alCambiar = () => setAncho(window.innerWidth);
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, []);
  return ancho;
}
