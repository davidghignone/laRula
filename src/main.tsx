import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';  // ← Agregar esta línea para que Tailwind funcione

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);