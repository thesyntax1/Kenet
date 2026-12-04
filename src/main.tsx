import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/fraunces/full.css';
import App from './App';
import './styles/global.css';
import './styles/story.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

const splash = document.getElementById('splash');
if (splash) {
  splash.classList.add('splash--out');
  setTimeout(() => splash.remove(), 400);
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* çevrimdışı destek isteğe bağlı */
    });
  });
}
