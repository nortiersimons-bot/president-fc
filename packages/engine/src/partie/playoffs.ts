/**
 * Play-offs de montée de la Challenger Pro League (format 2026-27) : le champion monte directement ; les équipes
 * classées de la 2e à la 5e place (équipes U23 exclues) jouent des demi-finales puis une finale en aller-retour pour
 * la deuxième place montante.
 */
import { enFrance } from '../pyramid/france.ts';
import { Rng } from '../rng.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Partie } from './types.ts';

function manche(rng: Rng, a: number, b: number): boolean {
  // Aller-retour : l'écart de force décide, avec une bonne part de hasard.
  return rng.chance(1 / (1 + Math.exp(-(a - b) * 1.4)));
}

/** Ligue 2 : les deux premiers montent. Le 4e et le 5e se départagent, le vainqueur va chez le 3e, puis défie le 16e de Ligue 1. */
function barragesFrancais(p: Partie, serie: string, refuses: ReadonlySet<string>): void {
  const table = seriesTable(p.pyramid, serie).map((r) => r.clubId).filter((id) => !refuses.has(id)), haut = Object.values(p.pyramid.series).find((s) => s.level === 1);
  const seizieme = haut ? seriesTable(p.pyramid, haut.id)[15]?.clubId : undefined; if (table.length < 5 || !seizieme) return;
  const [un, deux, trois, quatre, cinq] = table as [string, string, string, string, string], rng = Rng.fromSeed(`playoffs:${p.seed}:${p.pyramid.year}:${serie}`);
  const f = (id: string) => p.pyramid.clubs[id]!.strength, nom = (id: string) => p.pyramid.clubs[id]!.name;
  const premier = manche(rng, f(quatre) + 0.2, f(cinq)) ? quatre : cinq, finaliste = manche(rng, f(trois) + 0.2, f(premier)) ? trois : premier, monte = manche(rng, f(finaliste), f(seizieme));
  p.pyramid.montantsForces = { ...(p.pyramid.montantsForces ?? {}), [serie]: [un, deux, ...(monte ? [finaliste] : [])] };
  p.nouvelles.push({ date: p.date, type: 'saison', texte: `Barrages de Ligue 2 : ${nom(finaliste)} défie ${nom(seizieme)}, 16e de Ligue 1. ${monte ? `${finaliste === p.clubId ? 'Votre club monte' : `${nom(finaliste)} monte`} avec ${nom(un)} et ${nom(deux)}.` : `${seizieme === p.clubId ? 'Votre club reste' : `${nom(seizieme)} reste`} en Ligue 1. ${nom(un)} et ${nom(deux)} montent.`}` });
}

/** `refuses` : clubs sans licence, écartés de la montée ; le suivant au classement prend leur place. */
export function playOffsMontee(p: Partie, refuses: ReadonlySet<string> = new Set()): void {
  for (const s of Object.values(p.pyramid.series)) {
    if (s.level !== 2) continue;
    if (enFrance(p)) { barragesFrancais(p, s.id, refuses); continue; }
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
