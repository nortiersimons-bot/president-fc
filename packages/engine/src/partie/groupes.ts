/**
 * Qui s'entend avec qui. Les amitiés et les tensions naissent de l'âge, du pays, du poste et des caractères ; elles ne changent que si le
 * président s'en mêle. Quand un joueur s'en va en pleine saison, ses amis accusent le coup, et le plus proche peut vouloir le suivre.
 */
import { enFrance } from '../pyramid/france.ts';
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player } from '../world/types.ts';
import { promesseAvenir } from './convocation.ts';
import { effetGeste } from './gestes.ts';
import { ageDe, assurerMercato } from './mercato.ts';
import { caractereJoueur } from './mots.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { niveau, type Resultat } from './vie.ts';

export interface Lien { a: string; b: string; /** De -100 (ils ne se parlent plus) à 100 (inséparables). */ v: number }
export interface Groupes { /** Ce que le président a changé entre deux joueurs. */ mod: Record<string, number>; vus: string[]; /** Un ami veut suivre celui qui est parti. */ suivre?: { id: string; parti: string; jusqua: string }; essais?: Record<string, string> }
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const cle = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const nomDe = (p: Partie, id: string) => { const j = p.players[id]; return j ? `${j.firstName} ${j.lastName}` : 'un ancien joueur'; };
export const assurerGroupes = (p: Partie): Groupes => (p.groupes ??= { mod: {}, vus: [...(p.squads[p.clubId] ?? [])] });

export const AMI = 45;
export const TENSION = -50;
function affinite(p: Partie, a: Player, b: Player): number {
  const [x, y] = a.id < b.id ? [a, b] : [b, a], r = Rng.fromSeed(`affinite:${p.seed}:${x.id}:${y.id}`), cx = caractereJoueur(p, x.id), cy = caractereJoueur(p, y.id);
  let v = r.normal(0, 27) + 8 - Math.min(18, Math.abs(ageDe(x, p.date) - ageDe(y, p.date)) * 2);
  if (x.nationality === y.nationality && x.nationality !== (enFrance(p) ? 'France' : 'Belgique')) v += 22;
  if (cx === 'fier' && cy === 'fier') v -= 26; else if (cx === 'meneur' && cy === 'meneur') v -= 14; else if (cx === 'meneur' || cy === 'meneur') v += 6;
  if (x.position === y.position) v += cx === 'fier' || cy === 'fier' ? -12 : 5;
  return clamp(Math.round(v + (p.groupes?.mod[cle(x.id, y.id)] ?? 0)), -100, 100);
}
/** Tous les liens qui comptent dans le groupe : les amitiés et les tensions. */
export function liensDuGroupe(p: Partie, ids: readonly string[] = p.squads[p.clubId] ?? []): Lien[] {
  const l = ids.map((id) => p.players[id]!).filter(Boolean), out: Lien[] = [];
  for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) { const v = affinite(p, l[i]!, l[k]!); if (v >= AMI || v <= TENSION) out.push({ a: l[i]!.id, b: l[k]!.id, v }); }
  return out.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
}
export function liensDe(p: Partie, id: string, ids?: readonly string[]): { amis: string[]; tensions: string[] } {
  const eff = ids ?? p.squads[p.clubId] ?? [], j = p.players[id]; if (!j) return { amis: [], tensions: [] };
  const l = eff.filter((x) => x !== id && p.players[x]).map((x) => ({ x, v: affinite(p, j, p.players[x]!) }));
  return { amis: l.filter((y) => y.v >= AMI).sort((a, b) => b.v - a.v).map((y) => y.x), tensions: l.filter((y) => y.v <= TENSION).sort((a, b) => a.v - b.v).map((y) => y.x) };
}

/** Les faire asseoir à la même table. Un essai toutes les deux semaines pour chaque duo. */
export function reconcilier(p: Partie, a: string, b: string): Resultat {
  const g = assurerGroupes(p), k = cle(a, b), der = g.essais?.[k];
  if (der && addDays(der, 14) > p.date) return { ok: false, texte: 'Ils viennent d’en parler. Laissez passer un peu de temps.' };
  (g.essais ??= {})[k] = p.date;
  const r = Rng.fromSeed(`table:${p.seed}:${k}:${p.date}`), fiers = [a, b].filter((x) => caractereJoueur(p, x) === 'fier').length, v = assurerVestiaire(p);
  if (r.chance(0.68 - fiers * 0.16)) {
    g.mod[k] = (g.mod[k] ?? 0) + 38; v.ambiance = Math.min(100, v.ambiance + effetGeste(p, 'reconcilier', 3));
    return { ok: true, texte: `${p.players[a]!.lastName} et ${p.players[b]!.lastName} ont fini par rire de la même histoire. C’est un début.` };
  }
  g.mod[k] = (g.mod[k] ?? 0) - 6;
  return { ok: true, texte: `Ils ont mangé sans se regarder. ${p.players[a]!.lastName} est parti avant le dessert.` };
}

/** Chaque jour : qui manque à l'appel, et à qui ? */
export function groupesJour(p: Partie): void {
  const eff = p.squads[p.clubId] ?? [], g = assurerGroupes(p), la = new Set(eff), partis = g.vus.filter((id) => !la.has(id));
  if (partis.length || eff.length !== g.vus.length) {
    // Les départs de l'été sont dans l'ordre des choses.
    const md = p.date.slice(5), ete = md >= '06-20' && md <= '07-10';
    if (!ete && partis.length <= 2) for (const id of partis) {
      if (promesseAvenir(p, id)) { const v = assurerVestiaire(p); v.ambiance = Math.max(0, v.ambiance - 5); p.nouvelles.push({ date: p.date, type: 'club', texte: `Vous aviez dit à ${nomDe(p, id)} que vous le voyiez ici longtemps. Le vestiaire s’en souvient.` }); }
      if (!p.players[id]) continue;
      const amis = liensDe(p, id, [...eff, id]).amis; if (!amis.length) continue;
      amis.slice(0, 3).forEach((x, i) => { const j = p.players[x]!; j.morale = clamp(j.morale - (i ? 3 : 6), 0, 100); });
      const proche = amis[0]!, r = Rng.fromSeed(`suivre:${p.seed}:${id}:${p.date}`);
      if (!g.suivre && affinite(p, p.players[id]!, p.players[proche]!) >= 62 && r.chance(0.5)) {
        g.suivre = { id: proche, parti: id, jusqua: addDays(p.date, 24) };
        p.nouvelles.push({ date: p.date, type: 'club', texte: `${nomDe(p, proche)} a perdu son meilleur ami au club, ${nomDe(p, id)}. Il parle de partir lui aussi. Un mot dans votre bureau pourrait suffire.` });
      } else p.nouvelles.push({ date: p.date, type: 'club', texte: `Le départ de ${nomDe(p, id)} laisse un vide : ${amis.slice(0, 2).map((x) => p.players[x]!.lastName).join(' et ')} ${amis.length > 1 ? 'étaient ses amis' : 'était son ami'}.` });
    }
    g.vus = [...eff];
    for (const k of Object.keys(g.mod)) if (!k.split('|').every((id) => la.has(id))) delete g.mod[k];
  }
  const s = g.suivre;
  if (s && !la.has(s.id)) delete g.suivre;
  else if (s && s.jusqua <= p.date) {
    delete g.suivre; const j = p.players[s.id]!, r = Rng.fromSeed(`depart-ami:${p.seed}:${s.id}:${p.date}`);
    // Avec le temps, la plupart restent.
    if (r.chance(0.35)) {
      if (niveau(p) <= 4) j.transferListed = true; else { const m = assurerMercato(p); if (!m.departs.some((d) => d.playerId === s.id)) m.departs.push({ playerId: s.id, raison: 'départ d’un ami' }); }
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${nomDe(p, s.id)} a pris sa décision : sans ${nomDe(p, s.parti)}, il veut s’en aller.` });
    }
  }
}
/** Celui autour de qui les autres se rassemblent. */
export function meneurDuGroupe(p: Partie): string | null {
  const n = new Map<string, number>(); for (const l of liensDuGroupe(p)) if (l.v > 0) for (const x of [l.a, l.b]) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((x, y) => y[1] - x[1] || playerAbility(p.players[y[0]]!) - playerAbility(p.players[x[0]]!))[0]?.[0] ?? null;
}
