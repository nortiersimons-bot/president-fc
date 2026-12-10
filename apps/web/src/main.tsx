import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { AppV2 } from './v2/AppV2.tsx';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './styles.css';
import './p5/p5.css';
import './scene/scene.css';
import { initTheme } from './theme.ts';
import { initA11y } from './a11y.ts';
import { registerSW } from 'virtual:pwa-register';

// Mise à jour automatique : dès qu'une nouvelle version est publiée, elle est installée
// et la page se recharge (la partie est déjà enregistrée après chaque action).
registerSW({ immediate: true });
initTheme();
initA11y();

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable');
// Nouvelle interface par défaut ; l'ancienne version reste accessible avec ?classique.
const q = new URLSearchParams(location.search);
const classique = q.has('classique') || q.has('ui');
createRoot(root).render(<StrictMode>{classique ? <App /> : <AppV2 />}</StrictMode>);
