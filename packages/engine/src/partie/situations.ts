/**
 * Situations de la vie du club, arrivées par le courrier : adjoint ambitieux, capitaine qui parle à la presse,
 * joueur à problèmes, vol au clubhouse, panne d'éclairage, approche pour truquer un match, président rival,
 * offre d'un voisin, recruteur pro, violence contre un arbitre, conflit entre bénévoles, promoteur immobilier,
 * mécène, ancien devenu pro, primes impayées, accident grave, supporters adverses.
 * Chaque réponse a un effet sur le moteur (caisse, ambiance, moral, humeur, réputation, commune, comité).
 */
import type { Rng } from '../rng.ts';
import { enPro } from './grandclub.ts';
import type { Partie } from './types.ts';
import { acquerir } from './acquis.ts';
import type { Player } from '../world/types.ts';
import { assurerVie, ECHELLE, mouvement, niveau } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerCarriere } from './carriere.ts';
import { derbyDomicileProche, nosRivaux } from './rivalites.ts';
import { arrive } from './benevoles.ts';
import { ageDe, assurerMercato, EFFECTIF_MAX, niveauMarche } from './mercato.ts';
import { generatePlayer } from '../world/generate.ts';
import { playerAbility } from '../world/positions.ts';
import type { Position } from '../world/types.ts';
import { assurerCommune } from './commune.ts';
import { assurerQuotidien } from './quotidien.ts';
import { assure, perteApresVol } from './protege.ts';
import { clubGarde } from './mains.ts';
import { inscrireEnfants } from './jeunes.ts';
import { matchRecent } from './rythme.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export interface ModeleSituation {
  possible: (p: Partie) => boolean;
  ecrire: (p: Partie, rng: Rng, info?: string) => { de: string; objet: string; texte: string; choix: string[] };
  repondre: (p: Partie, choix: number, rng: Rng, l: { de: string; objet: string; texte: string }) => string;
  silence?: (p: Partie, l: { objet: string }) => string;
  suite?: boolean;
  delai?: number;
}

type Programmer = (p: Partie, modele: string, jours: number, info?: string) => void;

const effectif = (p: Partie): Player[] => (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
const nom = (j: Player) => `${j.firstName} ${j.lastName}`;
const tag = (j: Player) => `[${j.id}]`;
const joueurDe = (p: Partie, objet: string): Player | undefined => { const id = /\[([^\]]+)\]$/.exec(objet)?.[1]; return id ? p.players[id] : undefined; };
/** Montant à l'échelle du niveau (1 en P4, des milliers en pro). */
const echelle = (p: Partie, base: number) => Math.round((base * Math.max(1, ECHELLE[niveau(p)]!.spect / 45)) / 10) * 10;
const enSaison = (p: Partie) => { const m = Number(p.date.slice(5, 7)); return m >= 9 || m <= 4; };

/** Un nouveau joueur rejoint l'effectif (rien si l'effectif est complet). */
function recruter(p: Partie, rng: Rng, prenom: string, famille: string, poste: Position, ecartForce: number, ages: [number, number]): Player | null {
  const ids = p.squads[p.clubId] ?? [];
  if (ids.length >= EFFECTIF_MAX) return null;
  const id = `j-${p.nextPlayer++}`;
  const j = generatePlayer(rng, id, poste, Math.max(1, niveauMarche(p) + ecartForce), p.date, p.clubId, ages);
  j.firstName = prenom; j.lastName = famille;
  p.players[id] = j;
  p.squads[p.clubId] = [...ids, id];
  return j;
}

/** Date à laquelle le capitaine fait les comptes : après le mercato d'été en amateur, après la prochaine fenêtre en pro. */
function echeanceRenfort(p: Partie): string {
  const an = Number(p.date.slice(0, 4)), md = p.date.slice(5);
  if (!enPro(p)) return `${p.pyramid.year + 1}-09-05`;
  return md < '02-05' ? `${an}-02-05` : md < '09-05' ? `${an}-09-05` : `${an + 1}-02-05`;
}
const joursJusque = (p: Partie, date: string) => Math.round((Date.parse(date) - Date.parse(p.date)) / 86_400_000);

export function situations(programmer: Programmer): Record<string, ModeleSituation> {
  return {
    adjoint: {
      possible: (p) => !!p.encadrement?.membres.some((m) => m.poste === 'adjoint') && enSaison(p),
      delai: 200,
      ecrire: (p) => {
        const a = p.encadrement!.membres.find((m) => m.poste === 'adjoint')!;
        return { de: 'Un joueur cadre, en confidence', objet: 'L’adjoint parle dans le dos du coach', texte: `${a.nom} raconte aux joueurs qu’il ferait mieux que l’entraîneur. Le vestiaire commence à se diviser.`, choix: ['Recadrer l’adjoint', 'Soutenir l’entraîneur devant le groupe', 'Laisser faire'] };
      },
      repondre: (p, c) => {
        const v = assurerVestiaire(p);
        if (c === 0) { v.ambiance = clamp(v.ambiance + 2); programmer(p, 'adjointRevanche', 45); return 'L’adjoint s’excuse. Il se tiendra à carreau… pour l’instant.'; }
        if (c === 1) { v.ambiance = clamp(v.ambiance + 5); return 'Le message est passé : c’est l’entraîneur qui décide.'; }
        v.ambiance = clamp(v.ambiance - 8); return 'Le vestiaire se divise en deux clans.';
      },
      silence: (p) => { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance - 6); return 'le vestiaire se divise.'; },
    },
    capitainePresse: {
      possible: (p) => !!p.vestiaire?.capitaine && enSaison(p),
      delai: 180,
      ecrire: (p) => {
        const j = p.players[p.vestiaire!.capitaine!]!;
        return { de: 'Le journal local', objet: `Le capitaine réclame des renforts ${tag(j)}`, texte: `« Avec ce groupe, on ne jouera pas le haut du classement », dit ${nom(j)} dans le journal de ce matin. Les supporters en parlent.`, choix: ['Promettre un renfort au capitaine', 'Le recadrer : on ne parle pas à la presse', 'Répondre publiquement que le groupe suffit'] };
      },
      repondre: (p, c, _r, l) => {
        const j = joueurDe(p, l.objet); const v = assurerVestiaire(p); const s = assurerSupporters(p);
        if (c === 0) { v.ambiance = clamp(v.ambiance + 3); if (j) j.morale = clamp(j.morale + 10); const fin = echeanceRenfort(p); programmer(p, 'capitaineRenfort', joursJusque(p, fin), (p.squads[p.clubId] ?? []).join(',')); return `Le capitaine est content. Il fera les comptes début ${fin.slice(5, 7) === '02' ? 'février' : 'septembre'} : à vous de trouver un vrai renfort (Effectif › Recrutement).`; }
        if (c === 1) { v.ambiance = clamp(v.ambiance - 3); if (j) j.morale = clamp(j.morale - 15); return 'Il s’est tu. Mais il vous en veut.'; }
        s.humeur = clamp(s.humeur - 3); v.ambiance = clamp(v.ambiance + 2); return 'Le groupe apprécie la confiance. Les supporters, moins.';
      },
    },
    capitaineRenfort: {
      suite: true, possible: () => true,
      ecrire: (p, _rng, info) => {
        const avant = new Set((info ?? '').split(','));
        const anciens = effectif(p).filter((j) => avant.has(j.id)).map((j) => playerAbility(j));
        const niveauGroupe = anciens.reduce((a, x) => a + x, 0) / Math.max(1, anciens.length);
        const venu = effectif(p).filter((j) => !avant.has(j.id) && playerAbility(j) >= niveauGroupe).sort((a, b) => playerAbility(b) - playerAbility(a))[0];
        const cap = p.vestiaire?.capitaine ? p.players[p.vestiaire.capitaine] : undefined;
        const de = cap ? `${nom(cap)}, capitaine` : 'Les cadres du vestiaire';
        return venu
          ? { de, objet: 'Merci pour le renfort', texte: `Avec ${nom(venu)}, le groupe a pris du poids. Vous aviez promis un renfort, vous l’avez trouvé. Le vestiaire l’a remarqué.`, choix: ['Lui souhaiter une belle saison'] }
          : { de, objet: 'Et ce renfort ?', texte: 'Vous aviez promis un renfort. Personne n’est venu qui rende l’équipe plus forte. Le groupe se demande ce que vaut votre parole.', choix: ['Reconnaître que vous n’avez pas trouvé', 'Répondre que le groupe suffit'] };
      },
      repondre: (p, c, _r, l) => {
        const v = assurerVestiaire(p);
        if (l.objet.startsWith('Merci')) { v.ambiance = clamp(v.ambiance + 5); return 'Une parole tenue : le vestiaire vous suivra plus facilement.'; }
        v.ambiance = clamp(v.ambiance - (c === 0 ? 5 : 8)); return c === 0 ? 'Il apprécie la franchise, moins le résultat.' : 'Il ressort sans un mot. Le vestiaire a compris.';
      },
      silence: (p, l) => { if (l.objet.startsWith('Merci')) return 'le vestiaire retient surtout que vous avez tenu parole.'; const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance - 8); return 'promesse non tenue, et pas un mot : le vestiaire vous en veut.'; },
    },
    joueurProbleme: {
      possible: (p) => enSaison(p) && !!matchRecent(p) && effectif(p).length > 10,
      delai: 120,
      ecrire: (p, rng) => {
        const j = rng.pick(effectif(p).filter((x) => ageDe(x, p.date) < 30));
        const quoi = rng.pick(['a été vu en boîte de nuit à 4 h la veille du match', 'a publié un message déplacé sur les réseaux sociaux', 'est arrivé en retard à trois entraînements de suite']);
        return { de: 'L’entraîneur', objet: `Problème de comportement ${tag(j)}`, texte: `${nom(j)} ${quoi}. Le groupe attend de voir ce que vous allez faire.`, choix: ['Le suspendre un match', 'Une amende interne', 'Fermer les yeux'] };
      },
      repondre: (p, c, _r, l) => {
        const j = joueurDe(p, l.objet); const v = assurerVestiaire(p);
        if (!j) return 'Le joueur n’est plus au club.';
        if (c === 0) { j.suspensionMatches += 1; j.morale = clamp(j.morale - 12); v.ambiance = clamp(v.ambiance + 3); return `${nom(j)} sera en tribune dimanche. Le groupe approuve.`; }
        if (c === 1) { mouvement(p, 'événements', echelle(p, 25)); j.morale = clamp(j.morale - 6); v.ambiance = clamp(v.ambiance + 1); return 'L’amende ira à la caisse de fin de saison.'; }
        v.ambiance = clamp(v.ambiance - 5); assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur - 2); acquerir(p, 'fetards', 'Un écart de conduite'); return 'D’autres joueurs se demandent pourquoi eux devraient être à l’heure.';
      },
      silence: (p) => { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance - 4); return 'personne n’a réagi : le groupe le remarque.'; },
    },
    vol: {
      possible: (p) => niveau(p) >= 3 && !p.quotidien?.alarme && !clubGarde(p),
      delai: 300,
      ecrire: (p, rng) => ({ de: 'Le responsable de la buvette', objet: 'Cambriolage au clubhouse', texte: `La porte a été forcée cette nuit : la caisse de la buvette, ${rng.pick(['les fûts', 'la télé', 'les maillots neufs'])} et des boissons ont disparu. Perte estimée : ${echelle(p, 400)} €.`, choix: ['Porter plainte et déclarer à l’assurance', 'Installer une alarme', 'Lancer un appel aux dons'] }),
      repondre: (p, c) => {
        const perte = echelle(p, 400);
        if (c === 0) { mouvement(p, 'frais fixes', -perteApresVol(p, perte, perte * 0.35)); return 'L’assurance rembourse, moins la franchise.'; }
        if (c === 1) { mouvement(p, 'frais fixes', -perteApresVol(p, perte, perte) - echelle(p, 300)); assurerQuotidien(p).alarme = true; return 'Alarme posée : les prochains cambrioleurs auront une surprise.'; }
        mouvement(p, 'frais fixes', -perteApresVol(p, perte, perte)); mouvement(p, 'événements', Math.round(perte * 0.7)); assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + 3);
        return 'Le village se mobilise : une bonne partie de la perte est couverte par les dons.';
      },
      silence: (p) => { mouvement(p, 'frais fixes', -perteApresVol(p, echelle(p, 400), echelle(p, 400))); return assure(p, 'vol') ? 'l’assurance a payé presque tout.' : 'la perte reste à charge du club.'; },
    },
    eclairage: {
      possible: (p) => { const m = Number(p.date.slice(5, 7)); return m >= 10 || m <= 2; },
      delai: 200,
      ecrire: (p) => ({ de: 'Le responsable du terrain', objet: 'L’éclairage a lâché', texte: `Deux pylônes sont tombés en panne pendant l’entraînement. Réparation par un électricien : ${echelle(p, 600)} €. Sans ça, on s’entraîne à moitié dans le noir.`, choix: ['Faire venir un électricien', 'Bricolage par les bénévoles', 'Attendre le printemps'] }),
      repondre: (p, c) => {
        const v = assurerVie(p);
        if (c === 0) { mouvement(p, 'matériel', -echelle(p, 600)); return 'Réparé en deux jours.'; }
        if (c === 1) { mouvement(p, 'matériel', -echelle(p, 150)); for (const b of v.benevoles.filter((x) => x.role === 'terrain')) b.motivation = clamp(b.motivation - 4); acquerir(p, 'filDeFer', 'L’éclairage a lâché'); if (p.date.slice(5, 7) !== '02') programmer(p, 'eclairageRetombe', 40); return 'Ça tient… avec du fil de fer. Les bénévoles ont passé leur samedi dessus.'; }
        for (const j of effectif(p)) j.form = Math.max(-5, j.form - 1); assurerVestiaire(p).ambiance = clamp(assurerVestiaire(p).ambiance - 4); acquerir(p, 'noir', 'L’éclairage a lâché'); return 'Jusqu’au printemps, on s’entraîne à la lueur des phares de voiture. Le groupe râle et prépare moins bien ses matchs.';
      },
    },
    matchTruque: {
      possible: (p) => niveau(p) <= 7 && enSaison(p),
      delai: 900,
      ecrire: (p, rng) => {
        const j = rng.pick(effectif(p));
        return { de: `${nom(j)}, en privé`, objet: `On m’a proposé de l’argent ${tag(j)}`, texte: `Un inconnu m’a abordé après l’entraînement : ${enPro(p) ? '80 000' : '2 000'} € si on perd le prochain match par deux buts d’écart. Je n’ai rien répondu. Je ne sais pas quoi faire.`, choix: ['Dénoncer à la fédération et à la police', 'Écarter le joueur discrètement', 'Lui dire d’oublier ça'] };
      },
      repondre: (p, c, _r, l) => {
        const j = joueurDe(p, l.objet); const k = assurerCarriere(p);
        if (c === 0) { k.reputation = clamp(k.reputation + 3); assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + 3); if (j) j.morale = clamp(j.morale + 10); return 'Enquête ouverte. La presse salue un club exemplaire.'; }
        if (c === 1) { if (j) { j.morale = clamp(j.morale - 20); j.suspensionMatches += 2; } assurerVestiaire(p).ambiance = clamp(assurerVestiaire(p).ambiance - 4); return 'Deux matchs en tribune : le joueur ne comprend pas pourquoi lui est puni. Le vestiaire s’interroge.'; }
        programmer(p, 'matchTruqueSuite', 70); return 'Vous espérez que l’histoire s’arrête là.';
      },
    },
    matchTruqueSuite: {
      suite: true, possible: () => true,
      ecrire: () => ({ de: 'Le parquet fédéral', objet: 'Convocation : tentative de corruption', texte: 'Une enquête sur des paris truqués cite votre club. Il apparaît qu’un de vos joueurs avait été approché et que le club était au courant.', choix: ['Tout reconnaître et coopérer', 'Nier'] }),
      repondre: (p, c) => {
        const k = assurerCarriere(p); const v = assurerVie(p);
        if (c === 0) { k.reputation = clamp(k.reputation - 4); mouvement(p, 'arbitrage', -echelle(p, 500)); return 'Amende pour défaut de signalement. Le club s’en sort, abîmé.'; }
        k.reputation = clamp(k.reputation - 10); v.comite.confiance = clamp(v.comite.confiance - 15); mouvement(p, 'arbitrage', -echelle(p, 1500)); return 'Les preuves sont accablantes. Lourde amende, et le comité est furieux.';
      },
    },
    presidentRival: {
      possible: (p) => nosRivaux(p).some((r) => r.derby),
      delai: 150,
      ecrire: (p) => {
        const r = nosRivaux(p).find((x) => x.derby)!;
        const c = p.pyramid.clubs[r.id]!;
        return { de: `Le journal local`, objet: `Le président de ${c.short} vous tacle [${r.id}]`, texte: `« Chez eux, on promet beaucoup et on paie peu », déclare le président de ${c.name}. Il a aussi approché deux de vos joueurs.`, choix: ['Répondre dans la presse', 'L’inviter à boire un verre pour calmer le jeu', 'Ignorer'] };
      },
      repondre: (p, c, _r, l) => {
        const id = /\[([^\]]+)\]$/.exec(l.objet)?.[1];
        const s = assurerSupporters(p);
        if (c === 0) { s.humeur = clamp(s.humeur + 4); if (id) { p.rivalites ??= {}; p.rivalites[id] = Math.min(50, (p.rivalites[id] ?? 0) + 6); } return 'Vos supporters adorent. Le prochain derby sera chaud.'; }
        if (c === 1) { assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation + 1); if (id && p.rivalites?.[id]) p.rivalites[id] = Math.max(0, p.rivalites[id]! - 4); return 'Une bière, une poignée de main : il laissera vos joueurs tranquilles.'; }
        for (const j of effectif(p).slice(0, 3)) j.morale = clamp(j.morale - 3); return 'Il continue de tourner autour de vos joueurs.';
      },
    },
    offreVoisin: {
      possible: (p) => enSaison(p) && niveau(p) >= 3 && effectif(p).length > 14,
      delai: 120,
      ecrire: (p, rng) => {
        const j = [...effectif(p)].sort((a, b) => b.morale - a.morale)[rng.int(0, 4)]!;
        const voisin = rng.pick(p.pyramid.series[p.seriesId]!.clubIds.filter((x) => x !== p.clubId));
        return { de: `${nom(j)}`, objet: `Un club voisin me veut ${tag(j)}`, texte: `${p.pyramid.clubs[voisin]!.short} m’a contacté pour la saison prochaine, avec un meilleur défraiement. Je voulais vous en parler d’abord.`, choix: ['Lui proposer une hausse de défraiement', 'Lui dire qu’on en parlera en fin de saison', 'Le laisser partir en juin s’il le veut'] };
      },
      repondre: (p, c, rng, l) => {
        const j = joueurDe(p, l.objet); if (!j || !(p.squads[p.clubId] ?? []).includes(j.id)) return 'Le joueur n’est plus au club.';
        // Il annonce son départ comme les autres : on peut encore essayer de le retenir avant l'été.
        const partir = () => { const m = assurerMercato(p); if (!m.departs.some((d) => d.playerId === j.id)) m.departs = [...m.departs, { playerId: j.id, raison: 'ambition' }]; };
        if (c === 0) { mouvement(p, 'défraiements', -echelle(p, 120)); j.morale = clamp(j.morale + 12); return `${nom(j)} reste, et vous remercie.`; }
        if (c === 1) { j.morale = clamp(j.morale - 4); if (rng.chance(0.35)) { partir(); return 'Il n’a pas attendu : il a donné sa parole au voisin pour la saison prochaine.'; } return 'Il attendra la fin de saison pour décider.'; }
        partir(); j.morale = clamp(j.morale - 10); assurerVestiaire(p).ambiance = clamp(assurerVestiaire(p).ambiance - 2); return 'C’est entendu : il partira en juin. Il a déjà la tête ailleurs.';
      },
    },
    recruteurPro: {
      possible: (p) => niveau(p) >= 3 && effectif(p).some((j) => ageDe(j, p.date) <= 21),
      delai: 250,
      ecrire: (p) => {
        const j = effectif(p).filter((x) => ageDe(x, p.date) <= 21).sort((a, b) => b.potential - a.potential)[0]!;
        return { de: 'Un recruteur d’un club professionnel', objet: `Intérêt pour ${nom(j)} ${tag(j)}`, texte: `J’ai vu ${nom(j)} dimanche. Nous aimerions l’inviter à un test d’une semaine. Si ça se passe bien, une indemnité de formation vous reviendra.`, choix: ['Accepter le test', 'Refuser : il doit d’abord s’imposer ici'] };
      },
      repondre: (p, c, rng, l) => {
        const j = joueurDe(p, l.objet); if (!j) return 'Le joueur n’est plus au club.';
        if (c === 1) { j.morale = clamp(j.morale - 15); return `${nom(j)} est déçu. Il en parle à ses parents.`; }
        j.morale = clamp(j.morale + 10); assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation + 1);
        if (rng.chance(0.35)) { mouvement(p, 'transferts', echelle(p, 900)); return `Le test est concluant : le club pro offre une indemnité de formation pour suivre ${nom(j)}. Il reste chez vous cette saison.`; }
        return 'Le test ne débouche sur rien cette fois, mais il revient gonflé à bloc.';
      },
    },
    violenceArbitre: {
      possible: (p) => niveau(p) >= 4 && !!matchRecent(p, 8, true),
      delai: 300,
      ecrire: () => ({ de: 'La commission provinciale', objet: 'Incident contre l’arbitre', texte: 'Après le dernier match à domicile, un spectateur a bousculé l’arbitre à la sortie du terrain. Le rapport arrive à la commission.', choix: ['Identifier et interdire de stade le spectateur', 'Présenter des excuses publiques', 'Contester le rapport'] }),
      repondre: (p, c) => {
        if (c === 0) { mouvement(p, 'arbitrage', -echelle(p, 75)); assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur - 2); acquerir(p, 'interdits', 'Incident contre l’arbitre'); return 'Un an d’interdiction de stade : la commission réduit l’amende, et on respire mieux au bord du terrain.'; }
        if (c === 1) { mouvement(p, 'arbitrage', -echelle(p, 150)); assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation + 1); return 'Amende normale, mais le geste est apprécié.'; }
        mouvement(p, 'arbitrage', -echelle(p, 300)); assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation - 2); return 'La commission double l’amende et le club passe pour complice.';
      },
      silence: (p) => { mouvement(p, 'arbitrage', -echelle(p, 200)); return 'amende maximale, faute de réaction.'; },
    },
    conflitBenevoles: {
      possible: (p) => (p.vie?.benevoles.length ?? 0) >= 4,
      delai: 140,
      ecrire: (p, rng) => {
        const [a, b] = rng.shuffle([...p.vie!.benevoles]).slice(0, 2);
        return { de: `${a!.nom}`, objet: `Ça ne va plus avec ${b!.nom} [${a!.id}|${b!.id}]`, texte: `Je ne travaille plus avec ${b!.nom}. Il décide de tout sans demander, et samedi il m’a parlé comme à un chien devant tout le monde.`, choix: [`Donner raison à ${a!.nom}`, `Donner raison à ${b!.nom}`, 'Les réunir autour d’une table'] };
      },
      repondre: (p, c, _r, l) => {
        const [ia, ib] = (/\[([^\]|]+)\|([^\]]+)\]$/.exec(l.objet) ?? []).slice(1);
        const v = assurerVie(p);
        const a = v.benevoles.find((x) => x.id === ia); const b = v.benevoles.find((x) => x.id === ib);
        if (c === 0) { if (a) a.motivation = clamp(a.motivation + 8); if (b) b.motivation = clamp(b.motivation - 18); return 'L’un est soulagé, l’autre boude.'; }
        if (c === 1) { if (b) b.motivation = clamp(b.motivation + 8); if (a) a.motivation = clamp(a.motivation - 18); return 'L’un est soulagé, l’autre boude.'; }
        for (const x of [a, b]) if (x) x.motivation = clamp(x.motivation + 3); return 'Une heure de discussion, une poignée de main. Ça tiendra.';
      },
      silence: (p) => { const v = assurerVie(p); for (const x of v.benevoles.slice(0, 2)) x.motivation = clamp(x.motivation - 8); return 'le conflit s’envenime.'; },
    },
    promoteur: {
      possible: (p) => niveau(p) >= 4 && p.historique.length >= 1 && !p.commune?.annexeVendue,
      delai: 900,
      ecrire: (p) => ({ de: 'Un promoteur immobilier', objet: 'Proposition pour le terrain annexe', texte: `Nous voulons construire des logements sur votre terrain d’entraînement. Nous proposons ${echelle(p, 30_000)} € au club pour céder ses droits. Vous vous entraîneriez sur le terrain principal.`, choix: ['Refuser : le terrain n’est pas à vendre', 'Accepter l’offre', 'Demander l’avis du comité et de la commune'] }),
      repondre: (p, c) => {
        const v = assurerVie(p); const s = assurerSupporters(p);
        if (c === 0) { s.humeur = clamp(s.humeur + 4); v.commune.relation = clamp(v.commune.relation + 2); return 'Le village salue votre choix.'; }
        if (c === 1) { assurerCommune(p).annexeVendue = true; mouvement(p, 'travaux', echelle(p, 30_000)); s.humeur = clamp(s.humeur - 10); v.commune.relation = clamp(v.commune.relation - 6); if (p.stade?.installations) for (const i of Object.values(p.stade.installations)) i.etat = Math.max(0, i.etat - 10); return 'L’argent est là. Mais le terrain principal va souffrir, et les jeunes s’entraînent serrés.'; }
        v.comite.confiance = clamp(v.comite.confiance + 3); programmer(p, 'promoteurSuite', 30); return 'Le comité et l’échevin vont en discuter.';
      },
    },
    promoteurSuite: {
      suite: true, possible: () => true,
      ecrire: (p) => ({ de: 'L’échevin des sports', objet: 'Le terrain annexe', texte: `La commune refuse que le terrain devienne des logements, mais propose de racheter les droits du club pour ${echelle(p, 18_000)} € et d’y construire une plaine de jeux ouverte au club.`, choix: ['Accepter la proposition de la commune', 'Garder le terrain'] }),
      repondre: (p, c) => {
        const v = assurerVie(p);
        if (c === 0) { assurerCommune(p).annexeVendue = true; mouvement(p, 'subsides', echelle(p, 18_000)); v.commune.relation = clamp(v.commune.relation + 8); return 'Un accord qui fait l’unanimité au conseil communal. Le terrain principal, lui, s’usera plus vite.'; }
        v.commune.relation = clamp(v.commune.relation + 2); return 'Le terrain reste au club.';
      },
    },
    mecene: {
      possible: (p) => niveau(p) >= 3 && !p.mecene,
      delai: 600,
      ecrire: (p, rng) => ({ de: `${rng.pick(['M. Vandenberghe', 'Mme Lambotte', 'M. Dewez', 'Mme Gilson'])}, chef d’entreprise du coin`, objet: 'Je voudrais aider le club', texte: `Je peux mettre ${echelle(p, 3_000)} € par saison dans le club. En échange, je voudrais un siège au comité et mon mot à dire sur les grandes décisions.`, choix: ['Accepter le mécène au comité', 'Accepter l’argent sans le siège', 'Refuser poliment'] }),
      repondre: (p, c, rng, l) => {
        const v = assurerVie(p);
        if (c === 0) { const montant = echelle(p, 3_000); p.mecene = { nom: l.de.split(',')[0]!, montant }; mouvement(p, 'comité', montant); v.comite.confiance = clamp(v.comite.confiance - 4); programmer(p, 'meceneExigence', 75); return `Le mécène entre au comité. Il versera ${montant.toLocaleString('fr-BE')} € chaque saison.`; }
        if (c === 1) { if (rng.chance(0.5)) { mouvement(p, 'comité', echelle(p, 1_000)); return 'Il donne un tiers de la somme, une fois, par amitié. Pas plus.'; } assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur - 2); return 'Sans le siège, il ne donne rien. Et il raconte au bar qu’on lui a demandé son argent, pas son avis.'; }
        v.comite.confiance = clamp(v.comite.confiance + 2); assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur - 2);
        return 'Il comprend. Le comité est soulagé : personne ne s’assoira à sa place. Au bar, on compte ce que ça aurait payé.';
      },
    },
    meceneExigence: {
      suite: true, possible: () => true,
      ecrire: () => ({ de: 'Le mécène, au comité', objet: 'Mon neveu mérite sa chance', texte: 'Mon neveu joue en réserve. Il mérite une place en équipe première. Je compte sur vous.', choix: ['Demander à l’entraîneur de lui donner sa chance', 'Refuser : c’est l’entraîneur qui décide'] }),
      repondre: (p, c, rng) => {
        const v = assurerVie(p); const ve = assurerVestiaire(p);
        if (c === 0) { ve.ambiance = clamp(ve.ambiance - 6); const famille = (p.mecene?.nom ?? 'M. Dewez').split(' ').slice(1).join(' '); const j = recruter(p, rng, rng.pick(['Maxime', 'Thibault', 'Florian', 'Robin']), famille, rng.pick(['W', 'ST', 'CM'] as Position[]), -1.2, [19, 21]); return j ? `${nom(j)}, le neveu, est dans le groupe. Il n’a pas le niveau, et les joueurs n’aiment pas ça.` : 'Le neveu s’entraîne avec le groupe, mais l’effectif est complet. Les joueurs n’aiment pas ça.'; }
        v.comite.confiance = clamp(v.comite.confiance - 6); if (rng.chance(0.4)) { mouvement(p, 'comité', -echelle(p, 1_500)); delete p.mecene; return 'Le mécène quitte le comité et reprend une partie de sa mise.'; }
        return 'Il fait la tête, mais reste.';
      },
    },
    ancienPro: {
      possible: (p) => !!p.memoire && Object.values(p.memoire.joueurs).some((a) => a.parti !== undefined && a.matchs >= 20) && (p.jeunes?.equipes.length ?? 0) > 0,
      delai: 400,
      ecrire: (p, rng) => {
        const a = rng.pick(Object.values(p.memoire!.joueurs).filter((x) => x.parti !== undefined && x.matchs >= 20));
        return { de: a.nom, objet: 'Je repasse au club', texte: `Je joue maintenant plus haut, mais je n’oublie pas d’où je viens. Je peux passer voir les jeunes un mercredi.`, choix: ['Organiser une séance avec les jeunes', 'Une photo pour les réseaux du club', 'Pas le temps cette fois'] };
      },
      repondre: (p, c) => {
        if (c === 0) { assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + 4); const n = inscrireEnfants(p, 3); if (n) mouvement(p, 'cotisations', n * p.jeunes!.cotisation); return n ? `Les gamins ne parlent que de ça : ${n} inscription${n > 1 ? 's' : ''} la semaine suivante.` : 'Les gamins ne parlent que de ça. Dommage que nos équipes soient complètes.'; }
        if (c === 1) { if (p.courrier) p.courrier.reseau.abonnes += Math.max(6, echelle(p, 3)); return 'La photo fait le tour du village.'; }
        assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur - 2); return 'Il est passé quand même, seul, s’asseoir en tribune. On vous l’a raconté.';
      },
    },
    primesImpayees: {
      possible: (p) => !p.bacASable && (p.vie?.caisse ?? 0) < 0 && enSaison(p),
      delai: 60,
      ecrire: (p) => {
        const cap = p.vestiaire?.capitaine ? p.players[p.vestiaire.capitaine] : undefined;
        return { de: cap ? `${nom(cap)}, au nom du groupe` : 'Les joueurs', objet: 'Nos défraiements ne sont pas payés', texte: 'Ça fait deux mois que les défraiements sont en retard. Si rien ne bouge, plusieurs joueurs ne viendront plus à l’entraînement, et certains parlent de partir en décembre.', choix: ['Payer en priorité, quitte à reporter d’autres dépenses', 'Promettre le paiement pour le mois prochain', 'Expliquer que la caisse est vide'] };
      },
      repondre: (p, c) => {
        const ve = assurerVestiaire(p);
        if (c === 0) { mouvement(p, 'défraiements', -echelle(p, 200)); ve.ambiance = clamp(ve.ambiance + 4); return 'Les joueurs sont payés. Le trou se creuse ailleurs.'; }
        if (c === 1) { ve.ambiance = clamp(ve.ambiance - 4); programmer(p, 'primesImpayees', 35); return 'Ils vous laissent un mois. Pas un jour de plus.'; }
        ve.ambiance = clamp(ve.ambiance - 12); for (const j of effectif(p)) j.morale = clamp(j.morale - 10); return 'Trois joueurs boycottent l’entraînement de mardi.';
      },
      silence: (p) => { const ve = assurerVestiaire(p); ve.ambiance = clamp(ve.ambiance - 15); for (const j of effectif(p)) j.morale = clamp(j.morale - 12); return 'les joueurs font grève de l’entraînement.'; },
    },
    accidentGrave: {
      possible: (p) => effectif(p).length > 12 && enSaison(p),
      delai: 700,
      ecrire: (p, rng) => {
        const q = assurerQuotidien(p);
        const j = rng.pick(effectif(p).filter((x) => !q.longues.some((y) => y.playerId === x.id)));
        j.injuryDays = Math.max(j.injuryDays, 200);
        q.longues.push({ playerId: j.id, depuis: p.date });
        return { de: 'Le kiné du club', objet: `Blessure très grave ${tag(j)}`, texte: `${nom(j)} s’est gravement blessé au genou : ligaments croisés, saison terminée. L’assurance fédérale couvre une partie des frais, pas tout.`, choix: ['Le club paie la différence', 'Cagnotte de solidarité', 'Laisser faire l’assurance'] };
      },
      repondre: (p, c, _r, l) => {
        const j = joueurDe(p, l.objet); const ve = assurerVestiaire(p);
        if (c === 0) { mouvement(p, 'personnel', -echelle(p, 400)); if (j) j.morale = clamp(j.morale + 20); ve.ambiance = clamp(ve.ambiance + 5); return 'Le joueur et sa famille ne l’oublieront pas.'; }
        if (c === 1) { assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + 5); ve.ambiance = clamp(ve.ambiance + 6); return 'Le village a donné plus que nécessaire. Un bel élan.'; }
        if (j) j.morale = clamp(j.morale - 15); ve.ambiance = clamp(ve.ambiance - 5); return 'Le joueur se sent abandonné, et le groupe le remarque.';
      },
    },
    supportersAdverses: {
      possible: (p) => niveau(p) <= 6 && p.quotidien?.derbyPrevu === undefined && derbyDomicileProche(p, 14),
      delai: 200,
      ecrire: () => ({ de: 'Le responsable sécurité', objet: 'Derby : les supporters adverses viennent en nombre', texte: 'Ils annoncent un car entier pour le derby. Il faudrait les séparer de nos supporters et prévoir une buvette chez eux.', choix: ['Tribune séparée et buvette visiteurs', 'Renforcer seulement les stewards', 'Rien de spécial'] }),
      repondre: (p, c) => {
        const q = assurerQuotidien(p);
        if (c === 0) { mouvement(p, 'personnel', -echelle(p, 100)); mouvement(p, 'buvette', echelle(p, 180)); q.derbyPrevu = 0.2; return 'Chacun aura son entrée, sa tribune et son bar. Les visiteurs ont déjà commandé leurs fûts.'; }
        if (c === 1) { mouvement(p, 'personnel', -echelle(p, 120)); q.derbyPrevu = 0.5; return 'Des stewards en plus seront à l’entrée le jour du derby.'; }
        q.derbyPrevu = 1.6; return 'Rien de prévu : il faudra compter sur la bonne volonté des deux camps.';
      },
    },
    enfantDuPays: {
      possible: (p) => niveau(p) >= 3 && p.date.slice(5, 7) === '06',
      delai: 700,
      ecrire: (p, rng) => {
        const n = `${rng.pick(['Kevin', 'Jonathan', 'Steve', 'Michaël', 'Grégory'])} ${rng.pick(['Dupont', 'Lambert', 'Mertens', 'Renard', 'Lejeune'])}`;
        return { de: n, objet: 'Revenir là où tout a commencé', texte: `J’ai fait mes classes chez vous avant ma carrière pro. À 34 ans, je voudrais finir là où j’ai commencé. Je ne demande presque rien. Je peux aussi aider avec les jeunes.`, choix: ['L’accueillir comme joueur et entraîneur des jeunes', 'Lui proposer seulement les jeunes', 'Décliner'] };
      },
      repondre: (p, c, rng, l) => {
        const s = assurerSupporters(p);
        if (c === 2) { s.humeur = clamp(s.humeur - 4); return 'Il finira chez le voisin. Vos supporters iront le voir jouer là-bas.'; }
        const b = arrive(p, rng, 'ancien pro revenu au club', 'pilier', 'formateur');
        b.motivation = 95; b.nom = l.de;
        if (c === 0) {
          const [prenom, ...reste] = l.de.split(' ');
          if (!recruter(p, rng, prenom!, reste.join(' '), rng.pick(['CM', 'CB', 'ST'] as Position[]), 0.8, [34, 34])) { s.humeur = clamp(s.humeur + 4); return 'L’effectif est complet : il entraînera les jeunes en attendant une place.'; }
          s.humeur = clamp(s.humeur + 8); s.noyau = Math.round(s.noyau * 1.04); for (const j of effectif(p)) j.morale = clamp(j.morale + 3); return 'Le retour fait la une du journal local : le public afflue pour le revoir jouer.'; }
        s.humeur = clamp(s.humeur + 4); return 'Il entraînera les jeunes : les parents sont ravis.';
      },
    },
  };
}
