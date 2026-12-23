/**
 * La vie d'un grand club : son équipe U23 dans un vrai championnat, les tables du salon un soir de match, et les deux
 * jours d'un déplacement européen. Rien de tout cela n'est obligatoire ; ce qu'on y fait se retrouve dans le club.
 */
import { Rng } from '../rng.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Player, Position } from '../world/types.ts';
import { generatePlayer } from '../world/generate.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import { bouger, type Mensuel } from './acquis.ts';
import { assurerBusiness } from './business.ts';
import { prochainRendezVous } from './core.ts';
import { prochainMatchEurope } from './europe.ts';
import { enMilliers } from './grandclub.ts';
import { ageDe, signalerJoueur } from './mercato.ts';
import { estPro, signerContrat } from './pro.ts';
import { assurerReserve } from './reserve.ts';
import type { Partie } from './types.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type TableSalon = 'patron' | 'banque' | 'commune' | 'agent' | 'fidele';
export type SiegesAvion = 'supporters' | 'partenaires' | 'familles';
export type NuitEurope = 'place' | 'hote' | 'hotel';
export interface VoyageEurope { date: string; chez: string; places?: SiegesAvion; nuit: NuitEurope[]; fini?: boolean }
export interface EtatSorties { u23?: { annee: number; pretes: string[]; bonus: number; appeles: number; espoirs?: Player[]; espoirsDe?: number; dernier?: string }; salon?: { date: string; vues: TableSalon[]; parti?: boolean }; voyage?: VoyageEurope; fanions?: { chez: string; nom: string; date: string }[]; amis?: string[]; amical?: number }
const NON: Resultat = { ok: false, texte: 'Ce n’est plus possible.' };
const etatS = (p: Partie): EtatSorties => (p.sorties ??= {});
const nomDe = (p: Partie, id: string): string => `${p.players[id]!.firstName} ${p.players[id]!.lastName}`;

/* ---------- Les U23 ---------- */
export const U23_PLACES = 4;
export const APPELS_U23 = 2;
/** L'équipe espoirs du club, quand elle joue dans une vraie série. */
export function equipeU23(p: Partie): string | null {
  if (!estPro(p)) return null; const l = Object.values(p.pyramid.clubs).filter((c) => c.reserveOf === p.clubId && !c.fusionne).map((c) => c.id); return l.find((id) => Object.values(p.pyramid.series).some((s) => s.clubIds.includes(id))) ?? null;
}
export function placeU23(p: Partie): { serie: string; rang: number; sur: number; points: number } | null { const id = equipeU23(p); if (!id) return null; const s = Object.values(p.pyramid.series).find((x) => x.clubIds.includes(id))!, t = seriesTable(p.pyramid, s.id), i = t.findIndex((r) => r.clubId === id); return { serie: s.name, rang: i + 1, sur: t.length, points: t[i]?.points ?? 0 }; }
const u23 = (p: Partie) => { const s = etatS(p); if (s.u23 && s.u23.annee !== p.pyramid.year) { s.u23.pretes = []; peserU23(p); } return s.u23?.annee === p.pyramid.year ? s.u23 : (s.u23 = { annee: p.pyramid.year, pretes: [], bonus: 0, appeles: 0 }); };
/** Les nôtres qui jouent peu et qui ont l'âge : ils ont besoin de minutes. */
export function aPreterU23(p: Partie): string[] { const temps = new Map<string, number>(); for (const m of p.matchs) for (const l of m.result.players) temps.set(l.playerId, (temps.get(l.playerId) ?? 0) + l.minutes); return (p.squads[p.clubId] ?? []).filter((id) => p.players[id] && ageDe(p.players[id]!, p.date) <= 23 && p.players[id]!.position !== 'GK').sort((a, b) => (temps.get(a) ?? 0) - (temps.get(b) ?? 0) || playerAbility(p.players[a]!) - playerAbility(p.players[b]!) || a.localeCompare(b)).slice(0, 6); }
export const pretesU23 = (p: Partie): string[] => (p.sorties?.u23?.annee === p.pyramid.year ? p.sorties.u23.pretes : []).filter((id) => p.squads[p.clubId]?.includes(id));
/** Ceux des U23 qui frappent à la porte : trois par saison. */
export function espoirsU23(p: Partie): Player[] {
  const id = equipeU23(p); if (!id) return []; const x = u23(p); if (x.espoirsDe === p.pyramid.year) return x.espoirs ?? [];
  const r = Rng.fromSeed(`u23:${p.seed}:${p.clubId}:${p.pyramid.year}`), force = p.pyramid.clubs[id]!.strength; x.espoirsDe = p.pyramid.year; x.espoirs = r.shuffle(['CB', 'CM', 'ST', 'W', 'FB'] as Position[]).slice(0, 3).map((pos, i) => { const j = generatePlayer(r, `j-${p.nextPlayer++}`, pos, force + r.normal(.6, .5), p.date, p.clubId, [17 + i, 18 + i]); j.potential = Math.max(j.potential, Math.min(19, playerAbility(j) + 1.5 + r.next() * 2)); return j; }); return x.espoirs;
}
function peserU23(p: Partie): void { const id = equipeU23(p), x = p.sorties?.u23; if (!id || !x) return; const c = p.pyramid.clubs[id]!, l = pretesU23(p), n = Math.min(.8, l.reduce((s, j) => s + Math.max(0, playerAbility(p.players[j]!) - c.strength + x.bonus), 0) / 11); c.strength = Math.round((c.strength - x.bonus + n) * 100) / 100; x.bonus = n; }
export function preterU23(p: Partie, ids: string[]): Resultat {
  const c = equipeU23(p); if (!c || ids.length > U23_PLACES || ids.some((id) => !p.squads[p.clubId]?.includes(id) || ageDe(p.players[id]!, p.date) > 23)) return NON; const x = u23(p); x.pretes = [...ids]; peserU23(p);
  return { ok: true, texte: ids.length ? `Le bus part avec ${ids.map((id) => p.players[id]!.lastName).join(', ')}. ${ids.length > 1 ? 'Ils joueront' : 'Il jouera'} le week-end avec les U23, et ${ids.length > 1 ? 's’entraîneront' : 's’entraînera'} ici la semaine.` : 'Le bus part à vide. Le chauffeur a mis sa musique.' };
}
export const appelsRestants = (p: Partie): number => APPELS_U23 - (p.sorties?.u23?.annee === p.pyramid.year ? p.sorties.u23.appeles : 0);
/** Un espoir monte pour de bon : contrat, casier, numéro. Les U23 perdent un titulaire. */
export function appelerU23(p: Partie, id: string): Resultat {
  const c = equipeU23(p), x = p.sorties?.u23, j = x?.espoirs?.find((k) => k.id === id); if (!c || !x || !j || appelsRestants(p) <= 0) return NON; if ((p.squads[p.clubId] ?? []).length >= 32) return { ok: false, texte: 'Il n’y a plus un casier de libre au vestiaire.' };
  x.appeles++; x.espoirs = x.espoirs!.filter((k) => k !== j); p.players[id] = j; p.squads[p.clubId]!.push(id); signerContrat(p, id, 3); j.morale = Math.min(100, j.morale + 15); const cl = p.pyramid.clubs[c]!; cl.strength = Math.round((cl.strength - .08) * 100) / 100; p.nouvelles.push({ date: p.date, type: 'club', texte: `${nomDe(p, id)} monte des U23. Trois ans de contrat, et sa mère a pleuré au téléphone.` });
  return { ok: true, texte: `${nomDe(p, id)} monte des U23. Il a déjà demandé où était son casier.` };
}
function u23Jour(p: Partie): void {
  const x = p.sorties?.u23; if (!x) return; if (x.annee !== p.pyramid.year) { u23(p); return; } if (!x.pretes.length) return;
  const id = equipeU23(p); if (!id) return; const s = Object.values(p.pyramid.series).find((y) => y.clubIds.includes(id))!, hier = addDays(p.date, -1), m = (p.pyramid.rounds[s.id] ?? []).find((r) => r.date === hier && r.matches.some(([h, a, gh]) => (h === id || a === id) && gh >= 0)); if (!m || x.dernier === hier) return; x.dernier = hier; const r = assurerReserve(p), eux = pretesU23(p);
  for (const k of eux) { const j = p.players[k]!; if (j.injuryDays > 0) continue; r.minutes[k] = (r.minutes[k] ?? 0) + 90; j.form = Math.min(5, Math.round((j.form + .5) * 10) / 10); j.morale = Math.min(100, j.morale + 2); j.fatigue = Math.min(100, j.fatigue + 14); }
  const k = m.matches.find(([h, a]) => h === id || a === id)!, [pour, contre] = k[0] === id ? [k[2], k[3]] : [k[3], k[2]]; if (eux.length) p.nouvelles.push({ date: p.date, type: 'match', texte: `U23 : ${pour}-${contre} contre ${p.pyramid.clubs[k[0] === id ? k[1] : k[0]]!.short}. ${eux.map((y) => p.players[y]!.lastName).join(', ')} ${eux.length > 1 ? 'ont' : 'a'} joué.` });
}

/* ---------- Le salon ---------- */
type EffetTable = { quoi: Mensuel; n: number } | { sieges: number } | { euros: number } | { tuyau: true };
export interface ReponseTable { dit: string; effet: string; suites: EffetTable[]; apres: string }
export const TABLES_SALON: Record<TableSalon, { nom: string; qui: string; question: string; reponses: [ReponseTable, ReponseTable] }> = {
  patron: { nom: 'Le patron', qui: 'Il a trois usines et un avis sur le 4-4-2', question: '« Mes clients adorent le foot. Enfin, surtout les croquettes. Vous avez des sièges ? »', reponses: [{ dit: 'Huit sièges, et je vous garde les croquettes', effet: 'Huit sièges business de plus, repas offert', suites: [{ sieges: 8 }, { euros: -4 }], apres: 'Il a signé sur la nappe. Le maître d’hôtel a gardé la nappe.' }, { dit: 'Votre logo sur la table, ce soir', effet: 'De l’argent tout de suite', suites: [{ euros: 9 }], apres: 'Il a demandé que le logo soit plus gros que le vôtre.' }] },
  banque: { nom: 'La banquière', qui: 'Elle lit vos comptes comme d’autres lisent un menu', question: '« Et la masse salariale, président ? Vous dormez bien ? »', reponses: [{ dit: 'Lui montrer les vrais chiffres', effet: 'Le conseil vous fait plus confiance', suites: [{ quoi: 'comite', n: 4 }], apres: 'Elle a souri pour la première fois depuis 2019.' }, { dit: 'Lui parler du projet sportif', effet: 'Un club dont on parle', suites: [{ quoi: 'reputation', n: 2 }], apres: 'Elle a noté un mot dans son carnet. C’était « dessert ».' }] },
  commune: { nom: 'Le bourgmestre', qui: 'Il est venu en voisin, avec six conseillers', question: '« Le stationnement, les soirs de match… On en parle au plateau de fromages ? »', reponses: [{ dit: 'Promettre des navettes', effet: 'La commune se détend, les navettes se paient', suites: [{ quoi: 'commune', n: 6 }, { euros: -5 }], apres: 'Il a repris du fromage. C’est un accord.' }, { dit: 'L’inviter sur la pelouse à la mi-temps', effet: 'Un peu de commune, un peu de tribune', suites: [{ quoi: 'commune', n: 3 }, { quoi: 'supporters', n: -1 }, { quoi: 'reputation', n: 1 }], apres: 'Il a salué la mauvaise tribune, longtemps.' }] },
  agent: { nom: 'L’agent', qui: 'Deux téléphones, aucun silencieux', question: '« J’ai un petit, président. Un phénomène. Il est dans ma voiture. »', reponses: [{ dit: 'Écouter le nom', effet: 'Votre recruteur a une piste de plus', suites: [{ tuyau: true }], apres: 'Il vous a envoyé onze vidéos. Dans trois, c’est le bon joueur.' }, { dit: 'Lui parler de vos joueurs', effet: 'Le vestiaire se sent défendu', suites: [{ quoi: 'vestiaire', n: 2 }], apres: 'Il a rangé un des deux téléphones. Respect.' }] },
  fidele: { nom: 'Le vieil abonné', qui: 'Il a gagné sa soirée à la tombola', question: '« C’est beau, ici. En 1983, on mangeait debout. »', reponses: [{ dit: 'S’asseoir avec lui', effet: 'La tribune le saura', suites: [{ quoi: 'supporters', n: 5 }], apres: 'Il a raconté 1983. Toute l’année 1983.' }, { dit: 'L’emmener au vestiaire', effet: 'Les joueurs n’oublieront pas', suites: [{ quoi: 'vestiaire', n: 3 }, { quoi: 'supporters', n: 1 }], apres: 'Il a corrigé le lacet du capitaine.' }] },
};
export const TABLES = Object.keys(TABLES_SALON) as TableSalon[];
export const ARRETS_SALON = 3;
export function salonOuvert(p: Partie): boolean { if (!estPro(p) || niveau(p) > 2) return false; const m = prochainRendezVous(p); return !!m && m.date === p.date && m.homeId === p.clubId && !p.comite?.fin && !(p.sorties?.salon?.date === p.date && (p.sorties.salon.parti || p.sorties.salon.vues.length >= ARRETS_SALON)); }
/** Un soir sur trois environ, le salon reçoit du beau monde : le repère n'apparaît qu'alors. */
export const soireeSalon = (p: Partie): boolean => salonOuvert(p) && (p.sorties?.salon?.date === p.date || Rng.fromSeed(`salon:${p.seed}:${p.date}`).chance(.34));
export const tablesVues = (p: Partie): TableSalon[] => (p.sorties?.salon?.date === p.date ? p.sorties.salon.vues : []);
export function parlerTable(p: Partie, t: TableSalon, i: 0 | 1): Resultat {
  if (!soireeSalon(p) || tablesVues(p).includes(t)) return NON; const s = etatS(p), r = TABLES_SALON[t].reponses[i], cout = r.suites.reduce((n, e) => n + ('euros' in e && e.euros < 0 ? -enMilliers(p, -e.euros) : 0), 0); if (cout && !peutPayer(p, -cout)) return { ok: false, texte: 'La caisse ne suit pas. Souriez, et changez de sujet.' }; if (s.salon?.date !== p.date) s.salon = { date: p.date, vues: [] }; s.salon.vues.push(t); let plus = '';
  for (const e of r.suites) { if ('quoi' in e) bouger(p, e.quoi, e.n); else if ('euros' in e) mouvement(p, e.euros > 0 ? 'sponsors' : 'événements', e.euros > 0 ? enMilliers(p, e.euros) : -enMilliers(p, -e.euros)); else if ('sieges' in e) { const b = assurerBusiness(p), n = b ? Math.min(e.sieges, Math.max(0, b.sieges - b.siegesVendus)) : 0; if (b) b.siegesVendus += n; if (n < e.sieges) mouvement(p, 'sponsors', enMilliers(p, 7)); plus = n === e.sieges ? ` ${n} sièges de plus sont vendus pour la saison.` : ` ${n ? `Il restait ${n} siège${n > 1 ? 's' : ''}` : 'Le salon est complet'} : il paie déjà pour l’an prochain.`; } else plus = ` ${signalerJoueur(p, null, 'salon').texte}`; }
  return { ok: true, texte: r.apres + plus };
}
export const quitterSalon = (p: Partie): void => { const s = etatS(p); if (s.salon?.date !== p.date) s.salon = { date: p.date, vues: [] }; s.salon!.parti = true; };

/* ---------- Deux jours en Europe ---------- */
export const SIEGES_AVION: Record<SiegesAvion, { nom: string; effet: string }> = { supporters: { nom: 'Vingt supporters', effet: 'La tribune ne l’oubliera pas' }, partenaires: { nom: 'Vingt partenaires', effet: 'Ils paient leur siège, et plus' }, familles: { nom: 'Les familles des joueurs', effet: 'Le vestiaire voyage léger' } };
export const NUITS_EUROPE: Record<NuitEurope, { nom: string; effet: string; apres: string }> = { place: { nom: 'La grand-place', effet: 'Vos supporters y chantent déjà', apres: 'Vous avez chanté. On vous a filmé. La tribune adore, votre famille moins.' }, hote: { nom: 'Le dîner du président d’en face', effet: 'Un club ami, et un amical payé chaque été', apres: 'Au dessert, vous étiez d’accord sur tout. Personne ne parlait la même langue.' }, hotel: { nom: 'L’hôtel des joueurs', effet: 'Le groupe se couche rassuré', apres: 'Trois parties de cartes, une perdue exprès. Extinction des feux à 23 heures.' } };
export const NUITS_MAX = 2;
/** Le déplacement s'ouvre la veille, et le jour même tant que le match n'est pas joué. */
export function voyageEurope(p: Partie): { date: string; chez: string } | null { const m = prochainMatchEurope(p); if (!m || m.domicile || p.comite?.fin) return null; const d = daysBetween(p.date, m.date); return d >= 0 && d <= 2 && !(p.sorties?.voyage?.date === m.date && p.sorties.voyage.fini) ? { date: m.date, chez: m.adversaire } : null; }
const voyage = (p: Partie): VoyageEurope | null => { const v = voyageEurope(p); if (!v) return null; const s = etatS(p); if (s.voyage?.date !== v.date) s.voyage = { ...v, nuit: [] }; return s.voyage; };
export const voyageEnCours = (p: Partie): VoyageEurope | null => { const v = voyageEurope(p); return v && p.sorties?.voyage?.date === v.date ? p.sorties.voyage : null; };
export function remplirAvion(p: Partie, q: SiegesAvion): Resultat {
  const v = voyage(p); if (!v || v.places) return NON; v.places = q; if (q === 'supporters') bouger(p, 'supporters', 5); else if (q === 'partenaires') mouvement(p, 'sponsors', enMilliers(p, 24)); else bouger(p, 'vestiaire', 4);
  return { ok: true, texte: q === 'supporters' ? 'Vingt supporters en écharpe. L’hôtesse connaît déjà deux chansons.' : q === 'partenaires' ? 'Vingt cravates, un seul sujet : la rangée des sorties de secours.' : 'Un bébé pleure au rang 4. Le gardien dort. Tout va bien.' };
}
export function soireeEurope(p: Partie, q: NuitEurope): Resultat {
  const v = voyageEnCours(p); if (!v || !v.places || v.nuit.includes(q) || v.nuit.length >= NUITS_MAX) return NON; v.nuit.push(q); const s = etatS(p); if (q === 'place') { bouger(p, 'supporters', 3); bouger(p, 'reputation', 1); } else if (q === 'hotel') bouger(p, 'vestiaire', 3); else if (!s.amis?.includes(v.chez)) s.amis = [...(s.amis ?? []), v.chez].slice(-6);
  if (v.nuit.length >= NUITS_MAX) { v.fini = true; s.fanions = [...(s.fanions ?? []), { chez: v.chez, nom: p.pyramid.clubs[v.chez]?.short ?? 'Europe', date: v.date }].slice(-8); p.nouvelles.push({ date: p.date, type: 'club', texte: `En déplacement à ${p.pyramid.clubs[v.chez]?.short ?? 'l’étranger'}. Un fanion de plus rentrera dans votre bureau.` }); }
  return { ok: true, texte: NUITS_EUROPE[q].apres };
}
export const amicalPaye = (p: Partie): number => enMilliers(p, 14);
export function sortiesJour(p: Partie): void {
  u23Jour(p); const s = p.sorties; if (!s) return;
  // L'été, un club ami vient jouer, et sa venue remplit la caisse.
  if (s.amis?.length && p.date.slice(5) === '07-18' && s.amical !== p.pyramid.year) { s.amical = p.pyramid.year; const x = amicalPaye(p) * Math.min(3, s.amis.length); mouvement(p, 'événements', x); p.nouvelles.push({ date: p.date, type: 'club', texte: `Amical d’été contre ${p.pyramid.clubs[s.amis.at(-1)!]?.short ?? 'un club ami'}, votre ami d’Europe : ${x.toLocaleString('fr-BE')} € de recette.` }); }
}
