import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

// Console embarquée pour déboguer sur l'iPhone, absente de la version de production.
if (import.meta.env.VITE_CHANNEL !== 'production') {
  void import('eruda').then(({ default: eruda }) => eruda.init());
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
