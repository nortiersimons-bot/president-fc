/**
 * Play-offs de montée de la Challenger Pro League (format 2026-27) : le champion monte directement ; les équipes
 * classées de la 2e à la 5e place (équipes U23 exclues) jouent des demi-finales puis une finale en aller-retour pour
 * la deuxième place montante.
 */
import { Rng } from '../rng.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Partie } from './types.ts';

function manche(rng: Rng, a: number, b: number): boolean {
  // Aller-retour : l'écart de force décide, avec une bonne part de hasard.
  return rng.chance(1 / (1 + Math.exp(-(a - b) * 1.4)));
}

/** `refuses` : clubs sans licence, écartés de la montée ; le suivant au classement prend leur place. */
export function playOffsMontee(p: Partie, refuses: ReadonlySet<string> = new Set()): void {
  for (const s of Object.values(p.pyramid.series)) {
    if (s.level !== 2) continue;
    const table = seriesTable(p.pyramid, s.id).filter((r) => !p.pyramid.clubs[r.clubId]?.u23 && !refuses.has(r.clubId));
    if (table.length < 5) continue;
    const [champion, a, b, c, d] = table.slice(0, 5).map((r) => r.clubId);
    const rng = Rng.fromSeed(`playoffs:${p.seed}:${p.pyramid.year}:${s.id}`);
    const f = (id: string) => p.pyramid.clubs[id]!.strength;
    const nom = (id: string) => p.pyramid.clubs[id]!.name;
    const demi1 = manche(rng, f(a!), f(d!)) ? a! : d!;
    const demi2 = manche(rng, f(b!), f(c!)) ? b! : c!;
    const vainqueur = manche(rng, f(demi1), f(demi2)) ? demi1 : demi2;
    p.pyramid.montantsForces = { ...(p.pyramid.montantsForces ?? {}), [s.id]: [champion!, vainqueur] };
    const engage = [a, b, c, d].includes(p.clubId);
    p.nouvelles.push({
      date: p.date, type: 'saison',
      texte: `Play-offs de montée (${s.name}) : demi-finales ${nom(a!)}-${nom(d!)} et ${nom(b!)}-${nom(c!)}, finale ${nom(demi1)}-${nom(demi2)}. ${vainqueur === p.clubId ? 'Votre club monte !' : `${nom(vainqueur)} accompagne ${nom(champion!)} en Pro League.`}${engage && vainqueur !== p.clubId ? ' Votre club est éliminé.' : ''}`,
    });
  }
}
