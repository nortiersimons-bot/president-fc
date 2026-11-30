/**
 * Reconstruction, étape 0 : mesure de la boucle actuelle sur N jours (messages, décisions, initiatives du monde).
 * Usage : node --experimental-strip-types --no-warnings scripts/mesure-boucle.ts [club] [jours] [graine]
 */
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { decideDossier } from '../src/sim/engine.ts';

const club = process.argv[2] ?? 'westerlo';
const days = Number(process.argv[3] ?? 90);
const seed = process.argv[4] ?? 'mesure-1';
const inv = (process.argv[5] ?? 'seuils') as 'quotidien' | 'seuils' | 'stratege';
const c: Career = newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Mesure', now: '2026-11-29T00:00:00Z', involvement: inv });
const start = c.world.currentDate;
const kinds: Record<string, number> = {};
const proposalKinds: Record<string, number> = {};
const seen = new Set<number>();
let decisions = 0, stops: Record<string, number> = {};
const transfersBefore = Object.values(c.world.players).filter((p) => p.clubId).map((p) => `${p.id}:${p.clubId}`);
const coachBefore = Object.fromEntries(Object.values(c.world.clubs).map((k) => [k.id, k.staffIds.COACH]));
let n = 0;
const dil = new Set<string>(), sur = new Set<string>(), req = new Set<string>();
while (n < days && c.phase === 'season') {
  const r = advance(c, { kind: 'day' });
  n += Math.max(1, r.days);
  stops[r.stoppedBecause] = (stops[r.stoppedBecause] ?? 0) + 1;
  for (const d of c.dilemmas?.pending ?? []) dil.add(String((d as any).id) + (d as any).kind);
  if (c.surprises?.pending) sur.add(String(c.surprises.pending.id));
  for (const q of c.agenda?.requests ?? []) req.add(String((q as any).id) + (q as any).kind);
  for (const m of c.inbox) if (!seen.has(m.id)) { seen.add(m.id); kinds[m.kind] = (kinds[m.kind] ?? 0) + 1; }
  for (const d of c.sim?.dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff) ?? []) decideDossier(c, d.id, d.options[0]!.id);
  for (const p of pendingProposals(c)) { proposalKinds[p.kind] = (proposalKinds[p.kind] ?? 0) + 1; decisions++; decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' }); }
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') { m.blocking = false; decisions++; }
}
const moved = transfersBefore.filter((s) => { const [id, cl] = s.split(':'); return c.world.players[id!]?.clubId !== cl; }).length;
const coachChanges = Object.values(c.world.clubs).filter((k) => coachBefore[k.id] !== k.staffIds.COACH).length;
console.log(JSON.stringify({ club, start, end: c.world.currentDate, days: n, messages: seen.size, kinds, proposalKinds, decisions, stops,
  dilemmesProposes: dil.size, dilemmesKinds: [...dil].map((x) => x.replace(/^\d+/, '')), imprevus: sur.size, demandesRdv: req.size, reunions: c.boardroom?.meetings.length ?? 0,
  dossiers: (c.sim?.dossiers ?? []).map((d) => `${d.opened} ${d.kind} ${d.status}${d.choice ? ' ' + d.choice : ''}`),
  journal: { entrees: c.sim?.journal.length, majeures: c.sim?.journal.filter((e) => e.major).length, avecCause: c.sim?.journal.filter((e) => e.causes.length).length, initiatives: c.sim?.journal.filter((e) => e.by === 'initiative').length },
  effetsDifferes: { programmes: c.sim?.effects.length, appliques: c.sim?.effects.filter((e) => e.done).length },
  involvement: inv,
  world: { joueursQuiOntChangeDeClub: moved, clubsAyantChangeDEntraineur: coachChanges } }, null, 1));
