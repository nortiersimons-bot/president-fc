/** La voix de la webradio : celle du téléphone, si elle parle français. Sans elle, on lit les commentaires. */
import type { StyleRadio } from '@president-fc/engine';
import { sonActif } from './son.ts';

const ALLURE: Record<StyleRadio, [number, number]> = { enflamme: [1.22, 1.2], pose: [1, .92], taquin: [1.08, 1.08] };
const moteur = (): SpeechSynthesis | null => { try { return typeof speechSynthesis === 'undefined' ? null : speechSynthesis; } catch { return null; } };
export function dire(texte: string, style: StyleRadio, urgent = false): void {
  const s = moteur(); if (!s || !sonActif()) return;
  try {
    if (urgent) s.cancel(); else if (s.speaking || s.pending) return;
    const u = new SpeechSynthesisUtterance(texte.replace(/(\d+)-(\d+)/g, '$1 à $2')), voix = s.getVoices().filter((v) => v.lang.toLowerCase().startsWith('fr'));
    const v = voix.find((x) => /be/i.test(x.lang)) ?? voix[0]; if (v) u.voice = v;
    u.lang = v?.lang ?? 'fr-FR'; [u.rate, u.pitch] = ALLURE[style]; s.speak(u);
  } catch { /* pas de voix sur cet appareil */ }
}
export function taire(): void { try { moteur()?.cancel(); } catch { /* sans gravité */ } }
