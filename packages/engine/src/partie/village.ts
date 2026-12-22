/**
 * Les gens du village (ou du quartier, plus haut) : l'échevin des sports, le journaliste local, l'ancien président,
 * le supporter de toujours et le patron du café d'en face. Ils reviennent, ils jugent, et ils se souviennent de ce
 * que le président a fait : chaque souvenir pèse sur leur relation et colore ce qu'ils disent le lundi.
 */
import { Rng } from '../rng.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { addDays, weekday } from '../world/dates.ts';
import { effetGeste, motUsure } from './gestes.ts';
import type { Partie } from './types.ts';
import { enPro } from './grandclub.ts';
import { assurerVie } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { seriesTable } from '../pyramid/season.ts';

export type RoleVillage = 'echevin' | 'journaliste' | 'ancien' | 'doyen' | 'cafetier';
export const ROLES_VILLAGE: RoleVillage[] = ['echevin', 'journaliste', 'ancien', 'doyen', 'cafetier'];

export const TITRES_VILLAGE: Record<RoleVillage, { titre: string; texte: string }> = {
  echevin: { titre: 'Échevin des sports', texte: 'Tient les clés du terrain communal et des subsides.' },
  journaliste: { titre: 'Correspondant du journal local', texte: 'Écrit sur le club chaque semaine ; ses articles font l’humeur des supporters.' },
  ancien: { titre: 'Ancien président', texte: 'A tenu le club pendant des années ; son avis compte encore au comité.' },
  doyen: { titre: 'Supporter de toujours', texte: 'Au bord du terrain depuis cinquante ans ; les autres supporters l’écoutent.' },
  cafetier: { titre: 'Patron du café d’en face', texte: 'Accueille l’après-match quand la buvette ferme ; sponsor ou concurrent selon les jours.' },
};

const TITRES_FEMININS: Record<RoleVillage, string> = {
  echevin: 'Échevine des sports', journaliste: 'Correspondante du journal local', ancien: 'Ancienne présidente', doyen: 'Supportrice de toujours', cafetier: 'Patronne du café d’en face',
};

/** Les mêmes rôles autour d'un club professionnel. */
const TITRES_PRO: Partial<Record<RoleVillage, { titre: string; feminin: string; texte: string }>> = {
  echevin: { titre: 'Échevin des sports', feminin: 'Échevine des sports', texte: 'Tient les permis, les abords du stade et une partie des subsides.' },
  journaliste: { titre: 'Journaliste attitré du club', feminin: 'Journaliste attitrée du club', texte: 'Couvre le club tous les jours ; ses articles font l’humeur des supporters.' },
  ancien: { titre: 'Ancien président', feminin: 'Ancienne présidente', texte: 'A dirigé le club pendant des années ; son avis pèse encore au conseil d’administration.' },
  doyen: { titre: 'Porte-parole des supporters', feminin: 'Porte-parole des supporters', texte: 'Parle au nom des clubs de supporters ; quand il se fâche, la tribune suit.' },
  cafetier: { titre: 'Patron du café des supporters', feminin: 'Patronne du café des supporters', texte: 'Son établissement est plein les soirs de match ; il entend tout avant vous.' },
};
export const texteHabitant = (p: Partie, role: RoleVillage): string => (enPro(p) ? TITRES_PRO[role]?.texte : undefined) ?? TITRES_VILLAGE[role].texte;

/** Titre de l'habitant, accordé à son prénom et à la taille du club. */
export function titreHabitant(h: Habitant, p?: Partie): string {
  const pro = p && enPro(p) ? TITRES_PRO[h.role] : undefined;
  if (pro) return estPrenomFeminin(h.nom) ? pro.feminin : pro.titre;
  return estPrenomFeminin(h.nom) ? TITRES_FEMININS[h.role] : TITRES_VILLAGE[h.role].titre;
}

export interface Souvenir { date: string; texte: string; delta: number }
export interface Habitant { role: RoleVillage; nom: string; relation: number; souvenirs: Souvenir[]; dernierMot?: string }
export interface Village { habitants: Record<RoleVillage, Habitant>; paroles: { date: string; role: RoleVillage; texte: string }[] }

const PRENOMS = ['Claude', 'Dominique', 'Camille', 'Michel', 'Josiane', 'René', 'Christiane', 'André', 'Monique', 'Guy', 'Martine', 'Albert', 'Ghislaine', 'Marcel', 'Jacqueline', 'Freddy'];
const NOMS = ['Deprez', 'Lambert', 'Leroy', 'Hubert', 'Collard', 'Delvaux', 'Pirard', 'Renard', 'Bastin', 'Mahieu', 'Paquet', 'Wauters', 'Gobert', 'Dumont'];

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function assurerVillage(p: Partie): Village {
  if (p.village) return p.village;
  const rng = Rng.fromSeed(`village:${p.seed}:${p.clubId}`);
  const habitants = {} as Record<RoleVillage, Habitant>;
  for (const role of ROLES_VILLAGE) habitants[role] = { role, nom: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, relation: rng.int(40, 65), souvenirs: [] };
  p.village = { habitants, paroles: [] };
  return p.village;
}

export function habitant(p: Partie, role: RoleVillage): Habitant {
  return assurerVillage(p).habitants[role];
}

/** Un souvenir : la relation bouge, et l'habitant en reparlera. L'échevin entraîne la relation avec la commune. */
export function souvenir(p: Partie, role: RoleVillage, texte: string, delta: number): void {
  const h = habitant(p, role);
  h.relation = clamp(h.relation + delta);
  if (role === 'echevin') { const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation + delta); h.relation = v.commune.relation; }
  h.souvenirs.push({ date: p.date, texte, delta });
  if (h.souvenirs.length > 12) h.souvenirs.shift();
  if (role === 'doyen') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + delta * 0.3); }
  if (role === 'ancien') { const v = assurerVie(p); v.comite.confiance = clamp(v.comite.confiance + delta * 0.25); }
}

function humeurDe(h: Habitant): 'bon' | 'neutre' | 'mauvais' {
  return h.relation >= 62 ? 'bon' : h.relation <= 35 ? 'mauvais' : 'neutre';
}

/** Ce qu'ils disent, selon la relation, les résultats et ce dont ils se souviennent. */
function parole(p: Partie, h: Habitant, rng: Rng): string | null {
  const derniers = p.matchs.slice(-3).map((m) => {
    const dom = m.homeId === p.clubId;
    const [a, b] = dom ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals];
    return a > b ? 1 : a < b ? -1 : 0;
  });
  const serie = derniers.length === 3 && derniers.every((x) => x === -1) ? 'defaites' : derniers.length === 3 && derniers.every((x) => x === 1) ? 'victoires' : null;
  const mem = h.souvenirs.filter((s) => addDays(s.date, 120) >= p.date).at(-1);
  const rappel = mem && rng.chance(0.5) ? ` Il y a eu ${mem.texte.charAt(0).toLowerCase() + mem.texte.slice(1).replace(/\.$/, '')} : ${mem.delta > 0 ? 'on ne l’oublie pas' : 'ça reste en travers'}.` : '';
  const ton = humeurDe(h);
  switch (h.role) {
    case 'doyen':
      if (serie === 'defaites') return ton === 'bon' ? '« Trois de suite… On a connu pire, on remontera. »' : '« Trois défaites. De mon temps, le président descendait au vestiaire. »';
      if (serie === 'victoires') return '« Ça faisait longtemps que je n’avais plus vu jouer comme ça. »';
      return ton === 'mauvais' ? `« Le club n’est plus ce qu’il était. »${rappel}` : rappel ? `«${rappel} »` : null;
    case 'ancien':
      if (serie === 'defaites') return ton === 'bon' ? '« Il faut laisser travailler le président. »' : '« Moi, à sa place, j’aurais déjà changé quelque chose. » (répété au comité)';
      return ton === 'mauvais' && rng.chance(0.4) ? `« On ne gère pas un club comme une entreprise. »${rappel}` : null;
    case 'journaliste':
      if (serie) return serie === 'victoires' ? '« Le club est sur une belle série, je fais un papier cette semaine. »' : ton === 'mauvais' ? '« Mon prochain article sera sévère. »' : '« Je parlerai des blessés plutôt que du président. »';
      return rappel ? `«${rappel} »` : null;
    case 'echevin':
      return ton === 'mauvais' && rng.chance(0.5) ? `« La commune attend un peu plus de collaboration. »${rappel}` : ton === 'bon' && rng.chance(0.3) ? '« Si vous avez besoin du terrain annexe, demandez. »' : null;
    case 'cafetier':
      return ton === 'bon' && rng.chance(0.3) ? '« Les joueurs sont les bienvenus après le match, la première tournée est pour moi. »' : ton === 'mauvais' && rng.chance(0.3) ? enPro(p) ? '« Vos salons me prennent mes clients. »' : '« Votre buvette me prend mes clients. »' : null;
  }
}

/** Ce qu'on dit quand rien de marquant ne s'est passé : la place au classement, la saison, la vie du club. */
function generale(p: Partie, h: Habitant, rng: Rng): string | null {
  const t = seriesTable(p.pyramid, p.seriesId);
  const pos = t.findIndex((r) => r.clubId === p.clubId) + 1;
  if (!pos || !p.matchs.length) return null;
  const haut = pos <= 3, bas = pos > t.length - 3;
  const ton = humeurDe(h);
  const lignes: Record<RoleVillage, string[]> = {
    doyen: haut ? ['« Si on monte, je paie ma tournée au café. »', `« ${pos}e ! Je n’ose pas y croire. »`] : bas ? ['« Il va falloir se battre jusqu’au bout. »', '« On a déjà connu la descente, on n’a pas envie de recommencer. »'] : ['« Une saison tranquille, ça repose aussi. »'],
    journaliste: haut ? ['« Les lecteurs veulent un portrait du buteur. »'] : bas ? ['« La rédaction me demande un papier sur le maintien. »'] : ['« Je cherche une belle histoire au club pour le supplément du week-end. »'],
    ancien: haut ? [ton === 'mauvais' ? '« Ils ont de la chance, c’est tout. »' : '« Je reconnais que c’est du bon travail. »'] : bas ? ['« De mon temps, on ne traînait pas en bas du classement. »'] : ['« Le comité devrait penser aux installations. »'],
    echevin: ['« La commune suit le club de près. »', enPro(p) ? '« Les riverains m’écrivent après chaque match. Pensez aux parkings. »' : '« Le terrain doit être libéré pour la fête de quartier en juin, n’oubliez pas. »'],
    cafetier: [haut ? '« Depuis que vous gagnez, le café ne désemplit pas le dimanche soir. »' : '« Le dimanche soir, c’est calme au café. »'],
  };
  return rng.chance(0.7) ? rng.pick(lignes[h.role]) : null;
}

/** Le lundi : un habitant prend la parole ; les relations retournent doucement vers leur neutre. */
export function villageJour(p: Partie): void {
  if (weekday(p.date) !== 1) return;
  const vil = assurerVillage(p);
  for (const h of Object.values(vil.habitants)) h.relation += (50 - h.relation) * 0.01;
  // Une commune oublie : les faveurs comme les fâcheries s'effacent peu à peu.
  const commune = assurerVie(p).commune;
  commune.relation = Math.round((commune.relation + (50 - commune.relation) * 0.03) * 100) / 100;
  vil.habitants.echevin.relation = assurerVie(p).commune.relation; // l'échevin, c'est la commune
  const rng = Rng.fromSeed(`parole:${p.seed}:${p.date}`);
  if (!rng.chance(0.6)) return;
  const h = vil.habitants[rng.pick(ROLES_VILLAGE)];
  const t = parole(p, h, rng) ?? generale(p, h, rng);
  if (!t) return;
  h.dernierMot = p.date;
  vil.paroles.push({ date: p.date, role: h.role, texte: t });
  if (vil.paroles.length > 20) vil.paroles.shift();
  // Le journaliste fait l'humeur des supporters ; l'ancien président celle du comité.
  if (h.role === 'journaliste') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + (humeurDe(h) === 'bon' ? 1 : humeurDe(h) === 'mauvais' ? -1 : 0)); }
  if (h.role === 'ancien' && humeurDe(h) === 'mauvais') { const v = assurerVie(p); v.comite.confiance = clamp(v.comite.confiance - 1); }
}

/** Aller boire un verre avec quelqu'un (une fois par mois et par personne) : la relation remonte un peu. */
export function rendreVisite(p: Partie, role: RoleVillage): { ok: boolean; texte: string } {
  const h = habitant(p, role);
  const derniere = h.souvenirs.filter((s) => s.texte.startsWith('Une visite')).at(-1);
  if (derniere && addDays(derniere.date, 30) > p.date) return { ok: false, texte: `Vous avez déjà vu ${h.nom} ce mois-ci.` };
  souvenir(p, role, 'Une visite du président', effetGeste(p, `visite:${role}`, 5));
  return { ok: true, texte: `${h.nom} apprécie que vous soyez passé.${motUsure(p, `visite:${role}`)}` };
}
