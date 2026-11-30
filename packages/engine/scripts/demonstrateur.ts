/**
 * Reprise 0.67 · étape 2 : partie de démonstration (90 jours par défaut) et compte rendu en Markdown.
 * Usage : node --experimental-strip-types --no-warnings scripts/demonstrateur.ts [club=standard] [graine=demo-1] [jours=90] [implication=seuils]
 */
import { createCareerWorld, newCareer } from '../src/career.ts';
import { playDemo } from '../src/sim/demo.ts';

const [club = 'standard', seed = 'demo-1', days = '90', inv = 'seuils'] = process.argv.slice(2);
const c = newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Démo', now: '2026-11-29T00:00:00Z', involvement: inv as 'seuils' });
const r = playDemo(c, Number(days));
const fr = (d: string) => d.split('-').reverse().join('/');
const out: string[] = [];
out.push(`## ${c.world.clubs[club]!.name} · graine ${seed} · ${r.days} jours (${fr(r.from)} → ${fr(r.to)}) · ${inv}`, '');
out.push(`- Dossiers présentés : ${r.dossiersShown}, sur ${r.dossierKinds.length} sujets (${r.dossierKinds.join(', ')})`);
out.push(`- Dilemmes : ${r.dilemmas}, imprévus : ${r.surprises}, propositions chiffrées du staff : ${r.proposals}`);
out.push(`- Décisions déléguées ou tranchées par le staff : ${r.delegated}`);
out.push(`- Initiatives autonomes : ${r.initiatives.length}${r.initiatives.length ? ` (${[...new Set(r.initiatives.map((e) => e.title))].slice(0, 4).join(' ; ')})` : ''}`);
out.push(`- Effets différés appliqués : ${r.delayedEffects}`);
out.push(`- Actions de clubs rivaux : ${r.rivalActions.length}${r.rivalActions.length ? ` (${r.rivalActions.slice(0, 3).map((e) => e.title).join(' ; ')})` : ''}`);
out.push('', 'Fil des faits majeurs :', '');
for (const e of r.story) out.push(`- ${fr(e.date)} · ${e.title}${e.causes.length ? ' (suite d’un fait antérieur)' : ''}`);
console.log(out.join('\n'));
