/**
 * Ce qui arrive sur le bureau d'un président de club professionnel : agents, droits TV, assemblée de la ligue,
 * actionnaire, groupes de supporters, police, calendrier européen, entraîneur courtisé, noms de tribune, données volées.
 * Remplace, en Pro League et en Challenger Pro League, le courrier de la vie de village.
 */
import type { Player } from '../world/types.ts';
import type { Partie } from './types.ts';
import { acquerir, aDeja } from './acquis.ts';
import { playerAbility } from '../world/positions.ts';
import { addDays } from '../world/dates.ts';
import { assurerVie, mouvement, niveau } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerCarriere } from './carriere.ts';
import { contratDe } from './pro.ts';
import { ageDe } from './mercato.ts';
import { matchRecent } from './rythme.ts';
import { nosRivaux } from './rivalites.ts';
import { assurerQuotidien } from './quotidien.ts';
import { membre } from './encadrement.ts';
import { enMilliers, somme } from './grandclub.ts';
import { PART_EUROPE } from './partage.ts';
import { seuilAisance } from './dettes.ts';
import type { ModeleSituation } from './situations.ts';

type Programmer = (p: Partie, modele: string, jours: number, info?: string) => void;

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const effectif = (p: Partie): Player[] => (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
const nom = (j: Player) => `${j.firstName} ${j.lastName}`;
const joueurDe = (p: Partie, objet: string): Player | undefined => { const id = /\[([^\]]+)\]$/.exec(objet)?.[1]; return id ? p.players[id] : undefined; };
const chezNous = (p: Partie, j: Player | undefined): j is Player => !!j && (p.squads[p.clubId] ?? []).includes(j.id);
const enSaison = (p: Partie) => { const m = Number(p.date.slice(5, 7)); return m >= 8 || m <= 5; };

const amb = (p: Partie, d: number) => { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + d); };
const public_ = (p: Partie, d: number) => { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + d); };
const conseil = (p: Partie, d: number) => { const v = assurerVie(p); v.comite.confiance = clamp(v.comite.confiance + d); };
const ville = (p: Partie, d: number) => { const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation + d); };
const nomDuPresident = (p: Partie, d: number) => { const k = assurerCarriere(p); k.reputation = clamp(k.reputation + d); };
const forme = (p: Partie, d: number) => { for (const j of effectif(p)) j.form = Math.max(-5, Math.min(5, j.form + d)); };
const moral = (j: Player | undefined, d: number) => { if (j) j.morale = clamp(j.morale + d); };
const aJoueEnEurope = (p: Partie) => !!p.europe && !p.europe.fini && p.europe.matchs.some((m) => m.date > p.date && m.date <= addDays(p.date, 12));

/** Ce que l'actionnaire réclame : quand la caisse déborde, il en veut sa part. */
const dividende = (p: Partie): number => Math.max(enMilliers(p, 900), Math.round(((assurerVie(p).caisse - seuilAisance(p)) * 0.3) / 50_000) * 50_000);

/** Le résultat du vote s'applique, que l'on réponde ou non. */
function partageTV(p: Partie, objet: string): number {
  const petit = niveau(p) === 2 || p.pyramid.clubs[p.clubId]!.strength < 12.6;
  const gain = enMilliers(p, /\[egal\]$/.test(objet) === petit ? 350 : -200);
  mouvement(p, 'droits TV', gain);
  return gain;
}

export function situationsPro(programmer: Programmer): Record<string, ModeleSituation> {
  return {
    proAgent: {
      possible: (p) => enSaison(p) && effectif(p).length > 15,
      delai: 110,
      ecrire: (p, rng) => {
        const j = [...effectif(p)].sort((a, b) => playerAbility(b) - playerAbility(a))[rng.int(0, 4)]!;
        const s = contratDe(p, j.id)?.salaire ?? 0;
        return { de: `L’agent de ${nom(j)}`, objet: `Un salaire à la hauteur [${j.id}]`, texte: `Mon joueur gagne ${somme(s)} par mois. Deux clubs m’ont appelé cette semaine. Il veut rester, mais il veut se sentir considéré.`, choix: ['Augmenter son salaire de 15 %', 'Une prime exceptionnelle, sans toucher au salaire', 'Un contrat se respecte'] };
      },
      repondre: (p, c, _r, l) => {
        const j = joueurDe(p, l.objet);
        if (!chezNous(p, j)) return 'Le joueur n’est plus au club.';
        const k = contratDe(p, j.id);
        if (c === 0 && k) { k.salaire = Math.round((k.salaire * 1.15) / 100) * 100; moral(j, 15); amb(p, -2); return `${nom(j)} touchera ${somme(k.salaire)} par mois. Deux coéquipiers ont déjà demandé un rendez-vous.`; }
        if (c === 1) { const prime = Math.max(5_000, (k?.salaire ?? 10_000) * 2); mouvement(p, 'salaires', -prime); moral(j, 8); return `Prime de ${somme(prime)} : l’agent se calme jusqu’à l’été.`; }
        moral(j, -14); programmer(p, 'proAgentPresse', 18, j.id); return 'L’agent raccroche poliment. Trop poliment.';
      },
      silence: (p) => { amb(p, -3); return 'l’agent s’est plaint dans la presse.'; },
    },
    proAgentPresse: {
      suite: true, possible: () => true,
      ecrire: () => ({ de: 'La cellule presse', objet: 'L’agent parle au journal', texte: '« Le club ne tient pas à ses meilleurs éléments », lit-on ce matin. Les supporters demandent des explications devant le stade.', choix: ['Recevoir le joueur, sans son agent', 'Répondre dans la presse', 'Ne pas alimenter la polémique'] }),
      repondre: (p, c, rng) => {
        if (c === 0) { const ok = rng.chance(0.65); amb(p, ok ? 5 : -2); return ok ? 'Une heure dans votre bureau : il annonce lui-même qu’il reste.' : 'Il répète mot pour mot ce que dit son agent.'; }
        if (c === 1) { public_(p, 3); amb(p, -3); return 'Le public est derrière vous. Le vestiaire, moins.'; }
        public_(p, -3); return 'L’affaire occupe les plateaux trois jours de plus.';
      },
    },
    proTele: {
      possible: enSaison,
      delai: 130,
      ecrire: (p) => ({ de: 'Le diffuseur du championnat', objet: 'Votre prochain match un lundi soir ?', texte: `Nous voulons votre prochaine affiche en ouverture de soirée, un lundi à 20 h 45. Le club toucherait ${somme(enMilliers(p, 180))}. Vos supporters travaillent le lendemain.`, choix: ['Accepter', 'Accepter, et offrir le trajet aux abonnés', 'Refuser'] }),
      repondre: (p, c) => {
        const k = enMilliers(p, 180);
        if (c === 2) { public_(p, 4); conseil(p, -2); return 'Les supporters applaudissent. Le directeur financier, moins.'; }
        mouvement(p, 'droits TV', k);
        if (c === 1) { mouvement(p, 'supporters', -Math.round(k * 0.3)); return 'Des cars gratuits pour les abonnés : tout le monde s’y retrouve à peu près.'; }
        public_(p, -7); return 'Dans la tribune, une banderole : « Le foot, c’est le week-end ».';
      },
    },
    proLigue: {
      possible: (p) => ['10', '11', '02', '03'].includes(p.date.slice(5, 7)),
      delai: 330,
      ecrire: () => ({ de: 'La ligue professionnelle', objet: 'Vote sur le partage des droits TV', texte: 'L’assemblée des clubs vote bientôt. Les petits veulent des parts égales, les grands un partage selon le classement. Votre voix peut faire basculer le vote.', choix: ['Voter pour des parts égales', 'Voter pour le classement', 'Négocier votre voix'] }),
      repondre: (p, c) => {
        programmer(p, `proLigueSuite`, 25, String(c));
        if (c === 0) { nomDuPresident(p, 2); return 'Les petits clubs vous remercient. Résultat du vote dans quelques semaines.'; }
        if (c === 1) { conseil(p, 2); return 'Vous rejoignez le camp des grands clubs. Résultat du vote dans quelques semaines.'; }
        nomDuPresident(p, -1); return 'Trois présidents vous rappellent dans l’heure. Résultat du vote dans quelques semaines.';
      },
    },
    proLigueSuite: {
      suite: true, possible: () => true,
      ecrire: (p, rng) => {
        const pour = rng.chance(0.5);
        return { de: 'La ligue professionnelle', objet: `Résultat du vote [${pour ? 'egal' : 'merite'}]`, texte: pour ? 'Les parts égales passent, d’une voix. Les grands clubs demandent un fonds de compensation et cherchent des alliés.' : 'Le partage selon le classement l’emporte. Les petits clubs parlent de saisir la justice et cherchent des alliés.', choix: ['Accepter le résultat', 'Rejoindre la contestation'] };
      },
      repondre: (p, c, rng, l) => {
        const gain = partageTV(p, l.objet);
        if (c === 0) return gain > 0 ? `Le nouveau partage vous rapporte ${somme(gain)} cette saison.` : `Le nouveau partage vous coûte ${somme(-gain)} cette saison.`;
        if (rng.chance(0.35)) { mouvement(p, 'droits TV', enMilliers(p, 220)); return `La ligue recule et crée un fonds : ${somme(enMilliers(p, 220))} de plus.`; }
        nomDuPresident(p, -3); return 'La contestation s’enlise. À la ligue, on vous regarde de travers.';
      },
      silence: (p, l) => { const gain = partageTV(p, l.objet); return gain > 0 ? `le nouveau partage vous rapporte ${somme(gain)} cette saison.` : `le nouveau partage vous coûte ${somme(-gain)} cette saison.`; },
    },
    proUltras: {
      possible: enSaison,
      delai: 140,
      ecrire: (p) => ({ de: 'Les meneurs de la tribune debout', objet: 'Nous voulons vous voir', texte: `Le prix des places, les horaires télé, les nouveaux sièges : la tribune en a gros. Ils demandent une réunion avant le prochain match à domicile, et une remise pour les moins de 25 ans.`, choix: ['Les recevoir en personne', `Accorder la remise jeunes (${somme(enMilliers(p, 90))})`, 'Refuser de négocier avec eux'] }),
      repondre: (p, c, rng) => {
        if (c === 0) { const ok = rng.chance(0.7); public_(p, ok ? 6 : -1); return ok ? 'Deux heures de parole franche. Samedi, la tribune chantera.' : 'Le ton est monté. Ils sont repartis avant la fin.'; }
        if (c === 1) { mouvement(p, 'entrées', -enMilliers(p, 90)); public_(p, 5); acquerir(p, 'remiseJeunes', 'La remise des moins de 25 ans'); return 'Pendant un an, la tribune se rajeunit et le fait entendre.'; }
        public_(p, -8); programmer(p, 'proGreve', 14); return 'Ils ont compris le message. Vous comprendrez bientôt le leur.';
      },
      silence: (p) => { public_(p, -7); return 'la tribune a pris votre silence pour du mépris.'; },
    },
    proGreve: {
      suite: true, possible: () => true,
      ecrire: () => ({ de: 'Le responsable de la sécurité', objet: 'Quinze minutes de silence', texte: 'La tribune debout annonce un quart d’heure de silence au prochain match, puis une banderole contre la direction. Les télévisions seront là.', choix: ['Descendre leur parler avant le match', 'Interdire la banderole', 'Les laisser faire'] }),
      repondre: (p, c) => {
        if (c === 0) { public_(p, 6); nomDuPresident(p, 1); return 'Vous passez le grillage, micro en main. Le silence dure cinq minutes, puis les chants reprennent.'; }
        if (c === 1) { public_(p, -10); mouvement(p, 'arbitrage', -enMilliers(p, 15)); return 'Fouilles, fumigènes, amende. La photo fait le tour du pays.'; }
        amb(p, -4); public_(p, 1); return 'Le stade muet a glacé les joueurs. La banderole était drôle, au moins.';
      },
    },
    proActionnaire: {
      possible: (p) => !!p.actionnaire,
      delai: 200,
      ecrire: (p) => ({ de: 'Votre actionnaire', objet: 'Il est temps de parler rendement', texte: `J’ai soutenu ce projet sans compter. Je souhaite soit un retour de ${somme(dividende(p))}, soit un siège au comité sportif pour suivre les transferts.`, choix: ['Verser le dividende', 'Lui ouvrir le comité sportif', 'Lui demander de patienter'] }),
      repondre: (p, c) => {
        const a = p.actionnaire;
        if (c === 0) { mouvement(p, 'comité', -dividende(p)); if (a) a.patience = clamp(a.patience + 18); public_(p, -3); return 'L’actionnaire est satisfait. Les supporters font leurs comptes.'; }
        if (c === 1) { if (a) a.patience = clamp(a.patience + 10); amb(p, -4); conseil(p, -3); programmer(p, 'proActionnaireSuite', 45); acquerir(p, 'actionnaireSportif', 'Votre actionnaire demande un siège'); return 'Il assistera aux réunions de recrutement. L’entraîneur n’a rien dit, mais il a pâli.'; }
        if (a) a.patience = clamp(a.patience - 12); return 'Il patientera. Il a noté la date.';
      },
      silence: (p) => { if (p.actionnaire) p.actionnaire.patience = clamp(p.actionnaire.patience - 15); return 'l’actionnaire n’aime pas être ignoré.'; },
    },
    proActionnaireSuite: {
      suite: true, possible: (p) => !!p.actionnaire,
      ecrire: (p) => ({ de: 'Votre actionnaire', objet: 'J’ai trouvé un attaquant', texte: `Un ami le suit depuis six mois. Il est libre, il est connu, il vendra des maillots. Prime à la signature : ${somme(enMilliers(p, 500))}. L’entraîneur n’en veut pas.`, choix: ['Soutenir l’entraîneur', 'Offrir au joueur un rôle d’ambassadeur', 'Payer un audit pour gagner du temps'] }),
      repondre: (p, c) => {
        const a = p.actionnaire;
        if (c === 0) { amb(p, 7); if (a) a.patience = clamp(a.patience - 14); return 'Le vestiaire l’apprend dans l’heure : ici, c’est l’entraîneur qui choisit.'; }
        if (c === 1) { mouvement(p, 'personnel', -enMilliers(p, 150)); mouvement(p, 'boutique', enMilliers(p, 110)); if (a) a.patience = clamp(a.patience + 4); return 'Il signe des autographes et vend des maillots, sans toucher un ballon.'; }
        mouvement(p, 'frais fixes', -enMilliers(p, 25)); if (a) a.patience = clamp(a.patience - 4); return 'Le rapport conclut qu’il a trente-cinq ans. L’affaire est close.';
      },
    },
    proPrimesEurope: {
      possible: (p) => !!p.europe && !p.europe.fini && p.europe.partJoueurs === undefined,
      delai: 200,
      ecrire: () => ({ de: 'Le capitaine', objet: 'Et nous, sur l’Europe ?', texte: 'Le groupe voudrait savoir ce qu’il touchera sur les primes européennes. D’habitude, un quart va aux joueurs. Certains en espèrent un peu plus.', choix: ['Un quart, comme d’habitude', 'Un tiers, ils l’auront mérité', 'Un dixième, le club d’abord'] }),
      repondre: (p, c) => {
        if (p.europe) p.europe.partJoueurs = [PART_EUROPE, 1 / 3, 0.1][c]!;
        if (c === 0) { amb(p, 1); return 'Poignée de main. Le capitaine n’en attendait pas moins.'; }
        if (c === 1) { amb(p, 6); for (const j of effectif(p)) moral(j, 6); return 'Le vestiaire a crié si fort que le kiné a lâché son café.'; }
        amb(p, -8); for (const j of effectif(p)) moral(j, -7); return 'Le capitaine a répété le chiffre deux fois, pour être sûr. Le club gardera presque tout.';
      },
      silence: (p) => { if (p.europe) p.europe.partJoueurs = PART_EUROPE; amb(p, -2); return 'les joueurs prendront un quart des primes, comme d’habitude.'; },
    },
    proEurope: {
      possible: aJoueEnEurope,
      delai: 60,
      ecrire: () => ({ de: 'L’entraîneur', objet: 'Trois matchs en huit jours', texte: 'On joue en Europe au milieu de deux matchs de championnat. Les jambes sont lourdes. Pouvez-vous demander un report à la ligue ?', choix: ['Demander le report', 'Faire tourner l’effectif', 'Aligner les meilleurs partout'] }),
      repondre: (p, c, rng) => {
        if (c === 0) { if (rng.chance(0.55)) { forme(p, 0.8); return 'La ligue déplace la séance vidéo et le coup d’envoi : deux jours de repos gagnés.'; } nomDuPresident(p, -1); return 'Refus de la ligue : le calendrier est le même pour tous.'; }
        if (c === 1) { forme(p, 0.5); for (const j of effectif(p)) if (ageDe(j, p.date) <= 21) moral(j, 8); return 'Les jeunes auront leur chance. Le groupe respire.'; }
        forme(p, -0.7); public_(p, 2); return 'Le public en veut pour son argent. Le kiné, lui, fait la grimace.';
      },
    },
    proCoach: {
      possible: (p) => enSaison(p) && !!membre(p, 'entraineur') && p.matchs.length > 6,
      delai: 260,
      ecrire: (p) => ({ de: 'Votre directeur sportif', objet: 'On veut nous prendre l’entraîneur', texte: `Un club étranger a appelé l’agent de votre entraîneur, ${membre(p, 'entraineur')!.nom}. Rien d’officiel, mais les joueurs sont au courant.`, choix: ['Lui proposer tout de suite une revalorisation', 'Le laisser écouter l’offre', 'Lui rappeler publiquement son contrat'] }),
      repondre: (p, c, rng) => {
        const t = membre(p, 'entraineur');
        if (!t) return 'L’entraîneur a déjà quitté le club.';
        if (c === 0) { t.mensuel = Math.round((t.mensuel * 1.25) / 100) * 100; amb(p, 6); return `${t.nom} reste : ${somme(t.mensuel)} par mois.`; }
        if (c === 1) { const reste = rng.chance(0.6); amb(p, reste ? 3 : -6); forme(p, reste ? 0.3 : -0.5); return reste ? 'Il a écouté, il a remercié, il est resté. Le groupe a apprécié votre calme.' : 'Il reste, mais les discussions durent deux semaines et l’équipe joue la tête ailleurs.'; }
        amb(p, -5); public_(p, 2); return 'Le message est passé. Le sourire de l’entraîneur aussi.';
      },
    },
    proTribune: {
      possible: (p) => niveau(p) <= 2 && !aDeja(p, 'tribuneVendue'),
      delai: 400,
      ecrire: (p) => ({ de: 'Votre directeur commercial', objet: 'Vendre le nom d’une tribune', texte: `Une entreprise offre ${somme(enMilliers(p, 750))} pour donner son nom à la tribune principale. Elle porte aujourd’hui celui d’un ancien capitaine.`, choix: ['Vendre le nom', 'Vendre celui d’une autre tribune, moins cher', 'Refuser'] }),
      repondre: (p, c) => {
        if (c === 0) { mouvement(p, 'sponsors', enMilliers(p, 750)); public_(p, -9); acquerir(p, 'tribuneVendue', 'Vendre le nom d’une tribune'); return 'Le chèque est encaissé. La famille du capitaine a rendu ses cartes d’abonné.'; }
        if (c === 1) { mouvement(p, 'sponsors', enMilliers(p, 320)); public_(p, -2); return `Accord trouvé à ${somme(enMilliers(p, 320))} : l’histoire du club est sauve.`; }
        public_(p, 5); conseil(p, -3); return 'Le stade se lève pour l’ancien capitaine au match suivant.';
      },
    },
    proTournee: {
      possible: (p) => ['11', '12'].includes(p.date.slice(5, 7)),
      delai: 330,
      ecrire: (p) => ({ de: 'Un organisateur de tournées', objet: 'Un match de gala à l’étranger', texte: `Pendant la trêve, un match de gala au soleil : ${somme(enMilliers(p, 600))}, voyage et hôtel compris. Six heures de vol, deux jours de décalage.`, choix: ['Accepter', 'Y envoyer l’équipe réserve et deux vedettes', 'Laisser les joueurs en famille'] }),
      repondre: (p, c) => {
        if (c === 0) { mouvement(p, 'événements', enMilliers(p, 600)); forme(p, -1); amb(p, -3); return 'Le stade était plein, les jambes sont vides.'; }
        if (c === 1) { mouvement(p, 'événements', enMilliers(p, 220)); for (const j of effectif(p)) if (ageDe(j, p.date) <= 21) moral(j, 6); return 'Moins d’argent, mais les jeunes reviennent avec des étoiles dans les yeux.'; }
        amb(p, 6); forme(p, 0.4); return 'Une semaine à la maison : le vestiaire vous en sait gré.';
      },
    },
    proPolice: {
      possible: (p) => enSaison(p) && nosRivaux(p).some((r) => r.derby),
      delai: 220,
      ecrire: (p) => ({ de: 'Le cabinet du bourgmestre', objet: 'Qui paie la police les jours de match ?', texte: `La ville estime que les matchs à risque lui coûtent trop cher. Elle demande au club ${somme(enMilliers(p, 160))} par saison, et parle d’avancer les coups d’envoi.`, choix: ['Payer', 'Proposer plus de stewards à la place', 'Refuser : la sécurité publique, c’est la ville'] }),
      repondre: (p, c) => {
        if (c === 0) { mouvement(p, 'personnel', -enMilliers(p, 160)); ville(p, 5); acquerir(p, 'policePayee', 'Qui paie la police ?'); return 'Le bourgmestre remercie le club devant les caméras.'; }
        if (c === 1) { mouvement(p, 'personnel', -enMilliers(p, 70)); ville(p, 2); acquerir(p, 'stewards', 'Qui paie la police ?'); return 'Accord à l’essai pour une saison : dix gilets de plus à chaque match.'; }
        ville(p, -10); public_(p, -2); assurerQuotidien(p).midi = true; return 'Le prochain derby à domicile se jouera à midi, sans supporters visiteurs.';
      },
      silence: (p) => { ville(p, -6); assurerQuotidien(p).midi = true; return 'la ville a tranché sans vous : le prochain derby à domicile se jouera à midi, sans visiteurs.'; },
    },
    proFumigenes: {
      possible: (p) => enSaison(p) && !!matchRecent(p),
      delai: 120,
      ecrire: (p) => ({ de: 'La commission de discipline', objet: 'Fumigènes en tribune', texte: `Match interrompu quatre minutes. L’amende prévue est de ${somme(enMilliers(p, 25))}, avec menace de fermer la tribune en cas de récidive.`, choix: ['Payer et identifier les auteurs', 'Payer, sans poursuivre personne', 'Aller en appel'] }),
      repondre: (p, c, rng) => {
        const k = enMilliers(p, 25);
        if (c === 0) { mouvement(p, 'arbitrage', -k); public_(p, -4); nomDuPresident(p, 1); acquerir(p, 'interdits', 'Fumigènes en tribune'); return 'Six interdictions de stade. La commission salue votre fermeté.'; }
        if (c === 1) { mouvement(p, 'arbitrage', -k); public_(p, 1); return 'Amende payée. La tribune a compris qu’elle avait de la chance.'; }
        if (rng.chance(0.4)) { public_(p, 2); return 'L’appel aboutit : l’amende est annulée pour vice de forme. La tribune y voit un encouragement.'; };
        mouvement(p, 'arbitrage', -Math.round(k * 1.6)); return `Appel rejeté : ${somme(Math.round(k * 1.6))} avec les frais.`;
      },
      silence: (p) => { mouvement(p, 'arbitrage', -enMilliers(p, 40)); return 'amende maximale, faute de réponse.'; },
    },
    proSerie: {
      possible: (p) => p.matchs.length > 2,
      delai: 700,
      ecrire: (p) => ({ de: 'Une plateforme de vidéo', objet: 'Une série dans votre vestiaire', texte: `Huit épisodes, une saison en immersion, caméras partout, même à la mi-temps. ${somme(enMilliers(p, 800))} pour le club.`, choix: ['Ouvrir toutes les portes', 'Oui, mais pas dans le vestiaire', 'Refuser'] }),
      repondre: (p, c) => {
        if (c === 0) { mouvement(p, 'droits TV', enMilliers(p, 800)); amb(p, -5); nomDuPresident(p, 3); acquerir(p, 'cameras', 'Une série dans votre vestiaire'); return 'Le premier épisode est un succès. Deux joueurs ne se parlent plus depuis le deuxième.'; }
        if (c === 1) { mouvement(p, 'droits TV', enMilliers(p, 300)); amb(p, -1); nomDuPresident(p, 1); return `Version sage, ${somme(enMilliers(p, 300))} : l’entraîneur respire.`; }
        amb(p, 4); return 'Le vestiaire reste le vestiaire. Le capitaine est venu vous serrer la main.';
      },
    },
    proDonnees: {
      possible: () => true,
      delai: 800,
      ecrire: () => ({ de: 'Le responsable informatique', objet: 'On a volé le fichier des abonnés', texte: 'Noms, adresses et numéros de téléphone de nos abonnés circulent depuis cette nuit. Pour l’instant, personne d’autre ne le sait.', choix: ['Prévenir tout de suite les abonnés', 'Attendre d’en savoir plus', 'Ne rien dire'] }),
      repondre: (p, c) => {
        if (c === 0) { mouvement(p, 'frais fixes', -enMilliers(p, 60)); public_(p, -2); nomDuPresident(p, 2); acquerir(p, 'ligneAbonnes', 'On a volé le fichier des abonnés'); return 'Des excuses claires, une ligne d’appel ouverte le jour même : la tempête passe vite.'; }
        if (c === 1) { public_(p, -5); return 'Un journaliste l’a su avant vos abonnés.'; }
        programmer(p, 'proDonneesSuite', 30); return 'Le fichier est dehors, et trois personnes au club le savent.';
      },
      silence: (p) => { public_(p, -6); return 'les abonnés l’ont appris par la presse.'; },
    },
    proDonneesSuite: {
      suite: true, possible: () => true,
      ecrire: () => ({ de: 'L’autorité de protection des données', objet: 'Pourquoi n’avez-vous rien dit ?', texte: 'Une plainte nous est parvenue. Le club connaissait la fuite et n’a prévenu personne.', choix: ['Reconnaître la faute', 'Accuser le prestataire'] }),
      repondre: (p, c, rng) => {
        const k = enMilliers(p, 300);
        if (c === 0) { mouvement(p, 'frais fixes', -k); public_(p, -6); return `Amende de ${somme(k)}, et des excuses en pleine page.`; }
        if (rng.chance(0.3)) { public_(p, -3); return 'Le prestataire règle l’affaire en silence.'; }
        mouvement(p, 'frais fixes', -Math.round(k * 1.5)); public_(p, -9); nomDuPresident(p, -4); return `Vos propres courriels vous contredisent : ${somme(Math.round(k * 1.5))} d’amende.`;
      },
    },
    proSelection: {
      possible: (p) => ['09', '10', '11', '03'].includes(p.date.slice(5, 7)) && effectif(p).some((j) => j.injuryDays === 0),
      delai: 150,
      ecrire: (p, rng) => {
        const j = [...effectif(p)].filter((x) => x.injuryDays === 0).sort((a, b) => playerAbility(b) - playerAbility(a))[rng.int(0, 2)] ?? effectif(p)[0]!;
        return { de: 'Le médecin du club', objet: `Convoqué, mais fragile [${j.id}]`, texte: `${nom(j)} est appelé en équipe nationale. Sa cuisse tire depuis dix jours. Il rêve d’y aller.`, choix: ['Le laisser partir', 'Demander qu’il ne joue qu’un match', 'Le déclarer forfait'] };
      },
      repondre: (p, c, rng, l) => {
        const j = joueurDe(p, l.objet);
        if (!chezNous(p, j)) return 'Le joueur n’est plus au club.';
        if (c === 0) { moral(j, 12); if (rng.chance(0.35)) { j.injuryDays = Math.max(j.injuryDays, 24); return `Il revient avec un maillot signé et une déchirure : trois semaines d’arrêt.`; } nomDuPresident(p, 1); return 'Deux matchs, un but, un sourire. Sa cote grimpe.'; }
        if (c === 1) { moral(j, 5); if (rng.chance(0.15)) { j.injuryDays = Math.max(j.injuryDays, 12); return 'Un seul match, mais celui de trop : douze jours d’arrêt.'; } return 'Le sélectionneur joue le jeu. Il revient entier.'; }
        moral(j, -18); return 'Il a regardé le match à la télévision, chez lui. Il ne vous a pas dit bonjour lundi.';
      },
    },
    proFondation: {
      possible: () => true,
      delai: 330,
      ecrire: (p) => ({ de: 'La fondation du club', objet: 'Un terrain dans un quartier oublié', texte: `Le petit terrain derrière les tours tombe en ruine. Pour ${somme(enMilliers(p, 120))}, le club peut le refaire et y envoyer ses entraîneurs deux fois par semaine.`, choix: ['Financer tout le projet', 'Chercher un partenaire pour partager', 'Pas cette saison'] }),
      repondre: (p, c, rng) => {
        const k = enMilliers(p, 120);
        if (c === 0) { mouvement(p, 'événements', -k); ville(p, 9); public_(p, 4); nomDuPresident(p, 2); acquerir(p, 'quartier', 'Un terrain dans un quartier oublié'); return 'Deux cents enfants à l’inauguration. L’un d’eux a déjà un sacré pied gauche.'; }
        if (c === 1) { if (rng.chance(0.65)) { mouvement(p, 'événements', -Math.round(k * 0.4)); ville(p, 5); acquerir(p, 'quartier', 'Un terrain dans un quartier oublié'); return 'Un partenaire prend la plus grosse part, et la photo.'; } ville(p, -1); return 'Personne ne s’est engagé : le projet attendra, et le quartier l’a appris.'; }
        ville(p, -3); return 'La fondation range le dossier. La ville s’en souviendra.';
      },
    },
    proVedette: {
      possible: (p) => enSaison(p) && !!matchRecent(p) && effectif(p).length > 15,
      delai: 130,
      ecrire: (p, rng) => {
        const j = rng.pick(effectif(p).filter((x) => ageDe(x, p.date) < 31));
        const quoi = rng.pick(['a été filmé en boîte de nuit à deux jours du match', 'a eu un accident avec sa voiture de sport, à trois heures du matin', 'a critiqué l’entraîneur sur ses réseaux, devant deux cent mille abonnés']);
        return { de: 'Le team manager', objet: `Encore lui [${j.id}]`, texte: `${nom(j)} ${quoi}. Les images tournent. Le vestiaire attend votre décision.`, choix: ['L’écarter du prochain match', 'Une amende et des excuses publiques', 'Régler cela en privé'] };
      },
      repondre: (p, c, _r, l) => {
        const j = joueurDe(p, l.objet);
        if (!chezNous(p, j)) return 'Le joueur n’est plus au club.';
        if (c === 0) { j.suspensionMatches += 1; moral(j, -14); amb(p, 4); return `${nom(j)} suivra le prochain match en tribune. Le groupe approuve.`; }
        if (c === 1) { mouvement(p, 'événements', Math.round((contratDe(p, j.id)?.salaire ?? 5_000) * 0.1)); moral(j, -7); amb(p, 1); public_(p, 1); return 'Un message d’excuses, relu trois fois par la cellule presse.'; }
        amb(p, -4); moral(j, 3); return 'Personne n’en saura rien. Sauf que tout le monde le sait déjà.';
      },
      silence: (p) => { amb(p, -5); return 'le vestiaire a compris que tout était permis.'; },
    },
  };
}
