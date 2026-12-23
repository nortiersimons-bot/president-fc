/**
 * La panne d'éclairage en plein match. Un éclairage entretenu l'évite presque toujours. Le président va au tableau
 * électrique, attend l'électricien, ou l'on remet le match : au bout de quarante-cinq minutes, l'arbitre renvoie tout le monde.
 */
import { Rng } from '../rng.ts';
import { effetGeste } from './gestes.ts';
import { enPro, selonClub } from './grandclub.ts';
import { effetHoraire } from './horaire.ts';
import { assurerBuvette, depenseParVisiteur } from './buvette.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerStade } from './stade.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
/** L'arbitre n'attend pas plus longtemps. */
export const ATTENTE_MAX = 45;
type MatchPrevu = Pick<MatchJoue, 'date' | 'homeId' | 'awayId'> & { seriesId?: string };

/** Le coup d'envoi se donne-t-il sous les projecteurs ? */
export const matchDuSoir = (p: Partie, m: MatchPrevu): boolean => m.homeId === p.clubId && effetHoraire(p, m.date, m.awayId)?.quand === 'samedi';
export function risquePanne(p: Partie, m: MatchPrevu): number {
  if (m.homeId !== p.clubId || (m.seriesId && m.seriesId !== p.seriesId)) return 0;
  const i = assurerStade(p).installations.eclairage, mois = Number(m.date.slice(5, 7)), soir = matchDuSoir(p, m), sombre = mois >= 11 || mois <= 1;
  if (!soir && (!sombre || i.niveau < 1)) return 0;
  const usure = i.etat >= 70 ? 0.004 : i.etat >= 50 ? 0.025 : i.etat >= 30 ? 0.08 : 0.18;
  return usure * (soir ? 2 : 1) * (niveau(p) <= 2 ? 0.4 : 1);
}
/** La minute où tout s'éteint, ou null. Toujours la même réponse avant et après le match. */
export function pannePrevue(p: Partie, m: MatchPrevu): number | null {
  if (p.panneReglee === m.date) return null;
  const rng = Rng.fromSeed(`panne:${p.seed}:${p.clubId}:${m.date}`);
  if (!rng.chance(risquePanne(p, m))) return null;
  return matchDuSoir(p, m) ? rng.int(14, 81) : rng.int(56, 84);
}

export type IdCircuit = 'mat0' | 'mat1' | 'mat2' | 'mat3' | 'cuisine' | 'eau' | 'frigos' | 'sono';
export interface Circuit { id: IdCircuit; nom: string; amperes: number; on: boolean; /** Fusible grillé. */ grille?: boolean; /** On l'a vu faire des étincelles. */ vu?: boolean }
export interface Tableau { limite: number; circuits: Circuit[]; /** Minutes perdues. */ temps: number; saute: boolean; mot: string }
export const MATS: IdCircuit[] = ['mat0', 'mat1', 'mat2', 'mat3'];

export function ouvrirTableau(p: Partie, m: MatchPrevu): Tableau {
  const rng = Rng.fromSeed(`tableau:${p.seed}:${m.date}`), pro = enPro(p), malade = assurerStade(p).installations.eclairage.etat < 55 || rng.chance(0.35) ? rng.int(0, 3) : -1;
  return {
    limite: 60, temps: 4, saute: true, mot: 'Tout a sauté. Baissez ce qui ne sert pas, puis relevez le disjoncteur général.',
    circuits: [
      ...MATS.map((id, i): Circuit => ({ id, nom: `Mât ${i + 1}`, amperes: 11, on: true, ...(i === malade ? { grille: true } : {}) })),
      { id: 'cuisine', nom: pro ? 'Cuisines' : assurerBuvette(p).friteuse ? 'Friteuse' : 'Percolateurs', amperes: 13, on: true },
      { id: 'eau', nom: 'Eau chaude', amperes: 14, on: true }, { id: 'frigos', nom: 'Frigos', amperes: 6, on: true }, { id: 'sono', nom: 'Sono', amperes: 3, on: true },
    ],
  };
}
export const charge = (t: Tableau): number => t.circuits.reduce((a, c) => a + (c.on ? c.amperes : 0), 0);
export const lumieres = (t: Tableau): number => (t.saute ? 0 : t.circuits.filter((c) => MATS.includes(c.id) && c.on && !c.grille).length);
/** Les quatre mâts éclairent : l'arbitre peut siffler. */
export const tableauRepare = (t: Tableau): boolean => lumieres(t) === 4;
/** Le courant saute quand on tire trop, ou quand un fusible grillé est sous tension. */
function verifier(t: Tableau, minutes: number): void {
  if (t.saute) return;
  const g = t.circuits.find((c) => c.on && c.grille), n = charge(t);
  if (!g && n <= t.limite) { t.mot = tableauRepare(t) ? 'Les quatre mâts sont allumés !' : `${lumieres(t)} mât${lumieres(t) > 1 ? 's' : ''} sur quatre.`; return; }
  t.saute = true; t.temps += minutes;
  if (g) { g.vu = true; t.mot = `Une étincelle : le fusible du ${g.nom.toLowerCase()} est grillé.`; } else t.mot = 'Trop de choses à la fois : tout ressaute.';
}
export function basculer(t: Tableau, id: IdCircuit): void { const c = t.circuits.find((x) => x.id === id); if (!c) return; c.on = !c.on; t.temps += 0.5; verifier(t, 5); if (t.saute && !c.vu) t.mot = c.on ? `${c.nom} : levé.` : `${c.nom} : coupé.`; }
export function rearmer(t: Tableau): void { if (!t.saute) return; t.saute = false; t.temps += 2; verifier(t, 5); }
export function changerFusible(t: Tableau, id: IdCircuit): void { const c = t.circuits.find((x) => x.id === id); if (!c?.grille || !c.vu) return; delete c.grille; delete c.vu; t.temps += 6; t.mot = `Fusible du ${c.nom.toLowerCase()} remplacé.`; }

export type IssuePanne = { type: 'tableau'; temps: number; coupes: IdCircuit[] } | { type: 'electricien'; temps: number } | { type: 'seul' };
export const coutElectricien = (p: Partie): number => Math.round((160 * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45))) / 10) * 10;
/** L'électricien de garde : le temps qu'il met à tout remettre en route (plus de 45 : il arrive trop tard). */
export const dureeElectricien = (p: Partie, m: MatchPrevu): number => { const r = Rng.fromSeed(`electricien:${p.seed}:${m.date}`); return r.chance(0.7) ? r.int(16, 41) : 55; };

/** Le match a repris : ce que la panne laisse derrière elle. */
export function reglerPanne(p: Partie, m: MatchJoue, x: IssuePanne): string {
  if (p.panneReglee === m.date) return '';
  p.panneReglee = m.date;
  const s = assurerSupporters(p), aff = assurerVie(p).derniereAffluence, i = assurerStade(p).installations.eclairage, out: string[] = [];
  if (x.type === 'electricien') { mouvement(p, 'frais fixes', -coutElectricien(p)); i.etat = clamp(i.etat + 8); out.push(`L’électricien a rendu la lumière en ${x.temps} minutes : ${coutElectricien(p)} €.`); }
  if (x.type === 'seul') out.push(`Panne d’éclairage pendant le match : ${selonClub(p, 'un bénévole', 'l’équipe technique')} a remis le courant.`);
  if (x.type === 'tableau') {
    s.humeur = clamp(s.humeur + effetGeste(p, 'tableau', 3));
    out.push(`Le président a rendu la lumière lui-même en ${Math.round(x.temps)} minutes : la tribune a applaudi.`);
    const perte = aff * depenseParVisiteur(p) * ((x.coupes.includes('cuisine') ? 0.12 : 0) + (x.coupes.includes('frigos') ? 0.06 : 0));
    if (perte >= 1) { mouvement(p, 'buvette', -Math.round(perte)); out.push(`Bar au ralenti : ${Math.round(perte)} € de ventes en moins.`); }
    if (x.coupes.includes('eau')) { for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale - 1); } out.push('Les joueurs ont pris leur douche froide.'); }
  }
  if (x.type !== 'seul' && x.temps > 28) { s.humeur = clamp(s.humeur - 1); out.push('Une partie du public n’a pas attendu.'); }
  const texte = out.join(' ');
  p.nouvelles.push({ date: m.date, type: 'club', texte });
  return texte;
}
