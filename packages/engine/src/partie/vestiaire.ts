/**
 * Vie du vestiaire : capitaine, ambiance, absences avec motif, situations à trancher par le président.
 */
import { elanCabine } from './cabine.ts';
import { liensDuGroupe } from './groupes.ts';
import { dateDuMatch } from './horaire.ts';
import { absentsExamens } from './quotidien.ts';
import { effetStaff } from './responsables.ts';
import { Rng } from '../rng.ts';
import { enMilliers, enPro, somme } from './grandclub.ts';
import { addDays, weekday } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import { acquerir } from './acquis.ts';
import type { Partie } from './types.ts';
import { ageDe, promettre, tempsDeJeu } from './mercato.ts';
import { assurerStade } from './stade.ts';
import { mouvement, peutPayer } from './vie.ts';
import { noterSujet, semaineChargee } from './rythme.ts';

export type TypeSituation = 'dispute' | 'retards' | 'temps' | 'fete' | 'mariage' | 'douches' | 'jeune' | 'musique' | 'blague' | 'cagnotte' | 'clans' | 'rituel';

export interface Situation { id: string; type: TypeSituation; joueurs: string[]; date: string }

export interface Vestiaire {
  capitaine: string | null;
  /** Ambiance de 0 à 100. */
  ambiance: number;
  situation: Situation | null;
  derniere?: string;
  /** Absences prévues : date du match → joueurs. */
  conges: Record<string, string[]>;
  /** Petites histoires de vestiaire déjà vécues cette saison. */
  vues?: { annee: number; types: TypeSituation[] };
  nextId: number;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

/** Le plus ancien des bons joueurs porte le brassard. */
function capitaineNaturel(p: Partie, ids: string[]): string | null {
  const cap = ids.map((id) => p.players[id]!).filter(Boolean)
    .sort((a, b) => (ageDe(b, p.date) + playerAbility(b)) - (ageDe(a, p.date) + playerAbility(a)))[0];
  return cap?.id ?? null;
}

export function assurerVestiaire(p: Partie): Vestiaire {
  if (p.vestiaire) return p.vestiaire;
  const ids = p.squads[p.clubId] ?? [];
  p.vestiaire = { capitaine: capitaineNaturel(p, ids), ambiance: 60, situation: null, conges: {}, nextId: 1 };
  return p.vestiaire;
}

export function choisirCapitaine(p: Partie, id: string): void {
  const v = assurerVestiaire(p);
  if (!(p.squads[p.clubId] ?? []).includes(id) || v.capitaine === id) return;
  const ancien = v.capitaine ? p.players[v.capitaine] : undefined;
  if (ancien) ancien.morale = clamp(ancien.morale - 8);
  v.capitaine = id;
  const j = p.players[id]!;
  j.morale = clamp(j.morale + 8);
}

/** Bonus de match lié à l'ambiance (−2 à +2), nul pour un groupe ordinaire. */
export function bonusAmbiance(p: Partie): number {
  const v = p.vestiaire;
  if (!v) return 0;
  return Math.round(clamp((v.ambiance - 70) / 12, -2, 2) * 10) / 10;
}

const MOTIFS_ADULTES = ['travail', 'garde de nuit', 'enfant malade', 'mariage d’un proche', 'vacances', 'déménagement', 'communion de la filleule'];
const MOTIFS_JEUNES = ['examens', 'travail étudiant', 'voyage scolaire', 'malade'];

/** Motif d'une absence (stable pour un joueur et une date). */
export function motifAbsence(p: Partie, id: string, date: string): string {
  const j = p.players[id];
  const rng = Rng.fromSeed(`motif:${p.seed}:${id}:${date}`);
  if (p.vies?.papa?.id === id && p.vies.papa.date === date) return 'naissance';
  if (absentsExamens(p, date).includes(id)) return 'examens';
  return j && ageDe(j, date) <= 21 ? rng.pick(MOTIFS_JEUNES) : rng.pick(MOTIFS_ADULTES);
}

/** Congés accordés pour un jour de match. */
export function congesDuJour(p: Partie, date: string): string[] {
  return p.vestiaire?.conges[date] ?? [];
}

interface Choix { label: string; effet: (p: Partie, s: Situation) => string }
interface Fiche { titre: (p: Partie, s: Situation) => string; texte: (p: Partie, s: Situation) => string; choix: Choix[] }

/** Un même sujet ne se raconte pas toujours avec les mêmes mots. */
const varier = (s: Situation, textes: string[]) => textes[Number(s.id.replace(/\D/g, '')) % textes.length]!;
const nom = (p: Partie, id: string) => { const j = p.players[id]; return j ? `${j.firstName} ${j.lastName}` : 'Un joueur'; };
const moral = (p: Partie, id: string, d: number) => { const j = p.players[id]; if (j) j.morale = clamp(j.morale + d); };
const amb = (p: Partie, d: number) => { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + d); };

export const SITUATIONS: Record<TypeSituation, Fiche> = {
  dispute: {
    titre: (p, s) => `Accrochage entre ${nom(p, s.joueurs[0]!)} et ${nom(p, s.joueurs[1]!)}`,
    texte: (_p, s) => varier(s, ['Le ton est monté à l’entraînement, il a fallu les séparer. Le groupe attend votre réaction.', 'Un tacle de trop à l’entraînement, puis des mots de trop sous la douche. Le vestiaire s’est tu quand vous êtes entré.', 'Ils se disputent le même poste depuis des semaines. Mardi, ça a fini par une bousculade devant tout le monde.']),
    choix: [
      { label: 'Les sanctionner tous les deux', effet: (p, s) => { s.joueurs.forEach((id) => moral(p, id, -10)); amb(p, 4); return 'Sanction acceptée : le groupe apprécie la fermeté.'; } },
      { label: 'Les réunir pour en parler', effet: (p, s) => { const ok = Rng.fromSeed(`dispute:${p.seed}:${s.id}`).chance(0.6); s.joueurs.forEach((id) => moral(p, id, ok ? 4 : -4)); amb(p, ok ? 5 : -3); return ok ? 'Ils se serrent la main. L’affaire est close.' : 'La discussion tourne court : la tension reste.'; } },
      { label: 'Laisser couler', effet: (p) => { amb(p, -6); return 'Rien n’est réglé et ça se sent dans le vestiaire.'; } },
    ],
  },
  retards: {
    titre: (p, s) => `${nom(p, s.joueurs[0]!)} arrive toujours en retard`,
    texte: (_p, s) => varier(s, ['Troisième retard à l’entraînement ce mois-ci. Le capitaine vous en parle.', 'Mardi, il est arrivé quand les autres rangeaient les ballons. L’entraîneur vous laisse trancher.', '« Un embouteillage », dit-il à chaque fois. Il habite à huit cents mètres du terrain.']),
    choix: [
      { label: 'Amende de 20 € (caisse des joueurs)', effet: (p, s) => { moral(p, s.joueurs[0]!, -6); amb(p, 3); mouvement(p, 'événements', 20); return 'L’amende tombe, le message passe.'; } },
      { label: 'Simple avertissement', effet: (p, s) => { moral(p, s.joueurs[0]!, -2); amb(p, 1); return 'Il promet de faire attention.'; } },
      { label: 'Fermer les yeux', effet: (p) => { amb(p, -2); acquerir(p, 'fetards', 'Un retard sur lequel on a fermé les yeux'); return 'D’autres commencent à arriver en retard.'; } },
    ],
  },
  temps: {
    titre: (p, s) => `${nom(p, s.joueurs[0]!)} veut plus de temps de jeu`,
    texte: (p, s) => `Il a joué ${Math.round(tempsDeJeu(p, s.joueurs[0]!) * 100)} % des minutes. Il parle d’aller voir ailleurs en fin de saison.`,
    choix: [
      { label: 'Lui promettre une place de titulaire', effet: (p, s) => { promettre(p, s.joueurs[0]!, 'titulaire'); moral(p, s.joueurs[0]!, 15); return 'Il est content. Il faudra tenir parole.'; } },
      { label: 'Lui dire de se battre à l’entraînement', effet: (p, s) => { moral(p, s.joueurs[0]!, -5); return 'Il l’entend, mais reste frustré.'; } },
      { label: 'Lui proposer de jouer en réserve', effet: (p, s) => { moral(p, s.joueurs[0]!, p.reserve?.active ? 3 : -8); return p.reserve?.active ? 'Il accepte de se relancer en réserve.' : 'Le club n’a pas de réserve : il le prend mal.'; } },
    ],
  },
  fete: {
    titre: () => 'Les joueurs veulent fêter la victoire au bar',
    texte: (_p, s) => varier(s, ['Après le match, le groupe propose une troisième mi-temps. Le club offre une tournée ?', 'Ça chante encore sous la douche. Le capitaine passe la tête par la porte : « Président, une tournée ? »']),
    choix: [
      { label: 'Offrir une tournée (80 €)', effet: (p) => { if (!peutPayer(p, 80)) return 'La caisse est vide : pas de tournée.'; mouvement(p, 'buvette', -80); amb(p, 8); return 'Belle soirée : le groupe vit bien.'; } },
      { label: 'Les laisser payer eux-mêmes', effet: (p) => { mouvement(p, 'buvette', 60); amb(p, 2); return 'La soirée fait tourner le bar.'; } },
    ],
  },
  mariage: {
    titre: (p, s) => `${nom(p, s.joueurs[0]!)} demande congé pour le prochain match`,
    texte: (_p, s) => varier(s, ['Il est témoin à un mariage le jour du prochain match.', 'Sa fille est baptisée le jour du prochain match. Il est venu vous le demander lui-même.', 'Il a des places pour le concert de sa vie, le jour du prochain match. Il préfère vous le dire franchement.']),
    choix: [
      { label: 'Accepter', effet: (p, s) => { const d = prochainMatchDate(p); if (d) (assurerVestiaire(p).conges[d] ??= []).push(s.joueurs[0]!); moral(p, s.joueurs[0]!, 8); return 'Il sera absent, mais il vous en remercie.'; } },
      { label: 'Refuser : le club passe d’abord', effet: (p, s) => { moral(p, s.joueurs[0]!, -20); amb(p, -2); return 'Il jouera, la tête ailleurs.'; } },
    ],
  },
  douches: {
    titre: () => 'Plus d’eau chaude dans les douches',
    texte: () => 'Les joueurs se plaignent : douches froides après l’entraînement depuis une semaine.',
    choix: [
      { label: 'Faire venir le chauffagiste (350 €)', effet: (p) => { if (!peutPayer(p, 350)) return 'Pas assez en caisse pour le chauffagiste.'; mouvement(p, 'travaux', -350); const e = assurerStade(p).installations.vestiaires; e.etat = clamp(e.etat + 15); amb(p, 4); return 'L’eau chaude est revenue.'; } },
      { label: 'Demander à un bénévole de bricoler', effet: (p) => { const ok = Rng.fromSeed(`douches:${p.seed}:${p.date}`).chance(0.5); amb(p, ok ? 2 : -5); return ok ? 'Le bricolage tient. Pour l’instant.' : 'Le bricolage n’a rien donné : ça râle.'; } },
      { label: 'Attendre', effet: (p) => { amb(p, -7); return 'Le froid s’installe aussi dans le groupe.'; } },
    ],
  },
  jeune: {
    titre: (p, s) => `Le père de ${nom(p, s.joueurs[0]!)} vient vous voir`,
    texte: () => 'Il trouve que son fils mérite sa chance en équipe première et le fait savoir à la buvette.',
    choix: [
      { label: 'Promettre des minutes', effet: (p, s) => { promettre(p, s.joueurs[0]!, 'rotation'); moral(p, s.joueurs[0]!, 10); amb(p, -2); return 'Le père est satisfait. Certains anciens grincent des dents.'; } },
      { label: 'C’est l’entraîneur qui décide', effet: (p, s) => { moral(p, s.joueurs[0]!, -4); amb(p, 2); return 'Le père repart mécontent, le vestiaire apprécie.'; } },
    ],
  },
  musique: {
    titre: (p, s) => `${nom(p, s.joueurs[0]!)} et ${nom(p, s.joueurs[1]!)} se disputent l’enceinte`,
    texte: (_p, s) => varier(s, ['L’un veut du rap, l’autre des chansons de mariage. Dimanche, l’équipe est entrée sur le terrain sans avoir choisi, et ça s’est vu.', 'Deux enceintes, deux musiques, un seul vestiaire. L’entraîneur fait sa causerie dans le couloir.']),
    choix: [
      { label: 'Un tour chacun, tiré au sort', effet: (p, s) => { s.joueurs.forEach((id) => moral(p, id, 2)); amb(p, 3); return 'Le sort a choisi l’accordéon. On a gagné, alors on n’ose plus changer.'; } },
      { label: 'Plus de musique du tout', effet: (p, s) => { s.joueurs.forEach((id) => moral(p, id, -8)); amb(p, -3); for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.form = Math.min(5, j.form + 0.3); } return 'Un silence de bibliothèque. On écoute mieux la causerie, on sourit moins.'; } },
      { label: 'C’est le capitaine qui choisit', effet: (p) => { const c = assurerVestiaire(p).capitaine; if (c) moral(p, c, 8); amb(p, 1); return 'Le capitaine a pris l’enceinte sous le bras. Il a des goûts terribles, mais c’est le capitaine.'; } },
    ],
  },
  blague: {
    titre: (p, s) => `La blague de trop sur ${nom(p, s.joueurs[0]!)}`,
    texte: (_p, s) => varier(s, ['Ses vêtements ont fini dans la fontaine de la place. Tout le monde a ri. Lui est rentré chez lui en survêtement, sans un mot.', 'On a changé le nom sur son casier, son téléphone et sa voiture. La vidéo tourne dans tout le village. Il ne l’a pas trouvée drôle.']),
    choix: [
      { label: 'Exiger des excuses devant le groupe', effet: (p, s) => { moral(p, s.joueurs[0]!, 12); moral(p, s.joueurs[1]!, -6); amb(p, 2); return 'Des excuses bafouillées, puis une vraie poignée de main.'; } },
      { label: 'Lui laisser préparer sa vengeance', effet: (p, s) => { const ok = Rng.fromSeed(`blague:${p.seed}:${s.id}`).chance(0.6); moral(p, s.joueurs[0]!, ok ? 10 : -4); amb(p, ok ? 6 : -7); return ok ? 'Une semaine plus tard, douze paires de chaussures étaient collées au plafond. Le groupe n’a jamais été aussi uni.' : 'Sa vengeance est allée trop loin aussi. On ne rit plus du tout.'; } },
      { label: 'Ce sont des histoires de vestiaire', effet: (p, s) => { moral(p, s.joueurs[0]!, -16); amb(p, -2); return 'Il vient, il joue, il repart. Il ne reste plus jamais boire un verre.'; } },
    ],
  },
  cagnotte: {
    titre: () => 'Le groupe veut partir ensemble en juin',
    texte: () => 'Le capitaine a une boîte à chaussures, une fente découpée au couteau et un projet : quatre jours tous ensemble en fin de saison. Il manque presque tout.',
    choix: [
      { label: 'Mettre la main à la poche', effet: (p) => { const k = enPro(p) ? enMilliers(p, 30) : 300; if (!peutPayer(p, k)) { amb(p, -2); return 'La caisse est vide. Le capitaine a refermé la boîte sans rien dire.'; } mouvement(p, 'événements', -k); acquerir(p, 'voyage', 'La cagnotte du voyage'); amb(p, 3); return `${somme(k)} dans la boîte. Depuis, on parle du voyage à chaque entraînement.`; } },
      { label: 'Un euro par but, payé par vous', effet: (p) => { amb(p, 4); for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.form = Math.min(5, j.form + 0.2); } return 'La boîte est posée au bord du terrain. Même les défenseurs montent.'; } },
      { label: 'On verra si on gagne', effet: (p) => { amb(p, -4); return 'La boîte est restée vide au milieu de la table. On la regarde.'; } },
    ],
  },
  clans: {
    titre: () => 'Deux tables au repas d’équipe',
    texte: (p, s) => `D’un côté les anciens, de l’autre les nouveaux. ${nom(p, s.joueurs[0]!)} mange debout, entre les deux, pour ne vexer personne.`,
    choix: [
      { label: 'Placer tout le monde vous-même', effet: (p, s) => { moral(p, s.joueurs[0]!, 8); amb(p, 3); return 'Des petits cartons avec les prénoms, comme à un mariage. On a râlé, puis on a parlé.'; } },
      { label: 'Confier chaque nouveau à un ancien', effet: (p) => { const ok = Rng.fromSeed(`clans:${p.seed}:${p.date}`).chance(0.65); amb(p, ok ? 7 : -3); return ok ? 'Un mois plus tard, on ne sait plus qui est nouveau.' : 'Deux anciens ont refusé, et ça s’est su.'; } },
      { label: 'Ils sont adultes', effet: (p, s) => { moral(p, s.joueurs[0]!, -6); amb(p, -6); return 'Dimanche, les passes aussi restaient à la même table.'; } },
    ],
  },
  rituel: {
    titre: (p, s) => `${nom(p, s.joueurs[0]!)} ne joue plus sans son maillot d’avant`,
    texte: (_p, s) => varier(s, ['Il a marqué avec, il y a trois ans. Depuis, il le porte sous l’autre, et il ne l’a jamais lavé. Le vestiaire demande votre aide.', 'Il est troué, il a une odeur, et il lui porte bonheur. L’arbitre a menacé de l’exclure.']),
    choix: [
      { label: 'Le faire laver en cachette', effet: (p, s) => { const ok = Rng.fromSeed(`rituel:${p.seed}:${s.id}`).chance(0.5); moral(p, s.joueurs[0]!, ok ? 3 : -18); amb(p, ok ? 5 : 1); return ok ? 'Il n’a rien remarqué. Le vestiaire respire, vraiment.' : 'Il l’a senti tout de suite. Enfin, il n’a plus rien senti.'; } },
      { label: 'Lui en faire coudre un neuf avec un morceau de l’ancien', effet: (p, s) => { moral(p, s.joueurs[0]!, 14); mouvement(p, 'matériel', enPro(p) ? -400 : -40); return 'Il l’a embrassé. Le carré de tissu est cousu sur le cœur.'; } },
      { label: 'Le règlement, c’est le règlement', effet: (p, s) => { moral(p, s.joueurs[0]!, -14); amb(p, 2); return 'Il joue sans. Il touche son épaule vide avant chaque corner.'; } },
    ],
  },
};

/** Les mêmes tensions dans un vestiaire professionnel, avec d'autres mots et d'autres sommes. */
const SITUATIONS_PRO: Partial<Record<TypeSituation, Fiche>> = {
  retards: {
    titre: (p, s) => `${nom(p, s.joueurs[0]!)} arrive toujours en retard`,
    texte: (_p, s) => varier(s, ['Troisième retard à la causerie ce mois-ci. Le règlement intérieur prévoit une amende, encore faut-il l’appliquer.', 'Le petit-déjeuner du groupe est à neuf heures. Il est arrivé à dix, casque sur les oreilles.']),
    choix: [
      { label: 'Appliquer le règlement : amende', effet: (p, s) => { const k = enMilliers(p, 5); moral(p, s.joueurs[0]!, -6); amb(p, 3); mouvement(p, 'événements', k); return `Amende de ${somme(k)}, versée à la fondation du club.`; } },
      { label: 'Une remarque en privé', effet: (p, s) => { moral(p, s.joueurs[0]!, -2); amb(p, 1); return 'Il promet de changer de réveil.'; } },
      { label: 'Fermer les yeux', effet: (p) => { amb(p, -2); acquerir(p, 'fetards', 'Un retard sur lequel on a fermé les yeux'); return 'Pour quelques mois, le règlement intérieur ne vaut plus grand-chose.'; } },
    ],
  },
  fete: {
    titre: () => 'Le groupe demande deux jours de repos',
    texte: (_p, s) => varier(s, ['Après la victoire, le capitaine vient plaider la cause des joueurs. L’entraîneur, lui, voulait une séance dès demain.', 'Belle victoire, longue série de matchs : le groupe voudrait voir sa famille. L’entraîneur vous laisse arbitrer.']),
    choix: [
      { label: 'Accorder les deux jours', effet: (p) => { amb(p, 8); for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.form = Math.max(-5, j.form - 0.4); } return 'Le vestiaire applaudit. Il faudra relancer la machine jeudi.'; } },
      { label: 'Un seul jour', effet: (p) => { amb(p, 2); return 'Un compromis : personne n’est ravi, personne n’est fâché.'; } },
      { label: 'Séance demain matin', effet: (p) => { amb(p, -5); for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.form = Math.min(5, j.form + 0.4); } return 'Neuf heures sur la pelouse. Les visages sont fermés, les jambes sont là.'; } },
    ],
  },
  douches: {
    titre: () => 'Les joueurs se plaignent des installations',
    texte: () => 'Bains froids en panne, salle de musculation trop petite : le capitaine a fait la liste. Il a joué dans des clubs mieux équipés.',
    choix: [
      { label: 'Moderniser l’espace de soins', effet: (p) => { const k = enMilliers(p, 85); if (!peutPayer(p, k)) return 'La caisse ne le permet pas.'; mouvement(p, 'travaux', -k); const e = assurerStade(p).installations.vestiaires; e.etat = clamp(e.etat + 25); amb(p, 5); return `Travaux lancés dans la semaine (${somme(k)}). Le capitaine n’en revient pas.`; } },
      { label: 'Réparer l’essentiel', effet: (p) => { mouvement(p, 'travaux', -enMilliers(p, 12)); amb(p, 1); return 'Les bains fonctionnent. Pour le reste, on verra cet été.'; } },
      { label: 'Leur répondre qu’on gagne sur la pelouse', effet: (p) => { amb(p, -7); return 'La phrase a fait le tour du vestiaire. Pas comme vous l’espériez.'; } },
    ],
  },
  jeune: {
    titre: (p, s) => `L’entourage de ${nom(p, s.joueurs[0]!)} s’impatiente`,
    texte: () => 'Son père et son conseiller demandent un rendez-vous : un club étranger lui promet du temps de jeu tout de suite.',
    choix: [
      { label: 'Promettre des minutes', effet: (p, s) => { promettre(p, s.joueurs[0]!, 'rotation'); moral(p, s.joueurs[0]!, 10); amb(p, -2); return 'L’entourage repart satisfait. Certains anciens grincent des dents.'; } },
      { label: 'C’est l’entraîneur qui décide', effet: (p, s) => { moral(p, s.joueurs[0]!, -5); amb(p, 2); return 'Le conseiller prend note. Le vestiaire apprécie.'; } },
    ],
  },
};

const ficheDe = (p: Partie, t: TypeSituation): Fiche => (enPro(p) ? SITUATIONS_PRO[t] : undefined) ?? SITUATIONS[t];

function prochainMatchDate(p: Partie): string | null {
  for (const [k, r] of (p.pyramid.rounds[p.seriesId] ?? []).entries()) {
    if (dateDuMatch(p, k, r.date) >= addDays(p.date, -1) && r.matches.some((m) => (m[0] === p.clubId || m[1] === p.clubId) && m[2] < 0)) return dateDuMatch(p, k, r.date);
  }
  return null;
}

/** Chaque jour : l'ambiance suit le moral, une situation de temps en temps (le mercredi). */
export function vestiaireJour(p: Partie): void {
  const v = assurerVestiaire(p);
  const ids = p.squads[p.clubId] ?? [];
  if (!v.capitaine || !ids.includes(v.capitaine)) {
    // Le capitaine est parti : le groupe en désigne un autre, que le président peut changer.
    v.capitaine = capitaineNaturel(p, ids);
    if (v.capitaine) p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom(p, v.capitaine)} porte désormais le brassard. Vous pouvez choisir un autre capitaine (Effectif › Joueurs).` });
  }
  const moy = ids.reduce((a, id) => a + (p.players[id]?.morale ?? 50), 0) / Math.max(1, ids.length);
  const cap = v.capitaine ? p.players[v.capitaine] : undefined;
  const cible = moy + (cap ? (cap.morale - 50) * 0.1 + 3 : -5) + elanCabine(p);
  v.ambiance = clamp(v.ambiance + (cible - v.ambiance) * 0.05);
  if (weekday(p.date) !== 3 || v.situation) return;
  if ((v.derniere && addDays(v.derniere, 9) > p.date) || semaineChargee(p)) return;
  const rng = Rng.fromSeed(`situation:${p.seed}:${p.date}`);
  if (!rng.chance(0.55 * (1 - 0.4 * effetStaff(p, 'teamManager')))) return; // le team manager désamorce
  const joueurs = ids.map((id) => p.players[id]!).filter(Boolean);
  if (joueurs.length < 2) return;
  const types: TypeSituation[] = p.cabine?.charte?.regles.includes('heure') && p.cabine.charte.tenue >= 40 ? ['dispute', 'mariage'] : ['dispute', 'retards', 'mariage'];
  // Le reste de la vie d'un groupe : une fois par saison et par sujet, pas plus.
  const vues = v.vues?.annee === p.pyramid.year ? v.vues.types : [];
  for (const t of ['musique', 'blague', 'cagnotte', 'clans', 'rituel'] as TypeSituation[]) if (!vues.includes(t) && (t !== 'cagnotte' || ['11', '12', '01', '02', '03'].includes(p.date.slice(5, 7)))) types.push(t);
  const frustres = joueurs.filter((j) => tempsDeJeu(p, j.id) < 0.3 && p.matchs.length >= 4);
  if (frustres.length) types.push('temps', 'temps');
  const jeunes = joueurs.filter((j) => ageDe(j, p.date) <= 20 && tempsDeJeu(p, j.id) < 0.4);
  if (jeunes.length) types.push('jeune');
  const der = p.matchs.at(-1);
  if (der && der.date >= addDays(p.date, -4)) {
    const dom = der.homeId === p.clubId;
    if ((dom ? der.result.homeGoals - der.result.awayGoals : der.result.awayGoals - der.result.homeGoals) > 0) types.push('fete');
  }
  if (assurerStade(p).installations.vestiaires.etat < 50) types.push('douches', 'douches');
  const type = rng.pick(types);
  const choisir = (liste: typeof joueurs) => rng.pick(liste).id;
  const j1 = type === 'temps' ? choisir(frustres) : type === 'jeune' ? choisir(jeunes) : choisir(joueurs);
  if (['musique', 'blague', 'cagnotte', 'clans', 'rituel'].includes(type)) v.vues = { annee: p.pyramid.year, types: [...vues, type] };
  let j2 = choisir(joueurs);
  if (j2 === j1) j2 = joueurs.find((j) => j.id !== j1)!.id;
  // On se dispute d'abord avec celui qu'on ne supporte pas.
  const froid = type === 'dispute' ? liensDuGroupe(p, joueurs.map((j) => j.id)).filter((l) => l.v < 0)[Number(p.date.slice(8)) % 3] : undefined;
  v.situation = { id: `sit${v.nextId++}`, type, joueurs: froid ? [froid.a, froid.b] : type === 'dispute' || type === 'musique' || type === 'blague' ? [j1, j2] : [j1], date: p.date };
  v.derniere = p.date;
  noterSujet(p);
}

export function ficheSituation(p: Partie): { titre: string; texte: string; choix: string[] } | null {
  const s = p.vestiaire?.situation;
  if (!s) return null;
  const f = ficheDe(p, s.type);
  return { titre: f.titre(p, s), texte: f.texte(p, s), choix: f.choix.map((c) => c.label) };
}

/** Trancher la situation en cours. */
export function trancher(p: Partie, index: number): string | null {
  const v = assurerVestiaire(p);
  const s = v.situation;
  if (!s) return null;
  const c = ficheDe(p, s.type).choix[index];
  if (!c) return null;
  v.situation = null;
  const texte = c.effet(p, s);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${ficheDe(p, s.type).titre(p, s)} : ${texte}` });
  return texte;
}

/** Humeur d'un joueur, pour l'affichage. */
export function humeur(p: Partie, id: string): 'content' | 'frustré' | 'neutre' {
  const j = p.players[id];
  if (!j) return 'neutre';
  const promis = p.mercato?.promesses[id];
  const tj = tempsDeJeu(p, id);
  if (j.morale < 35 || (promis === 'titulaire' && tj < 0.5 && p.matchs.length >= 4)) return 'frustré';
  if (j.morale >= 65) return 'content';
  return 'neutre';
}

/** Situation non tranchée depuis une semaine : l'ambiance en pâtit et elle se règle d'elle-même. */
export function situationOubliee(p: Partie): void {
  const v = p.vestiaire;
  if (v?.situation && addDays(v.situation.date, 7) <= p.date) {
    v.ambiance = clamp(v.ambiance - 4);
    v.situation = null;
  }
}
