/**
 * Briefing du président : une seule synthèse par semaine, classée par urgence, au lieu de messages éparpillés.
 * Chaque point dit ce qui se passe, par rapport à quoi (objectif, seuil, échéance), et où agir.
 */
import { frDate } from './world/context.ts';
import { boardOf, projectedShortfall } from './board.ts';
import { leagueRulesFor } from './competition/rules.ts';
import { standingsFor } from './competition/season.ts';
import { formatEuros } from './money.ts';
import { pendingDilemmas } from './dilemmas.ts';
import { ACTORS, grudge, territoryOf, type ActorId } from './territory.ts';
import { PROJECTS } from './territory.ts';
import { isOwnerMode, wealth } from './owner.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export type BriefingLevel = 'urgent' | 'watch' | 'ok';
export type BriefingArea = 'Sport' | 'Finances' | 'Dossiers' | 'Gouvernance' | 'Territoire' | 'Vestiaire' | 'Échéances';
/** Où le joueur peut agir (onglet de l'application). */
export type BriefingTarget = 'home' | 'standings' | 'club:finances' | 'club:owner' | 'club:territory' | 'club:squad' | 'club:image' | 'club:press' | 'club:wealth';

export interface BriefingItem { level: BriefingLevel; area: BriefingArea; text: string; target?: BriefingTarget }
export interface Briefing { weekOf: IsoDate; items: BriefingItem[]; urgent: number; watch: number }

const ORDER: Record<BriefingLevel, number> = { urgent: 0, watch: 1, ok: 2 };
const fr = (d: IsoDate) => frDate(d).slice(0, 5);
function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
function monday(d: IsoDate): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  return addDays(d, -((t.getUTCDay() + 6) % 7));
}

export function weeklyBriefing(c: Career): Briefing {
  const w = c.world;
  const d = w.currentDate;
  const id = c.clubId;
  const items: BriefingItem[] = [];
  const add = (level: BriefingLevel, area: BriefingArea, text: string, target?: BriefingTarget) => items.push(target ? { level, area, text, target } : { level, area, text });

  // Sport : classement par rapport à l'objectif, forme, prochain match.
  const div = w.clubs[id]!.divisionId;
  const league = c.season.competitions.find((k) => k.kind === 'league' && k.divisionId === div);
  const mine = c.season.fixtures.filter((f) => f.homeId === id || f.awayId === id);
  const played = mine.filter((f) => f.result && f.competitionId === league?.id);
  if (league && played.length) {
    const rows = standingsFor(c.season, league.id);
    const pos = rows.findIndex((r) => r.clubId === id) + 1;
    const obj = boardOf(c).objective.position;
    const danger = pos > rows.length - leagueRulesFor(c.world).relegatedCount;
    const form = mine.filter((f) => f.result).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3).map((f) => {
      const us = f.homeId === id ? f.result!.homeGoals : f.result!.awayGoals;
      const them = f.homeId === id ? f.result!.awayGoals : f.result!.homeGoals;
      return us > them ? 'V' : us < them ? 'D' : 'N';
    }).reverse().join(' ');
    // En début de saison, le classement bouge trop pour sonner l'alarme : au plus « à surveiller » avant la 6e journée.
    const early = played.length < 6;
    add((danger || pos > obj + 3) && !early ? 'urgent' : pos > obj ? 'watch' : 'ok', 'Sport', `${pos}e, objectif ${obj}e${danger ? ', zone de relégation' : ''}. Forme : ${form}.`, 'standings');
  }
  const next = mine.filter((f) => !f.result && f.date >= d).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (next) {
    const home = next.homeId === id;
    add('ok', 'Sport', `Prochain match le ${fr(next.date)} ${home ? 'à domicile contre' : 'à'} ${w.clubs[home ? next.awayId : next.homeId]?.name ?? ''}.`);
  }

  // Finances : trésorerie et prévision du DAF à un mois.
  const f = w.finance[id]!;
  const gap = projectedShortfall(c);
  if (gap > 0) add('urgent', 'Finances', `Le DAF prévoit un découvert au-delà de ce que tolère la banque d’ici un mois : ${formatEuros(gap)} à trouver.`, 'club:finances');
  else if (f.cash < 0) add('watch', 'Finances', `Trésorerie négative (${formatEuros(f.cash)}), encore dans la tolérance de la banque.`, 'club:finances');
  else add('ok', 'Finances', `Trésorerie ${formatEuros(f.cash)}, pas de tension prévue sur un mois.`, 'club:finances');

  // Dossiers en attente.
  const props = c.proposals.filter((p) => p.status === 'pending').length;
  const dil = pendingDilemmas(c).length;
  const iv = c.press?.interviews.filter((i) => i.status === 'pending').length ?? 0;
  if (props + dil) add('urgent', 'Dossiers', `${props + dil} décision${props + dil > 1 ? 's' : ''} attend${props + dil > 1 ? 'ent' : ''} au bureau${props ? ` dont ${props} dossier${props > 1 ? 's' : ''} du staff` : ''}.`, 'home');
  if (iv) add('watch', 'Dossiers', `${iv} demande${iv > 1 ? 's' : ''} d’interview sans réponse.`, 'club:press');

  // Gouvernance.
  const b = boardOf(c);
  if (isOwnerMode(c)) {
    const wv = wealth(c);
    const months = Number.isFinite(wv.runwayMonths) ? Math.round(wv.runwayMonths) : null;
    if (c.owner!.distressSince) add('urgent', 'Gouvernance', `Vos comptes personnels sont à découvert : vendez un bien ou empruntez avant la vente d’office.`, 'club:wealth');
    else if (months !== null && months < 6) add('watch', 'Gouvernance', `Vos liquidités personnelles couvrent ${months} mois de train de vie et d’échéances.`, 'club:wealth');
  } else if (b.confidence < 30) add('urgent', 'Gouvernance', `Confiance de l’actionnaire ${b.confidence}/100 : votre mandat est menacé.`, 'club:owner');
  else if (b.confidence < 50) add('watch', 'Gouvernance', `Confiance de l’actionnaire ${b.confidence}/100.`, 'club:owner');

  // Territoire : la relation la plus tendue et les rancunes récentes.
  if (c.territory) {
    const t = territoryOf(c);
    const ids = Object.keys(ACTORS) as ActorId[];
    const low = ids.sort((a, b2) => t.relations[a] - t.relations[b2])[0]!;
    const v = Math.round(t.relations[low]);
    const g = grudge(c, low);
    if (v < 30) add('urgent', 'Territoire', `${ACTORS[low].label} : relation ${v}/100${g ? `, ils n’ont pas oublié (${g.text.toLowerCase()})` : ''}.`, 'club:territory');
    else if (v < 42) add('watch', 'Territoire', `${ACTORS[low].label} : relation ${v}/100.`, 'club:territory');
  }

  // Vestiaire.
  const players = w.clubs[id]!.playerIds.map((p) => w.players[p]!).filter(Boolean);
  if (players.length) {
    const avg = Math.round(players.reduce((a, p) => a + p.morale, 0) / players.length);
    const sad = players.filter((p) => p.morale < 40).length;
    const hurt = players.filter((p) => p.injuryDays > 0).length;
    add(avg < 45 || sad >= 4 ? 'urgent' : sad || hurt >= 4 ? 'watch' : 'ok', 'Vestiaire', `Moral moyen ${avg}/100${sad ? `, ${sad} joueur${sad > 1 ? 's' : ''} mécontent${sad > 1 ? 's' : ''}` : ''}${hurt ? `, ${hurt} blessé${hurt > 1 ? 's' : ''}` : ''}.`, 'club:squad');
  }

  // Échéances à 30 jours : engagements et chantiers locaux.
  const soon = addDays(d, 30);
  for (const k of c.commitments?.list ?? []) if (k.status === 'open' && k.dueOn <= soon) add('watch', 'Échéances', `Promesse à tenir avant le ${fr(k.dueOn)} : ${k.text.toLowerCase()}.`, 'club:press');
  for (const r of c.territory?.projects ?? []) if (r.status === 'running' && r.doneOn <= soon) add('ok', 'Échéances', `Livraison prévue le ${fr(r.doneOn)} : ${PROJECTS.find((p) => p.id === r.id)?.label.toLowerCase()}.`, 'club:territory');

  items.sort((a, b2) => ORDER[a.level] - ORDER[b2.level]);
  return { weekOf: monday(d), items, urgent: items.filter((x) => x.level === 'urgent').length, watch: items.filter((x) => x.level === 'watch').length };
}

/** Texte du message du lundi : seulement ce qui demande de l'attention, le reste est sur l'accueil. */
export function briefingMessage(c: Career): { title: string; body: string } {
  const b = weeklyBriefing(c);
  const hot = b.items.filter((x) => x.level !== 'ok');
  const title = hot.length ? `Briefing du lundi : ${b.urgent ? `${b.urgent} urgence${b.urgent > 1 ? 's' : ''}` : ''}${b.urgent && b.watch ? ', ' : ''}${b.watch ? `${b.watch} point${b.watch > 1 ? 's' : ''} à surveiller` : ''}` : 'Briefing du lundi : rien d’alarmant';
  const body = (hot.length ? hot : b.items.slice(0, 3)).map((x) => `${x.level === 'urgent' ? '⚠ ' : ''}${x.area} : ${x.text}`).join('\n');
  return { title, body };
}
