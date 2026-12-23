/**
 * Accueil : la semaine du club en un coup d'œil (agenda) et ce qui demande l'attention du président (alertes).
 */
import { dateDuMatch } from './horaire.ts';
import { pointsUtilisables } from './carriere.ts';
import { interditDeRecruter } from './dettes.ts';
import { delegue } from './responsables.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { enPro } from './grandclub.ts';
import { SOIRS } from './terrain.ts';
import { meteoDu, METEO, prochainMatchCoupe } from './coupes.ts';
import { prochainMatchEurope } from './europe.ts';
import { COMP_NAME } from '../competition/europe.ts';
import { postesDuMatch } from './benevoles.ts';
import { EFFECTIF_MIN } from './mercato.ts';
import { finsDeContratStaff, membre, NOMS_POSTES } from './encadrement.ts';
import { exigences } from './licence.ts';
import { niveau, offresSponsors } from './vie.ts';
import { jourDeReunion, jourMiSaison } from './comite.ts';
import { estDerby } from './rivalites.ts';
import { demandesCommune } from './commune.ts';
import { demandesPresidence } from './presidence.ts';
import { demandesQuotidien } from './quotidien.ts';

export interface JourAgenda { date: string; evenements: string[]; meteo: string }

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
export function nomJour(date: string): string {
  return JOURS[weekday(date)]!;
}

/** Les sept prochains jours. */
export function agendaSemaine(p: Partie): JourAgenda[] {
  const out: JourAgenda[] = [];
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  const coupe = prochainMatchCoupe(p);
  const europe = prochainMatchEurope(p);
  for (let i = 0; i < 7; i++) {
    const d = addDays(p.date, i);
    const j = weekday(d);
    const ev: string[] = [];
    const m = rounds.flatMap((x, k) => (dateDuMatch(p, k, x.date) === d ? x.matches : [])).find((x) => x[0] === p.clubId || x[1] === p.clubId);
    if (m) { const adv = m[0] === p.clubId ? m[1] : m[0]; ev.push(`${estDerby(p, adv) ? 'Derby' : 'Match'} ${m[0] === p.clubId ? 'à domicile' : 'en déplacement'} contre ${p.pyramid.clubs[adv]!.short}`); }
    if (europe && europe.date === d && p.europe) ev.push(`${COMP_NAME[p.europe.comp]} contre ${p.pyramid.clubs[europe.adversaire]?.short ?? 'un club étranger'}${europe.domicile ? ' (à domicile)' : ''}`);
    if (coupe && coupe.date === d) ev.push(`${coupe.coupe.nom} contre ${p.pyramid.clubs[coupe.paire.home === p.clubId ? coupe.paire.away : coupe.paire.home]!.short}`);
    if (p.reserve?.active && rounds.some((x) => x.date === addDays(d, 1))) ev.push('Match de la réserve');
    const amical = p.coupes?.amicaux.find((a) => a.date === d && a.pour === undefined);
    if (amical) ev.push(`Amical contre ${p.pyramid.clubs[amical.adversaire]!.short}`);
    const enSaison = rounds.some((x) => x.date >= d && x.date <= addDays(d, 21));
    if (enSaison && SOIRS.some((s) => s.jour === j)) ev.push('Entraînement');
    const mois = Number(d.slice(5, 7));
    if (jourDeReunion(d)) ev.push('Réunion du comité');
    if (jourMiSaison(d)) ev.push('Point de mi-saison avec le comité');
    if (d === `${p.pyramid.year + 1}-04-24` && niveau(p) >= 2 && niveau(p) <= 6) ev.push('Contrôle des comptes pour monter');
    if (d === `${p.pyramid.year + 1}-06-12`) ev.push('Assemblée générale');
    if (j === 5 && p.buvette?.vendredi) ev.push('Soirée du vendredi');
    if (j === 1 && (mois === 7 || mois === 8)) ev.push('Vente des cartes de saison');
    const me = meteoDu(p, d);
    out.push({ date: d, evenements: ev, meteo: `${METEO[me.type].nom}, ${me.temperature} °C` });
  }
  return out;
}

export type MenuJeu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
export interface Alerte { texte: string; menu: MenuJeu; onglet?: string; grave?: boolean }

/** Ce qui demande l'attention, du plus urgent au moins urgent. */
export function alertes(p: Partie): Alerte[] {
  const out: Alerte[] = [];
  const v = p.vie;
  if (v && !p.bacASable && v.caisse < 0) out.push({ texte: `La caisse est dans le rouge (${Math.round(v.caisse).toLocaleString('fr-BE')} €).${interditDeRecruter(p) ? ' Le club est interdit de recrutement.' : ''} Des solutions vous attendent.`, menu: 'club', onglet: 'caisse', grave: true });
  if (p.encadrement && !membre(p, 'entraineur')) out.push({ texte: 'Le club n’a plus d’entraîneur : après quatre semaines d’intérim, le comité choisira.', menu: 'club', onglet: 'staff', grave: true });
  for (const m of finsDeContratStaff(p)) if (m.mensuel > 0) out.push({ texte: `${m.nom} (${NOMS_POSTES[m.poste].toLowerCase()}) : son engagement finit en juin.`, menu: 'club', onglet: 'staff' });
  const effectif = p.squads[p.clubId]?.length ?? 0;
  if (effectif < EFFECTIF_MIN) out.push({ texte: `Effectif trop court : ${effectif} joueurs.`, menu: 'effectif', onglet: 'recrutement', grave: true });
  if (v) for (const x of postesDuMatch(p)) if (x.presents < x.besoin) out.push({ texte: `Jour de match : il manque du monde au poste « ${x.nom.toLowerCase()} ».`, menu: 'club', onglet: 'benevoles' });
  const b = enPro(p) ? undefined : p.buvette;
  if (b?.derniere?.ruptures.length) out.push({ texte: 'La buvette a manqué de stock au dernier service.', menu: 'club', onglet: 'buvette' });
  if (b && b.friteuse && b.hygiene < 45) out.push({ texte: 'Hygiène de la cuisine à surveiller avant un contrôle.', menu: 'club', onglet: 'buvette' });
  if (b && !b.brasseur) out.push({ texte: 'Plus de contrat avec un brasseur : la pils coûte cher.', menu: 'club', onglet: 'buvette' });
  for (const o of v ? offresSponsors(p) : []) out.push({ texte: o.renouvelle ? `${o.nom} veut discuter de son contrat, qui finit en juin.` : `${o.nom} attend votre réponse pour un sponsoring.`, menu: 'club', onglet: 'partenaires' });
  const points = pointsUtilisables(p);
  if (points) out.push({ texte: `${points} point${points > 1 ? 's' : ''} de compétence à dépenser.`, menu: 'president' });
  const l = niveau(p);
  if (l <= 6 && Number(p.date.slice(5, 7)) >= 3 && Number(p.date.slice(5, 7)) <= 6) {
    const manque = exigences(p, l - 1).filter((e) => !e.ok);
    if (manque.length) out.push({ texte: `Licence pour monter : ${manque.length} exigence${manque.length > 1 ? 's' : ''} non remplie${manque.length > 1 ? 's' : ''}.`, menu: 'club', onglet: 'stade' });
  }
  const mois = Number(p.date.slice(5, 7));
  if (p.supporters && (mois === 7 || mois === 8) && !p.supporters.campagne?.vendus) out.push({ texte: 'Les cartes de saison se vendent dès lundi : vérifiez le prix.', menu: 'club', onglet: 'supporters' });
  if (l > 2 && p.responsables && !delegue(p, 'buvette')) out.push({ texte: 'Personne ne gère la buvette : le stock ne se refait pas tout seul.', menu: 'club', onglet: 'responsables' });
  for (const d of demandesCommune(p)) out.push({ texte: d, menu: 'club', onglet: 'commune' });
  for (const d of demandesPresidence(p)) out.push({ texte: d, menu: 'president' });
  for (const d of demandesQuotidien(p)) out.push({ texte: d.texte, menu: d.menu, onglet: d.onglet });
  const mk = p.marche;
  if (mk?.deadline && mk.deadline.date === p.date && !mk.deadline.fini) out.push({ texte: 'Dernier jour du mercato : la journée se joue heure par heure.', menu: 'effectif', onglet: 'recrutement', grave: true });
  if (mk?.offre) out.push({ texte: `${mk.offre.club} veut un de vos joueurs : réponse attendue.`, menu: 'effectif', onglet: 'recrutement' });
  const pr = p.pro;
  if (pr?.offres.length) out.push({ texte: `${pr.offres.length} offre${pr.offres.length > 1 ? 's' : ''} pour vos joueurs : réponse attendue.`, menu: 'club', onglet: 'pro' });
  const md = p.date.slice(5);
  if (l <= 3 && md >= '01-01' && md <= '02-16' && pr?.dossier !== p.pyramid.year) out.push({ texte: 'Licence professionnelle : déposez le dossier avant le 16 février.', menu: 'club', onglet: 'pro', grave: l <= 2 });
  if (pr?.refusee === p.pyramid.year) out.push({ texte: 'Licence refusée : remettez la caisse à flot avant le 22 mai.', menu: 'club', onglet: 'pro', grave: true });
  // En pro, l’intendant gère le matériel.
  const m = l > 2 ? p.materiel : undefined;
  if (m && m.ballons < 12) out.push({ texte: m.ballons <= 0 ? 'Plus un seul ballon : impossible de s’entraîner correctement.' : `Plus que ${m.ballons} ballon${m.ballons > 1 ? 's' : ''} : les séances en pâtissent.`, menu: 'club', onglet: 'materiel' });
  if (m && m.etat.tondeuse < 20) out.push({ texte: 'La tondeuse est à bout : le terrain s’abîme plus vite.', menu: 'club', onglet: 'materiel' });
  if (m && m.etat.filets < 15) out.push({ texte: 'Filets de but troués : risque d’amende au prochain match.', menu: 'club', onglet: 'materiel' });
  // Alertes « prises en compte » : masquées deux semaines (les graves restent).
  const vues = p.alertesReportees ?? {};
  return out.filter((a) => a.grave || !(vues[cleAlerte(a.texte)] && vues[cleAlerte(a.texte)]! > p.date));
}

const cleAlerte = (t: string) => t.replace(/[\d\s.,€-]+/g, ' ').trim();

/** « Pris en compte » : l'alerte disparaît deux semaines, puis revient si le problème est toujours là. */
export function reporterAlerte(p: Partie, texte: string): void {
  p.alertesReportees ??= {};
  for (const [k, d] of Object.entries(p.alertesReportees)) if (d <= p.date) delete p.alertesReportees[k];
  p.alertesReportees[cleAlerte(texte)] = addDays(p.date, 14);
}
