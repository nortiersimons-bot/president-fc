/**
 * Transformation v2 · lot B : la boucle quotidienne sur 90 jours.
 * Identité de chaque jour, occasions d'interaction par semaine, pas de rafale de dossiers.
 * Usage : node --experimental-strip-types --no-warnings scripts/rythme-quotidien.ts
 */
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { decideDossier } from '../src/sim/engine.ts';
import { dayView } from '../src/daily.ts';
import { sceneView } from '../src/scene.ts';

const RUNS: [string, string][] = [['westerlo', 'r1'], ['genk', 'r2'], ['oh-leuven', 'r3'], ['standard', 'r4'], ['dender', 'r5'], ['club-brugge', 'r6']];
const rows: string[] = [];
let fails = 0;
for (const [club, seed] of RUNS) {
  const c: Career = newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Banc', now: '2026-11-29T00:00:00Z' });
  const kinds: Record<string, number> = {};
  const seenD = new Set<number>(), seenR = new Set<string>(), seenW = new Set<string>();
  const weeks: number[] = []; const dossiersWeek: number[] = [];
  let occ = 0, dos = 0, empty = 0;
  for (let i = 0; i < 90 && c.phase === 'season'; i++) {
    const v = dayView(c);
    if (!v.identity.label) empty++;
    kinds[v.identity.kind] = (kinds[v.identity.kind] ?? 0) + 1;
    // Occasions : dossier ouvert, demande de rendez-vous, personne ou joueur qui vient vous voir.
    for (const d of c.sim?.dossiers ?? []) if (!seenD.has(d.id) && !d.routedToStaff) { seenD.add(d.id); occ++; dos++; }
    for (const q of c.agenda?.requests ?? []) if (!seenR.has(q.id)) { seenR.add(q.id); occ++; }
    const sv = sceneView(c);
    for (const p of [...sv.people.filter((x) => x.waiting), ...sv.players]) { const k = `${p.id}:${p.waiting}`; if (!seenW.has(k)) { seenW.add(k); occ++; } }
    if (i % 7 === 6) { weeks.push(occ); dossiersWeek.push(dos); occ = 0; dos = 0; }
    for (const d of c.sim?.dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff) ?? []) if (d.deadline <= c.world.currentDate) decideDossier(c, d.id, d.options[0]!.id);
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
    advance(c, { kind: 'day' });
  }
  const mean = weeks.reduce((a, b) => a + b, 0) / weeks.length;
  const maxDos = Math.max(...dossiersWeek);
  const quiet = weeks.filter((w) => w === 0).length;
  const ok = empty === 0 && mean >= 1.5 && mean <= 6 && maxDos <= 4;
  if (!ok) fails++;
  rows.push(`${ok ? '✓' : '✗'} ${club.padEnd(12)} occasions/semaine ${mean.toFixed(1)} (semaines : ${weeks.join(' ')}) · dossiers max/semaine ${maxDos} · semaines sans occasion ${quiet} · jours : ${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}`);
}
console.log(rows.join('\n'));
console.log(fails ? `${fails} club(s) hors des bornes (1,5 à 6 occasions par semaine, 4 dossiers au plus par semaine, aucun jour sans identité)` : 'tout est dans les bornes');
process.exit(fails ? 1 : 0);
