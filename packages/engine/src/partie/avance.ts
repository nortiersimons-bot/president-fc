/**
 * Avancer plus vite : jusqu'à la fin du mois ou jusqu'au prochain événement important. Les matchs se jouent en
 * résultat direct, ce qui est délégué se fait seul ; on s'arrête dès que le président doit vraiment décider.
 */
import { rendezVousDuJour } from './agapes.ts';
import { rendezVousVeillee } from './veillees.ts';
import { rendezVousInstalles } from './installes.ts';
import { rendezVousConfidences } from './confidences.ts';
import { rendezVousVies } from './vies.ts';
import { rendezVousPendant } from './pendant.ts';
import { rendezVousAvant } from './avantmatch.ts';
import { rendezVousMains } from './mains.ts';
import { rendezVousProtege } from './protege.ts';
import { rendezVousCommerces } from './commerces.ts';
import { rendezVousGarderobe } from './garderobe.ts';
import { rendezVousSouvenirs } from './souvenirs.ts';
import { rendezVousEntraide } from './entraide.ts';
import { demandesCommune } from './commune.ts';
import { addDays } from '../world/dates.ts';
import type { MatchJoue, Partie } from './types.ts';
import { continuer, prochainRendezVous, verifierComposition } from './core.ts';
import { incidentEnAttente } from './responsables.ts';
import { alertes } from './accueil.ts';
import { offresSponsors } from './vie.ts';
import { histoireDuJour } from './histoires.ts';
import { soireeEnAttente } from './soiree.ts';
import { bilanEnAttente } from './bilan.ts';
import { ficheSituation } from './vestiaire.ts';

export type Jusqua = 'mois' | 'important';
export interface Resume { jours: number; matchs: MatchJoue[]; raison: string; caisse: number; points: number; /** Matchs où l'entraîneur a dû compléter une composition incomplète. */ completees: number }

/** Ce qui mérite qu'on s'arrête. */
const cleAlerte = (a: { menu: string; onglet?: string; texte: string }) => `alerte:${a.menu}:${a.onglet ?? ''}:${a.texte.replace(/[\d\s .,€-]+/g, '')}`;

/** Ce qui demande le président, avec une clé pour ne s'arrêter qu'aux nouveautés. */
function enAttente(p: Partie): { cle: string; texte: string }[] {
  const out: { cle: string; texte: string }[] = [];
  if (soireeEnAttente(p) || bilanEnAttente(p)) out.push({ cle: `saison:${p.pyramid.year}`, texte: 'La saison est terminée.' });
  if (p.comite?.fin) out.push({ cle: 'fin', texte: 'Le comité a tranché.' });
  if (p.comite?.reunion) out.push({ cle: `reunion:${p.comite.reunion.date}`, texte: 'Le comité attend votre avis.' });
  for (const a of alertes(p).filter((x) => x.grave)) out.push({ cle: cleAlerte(a), texte: a.texte });
  const h = histoireDuJour(p);
  if (h) out.push({ cle: `histoire:${h.id}:${h.titre}`, texte: 'Une histoire demande votre décision.' });
  const inc = incidentEnAttente(p);
  if (inc) out.push({ cle: `incident:${inc.id}`, texte: `${inc.auteur.nom} a fait une erreur grave.` });
  const sit = ficheSituation(p);
  if (sit) out.push({ cle: `vestiaire:${sit.titre}`, texte: 'Le vestiaire attend une décision.' });
  for (const d of demandesCommune(p)) out.push({ cle: `commune:${d}`, texte: d });
  if (p.presidence?.tele) out.push({ cle: `tele:${p.presidence.tele.expire}`, texte: 'La télé régionale demande un reportage.' });
  if (p.marche?.offre) out.push({ cle: `offre-pro:${p.marche.offre.playerId}`, texte: `${p.marche.offre.club} veut un de vos joueurs.` });
  if (p.marche?.deadline?.date === p.date) out.push({ cle: `deadline:${p.date}`, texte: 'Dernier jour du mercato.' });
  if (p.comite?.miSaison) out.push({ cle: `mi-saison:${p.pyramid.year}`, texte: 'Le comité veut faire le point à mi-saison.' });
  for (const o of p.vie ? offresSponsors(p) : []) out.push({ cle: `offre:${o.nom}`, texte: o.renouvelle ? `${o.nom} veut discuter de son contrat.` : `${o.nom} fait une offre de sponsoring.` });
  for (const o of p.carriere?.offres ?? []) out.push({ cle: `carriere:${JSON.stringify(o).slice(0, 60)}`, texte: 'Un autre club vous fait une offre.' });
  return out;
}

export function avancerVite(p: Partie, jusqua: Jusqua): Resume {
  const debut = p.date;
  if (p.responsables) { p.responsables.debutAvance = debut; p.responsables.avanceRapide = true; }
  const caisse0 = p.vie?.caisse ?? 0;
  const matchs: MatchJoue[] = [];
  let completees = 0;
  const deja = new Set(enAttente(p).map((x) => x.cle));
  const fin = jusqua === 'mois' ? addDays(debut, 30) : addDays(debut, 120);
  let raison = jusqua === 'mois' ? 'Un mois a passé.' : 'Rien de pressant.';
  for (let i = 0; i < 80 && p.date < fin; i++) {
    if (p.mode === 'total' && prochainRendezVous(p)?.date === p.date && verifierComposition(p).problemes.length) completees++;
    const a = continuer(p);
    if (a.match) matchs.push(a.match);
    if (a.arret === 'fin' || a.arret === 'reunion' || a.arret === 'nouvelle-saison') { raison = a.arret === 'reunion' ? 'Réunion du comité.' : a.arret === 'fin' ? 'Le comité a tranché.' : 'Nouvelle saison.'; break; }
    const rdv = rendezVousDuJour(p) ?? rendezVousVeillee(p) ?? rendezVousInstalles(p) ?? rendezVousProtege(p) ?? rendezVousCommerces(p) ?? rendezVousGarderobe(p) ?? rendezVousSouvenirs(p) ?? rendezVousEntraide(p) ?? rendezVousMains(p) ?? rendezVousAvant(p) ?? rendezVousPendant(p) ?? rendezVousVies(p) ?? rendezVousConfidences(p); if (rdv) { raison = rdv; break; }
    const nouveau = enAttente(p).find((x) => !deja.has(x.cle));
    if (nouveau) { raison = nouveau.texte; break; }
  }
  if (p.responsables) delete p.responsables.avanceRapide;
  const points = matchs.reduce((s, m) => {
    const dom = m.homeId === p.clubId;
    const [a, b] = dom ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals];
    return s + (a > b ? 3 : a === b ? 1 : 0);
  }, 0);
  return { jours: Math.round((Date.parse(p.date) - Date.parse(debut)) / 864e5), matchs, raison, caisse: Math.round((p.vie?.caisse ?? 0) - caisse0), points, completees };
}
