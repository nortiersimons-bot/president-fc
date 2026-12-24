/**
 * L'argent qui passe par d'autres mains : la facture dont le compte a changé, les économies que les supporters prêtent
 * au club, la chaîne de télé qui ne veut plus payer. Laissé de côté, rien ne bouge.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { enMilliers, enPro } from './grandclub.ts';
import { droitsTV } from './pro.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const jourCreux = (p: Partie) => { const n = prochainRendezVous(p); return !n || daysBetween(p.date, n.date) >= 1; };
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;

export type Indice = 'logo' | 'adresse' | 'compte' | 'delai' | 'faute';
export type Fournisseur = 'brasseur' | 'maillots' | 'electricite' | 'jardin';
export interface FactureDouteuse { date: string; expire: string; qui: Fournisseur; montant: number; /** Ce qui cloche ; vide : la facture est bonne, le compte a vraiment changé. */ indices: Indice[] }
export interface PretSupporters { date: string; capital: number; taux: number; rend: string; gens: number; /** Ceux qui n'auraient pas dû prêter. */ fragiles: number; reporte?: true }
export interface EtatTresor {
  facture?: FactureDouteuse; vuFacture?: string; signatures?: string; dejouees?: number; perdu?: number;
  pret?: PretSupporters; saisonPret?: number; rendus?: number;
  tele?: { date: string; expire: string; etape: 'menace' | 'noir' | 'baisse'; voie?: 'tenir' | 'banque'; jusqua?: string; retenu: number; filme?: string; films: number }; vuTele?: string;
}
const etat = (p: Partie): EtatTresor => (p.tresor ??= {});

/* ---------- La facture ---------- */
export const FOURNISSEURS: Record<Fournisseur, { nom: string; adresse: string; faux: string; objet: string }> = {
  brasseur: { nom: 'Brasserie du Pont', adresse: 'compta@brasseriedupont.be', faux: 'compta@brasseriedupomt.be', objet: 'Fûts et verres' },
  maillots: { nom: 'Textiles Lambert', adresse: 'info@textiles-lambert.be', faux: 'info@textiles-1ambert.be', objet: 'Maillots, chaussettes' },
  electricite: { nom: 'Élec Services', adresse: 'bureau@elec-services.be', faux: 'bureau@elec-servlces.be', objet: 'Projecteurs, câbles' },
  jardin: { nom: 'Vert et Net', adresse: 'jean@vertetnet.be', faux: 'jean@vertetnett.be', objet: 'Semences, sable' },
};
export const factureEnMain = (p: Partie): FactureDouteuse | null => { const f = p.tresor?.facture; return f && p.date <= f.expire && jourCreux(p) ? f : null; };
export type GesteFacture = 'payer' | 'appeler' | 'jeter';
/** `vus` : ce que le président a entouré au crayon rouge. */
export function repondreFacture(p: Partie, x: GesteFacture, vus: Indice[] = []): Resultat & { fausse: boolean } {
  const f = factureEnMain(p); if (!f) return { ...NON, fausse: false }; const e = etat(p), fausse = f.indices.length > 0, bons = vus.filter((v) => f.indices.includes(v)).length;
  if (x === 'payer' && !fausse) { delete e.facture; return { ok: true, fausse, texte: 'Compte vraiment changé, facture vraiment payée. Leur comptable vous remercie, un peu surpris d’exister.' }; }
  if (x === 'payer') {
    delete e.facture; const rendu = Math.round(f.montant * (Rng.fromSeed(`banque:${p.seed}:${f.date}`).chance(.4) ? .5 : .15)), perte = f.montant - rendu; mouvement(p, 'frais fixes', -perte); e.perdu = (e.perdu ?? 0) + perte; bouger(p, 'comite', -5); dire(p, `Une fausse facture payée : ${eur(perte)} envolés. Le vrai fournisseur attend toujours.`);
    return { ok: true, fausse, texte: `L’argent est parti loin. La banque en rattrape ${eur(rendu)}. Le vrai fournisseur appelle : « Et la nôtre ? »` };
  }
  delete e.facture;
  if (x === 'appeler') { if (fausse) { e.dejouees = (e.dejouees ?? 0) + 1; bouger(p, 'comite', bons >= 2 ? 4 : 2); if (bons >= 2) dire(p, 'Le président a reconnu une fausse facture à l’œil. Le trésorier l’a encadrée.'); return { ok: true, fausse, texte: `« Nous ? Changer de banque ? Jamais de la vie. » ${bons >= 2 ? 'Vous le saviez déjà. Le comité, lui, vous regarde autrement.' : 'Vous reposez le stylo, très doucement.'}` }; } return { ok: true, fausse, texte: '« Oui, oui, on a changé de banque. L’ancienne fermait à midi. » Vous payez, tranquille.' }; }
  if (fausse) { e.dejouees = (e.dejouees ?? 0) + 1; bouger(p, 'comite', bons >= 2 ? 5 : 1); if (bons >= 2) { bouger(p, 'reputation', 1); dire(p, 'Fausse facture démasquée au bureau du président. Trois clubs voisins ont relu les leurs.'); } return { ok: true, fausse, texte: bons >= 2 ? 'À la corbeille, avec deux ronds rouges. Vous prévenez les clubs voisins : l’un d’eux allait payer.' : 'À la corbeille. Au flair. C’était le bon flair, cette fois.' }; }
  const frais = Math.round(f.montant * .1); mouvement(p, 'frais fixes', -frais); bouger(p, 'comite', -2); return { ok: true, fausse, texte: `C’était une vraie. Rappel, frais de retard, ${eur(frais)}, et un fournisseur qui ne dit plus bonjour.` };
}
/** Deux signatures sur chaque virement : plus personne ne se fait avoir seul. */
export function deuxSignatures(p: Partie): Resultat { const e = etat(p); if (e.signatures) return NON; e.signatures = p.date; bouger(p, 'comite', 3); dire(p, 'Désormais, il faut deux signatures pour sortir un euro du club.'); return { ok: true, texte: 'Deux signatures sur chaque virement. Le trésorier a déjà acheté un deuxième stylo.' }; }

/* ---------- Le prêt des supporters ---------- */
export const TAUX_PRET = [0, .04, .08] as const;
export interface Preteur { prenom: string; genre: 'm' | 'f'; age: number; somme: number; dit: string; /** Il ne peut pas se permettre de perdre cet argent. */ fragile: boolean }
const VOISINS: [string, 'm' | 'f', number, string, number, boolean][] = [
  ['Marcel', 'm', 71, '« C’est l’argent des vacances. On n’aime pas la mer. »', 1, false], ['Josiane', 'f', 66, '« Comptez. Moi j’ai compté trois fois. »', .8, false], ['Kevin', 'm', 24, '« C’est mon loyer. Mais vous rendez avant le 30, hein ? »', .7, true],
  ['Rita', 'f', 58, '« J’ai vendu le vélo d’appartement. Personne n’a pleuré. »', .5, false], ['Lucien', 'm', 82, '« C’est pour mon enterrement. Ça ne presse pas. »', 1.6, true], ['Samira', 'f', 39, '« De la part de tout le bureau. On a fait une enveloppe. »', 1.3, false],
  ['Didier', 'm', 47, '« Ma femme n’est pas au courant. »', 1.4, true], ['Amandine', 'f', 31, '« Je veux mon nom nulle part. Juste sur le mur. »', .6, false], ['Achille', 'm', 9, '« C’est ma tirelire. Le cochon va bien. »', .05, false], ['Freddy', 'm', 53, '« Le garage a bien marché. Le club, moins. »', 1.9, false],
];
export const pretPossible = (p: Partie): boolean => !p.bacASable && !p.tresor?.pret && p.tresor?.saisonPret !== p.pyramid.year && p.matchs.length > 3 && assurerSupporters(p).humeur >= 42 && jourCreux(p);
/** Une caisse maigre : c'est là que l'idée vient à la buvette. */
export const pretUtile = (p: Partie): boolean => pretPossible(p) && assurerVie(p).caisse < ECHELLE[niveau(p)]!.caisse * .5;
export function fileDuPret(p: Partie, taux: number): Preteur[] {
  const unite = ECHELLE[niveau(p)]!.caisse * (enPro(p) ? .03 : .075) * (.55 + assurerSupporters(p).humeur / 110) * (taux === 0 ? .7 : taux > .05 ? 1.15 : 1), pas = unite > 5000 ? 500 : unite > 400 ? 50 : 10;
  return Rng.fromSeed(`preteurs:${p.seed}:${p.pyramid.year}`).shuffle([...VOISINS]).slice(0, 7).map(([prenom, genre, age, dit, k, fragile]) => ({ prenom, genre, age, dit, fragile, somme: Math.max(pas, Math.round((unite * k) / pas) * pas) }));
}
/** `pris` : le rang, dans la file, de ceux dont l'enveloppe est acceptée. */
export function emprunterAuxSupporters(p: Partie, taux: number, pris: number[]): Resultat {
  if (!pretPossible(p) || !(TAUX_PRET as readonly number[]).includes(taux)) return NON; const l = fileDuPret(p, taux), e = etat(p), oui = [...new Set(pris)].flatMap((i) => (l[i] ? [l[i]!] : [])), refuses = l.filter((x) => x.fragile && !oui.includes(x)).length; e.saisonPret = p.pyramid.year;
  if (refuses) bouger(p, 'supporters', effetGeste(p, 'enveloppe', refuses * 1.2)); if (!oui.length) return { ok: true, texte: 'Chacun repart avec son enveloppe. Et raconte que le président, au moins, n’est pas un voleur.' };
  const capital = oui.reduce((a, x) => a + x.somme, 0), rend = addDays(p.date, 330); e.pret = { date: p.date, capital, taux, rend, gens: oui.length, fragiles: oui.filter((x) => x.fragile).length }; mouvement(p, 'emprunts', capital); bouger(p, 'supporters', 2); dire(p, `Les supporters prêtent ${eur(capital)} au club. Il faudra leur rendre, et les regarder en face.`);
  return { ok: true, texte: `${eur(capital)} dans la boîte à biscuits. Dans onze mois, il faudra rendre ${eur(duPret(e.pret))}. Ils connaissent votre adresse.` };
}
export const duPret = (x: PretSupporters): number => Math.round(x.capital * (1 + x.taux));
/** Les deux dernières semaines avant l'échéance. */
export const pretARendre = (p: Partie): PretSupporters | null => { const x = p.tresor?.pret; return x && p.date >= addDays(x.rend, -14) ? x : null; };
export function rembourserSupporters(p: Partie, x: 'rendre' | 'attendre'): Resultat {
  const d = p.tresor?.pret; if (!d) return NON; const e = etat(p);
  if (x === 'rendre') {
    if (!peutPayer(p, duPret(d))) return { ok: false, texte: 'Il manque des billets dans la boîte à biscuits.' }; const interet = duPret(d) - d.capital; mouvement(p, 'emprunts', -d.capital); if (interet) mouvement(p, 'frais fixes', -interet); delete e.pret; e.rendus = (e.rendus ?? 0) + 1; bouger(p, 'supporters', d.reporte ? 3 : 6); bouger(p, 'reputation', 2); dire(p, `Le club a rendu ${eur(duPret(d))} à ses supporters${d.reporte ? ', avec du retard mais au complet' : ', au jour dit'}.`);
    return { ok: true, texte: 'Chaque enveloppe retrouve son propriétaire. Trois l’ont recomptée. Deux l’ont laissée au bar.' };
  }
  if (!pretARendre(p) || d.reporte) return NON; d.reporte = true; d.rend = addDays(p.date, 180); bouger(p, 'supporters', -4 - 2 * d.fragiles); dire(p, 'Le club demande six mois de plus à ses prêteurs. On entend moins de blagues au bar.'); return { ok: true, texte: d.fragiles ? 'Ils disent « oui, bien sûr ». L’un d’eux ne dit rien, et regarde ses chaussures.' : 'Ils disent « oui, bien sûr ». C’est la dernière fois qu’ils le disent.' };
}

/* ---------- La télé ne paie plus ---------- */
export type VoieTele = 'tenir' | 'baisse' | 'banque';
export const teleMenace = (p: Partie) => { const t = p.tresor?.tele; return t?.etape === 'menace' && p.date <= t.expire && enPro(p) ? t : null; };
export const avanceBanque = (p: Partie): number => Math.round((droitsTV(p) / 12) * 2 * .9);
export function deciderTele(p: Partie, x: VoieTele): Resultat {
  const t = teleMenace(p); if (!t) return NON;
  if (x === 'baisse') { t.etape = 'baisse'; t.jusqua = `${p.date.slice(5) > '06-30' ? Number(p.date.slice(0, 4)) + 1 : p.date.slice(0, 4)}-06-30`; bouger(p, 'comite', 1); return { ok: true, texte: 'Douze pour cent de moins jusqu’en juin, mais tous les mois. Le monsieur de la télé a gardé votre stylo.' }; }
  t.etape = 'noir'; t.voie = x; t.jusqua = addDays(p.date, 64); if (x === 'banque') { const n = avanceBanque(p); mouvement(p, 'droits TV', n); return { ok: true, texte: `La banque avance ${eur(n)} et attendra le jugement à votre place. Elle a l’habitude d’attendre, dit-elle.` }; }
  bouger(p, 'supporters', 2); return { ok: true, texte: 'Écran noir. Plus d’images, plus un sou, et un juge qui doit trancher dans deux mois. Le club a bien une caméra, quelque part.' };
}
/** Ce que la télé verse vraiment ce mois-ci. */
export function verserTele(p: Partie, prevu: number): number { const t = p.tresor?.tele; if (!t || t.etape === 'menace' || !t.jusqua || p.date > t.jusqua) return prevu; if (t.etape === 'baisse') return prevu * .88; if (t.voie === 'tenir') t.retenu += prevu; return 0; }
/** Écran noir et match chez nous : le président prend la caméra. Une fois par match. */
export const cameraPossible = (p: Partie): boolean => { const t = p.tresor?.tele, n = prochainRendezVous(p); return t?.etape === 'noir' && t.filme !== p.date && n?.date === p.date && n.homeId === p.clubId; };
/** `k` : part du temps où le ballon était bien dans l'image, de 0 à 1. */
export function filmerMatch(p: Partie, k: number): Resultat {
  if (!cameraPossible(p)) return NON; const t = p.tresor!.tele!, q = clamp(k, 0, 1), gain = enMilliers(p, 4 + 26 * q); t.filme = p.date; t.films++; mouvement(p, 'droits TV', gain); bouger(p, 'abonnes', Math.round(6 * q)); bouger(p, 'supporters', q >= .6 ? 2 : 0);
  return { ok: true, texte: `${q >= .8 ? 'On voit le ballon, les buts et même la sueur. Un café du bout du monde a commandé la suite.' : q >= .5 ? 'De l’herbe, un ballon, une oreille. Les abonnés adorent l’oreille.' : 'Très beau film sur le ciel. On entend le match, au loin.'} ${eur(gain)} d’abonnements.` };
}

/* ---------- Jour après jour ---------- */
export function tresorJour(p: Partie): void {
  const e = p.tresor, md = p.date.slice(5), R = (n: string) => Rng.fromSeed(`${n}:${p.seed}:${p.clubId}:${p.date}`);
  if (e?.facture && p.date > e.facture.expire) delete e.facture;
  if (e?.pret && p.date > e.pret.rend) { if (peutPayer(p, duPret(e.pret))) rembourserSupporters(p, 'rendre'); else { const d = e.pret; e.pret = { ...d, reporte: true, rend: addDays(p.date, 60) }; bouger(p, 'supporters', -10 - 3 * d.fragiles); bouger(p, 'reputation', -4); dire(p, 'Le jour dit est passé, et les enveloppes sont vides. Les supporters attendent devant le bureau.'); } }
  const t = e?.tele;
  if (t?.etape === 'menace' && (p.date > t.expire || !enPro(p))) { delete e!.tele; dire(p, 'La ligue et la télé se sont entendues entre elles. Vous n’avez rien vu passer, sauf l’argent.'); }
  else if (t?.jusqua && p.date > t.jusqua) {
    if (t.etape === 'noir' && t.voie === 'tenir') { const gagne = R('juge').chance(.7), n = Math.round(t.retenu * (gagne ? 1.1 : .7)); mouvement(p, 'droits TV', n); bouger(p, 'reputation', gagne ? 2 : 0); dire(p, gagne ? `Le juge donne raison aux clubs : la télé verse ${eur(n)}, avec les intérêts et une grimace.` : `Le juge coupe la poire en deux, et votre moitié est petite : ${eur(n)}.`); }
    else if (t.etape === 'noir') dire(p, 'La télé paie de nouveau. La banque s’est servie la première.'); delete e!.tele;
  }
  if (!e?.facture && !e?.signatures && p.matchs.length > 5 && (!e?.vuFacture || daysBetween(e.vuFacture, p.date) > 380) && jourCreux(p) && R('facture').chance(.012)) { const r = R('faux'), x = etat(p), l = r.shuffle(['logo', 'adresse', 'delai', 'faute'] as Indice[]); x.vuFacture = p.date; x.facture = { date: p.date, expire: addDays(p.date, 6), qui: r.pick(Object.keys(FOURNISSEURS) as Fournisseur[]), montant: enPro(p) ? enMilliers(p, 60 + r.int(0, 60)) : petit(p, 380 + r.int(0, 260)), indices: r.chance(.72) ? ['compte', ...l.slice(0, 2)] : [] }; }
  if (!e?.tele && enPro(p) && p.matchs.length > 8 && md >= '09-20' && md <= '12-20' && (!e?.vuTele || daysBetween(e.vuTele, p.date) > 1100) && R('tele').chance(.012)) { const x = etat(p); x.vuTele = p.date; x.tele = { date: p.date, expire: addDays(p.date, 12), etape: 'menace', retenu: 0, films: 0 }; }
}
