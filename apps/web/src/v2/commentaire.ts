/**
 * Commentaires du match en direct : une phrase par fait du match, et des phrases d'ambiance entre les faits,
 * tirées de la domination réelle de la tranche (le moteur a déjà tout calculé, on ne fait que raconter).
 */
import { motVideo, type ArretMatch, type MatchEvent, type Revue } from '@president-fc/engine';

export interface Ligne { minute: number; side: 'home' | 'away' | 'neutre'; texte: string; fort: boolean; type: string }

/** Tirage stable : même match, mêmes phrases. */
function pick<T>(arr: readonly T[], graine: number): T {
  const x = Math.abs(Math.sin(graine * 12.9898) * 43758.5453);
  return arr[Math.floor((x - Math.floor(x)) * arr.length)]!;
}

const BUT = [
  '{j} ouvre son pied et trompe le gardien !',
  'BUT ! {j} ne tremble pas devant le but.',
  '{j} surgit au point de penalty et fait trembler les filets !',
  'Quelle frappe de {j} ! Lucarne !',
  '{j} pousse le ballon au fond, le public explose !',
  'Tête de {j}, c’est dedans !',
];
const PASSE = [' Sur un service de {a}.', ' Excellent travail de {a} avant.', ' {a} avait tout vu.'];
const ARRET = [
  'Frappe de {j}, le gardien se couche bien.',
  '{j} tente sa chance, parade du portier !',
  'Arrêt réflexe sur la reprise de {j} !',
  '{j} bute sur le gardien, quelle occasion !',
];
const RATE = [
  '{j} manque le cadre de peu.',
  '{j} se jette, le ballon file à côté.',
  'Le tir de {j} passe au-dessus.',
  '{j} avait tout pour marquer… à côté !',
];
/** Occasions nées d'un arrêt de jeu. */
const ARRET_JEU: Record<ArretMatch, { but: string; arret: string; rate: string }> = {
  penalty: { but: 'Penalty ! {j} pose le ballon, prend son élan… et marque.', arret: 'Penalty ! {j} s’élance… arrêté !', rate: 'Penalty ! {j} s’élance… à côté !' },
  coupFranc: { but: 'Coup franc de {j}, par-dessus le mur… dedans !', arret: 'Coup franc de {j}, le gardien l’avait vu partir.', rate: 'Coup franc de {j}, dans le mur.' },
  corner: { but: 'Corner, {j} saute plus haut que tout le monde : but !', arret: 'Corner, tête de {j}, le gardien sauve sur sa ligne.', rate: 'Corner, {j} arrive trop tard au premier poteau.' },
};
const JAUNE = ['Carton jaune pour {j}, tacle en retard.', '{j} est averti.', 'L’arbitre sort le jaune pour {j}.'];
const ROUGE = ['Carton rouge ! {j} doit sortir.', '{j} est exclu, coup dur pour son équipe.'];
const DEUXJ = ['Deuxième jaune pour {j}, c’est l’expulsion !'];
const BLESSE = ['{j} reste au sol, il se tient la jambe.', '{j} est touché, les soigneurs entrent.'];
const CHANGE = ['{on} remplace {off}.', 'Changement : {off} sort, {on} entre.'];

const DOMINE = [
  '{e} confisque le ballon.',
  '{e} installe son pressing dans le camp adverse.',
  '{e} pousse, l’adversaire recule.',
  'Corner pour {e}, c’est repoussé.',
  '{e} fait tourner, cherche l’ouverture.',
  'Centre de {e}, dégagé de la tête.',
];
const EQUILIBRE = [
  'Ça se joue beaucoup au milieu.',
  'Le match se cherche, beaucoup de duels.',
  'Personne ne prend vraiment le dessus.',
  'Longue séquence de passes sans danger.',
  'Coup franc lointain, sans conséquence.',
];

function fmt(s: string, v: Record<string, string>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
}

/** Toutes les lignes du match, dans l'ordre. */
export function commentaires(
  events: MatchEvent[],
  pressure: number[] | undefined,
  nom: (id: string) => string,
  equipes: { home: string; away: string },
  fin: number,
  revues: Revue[] = [],
): Ligne[] {
  const out: Ligne[] = [{ minute: 0, side: 'neutre', texte: `Coup d’envoi entre ${equipes.home} et ${equipes.away}.`, fort: false, type: 'debut' }];
  let h = 0, a = 0;
  for (const e of events) {
    const g = e.minute * 7 + (e.side === 'home' ? 1 : 2);
    if (e.type === 'goal') {
      if (e.side === 'home') h++; else a++;
      let t = fmt(e.arret ? ARRET_JEU[e.arret].but : pick(BUT, g), { j: nom(e.playerId) });
      if (e.assistId) t += fmt(pick(PASSE, g + 3), { a: nom(e.assistId) });
      out.push({ minute: e.minute, side: e.side, texte: `${t} ${h}-${a}.`, fort: true, type: 'goal' });
    } else if (e.type === 'shot' && revues.some((x) => x.annule && x.minute === e.minute && x.joueur === e.playerId)) {
      out.push({ minute: e.minute, side: e.side, texte: `${nom(e.playerId)} marque ! Mais l’arbitre porte la main à l’oreille.`, fort: true, type: 'shot' });
    } else if (e.type === 'shot') {
      if (e.xg < 0.12 && e.arret !== 'coupFranc') continue;
      out.push({ minute: e.minute, side: e.side, texte: fmt(e.arret ? ARRET_JEU[e.arret][e.onTarget ? 'arret' : 'rate'] : pick(e.onTarget ? ARRET : RATE, g), { j: nom(e.playerId) }), fort: e.xg >= 0.3, type: 'shot' });
    } else if (e.type === 'yellow') {
      out.push({ minute: e.minute, side: e.side, texte: fmt(pick(JAUNE, g), { j: nom(e.playerId) }), fort: false, type: 'yellow' });
    } else if (e.type === 'red') {
      out.push({ minute: e.minute, side: e.side, texte: fmt(pick(e.secondYellow ? DEUXJ : ROUGE, g), { j: nom(e.playerId) }), fort: true, type: 'red' });
    } else if (e.type === 'injury') {
      out.push({ minute: e.minute, side: e.side, texte: fmt(pick(BLESSE, g), { j: nom(e.playerId) }), fort: false, type: 'injury' });
    } else if (e.type === 'sub') {
      out.push({ minute: e.minute, side: e.side, texte: fmt(pick(CHANGE, g), { on: nom(e.onId), off: nom(e.offId) }), fort: false, type: 'sub' });
    }
  }
  for (const x of revues) out.push({ minute: x.penalty ? Math.max(1, x.minute - 1) : x.minute + 1, side: x.side, texte: `Vidéo : ${motVideo(x)}`, fort: true, type: 'video' });
  // Ambiance : une phrase par tranche de 5 minutes où il ne s'est rien passé.
  const occupees = new Set(out.map((l) => Math.floor(l.minute / 5)));
  for (let s = 0; s * 5 < fin; s++) {
    if (occupees.has(s) || s === 9) continue;
    const d = pressure?.[s] ?? 0.5;
    const m = s * 5 + 2 + (s % 3);
    if (d > 0.62) out.push({ minute: m, side: 'home', texte: fmt(pick(DOMINE, s + 11), { e: equipes.home }), fort: false, type: 'ambiance' });
    else if (d < 0.38) out.push({ minute: m, side: 'away', texte: fmt(pick(DOMINE, s + 17), { e: equipes.away }), fort: false, type: 'ambiance' });
    else out.push({ minute: m, side: 'neutre', texte: pick(EQUILIBRE, s + 5), fort: false, type: 'ambiance' });
  }
  out.push({ minute: 45, side: 'neutre', texte: 'L’arbitre siffle la mi-temps.', fort: false, type: 'mi-temps' });
  out.push({ minute: fin, side: 'neutre', texte: `Coup de sifflet final : ${equipes.home} ${h}-${a} ${equipes.away}.`, fort: true, type: 'fin' });
  return out.sort((x, y) => x.minute - y.minute);
}

/** Moments à revoir : buts, exclusions et grosses occasions. */
export function tempsForts(events: MatchEvent[]): MatchEvent[] {
  return events.filter((e) => e.type === 'goal' || e.type === 'red' || (e.type === 'shot' && e.xg >= 0.3));
}
