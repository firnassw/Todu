import '@fontsource-variable/inter/opsz.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './gaya/tema.css';
import './gaya/app.css';
import './gaya/kuliah.css';
import './gaya/tugas.css';
import './gaya/projek.css';
import './gaya/pengaturan.css';
import './gaya/gerak.css';

if (navigator.userAgent.includes('Windows')) document.documentElement.classList.add('windows');

createRoot(document.getElementById('akar')!).render(<StrictMode><App /></StrictMode>);
