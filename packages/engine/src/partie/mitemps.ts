/**
 * La mi-temps à la buvette : un quart d'heure pour servir tout le monde. On paie à la caisse, puis on attend son verre ou
 * son cornet. Le président donne un coup de main et envoie chacun là où la file s'allonge. Ne pas y aller ne coûte rien :
 * les ventes du match tiennent déjà compte du monde derrière le bar. Bien tourner rattrape une partie de ce qui se perd.
 */
import { matchHuisClos } from './huisclos.ts';
import { Rng } from '../rng.ts';
import { detail, modeJourMatch, presenceBar } from './benevoles.ts';
import { assurerBuvette, depenseParVisiteur } from './buvette.ts';
import { effetGeste } from './gestes.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVie, mouvement } from './vie.ts';
import type { MatchJoue, Partie } from './types.ts';

export type PosteBar = 'caisse' | 'pompe' | 'frites' | 'cafe';
export interface ServeurBar { id: string; nom: string; court: string; genre: 'staff' | 'moi'; rythme: number; poste: PosteBar; /** Secondes avant d'être en place. */ trajet: number; /** Avancement du client servi, de 0 à 1. */ fait: number }
export interface ClientBar { id: number; arrive: number; veut: PosteBar; ou: PosteBar | null; attente: number; patience: number; etat: 'dehors' | 'file' | 'servi' | 'parti' }
export interface FileBar { t: number; duree: number; postes: PosteBar[]; serveurs: ServeurBar[]; clients: ClientBar[]; servis: number; partis: number; finie: boolean }
export interface MiTempsFaite { date: string; servis: number; partis: number }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
/** Un quart d'heure de pause, raconté en trois quarts de minute. */
export const DUREE_FILE = 45;
const TRAJET = 0.9, SERVICE: Record<PosteBar, number> = { caisse: 1.5, pompe: 2.3, frites: 2.9, cafe: 2 };
const PAS = 0.1;

/** À domicile, dans un club qui tient son bar lui-même, une fois par match. */
export function buvettePossible(p: Partie, m: MatchJoue): boolean {
  const mode = modeJourMatch(p);
  return m.homeId === p.clubId && !matchHuisClos(p, m) && (mode === 'bénévoles' || mode === 'mixte') && p.miTemps?.date !== m.date;
}

export function ouvrirFile(p: Partie, m: MatchJoue, renfort = false): FileBar {
  const rng = Rng.fromSeed(`mi-temps:${p.seed}:${p.clubId}:${m.date}`), postes: PosteBar[] = ['caisse', 'pompe', assurerBuvette(p).friteuse ? 'frites' : 'cafe'];
  const bar = assurerVie(p).benevoles.filter((b) => b.role === 'buvette' && b.motivation >= 25).slice(0, 3);
  const equipe: Omit<ServeurBar, 'poste' | 'trajet' | 'fait'>[] = bar.map((b) => ({ id: b.id, nom: b.nom, court: b.nom.split(' ')[0]!, genre: 'staff', rythme: 0.84 + 0.06 * detail(p, b).savoir }));
  if (modeJourMatch(p) === 'mixte' || !bar.length) equipe.push({ id: 'jobiste-bar', nom: 'Un jobiste', court: 'Jobiste', genre: 'staff', rythme: 0.9 });
  if (renfort) equipe.push({ id: 'renfort-bar', nom: 'Le renfort', court: 'Renfort', genre: 'staff', rythme: 0.95 });
  // Deux prénoms pareils derrière le bar : on ajoute l'initiale.
  for (const x of equipe) if (equipe.some((y) => y !== x && y.nom.split(' ')[0] === x.court)) x.court = `${x.court} ${x.nom.split(' ')[1]?.[0] ?? ''}.`;
  equipe.push({ id: 'moi', nom: p.president.nom, court: 'Vous', genre: 'moi', rythme: 0.95 });
  const n = clamp(Math.round(equipe.length * 10.5 * (0.96 + (1 - presenceBar(p)) * 0.5)), 16, 46), clients: ClientBar[] = [];
  for (let i = 0; i < n; i++) {
    // On sort tous en même temps ; les pressés veulent un verre, les frites viennent ensuite.
    const arrive = Math.pow(i / n, 1.25) * DUREE_FILE * 0.7 + rng.next() * 1.5, k = arrive / DUREE_FILE;
    clients.push({ id: i, arrive, veut: rng.chance(k < 0.25 ? 0.15 : 0.6) ? postes[2]! : 'pompe', ou: null, attente: 0, patience: 13 + rng.next() * 9, etat: 'dehors' });
  }
  // Au coup de sifflet, tout le monde est derrière la pompe et un seul tient la caisse : à vous de répartir.
  return { t: 0, duree: DUREE_FILE, postes, serveurs: equipe.map((x, i) => ({ ...x, poste: i === 1 ? postes[0]! : 'pompe' as const, trajet: 0, fait: 0 })), clients, servis: 0, partis: 0, finie: false };
}

/** La file d'un poste, dans l'ordre d'arrivée. */
export function fileDe(f: FileBar, poste: PosteBar): ClientBar[] {
  return f.clients.filter((c) => c.etat === 'file' && c.ou === poste).sort((a, b) => b.attente - a.attente || a.id - b.id);
}

export function deplacer(f: FileBar, id: string, poste: PosteBar): boolean {
  const s = f.serveurs.find((x) => x.id === id);
  if (!s || s.poste === poste || !f.postes.includes(poste) || f.finie) return false;
  s.poste = poste; s.trajet = TRAJET; s.fait = 0;
  return true;
}

/** Appeler quelqu'un à un poste sans dire qui : vient celui dont la file est la plus calme. */
export function appeler(f: FileBar, poste: PosteBar): string | null {
  const charge = (x: PosteBar) => fileDe(f, x).length / Math.max(1, f.serveurs.filter((s) => s.poste === x).length);
  const libre = f.serveurs.filter((s) => s.poste !== poste && s.trajet <= 0).sort((a, b) => charge(a.poste) - charge(b.poste) || a.fait - b.fait)[0];
  return libre && deplacer(f, libre.id, poste) ? libre.id : null;
}

function pas(f: FileBar): void {
  f.t += PAS;
  for (const c of f.clients) {
    if (c.etat === 'dehors' && f.t >= c.arrive) { c.etat = 'file'; c.ou = 'caisse'; c.attente = 0; }
    else if (c.etat === 'file') { c.attente += PAS; if (c.attente > c.patience) { c.etat = 'parti'; f.partis++; } }
  }
  for (const poste of f.postes) {
    const ici = f.serveurs.filter((s) => s.poste === poste), file = fileDe(f, poste);
    ici.forEach((s, i) => {
      if (s.trajet > 0) { s.trajet = Math.max(0, s.trajet - PAS); return; }
      const c = file[i];
      if (!c) { s.fait = 0; return; }
      s.fait += (PAS / SERVICE[poste]) * s.rythme;
      if (s.fait < 1) return;
      s.fait = 0;
      if (poste === 'caisse') { c.ou = c.veut; c.attente = 0; } else { c.etat = 'servi'; f.servis++; }
    });
  }
  if (f.t >= f.duree || f.clients.every((c) => c.etat === 'servi' || c.etat === 'parti')) {
    for (const c of f.clients) if (c.etat === 'file' || c.etat === 'dehors') { c.etat = 'parti'; f.partis++; }
    f.finie = true;
  }
}

/** Fait passer le temps ; le résultat ne dépend pas de la cadence de l'écran. */
export function avancerFile(f: FileBar, dt: number): void {
  const but = Math.min(f.duree, f.t + dt);
  while (!f.finie && f.t + PAS <= but + 1e-9) pas(f);
}

/** Au coup de sifflet final : ce que le coup de main a rapporté. Une seule fois par match. */
export function reglerMiTemps(p: Partie, m: MatchJoue, r: { servis: number; partis: number }, renfort = false): string | null {
  const total = r.servis + r.partis;
  if (!buvettePossible(p, m) || total <= 0) return null;
  const part = clamp(r.servis / total, 0, 1), aff = assurerVie(p).derniereAffluence, rupture = p.buvette?.derniere?.ruptures.length ? 0.5 : 1;
  // Seul compte ce qui dépasse une mi-temps ordinaire, où une personne sur deux renonce.
  const mieux = clamp((part - 0.5) / 0.4, 0, 1), ventes = Math.round(aff * depenseParVisiteur(p) * (0.05 + (1 - presenceBar(p)) * 0.3) * mieux * rupture * (renfort ? 0.5 : 1));
  p.miTemps = { date: m.date, servis: r.servis, partis: r.partis };
  if (ventes > 0) mouvement(p, 'buvette', ventes);
  const g = effetGeste(p, 'service-bar', 2);
  for (const b of assurerVie(p).benevoles) if (b.role === 'buvette') b.motivation = clamp(b.motivation + g);
  const s = assurerSupporters(p); if (part >= 0.85) s.humeur = clamp(s.humeur + effetGeste(p, 'file-courte', 1));
  return `Mi-temps : ${r.servis} commande${r.servis > 1 ? 's' : ''} servie${r.servis > 1 ? 's' : ''}${ventes > 0 ? `, ${ventes.toLocaleString('fr-BE')} € de ventes en plus` : ', comme d’habitude'}.`;
}
