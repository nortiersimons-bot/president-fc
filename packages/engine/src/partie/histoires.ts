/**
 * Histoires qui durent : des feuilletons de plusieurs semaines, nés de l'état du club (un blessé de longue durée,
 * un sponsor dont le commerce va mal, une série de défaites…). Chaque étape demande une décision ; la suite et la fin
 * dépendent des choix. Les gens du village s'en souviennent.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerJeunes } from './jeunes.ts';
import { enPro } from './grandclub.ts';
import { titreHabitant, habitant, souvenir } from './village.ts';
import { generatePlayer } from '../world/generate.ts';
import { noterSujet, semaineChargee } from './rythme.ts';

export type ModeleHistoire = 'blesse' | 'sponsor' | 'fusion' | 'filsEchevin' | 'enquete' | 'ancien';

export interface Histoire {
  id: string; modele: ModeleHistoire; etape: string; debut: string;
  /** Date à partir de laquelle l'étape en cours est posée au président. */
  quand: string;
  vars: Record<string, string | number>;
  /** Dernier choix du président dans cette histoire, rappelé à l'étape suivante. */
  dernier?: { date: string; choix: string };
}

export interface Histoires { enCours: Histoire[]; finies: { modele: ModeleHistoire; fin: string; date: string }[]; nextId: number }

export interface Etape { titre: string; texte: string; choix: string[]; modele?: ModeleHistoire; dernier?: { date: string; choix: string }; joueur?: string }

interface Choix { libelle: string; si?: (p: Partie, h: Histoire) => boolean; effet: (p: Partie, h: Histoire) => string; suite?: { etape: string; dans: number } }
interface DefEtape { titre: (p: Partie, h: Histoire) => string; texte: (p: Partie, h: Histoire) => string; choix: Choix[] }
interface Modele {
  /** Conditions de départ (vérifiées le lundi) ; renvoie les variables de l'histoire ou null. */
  depart: (p: Partie, rng: Rng) => Record<string, string | number> | null;
  etapes: Record<string, DefEtape>;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const echelle = (p: Partie) => Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));
const arrondi = (x: number) => Math.round(x / 50) * 50;
const nomJ = (p: Partie, id: string | number) => { const j = p.players[String(id)]; return j ? `${j.firstName} ${j.lastName}` : 'le joueur'; };

const MODELES: Record<ModeleHistoire, Modele> = {
  blesse: {
    depart: (p) => {
      const j = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).find((x) => x && x.injuryDays >= 28);
      return j ? { joueur: j.id } : null;
    },
    etapes: {
      debut: {
        titre: (p, h) => `La longue blessure de ${nomJ(p, h.vars.joueur!)}`,
        texte: (p, h) => `${nomJ(p, h.vars.joueur!)} en a pour plus d’un mois. Le kiné propose une rééducation dans un centre privé (${arrondi(350 * echelle(p)).toLocaleString('fr-BE')} €) ; sinon, ce sera le suivi habituel.`,
        choix: [
          { libelle: 'Payer le centre privé', si: (p) => peutPayer(p, arrondi(350 * echelle(p))), effet: (p, h) => { mouvement(p, 'staff', -arrondi(350 * echelle(p))); const j = p.players[String(h.vars.joueur)]; if (j) { j.injuryDays = Math.max(1, Math.round(j.injuryDays * 0.65)); j.morale = clamp(j.morale + 8); } h.vars.soin = 1; return 'Il part en rééducation intensive : retour plus rapide.'; }, suite: { etape: 'retour', dans: 21 } },
          { libelle: 'Le suivi habituel', effet: (_p, h) => { h.vars.soin = 0; return 'Il suivra les séances du kiné du club.'; }, suite: { etape: 'retour', dans: 28 } },
        ],
      },
      retour: {
        titre: (p, h) => `${nomJ(p, h.vars.joueur!)} veut rejouer`,
        texte: (p, h) => { const j = p.players[String(h.vars.joueur)]; return j && j.injuryDays > 0 ? `${nomJ(p, h.vars.joueur!)} n’est pas tout à fait remis (${j.injuryDays} jours), mais insiste pour jouer le prochain match.` : `${nomJ(p, h.vars.joueur!)} est remis et veut retrouver sa place tout de suite.`; },
        choix: [
          { libelle: 'Le laisser jouer', effet: (p, h) => { const j = p.players[String(h.vars.joueur)]; if (!j) return 'Il n’est plus au club.'; const rechute = j.injuryDays > 0 && Rng.fromSeed(`rechute:${p.seed}:${h.id}`).chance(h.vars.soin ? 0.25 : 0.45); if (rechute) { j.injuryDays = 21; j.morale = clamp(j.morale - 15); return 'Il rejoue trop tôt… et rechute : trois semaines de plus.'; } j.injuryDays = 0; j.morale = clamp(j.morale + 10); return 'Il rejoue et tient le coup : le vestiaire retrouve un cadre.'; } },
          { libelle: 'Le ménager encore', effet: (p, h) => { const j = p.players[String(h.vars.joueur)]; if (j) j.morale = clamp(j.morale - 5); return 'Il ronge son frein, mais il reviendra en pleine forme.'; } },
        ],
      },
    },
  },
  sponsor: {
    depart: (p, rng) => {
      const s = (p.vie?.sponsors ?? []).filter((x) => x.montant >= 200 && !x.debut && !x.part && (!enPro(p) || x.emplacement === 'panneau'));
      return s.length && rng.chance(0.08) ? { sponsor: rng.pick(s).id } : null;
    },
    etapes: {
      debut: {
        titre: (p, h) => `${nomSponsor(p, h)} en difficulté`,
        texte: (p, h) => enPro(p) ? `${nomSponsor(p, h)} traverse une mauvaise passe et ferme deux sites. La direction demande de payer moitié moins : ${montantSponsor(p, h)} € par saison, et la moitié de ce qui couvre la fin de cette saison rendue (${eurR(resteSponsor(p, h) / 2)}). Sinon, elle rompra et reprendra tout le reste (${eurR(resteSponsor(p, h))}).` : `Le commerce de ${nomSponsor(p, h)} va mal. Le patron vous demande de payer moitié moins : ${montantSponsor(p, h)} € par saison, et la moitié de ce qui couvre la fin de cette saison rendue (${eurR(resteSponsor(p, h) / 2)}). Sinon, il devra arrêter et reprendre tout le reste (${eurR(resteSponsor(p, h))}).`,
        choix: [
          { libelle: 'Accepter la moitié', effet: (p, h) => { const s = sponsorDe(p, h); if (s) { rendreSponsor(p, h, 0.5); s.montant = Math.round(s.montant / 2); } souvenir(p, 'cafetier', 'Le club a soutenu un commerçant en difficulté', 6); return 'Il vous remercie : le contrat continue à moitié prix.'; }, suite: { etape: 'suite', dans: 42 } },
          { libelle: 'Organiser une soirée pour lui', effet: (p, h) => { h.vars.soiree = 1; souvenir(p, 'cafetier', 'Le club a organisé une soirée pour aider un partenaire', 4); return enPro(p) ? 'Une vente aux enchères de maillots portés, dans vos salons, au profit de ses employés.' : 'Les joueurs et les supporters iront chez lui samedi soir.'; }, suite: { etape: 'suite', dans: 14 } },
          { libelle: 'Refuser', effet: (p, h) => { const v = assurerVie(p); rendreSponsor(p, h, 1); v.sponsors = v.sponsors.filter((x) => x.id !== h.vars.sponsor); souvenir(p, 'cafetier', 'Le club a lâché un partenaire en difficulté', -8); return enPro(p) ? 'Le contrat est rompu. Les autres partenaires ont suivi l’affaire de près.' : 'Il arrête son contrat. Le village en parle.'; } },
        ],
      },
      suite: {
        titre: (p, h) => `Des nouvelles de ${nomSponsor(p, h)}`,
        texte: (p, h) => h.vars.soiree ? 'La soirée a fait salle comble. Le patron veut vous voir.' : 'L’affaire tient le coup. Le patron passe au club.',
        choix: [
          { libelle: 'Le recevoir', effet: (p, h) => { const s = sponsorDe(p, h); if (!s) return 'Il n’est plus partenaire.'; if (h.vars.soiree) { s.fidele = true; return 'Remis à flot, il reste au prix plein et sera fidèle au club.'; } s.fidele = true; s.montant = Math.round(s.montant * 1.6); return 'Il remonte son soutien et promet de ne jamais lâcher le club.'; } },
        ],
      },
    },
  },
  fusion: {
    depart: (p, rng) => {
      const mois = Number(p.date.slice(5, 7));
      return niveau(p) >= 6 && [9, 10, 11].includes(mois) && rng.chance(0.05) ? { voisin: voisinDe(p, rng) } : null;
    },
    etapes: {
      debut: {
        titre: (p, h) => `${nomClub(p, h)} propose de fusionner les écoles de jeunes`,
        texte: (p, h) => `Le club voisin, ${nomClub(p, h)}, manque d’éducateurs. Il propose de mettre les deux écoles de jeunes en commun. Plus d’enfants, plus d’équipes… mais le village tient à son identité.`,
        choix: [
          { libelle: 'Étudier le projet', effet: () => 'Une réunion est prévue avec le voisin.', suite: { etape: 'opposition', dans: 14 } },
          { libelle: 'Refuser poliment', effet: (p) => { souvenir(p, 'doyen', 'Le président a gardé l’école des jeunes au village', 4); return 'Chacun chez soi.'; } },
        ],
      },
      opposition: {
        titre: () => 'Le projet de fusion fait du bruit',
        texte: (p) => `${habitant(p, 'doyen').nom} et ${habitant(p, 'ancien').nom} mènent la fronde : « On va perdre nos couleurs. » Le comité hésite.`,
        choix: [
          { libelle: 'Passer outre et signer', effet: (p) => { const j = assurerJeunes(p); for (const e of j.equipes) { e.enfants = Math.round(e.enfants * 1.3); e.qualite = clamp(e.qualite + 6); } souvenir(p, 'doyen', 'Le président a fusionné l’école des jeunes', -12); souvenir(p, 'ancien', 'Le président a imposé la fusion des jeunes', -10); return 'Les écoles sont réunies : 30 % d’enfants en plus, mais les anciens grincent des dents.'; } },
          { libelle: 'Consulter les membres', effet: () => 'Une réunion des membres est organisée.', suite: { etape: 'vote', dans: 7 } },
          { libelle: 'Abandonner', effet: (p) => { souvenir(p, 'doyen', 'Le président a écouté le village sur la fusion', 5); return 'Le projet est enterré.'; } },
        ],
      },
      vote: {
        titre: () => 'La réunion des membres',
        texte: (p) => { const oui = habitant(p, 'doyen').relation + habitant(p, 'ancien').relation > 110; return oui ? 'La salle est partagée, mais vos explications portent : une majorité est prête à essayer.' : 'La salle est hostile : on vous reproche de brader le club.'; },
        choix: [
          { libelle: 'Faire voter', effet: (p) => { const oui = habitant(p, 'doyen').relation + habitant(p, 'ancien').relation > 110; if (!oui) { souvenir(p, 'ancien', 'Le président a été désavoué par les membres', -6); return 'Le vote est négatif : le projet tombe.'; } const j = assurerJeunes(p); for (const e of j.equipes) { e.enfants = Math.round(e.enfants * 1.25); e.qualite = clamp(e.qualite + 5); } souvenir(p, 'doyen', 'La fusion des jeunes a été votée démocratiquement', 3); return 'Le oui l’emporte : les écoles sont réunies, sans casse.'; } },
        ],
      },
    },
  },
  filsEchevin: {
    depart: (p, rng) => (niveau(p) >= 6 && Number(p.date.slice(5, 7)) <= 9 && rng.chance(0.06) ? {} : null),
    etapes: {
      debut: {
        titre: () => 'Le fils de l’échevin veut jouer',
        texte: (p) => `${habitant(p, 'echevin').nom}, ${titreHabitant(habitant(p, 'echevin'), p).replace('É', 'é').replace(/^/, 'l’')}, vous glisse que son fils de 19 ans « mériterait sa chance en équipe première ». Il n’a jamais joué plus haut qu’en réserve.`,
        choix: [
          { libelle: 'L’inviter à l’essai', effet: () => 'Il viendra à l’entraînement de mardi.', suite: { etape: 'essai', dans: 7 } },
          { libelle: 'L’engager directement', effet: (p, h) => { engagerFils(p, h); souvenir(p, 'echevin', 'Le président a engagé son fils', 12); return 'Le fils de l’échevin rejoint le noyau A. Les joueurs se regardent.'; }, suite: { etape: 'grogne', dans: 28 } },
          { libelle: 'Refuser', effet: (p) => { souvenir(p, 'echevin', 'Le président a refusé son fils', -10); return 'L’échevin sourit, mais n’oubliera pas.'; } },
        ],
      },
      essai: {
        titre: () => 'L’essai du fils de l’échevin',
        texte: () => 'Le garçon a du cœur, mais il est en dessous du niveau. L’entraîneur est clair : « Pas pour l’équipe première. »',
        choix: [
          { libelle: 'L’engager quand même', effet: (p, h) => { engagerFils(p, h); souvenir(p, 'echevin', 'Le président a donné sa chance à son fils', 10); return 'Il signe. L’entraîneur fait la tête.'; }, suite: { etape: 'grogne', dans: 28 } },
          { libelle: 'Lui proposer la réserve', effet: (p) => { souvenir(p, 'echevin', 'Le président a proposé la réserve à son fils', 2); return 'L’échevin trouve que c’est « un début ».'; } },
        ],
      },
      grogne: {
        titre: () => 'Le vestiaire grogne',
        texte: () => 'Des titulaires se plaignent : le fils de l’échevin joue « parce que son père a les clés du terrain ».',
        choix: [
          { libelle: 'Le mettre sur le banc', effet: (p) => { souvenir(p, 'echevin', 'Le président a mis son fils sur le banc', -8); if (p.vestiaire) p.vestiaire.ambiance = clamp(p.vestiaire.ambiance + 6); return 'Le vestiaire respire. L’échevin, beaucoup moins.'; } },
          { libelle: 'Le défendre', effet: (p) => { if (p.vestiaire) p.vestiaire.ambiance = clamp(p.vestiaire.ambiance - 8); const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation + 6); return 'La commune est ravie ; le vestiaire, non.'; } },
        ],
      },
    },
  },
  enquete: {
    depart: (p, rng) => (!p.bacASable && (p.vie?.caisse ?? 0) < 0 && rng.chance(0.25) ? {} : null),
    etapes: {
      debut: {
        titre: () => 'Le journal enquête sur les finances',
        texte: (p) => `${habitant(p, 'journaliste').nom}, du journal local, a entendu que la caisse est dans le rouge. Il veut un entretien avant de publier.`,
        choix: [
          { libelle: 'Tout expliquer', effet: (p) => { souvenir(p, 'journaliste', 'Le président a joué la transparence sur les comptes', 8); return 'Vous détaillez le plan de redressement.'; }, suite: { etape: 'article', dans: 7 } },
          { libelle: 'Refuser l’entretien', effet: (p) => { souvenir(p, 'journaliste', 'Le président a refusé de répondre', -10); return 'Il publiera sans vous.'; }, suite: { etape: 'article', dans: 7 } },
        ],
      },
      article: {
        titre: () => 'L’article est paru',
        texte: (p) => habitant(p, 'journaliste').relation >= 50 ? '« Un club en difficulté, mais un président qui a un plan. » Le ton est correct.' : '« Le club au bord du gouffre, le président se tait. » Les supporters s’inquiètent.',
        choix: [
          { libelle: 'Lire et tourner la page', effet: (p) => { const s = assurerSupporters(p); const bon = habitant(p, 'journaliste').relation >= 50; s.humeur = clamp(s.humeur + (bon ? 2 : -8)); const v = assurerVie(p); v.comite.confiance = clamp(v.comite.confiance + (bon ? 2 : -5)); return bon ? 'L’article rassure plutôt.' : 'L’article fait mal : supporters et comité s’inquiètent.'; } },
        ],
      },
    },
  },
  ancien: {
    depart: (p) => {
      const d = p.matchs.slice(-4).map((m) => (m.homeId === p.clubId ? m.result.homeGoals - m.result.awayGoals : m.result.awayGoals - m.result.homeGoals));
      return d.length === 4 && d.every((x) => x < 0) ? {} : null;
    },
    etapes: {
      debut: {
        titre: (p) => `${habitant(p, 'ancien').nom} sort du bois`,
        texte: (p) => `Après quatre défaites, l’ancien président, ${habitant(p, 'ancien').nom}, critique votre gestion ${enPro(p) ? 'dans la presse et au salon d’honneur' : 'à la buvette et au café d’en face'}.`,
        choix: [
          { libelle: 'L’ignorer', effet: (p) => { souvenir(p, 'ancien', 'Le président l’a ignoré', -4); return 'Il continue de parler.'; }, suite: { etape: 'comite', dans: 14 } },
          { libelle: 'L’inviter à déjeuner', effet: (p) => { souvenir(p, 'ancien', 'Le président est venu lui demander conseil', 10); return 'Un long déjeuner : il a des idées, et un carnet d’adresses.'; }, suite: { etape: 'conseil', dans: 14 } },
          { libelle: 'Lui répondre dans le journal', effet: (p) => { souvenir(p, 'ancien', 'Le président l’a attaqué dans le journal', -12); souvenir(p, 'journaliste', 'Le président a offert une polémique au journal', 4); return 'Le journal adore. Le village se divise.'; } },
        ],
      },
      comite: {
        titre: () => 'L’ancien président au comité',
        texte: (p) => `${habitant(p, 'ancien').nom} a demandé à être entendu au prochain comité.`,
        choix: [
          { libelle: 'Le laisser parler', effet: (p) => { const v = assurerVie(p); v.comite.confiance = clamp(v.comite.confiance - 4); souvenir(p, 'ancien', 'Le président l’a laissé s’exprimer au comité', 4); return 'Il vide son sac ; le comité doute un peu plus.'; } },
          { libelle: 'Refuser', effet: (p) => { souvenir(p, 'ancien', 'Le président lui a fermé la porte du comité', -8); return 'Il claque la porte. On en reparlera à l’assemblée.'; } },
        ],
      },
      conseil: {
        titre: (p) => `Le carnet d’adresses de ${habitant(p, 'ancien').nom}`,
        texte: () => 'L’ancien président vous présente un patron de la région prêt à aider le club.',
        choix: [
          { libelle: 'Accepter le coup de main', effet: (p) => { const m = arrondi(600 * echelle(p)); mouvement(p, 'sponsors', m); return `Un don de ${m.toLocaleString('fr-BE')} € pour le club.`; } },
        ],
      },
    },
  },
};

function sponsorDe(p: Partie, h: Histoire) { return p.vie?.sponsors.find((x) => x.id === h.vars.sponsor); }
function nomSponsor(p: Partie, h: Histoire) { return sponsorDe(p, h)?.nom ?? 'un sponsor'; }
/** Ce que le sponsor a payé pour les mois qui restent dans la saison. */
function resteSponsor(p: Partie, h: Histoire) {
  const s = sponsorDe(p, h);
  return s ? Math.round((Math.min(s.verse ?? s.montant, s.montant * moisRestants(p.date)) / 10)) * 10 : 0;
}
function rendreSponsor(p: Partie, h: Histoire, part: number) { const x = resteSponsor(p, h) * part; if (x > 0) { mouvement(p, 'sponsors', -x); const s = sponsorDe(p, h); if (s) s.verse = (s.verse ?? s.montant) - x; } }
const moisRestants = (date: string) => (12 - ((Number(date.slice(5, 7)) + 5) % 12)) / 12;
const eurR = (x: number) => `${Math.round(x).toLocaleString('fr-BE')} €`;
function montantSponsor(p: Partie, h: Histoire) { return Math.round((sponsorDe(p, h)?.montant ?? 0) / 2).toLocaleString('fr-BE'); }
function voisinDe(p: Partie, rng: Rng): string {
  const s = p.pyramid.series[p.seriesId]!;
  return rng.pick(s.clubIds.filter((x) => x !== p.clubId));
}
function nomClub(p: Partie, h: Histoire) { return p.pyramid.clubs[String(h.vars.voisin)]?.short ?? 'le club voisin'; }
function engagerFils(p: Partie, h: Histoire): void {
  if (h.vars.fils) return;
  const rng = Rng.fromSeed(`fils:${p.seed}:${h.id}`);
  const id = `j-${p.nextPlayer++}`;
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const j = generatePlayer(rng, id, rng.pick(['CM', 'W', 'FB'] as const), force - 2.5, p.date, p.clubId, [19, 19]);
  j.lastName = habitant(p, 'echevin').nom.split(' ').slice(1).join(' ') || j.lastName;
  p.players[id] = j;
  (p.squads[p.clubId] ??= []).push(id);
  h.vars.fils = id;
}

export function assurerHistoires(p: Partie): Histoires {
  return (p.histoires ??= { enCours: [], finies: [], nextId: 1 });
}

/** L'étape à trancher aujourd'hui (une seule à la fois). */
export function histoireDuJour(p: Partie): (Etape & { id: string }) | null {
  const hs = p.histoires;
  if (!hs) return null;
  const h = hs.enCours.find((x) => x.quand <= p.date);
  if (!h) return null;
  const e = MODELES[h.modele].etapes[h.etape]!;
  return { id: h.id, modele: h.modele, ...(h.dernier ? { dernier: h.dernier } : {}), ...(h.vars.joueur ? { joueur: String(h.vars.joueur) } : {}), titre: e.titre(p, h), texte: e.texte(p, h), choix: e.choix.filter((c) => !c.si || c.si(p, h)).map((c) => c.libelle) };
}

export function choisirHistoire(p: Partie, id: string, index: number): string {
  const hs = assurerHistoires(p);
  const h = hs.enCours.find((x) => x.id === id);
  if (!h) return 'Cette histoire est terminée.';
  const e = MODELES[h.modele].etapes[h.etape]!;
  const c = e.choix.filter((x) => !x.si || x.si(p, h))[index];
  if (!c) return 'Choix impossible.';
  const texte = c.effet(p, h);
  h.dernier = { date: p.date, choix: c.libelle };
  if (c.suite) { h.etape = c.suite.etape; h.quand = addDays(p.date, c.suite.dans); }
  else {
    hs.enCours = hs.enCours.filter((x) => x.id !== id);
    hs.finies.push({ modele: h.modele, fin: texte, date: p.date });
    if (hs.finies.length > 30) hs.finies.shift();
  }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${e.titre(p, h)} : ${texte}` });
  return texte;
}

/** Le lundi : une nouvelle histoire peut commencer (deux en cours au plus, jamais deux fois la même la même saison). */
export function histoiresJour(p: Partie): void {
  if (weekday(p.date) !== 1) return;
  const hs = assurerHistoires(p);
  // Une étape laissée de côté trois semaines : le président a laissé faire.
  for (const h of [...hs.enCours]) if (addDays(h.quand, 21) < p.date) { const r = choisirHistoire(p, h.id, MODELES[h.modele].etapes[h.etape]!.choix.length - 1); void r; }
  if (hs.enCours.length >= 2 || semaineChargee(p)) return;
  const rng = Rng.fromSeed(`histoire:${p.seed}:${p.date}`);
  const debutSaison = `${p.pyramid.year}-07-01`;
  for (const modele of rng.shuffle(Object.keys(MODELES) as ModeleHistoire[])) {
    if (hs.enCours.some((h) => h.modele === modele)) continue;
    if (hs.finies.some((f) => f.modele === modele && f.date >= debutSaison)) continue;
    const vars = MODELES[modele].depart(p, rng);
    if (!vars) continue;
    hs.enCours.push({ id: `h${hs.nextId++}`, modele, etape: 'debut', debut: p.date, quand: p.date, vars });
    noterSujet(p);
    return;
  }
}
