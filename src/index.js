// SOLO PRUEBA: muestra unicamente la pestaña de temperatura (datos publicos de la NASA). No va a main.
import React from 'react';
import ReactDOM from 'react-dom/client';
import ModuloTemperatura from './ModuloTemperatura';
ReactDOM.createRoot(document.getElementById('root')).render(<div style={{height:'100vh',background:'#050b18',color:'#e2e8f0'}}><ModuloTemperatura /></div>);
