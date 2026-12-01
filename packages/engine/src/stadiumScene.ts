/**
 * Transformation v2 · lot D : le stade en scène, d'après l'état de la partie.
 *
 * Pour un match à domicile joué (ou, à défaut, le dernier) : remplissage de chaque tribune d'après l'affluence réelle
 * du match, ambiance par tribune (groupes de supporters), panneaux des partenaires sous contrat (noms connus
 * seulement), tribune fermée pendant des travaux en cours, incidents notés ce jour-là au journal. Rien n'est ajouté
 * pour faire joli : une tribune vide reste vide, un partenaire inconnu n'a pas de panneau.
 */
import type { Career } from './career.ts';
import { myFixtures } from './career.ts';
import { campusOf } from './campus.ts';
import { stadiumOf } from './finance/stadium.ts';
import { stadiumSectors, type Sector } from './stadiumLife.ts';
import { simOf } from './sim/core.ts';
import type { IsoDate } from './world/types.ts';

export interface StadiumSceneView {
  name: string;
  capacity: number;
  /** Le match montré : celui demandé, sinon le dernier match à domicile ; null avant le premier. */
  match: { id: string; date: IsoDate; opponent: string; attendance: number; fill: number; turnedAway: number } | null;
  sectors: Sector[];
  ambiance: { value: number; label: string };
  /** Partenaires dont le nom est connu, sous contrat à la date du match. */
  boards: string[];
  /** Nom commercial du stade, s'il y en a un sous contrat. */
  naming: string | null;
  /** Chantier du stade en cours : places fermées. */
  works: { label: string; closedSeats: number; opening: IsoDate | null } | null;
  /** Incidents en tribune ce jour-là (journal). */
  incidents: { title: string; detail: string }[];
  /** Le bâtiment (niveau, état, chantier) : pour son illustration. */
  building: { level: number; state: number; works: boolean };
}

export const ambianceLabel = (v: number) => (v >= 70 ? 'Ambiance de fête' : v >= 55 ? 'Bonne ambiance' : v >= 40 ? 'Ambiance tiède' : v >= 28 ? 'Tribunes crispées' : 'Tribunes hostiles');

export function stadiumScene(c: Career, fixtureId?: string): StadiumSceneView {
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  const played = myFixtures(c).filter((x) => x.result && x.homeId === c.clubId && !x.neutral && x.attendance !== undefined).sort((a, b) => b.date.localeCompare(a.date));
  const fx = (fixtureId ? played.find((x) => x.id === fixtureId) : undefined) ?? played[0];
  const sectors = stadiumSectors(c, fx?.id);
  const date = fx?.date ?? c.world.currentDate;
  const opp = fx ? c.world.clubs[fx.awayId] : undefined;
  const cap = club.stadiumCapacity;
  const home = sectors.filter((s) => s.id !== 'visiteurs' && s.present > 0);
  const amb = home.length ? Math.round(home.reduce((a, s) => a + s.mood * s.present, 0) / home.reduce((a, s) => a + s.present, 0)) : 50;
  const contracts = (f.partners ?? []).filter((k) => k.start <= date && k.end >= date);
  const boards = [...new Set(contracts.filter((k) => k.partner && k.kind !== 'naming').map((k) => k.partner!))];
  const naming = contracts.find((k) => k.kind === 'naming')?.stadiumName ?? contracts.find((k) => k.kind === 'naming')?.partner ?? null;
  const proj = stadiumOf(f).projects.find((p) => p.phase === 'works' && (p.worksStart ?? '9999') <= date);
  const b = campusOf(c).buildings.find((x) => x.id === 'stade');
  const incidents = (simOf(c).journal ?? []).filter((e) => e.kind === 'incident' && e.date === date).map((e) => ({ title: e.title, detail: e.detail ?? '' }));
  return {
    name: club.stadiumName ?? `Stade de ${club.city}`,
    capacity: cap,
    match: fx && opp ? { id: fx.id, date: fx.date, opponent: opp.shortName ?? opp.name, attendance: fx.attendance!, fill: cap ? fx.attendance! / cap : 0, turnedAway: fx.turnedAway ?? 0 } : null,
    sectors,
    ambiance: { value: amb, label: ambianceLabel(amb) },
    boards,
    naming,
    works: proj ? { label: proj.label, closedSeats: proj.closedDuringWorks, opening: proj.opening } : null,
    incidents: fx ? incidents : [],
    building: { level: b?.level ?? 1, state: Math.round(b?.state ?? 70), works: !!b?.works },
  };
}
