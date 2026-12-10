/**
 * Le monde autour du club : les autres clubs de la série recrutent, changent d'entraîneur ou de président, fêtent
 * un anniversaire ; chaque série garde son palmarès. Les faits ont un effet réel (effectif renforcé, entraîneur
 * plus ou moins bon, ambitions nouvelles), ils ne sont pas que du décor.
 *
 * Cadence (réglage du jeu) : un fait au plus par lundi dans la série du club, plus les limogeages, qui suivent
 * les séries de défaites comme dans la réalité amateur (souvent après quatre ou cinq revers).
 */
import { Rng } from '../rng.ts';
import { generatePlayer } from '../world/generate.ts';
import type { Position } from '../world/types.ts';
import { weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Partie } from './types.ts';

export interface FaitMonde { date: string; clubId: string; texte: string }
export interface TitreSerie { annee: number; champion: string; nom: string }
export interface Monde {
  faits: FaitMonde[];
  /** Champions de chaque série, de la plus récente à la plus ancienne. */
  palmares: Record<string, TitreSerie[]>;
  /** Dernier changement de chaque club (pour ne pas enchaîner). */
  derniers: Record<string, string>;
}

export function assurerMonde(p: Partie): Monde {
  p.monde ??= { faits: [], palmares: {}, derniers: {} };
  return p.monde;
}

const PRENOMS = ['Marc', 'Didier', 'Philippe', 'Thierry', 'Pascal', 'Fabrice', 'Christophe', 'Vincent', 'Olivier', 'Luc'];
const NOMS = ['Lambert', 'Dubois', 'Leclercq', 'Hermans', 'Jacobs', 'Wauters', 'Lemaire', 'Michaux', 'Collard', 'Gérard'];
const POSTES: Position[] = ['ST', 'CB', 'CM', 'W', 'GK', 'FB', 'DM', 'AM'];
const POSTE_FR: Record<string, string> = { ST: 'un attaquant', CB: 'un défenseur central', CM: 'un milieu', W: 'un ailier', GK: 'un gardien', FB: 'un latéral', DM: 'un milieu défensif', AM: 'un meneur de jeu' };

function rngOf(p: Partie, tag: string): Rng {
  return Rng.fromSeed(`monde:${p.seed}:${p.date}:${tag}`);
}

function ajouter(p: Partie, clubId: string, texte: string): void {
  const m = assurerMonde(p);
  m.faits.push({ date: p.date, clubId, texte });
  m.faits = m.faits.slice(-40);
  m.derniers[clubId] = p.date;
}

function defaitesDeSuite(p: Partie, clubId: string): number {
  const row = seriesTable(p.pyramid, p.seriesId).find((r) => r.clubId === clubId);
  let n = 0;
  for (const f of [...(row?.form ?? [])].reverse()) { if (f === 'D') n++; else break; }
  return n;
}

/** Chaque lundi : la vie des autres clubs de la série. */
export function mondeJour(p: Partie): void {
  if (weekday(p.date) !== 1) return;
  const serie = p.pyramid.series[p.seriesId];
  if (!serie) return;
  const m = assurerMonde(p);
  const autres = serie.clubIds.filter((id) => id !== p.clubId);
  const rng = rngOf(p, 'lundi');
  const nom = (id: string) => p.pyramid.clubs[id]?.short ?? id;
  const recent = (id: string, jours: number) => {
    const d = m.derniers[id];
    return !!d && Date.parse(p.date) - Date.parse(d) < jours * 86_400_000;
  };
  // Limogeages : une série noire coûte sa place à l'entraîneur.
  for (const id of autres) {
    const d = defaitesDeSuite(p, id);
    if (d >= 4 && !recent(id, 60) && rng.chance(0.35 + (d - 4) * 0.2)) {
      const c = p.coaches[id];
      const nouveau = `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`;
      if (c) c.tactics = Math.max(1, Math.min(20, Math.round(c.tactics + rng.normal(0.8, 2))));
      ajouter(p, id, `${nom(id)} se sépare de son entraîneur après ${d} défaites de suite. ${nouveau} reprend l’équipe.`);
      return;
    }
  }
  if (!autres.length || !rng.chance(0.3)) return;
  const id = rng.pick(autres);
  if (recent(id, 45)) return;
  const club = p.pyramid.clubs[id]!;
  const table = seriesTable(p.pyramid, p.seriesId);
  const rang = table.findIndex((r) => r.clubId === id) + 1;
  const mois = Number(p.date.slice(5, 7));
  const r = rng.next();
  if ((mois === 1 || mois === 2 || mois >= 7 && mois <= 8) && r < 0.5) {
    // Mercato : le club recrute un joueur un peu au-dessus de son niveau.
    const poste = rng.pick(POSTES);
    if (p.squads[id]) {
      const pid = `j-${p.nextPlayer++}`;
      p.players[pid] = generatePlayer(rng, pid, poste, club.strength + 0.8, p.date, id);
      p.squads[id]!.push(pid);
    }
    club.strength = Math.round((club.strength + 0.15) * 100) / 100;
    ajouter(p, id, `${nom(id)} recrute ${POSTE_FR[poste]}${rang && rang <= 3 ? ' pour tenir son rang' : rang > table.length - 3 ? ' pour se sauver' : ''}.`);
    return;
  }
  // Une équipe B dépend de son club : pas de président, de fête ni d'école à elle.
  if (club.reserveOf) return;
  if (r < 0.65) {
    const nouveau = `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`;
    const ambitieux = rng.chance(0.5);
    club.strength = Math.round((club.strength + (ambitieux ? 0.25 : -0.1)) * 100) / 100;
    ajouter(p, id, ambitieux
      ? `${nom(id)} a un nouveau président, ${nouveau}, qui promet de l’argent et parle de montée.`
      : `${nom(id)} change de président : ${nouveau} veut d’abord assainir les comptes.`);
    return;
  }
  if (r < 0.8) {
    ajouter(p, id, `${nom(id)} inaugure ${rng.pick(['un nouvel éclairage', 'une buvette rénovée', 'un terrain synthétique', 'une tribune couverte'])}.`);
    return;
  }
  if (r < 0.9) {
    ajouter(p, id, `${nom(id)} fête ses ${rng.pick([50, 75, 90, 100, 110, 125])} ans : grande fête au stade ce week-end.`);
    return;
  }
  ajouter(p, id, `${nom(id)} lance une école des jeunes${rng.chance(0.5) ? ' avec le soutien de sa commune' : ''}.`);
}

/** Fin de saison : le champion de chaque série entre au palmarès. */
export function mondeFinSaison(p: Partie): void {
  const m = assurerMonde(p);
  const annee = p.pyramid.year;
  for (const s of Object.values(p.pyramid.series)) {
    const t = seriesTable(p.pyramid, s.id);
    const premier = t[0];
    if (!premier || premier.played === 0) continue;
    const l = (m.palmares[s.id] ??= []);
    if (l[0]?.annee === annee) continue;
    l.unshift({ annee, champion: premier.clubId, nom: p.pyramid.clubs[premier.clubId]?.name ?? premier.clubId });
    if (l.length > 15) l.length = 15;
  }
}
