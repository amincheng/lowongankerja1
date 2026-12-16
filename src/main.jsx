import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App.jsx';
import './app/style.css';

createRoot(document.getElementById('root')).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/service-worker.js').catch(error => {
    console.warn('Pendaftaran aplikasi Lowongan1 gagal.', error);
  });
}
