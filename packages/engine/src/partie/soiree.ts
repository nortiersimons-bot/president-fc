/**
 * La soirée de fin de saison, juste avant le bilan : les supporters élisent le joueur de l'année parmi trois
 * nommés, le président fait son discours et met un bénévole à l'honneur. Les choix de la soirée donnent le ton de
 * la saison suivante (moral du noyau, humeur des supporters, motivation des bénévoles).
 */
import { Rng } from '../rng.ts';
import type { Partie } from './types.ts';
import { assurerVie } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { souvenir } from './village.ts';

export type Discours = 'humble' | 'ambitieux' | 'merci';
export const DISCOURS: Record<Discours, { titre: string; texte: string }> = {
  humble: { titre: 'Humble', texte: '« On a fait ce qu’on a pu, on fera mieux. » Rassure le comité, n’enflamme personne.' },
  ambitieux: { titre: 'Ambitieux', texte: '« L’an prochain, on vise plus haut. » Les supporters adorent… et s’en souviendront.' },
  merci: { titre: 'Merci à tous', texte: '« Ce club, c’est vous. » Les bénévoles et les joueurs se sentent reconnus.' },
};

export interface Nomme { id: string; nom: string; raison: string; voix: number }
export interface Soiree { annee: number; nommes: Nomme[]; elu: string | null; benevoles: { id: string; nom: string }[]; faite: boolean; resume?: string; /** Le président a refermé l'écran de la soirée. */ vue?: boolean }

/** Préparée en fin de saison, avec les chiffres de la saison qui s'achève. */
export function preparerSoiree(p: Partie): void {
  const cote = (m: Partie['matchs'][number]) => (m.homeId === p.clubId ? 'home' : 'away');
  const st: Record<string, { matchs: number; buts: number; note: number }> = {};
  for (const m of p.matchs) {
    for (const l of m.result.players) if (l.side === cote(m) && l.minutes > 0) { const s = (st[l.playerId] ??= { matchs: 0, buts: 0, note: 0 }); s.matchs++; s.note += l.rating; }
    for (const e of m.result.events) if (e.type === 'goal' && e.side === cote(m) && st[e.playerId]) st[e.playerId]!.buts++;
  }
  const noyau = new Set(p.squads[p.clubId] ?? []);
  const cands = Object.entries(st).filter(([id, s]) => noyau.has(id) && s.matchs >= 8).map(([id, s]) => ({ id, ...s, moy: s.note / s.matchs }));
  if (cands.length < 3) { p.soiree = { annee: p.pyramid.year, nommes: [], elu: null, benevoles: [], faite: true }; return; }
  const buteur = [...cands].sort((a, b) => b.buts - a.buts)[0]!;
  const regulier = [...cands].filter((c) => c.id !== buteur.id).sort((a, b) => b.moy - a.moy)[0]!;
  const fidele = [...cands].filter((c) => c.id !== buteur.id && c.id !== regulier.id).sort((a, b) => b.matchs - a.matchs)[0]!;
  const rng = Rng.fromSeed(`soiree:${p.seed}:${p.pyramid.year}`);
  const nom = (id: string) => { const j = p.players[id]!; return `${j.firstName} ${j.lastName}`; };
  // Les supporters votent : les buts parlent fort, la régularité un peu moins, le cœur aussi.
  const nommes: Nomme[] = [
    { id: buteur.id, nom: nom(buteur.id), raison: `${buteur.buts} buts`, voix: buteur.buts * 6 + rng.int(0, 40) },
    { id: regulier.id, nom: nom(regulier.id), raison: `le plus régulier (${regulier.moy.toFixed(1)} de moyenne)`, voix: Math.round(regulier.moy * 10) + rng.int(0, 40) },
    { id: fidele.id, nom: nom(fidele.id), raison: `${fidele.matchs} matchs, toujours présent`, voix: fidele.matchs * 2 + rng.int(0, 40) },
  ];
  const total = nommes.reduce((a, n) => a + n.voix, 0) || 1;
  for (const n of nommes) n.voix = Math.round((n.voix / total) * 100);
  const elu = [...nommes].sort((a, b) => b.voix - a.voix)[0]!.id;
  const v = assurerVie(p);
  const benevoles = [...v.benevoles].sort((a, b) => b.motivation - a.motivation).slice(0, 3).map((b) => ({ id: b.id, nom: b.nom }));
  p.soiree = { annee: p.pyramid.year, nommes, elu, benevoles, faite: false };
}

export function soireeEnAttente(p: Partie): Soiree | null {
  // La soirée reste à l'écran après le discours, le temps de lire ce qu'il a produit.
  return p.soiree && (!p.soiree.faite || (p.soiree.resume !== undefined && !p.soiree.vue)) ? p.soiree : null;
}

/** Refermer la soirée (après avoir lu son résumé). */
export function fermerSoiree(p: Partie): void {
  if (p.soiree) p.soiree.vue = true;
}

export function vivreSoiree(p: Partie, discours: Discours, benevoleId: string | null): string {
  const s = p.soiree;
  if (!s || s.faite) return '';
  s.faite = true;
  const sup = assurerSupporters(p);
  const v = assurerVie(p);
  const lignes: string[] = [];
  const elu = s.nommes.find((n) => n.id === s.elu);
  if (elu) {
    const j = p.players[elu.id];
    if (j) j.morale = Math.min(100, j.morale + 15);
    lignes.push(`${elu.nom} est élu joueur de l’année (${elu.voix} % des voix).`);
  }
  const noyau = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  if (discours === 'humble') { v.comite.confiance = Math.min(100, v.comite.confiance + 4); lignes.push('Votre discours sobre rassure le comité.'); }
  if (discours === 'ambitieux') { sup.humeur = Math.min(100, sup.humeur + 8); souvenir(p, 'doyen', 'Le président a promis de viser plus haut', 3); p.promesseSoiree = p.pyramid.year; lignes.push('La salle se lève : les supporters attendent maintenant des résultats.'); }
  if (discours === 'merci') { for (const j of noyau) j.morale = Math.min(100, j.morale + 4); for (const b of v.benevoles) b.motivation = Math.min(100, b.motivation + 5); lignes.push('Joueurs et bénévoles repartent touchés.'); }
  const b = benevoleId ? v.benevoles.find((x) => x.id === benevoleId) : null;
  if (b) { b.motivation = 100; v.honneur = p.pyramid.year; lignes.push(`${b.nom} est mis à l’honneur sous les applaudissements.`); }
  s.resume = lignes.join(' ');
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Soirée de fin de saison : ${s.resume}` });
  return s.resume;
}

/** La promesse de la soirée précédente : tenue ou pas, les supporters s'en souviennent. */
export function tenirPromesse(p: Partie, position: number, n: number): void {
  if (p.promesseSoiree === undefined) return;
  delete p.promesseSoiree;
  const sup = assurerSupporters(p);
  if (position <= Math.ceil(n / 3)) { sup.humeur = Math.min(100, sup.humeur + 5); souvenir(p, 'doyen', 'Le président a tenu sa promesse de viser plus haut', 5); }
  else { sup.humeur = Math.max(0, sup.humeur - 10); souvenir(p, 'doyen', 'La promesse de viser plus haut n’a pas été tenue', -8); }
}
