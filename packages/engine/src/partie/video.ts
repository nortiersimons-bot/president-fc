/**
 * L'arbitrage vidéo, en première division seulement : quelques buts et penaltys sont revus. Le résultat est déjà joué ; une occasion manquée peut donc
 * se raconter comme un but annulé, et un but reste un but. La même action donne toujours la même décision.
 */
import { Rng } from '../rng.ts';
import { seriesOf } from '../pyramid/build.ts';
import type { MatchJoue, Partie } from './types.ts';

export type SujetVideo = 'horsjeu' | 'main' | 'contact';
export interface Revue { minute: number; side: 'home' | 'away'; joueur: string; sujet: SujetVideo; /** But ou penalty accordé en fin de compte. */ accorde: boolean; /** Écart en centimètres, pour un hors-jeu. */ ecart: number; /** Le ballon entre au fond avant l'annulation. */ annule: boolean; penalty: boolean; /** Minute où l'arbitre porte la main à l'oreille : avant le tir pour un penalty. */ quand: number }
/** Au plus deux arrêts par match : au-delà, on s'ennuie. */
export const MAX_REVUES = 2;

export const videoAuStade = (p: Partie, m: Pick<MatchJoue, 'homeId' | 'awayId'>): boolean => [m.homeId, m.awayId].every((id) => seriesOf(p.pyramid, id)?.level === 1);

export function revuesVideo(p: Partie, m: MatchJoue): Revue[] {
  if (!videoAuStade(p, m)) return [];
  const out: (Revue & { poids: number })[] = [];
  for (const e of m.result.events) {
    if (e.type !== 'goal' && e.type !== 'shot') continue;
    const r = Rng.fromSeed(`video:${p.seed}:${m.date}:${m.homeId}:${e.minute}:${e.playerId}`), base = { minute: e.minute, side: e.side, joueur: e.playerId, ecart: r.int(6, 70), penalty: e.arret === 'penalty', quand: e.arret === 'penalty' ? Math.max(1, e.minute - 1.2) : e.minute, poids: r.next() };
    // Un penalty tiré a forcément été accordé.
    if (e.arret === 'penalty') { if (r.chance(0.6)) out.push({ ...base, sujet: r.chance(0.4) ? 'main' : 'contact', accorde: true, annule: false }); }
    else if (e.arret) continue;
    else if (e.type === 'goal') { if (r.chance(0.26)) out.push({ ...base, sujet: r.chance(0.8) ? 'horsjeu' : 'main', accorde: true, annule: false }); }
    // Une chute ou un bras dans la surface : on réclame un penalty, la vidéo dit non.
    else if (e.xg < 0.12 && !e.onTarget && r.chance(0.03)) out.push({ ...base, sujet: r.chance(0.5) ? 'contact' : 'main', accorde: false, annule: false });
    else if (e.xg >= 0.12 && e.xg < 0.3 && !e.onTarget && r.chance(0.13)) out.push({ ...base, sujet: r.chance(0.82) ? 'horsjeu' : 'main', accorde: false, annule: true });
  }
  return out.sort((a, b) => a.poids - b.poids).filter((x, i, l) => l.findIndex((y) => Math.abs(y.minute - x.minute) < 4) === i).slice(0, MAX_REVUES).sort((a, b) => a.minute - b.minute).map(({ poids: _, ...x }) => x);
}
/** Un penalty réclamé, et refusé. */
export const reclame = (x: Revue): boolean => !x.accorde && !x.annule;
/** Ce qui s'est vraiment passé : hors-jeu, main ou faute. */
export const verdictVideo = (x: Revue): boolean => (x.sujet === 'horsjeu' ? !x.accorde : x.penalty || x.annule);
/** Ce que le stade entend au haut-parleur. */
export function motVideo(x: Revue): string {
  if (x.sujet === 'horsjeu') return x.accorde ? `Pas de hors-jeu, pour ${x.ecart} centimètres. Le but est bon !` : `Hors-jeu, de ${x.ecart} centimètres. Le but est annulé.`;
  if (reclame(x)) return x.sujet === 'main' ? 'Le bras est collé au corps. Pas de penalty.' : 'Le défenseur joue le ballon. Pas de penalty.';
  if (x.sujet === 'main') return x.annule ? 'Le ballon a touché le bras. Le but est annulé.' : x.penalty ? 'Main du défenseur : le penalty est confirmé.' : 'L’épaule, pas le bras. Le but est bon !';
  return 'Le défenseur touche la jambe, pas le ballon. Le penalty est confirmé.';
}
