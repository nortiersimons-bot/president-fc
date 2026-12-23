/**
 * D'où le président regarde le match. À domicile : la barrière, le banc, la buvette ou la place des invités. En
 * déplacement : avec les supporters venus en car, près du banc, ou à côté du président d'en face. On y entend ce qui s'y
 * dit, et l'endroit où l'on a passé son match laisse une trace, une seule fois par match. Rester à la vue d'ensemble ne
 * coûte rien et ne rapporte rien.
 */
import { matchHuisClos } from './huisclos.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { Rng } from '../rng.ts';
import { assurerVie } from './vie.ts';
import { accorder } from './promenade.ts';
import { lierContact, presidentDe, rencontrer, visagePresident } from './entourage.ts';
import { membre } from './encadrement.ts';
import { effetGeste } from './gestes.ts';
import { enPro, selonClub } from './grandclub.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { habitant } from './village.ts';
import type { MatchJoue, Partie } from './types.ts';

export type PlaceMatch = 'barriere' | 'banc' | 'buvette' | 'loge' | 'kop' | 'hote';
export interface VoisinMatch { nom: string; visage: string; genre: 'staff' | 'supporter' | 'partner' }
export interface PlaceVue { id: PlaceMatch; nom: string; court: string; voisin: VoisinMatch }
export interface PlaceFaite { date: string; annee: number; compte: Partial<Record<PlaceMatch, number>> }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const pluriel = (n: number) => (n > 1 ? 's' : '');
/** Il faut y avoir passé au moins vingt minutes de jeu. */
export const MINUTES_PLACE = 20;

/** Un visage stable pour la saison, propre au club. */
function quidam(p: Partie, cle: string, prenoms: readonly string[]): string {
  const r = Rng.fromSeed(`voisin:${p.seed}:${p.clubId}:${p.pyramid.year}:${cle}`);
  return r.pick(prenoms);
}

export function placesDuMatch(p: Partie, m: MatchJoue): PlaceVue[] {
  const chez = m.homeId === p.clubId, coach = membre(p, 'entraineur');
  const banc: PlaceVue = { id: 'banc', nom: 'Près du banc', court: 'Banc', voisin: coach ? { nom: coach.nom, visage: coach.id, genre: 'staff' } : { nom: 'Le délégué', visage: `delegue-${p.clubId}`, genre: 'staff' } };
  if (!chez) {
    const adv = m.homeId, supporter = quidam(p, 'kop', ['Momo', 'Fabienne', 'Dédé', 'Samira', 'Jean-Luc', 'Kevin']);
    return [{ id: 'kop', nom: 'Avec nos supporters', court: 'Supporters', voisin: { nom: supporter, visage: `kop-${supporter}`, genre: 'supporter' } }, banc, { id: 'hote', nom: 'Avec le club d’en face', court: 'Leur loge', voisin: { nom: presidentDe(p, adv), visage: visagePresident(adv), genre: 'partner' } }];
  }
  const doyen = habitant(p, 'doyen'), echevin = habitant(p, 'echevin'), partenaire = assurerVie(p).sponsors.find((s) => !s.nature);
  const barman = assurerVie(p).benevoles.find((b) => b.role === 'buvette'), pro = enPro(p), serveur = quidam(p, 'bar', ['Nadia', 'Bruno', 'Laura', 'Mehdi']);
  const invites: PlaceVue[] = [
    { id: 'barriere', nom: selonClub(p, 'À la barrière', 'Dans la tribune debout'), court: selonClub(p, 'Barrière', 'Kop'), voisin: { nom: doyen.nom, visage: 'village-doyen', genre: 'supporter' } },
    banc,
    { id: 'buvette', nom: selonClub(p, 'À la buvette', 'Au bar des supporters'), court: selonClub(p, 'Buvette', 'Bar'), voisin: !pro && barman ? { nom: barman.nom, visage: barman.id, genre: 'staff' } : { nom: serveur, visage: `bar-${serveur}`, genre: 'staff' } },
    { id: 'loge', nom: selonClub(p, 'Avec les invités', 'Dans votre loge'), court: selonClub(p, 'Invités', 'Loge'), voisin: partenaire ? { nom: partenaire.nom, visage: `sponsor-${partenaire.id}`, genre: 'partner' } : { nom: echevin.nom, visage: 'village-echevin', genre: 'staff' } },
  ];
  // À huis clos, il ne reste que le banc et les officiels.
  return matchHuisClos(p, m) ? invites.filter((x) => x.id === 'banc' || x.id === 'loge') : invites;
}

type Moment = 'pour' | 'contre' | 'devant' | 'egal' | 'derriere' | 'rouge';
const DITS: Record<PlaceMatch, Record<Moment, readonly string[]>> = {
  barriere: {
    pour: ['Ouiii ! Je l’avais dit, il fallait frapper !', 'Celle-là, je la raconterai à mes petits-enfants.', 'Vous l’avez vue partir ? Moi oui !'],
    contre: ['Personne au marquage… Personne !', 'Aïe. On l’a vue venir de loin, celle-là.', 'Allez, on relève la tête !'],
    devant: ['Tant qu’on mène, je ne bouge pas d’ici.', 'Qu’ils gardent le ballon, simplement le ballon.', 'C’est bien que vous soyez ici, avec nous.'],
    egal: ['Il manque un petit quelque chose devant, non ?', 'Mon père se mettait déjà à ce poteau-ci.', 'Le 6, il court pour deux.'],
    derriere: ['Il va falloir pousser, là.', 'On a déjà remonté pire que ça.', 'Ils dorment ou quoi ?'],
    rouge: ['Rouge ? Il n’a même pas crié !', 'L’arbitre, il a vu ça d’où ?'],
  },
  banc: {
    pour: ['On l’a travaillé mardi, exactement ce geste-là.', 'Voilà ! Restez dedans, restez dedans !', 'Pas trop de joie, on se replace.'],
    contre: ['Trop loin, beaucoup trop loin sur le centre.', 'C’est pour moi, celle-là. J’aurais dû le voir.', 'On ne change rien. On continue.'],
    devant: ['On resserre au milieu et ça passera.', 'Je regarde ses jambes : il va demander à sortir.', 'Encore un, et je respire.'],
    egal: ['Leur arrière gauche fatigue. On va passer par là.', 'Patience. Le match va s’ouvrir.', 'Asseyez-vous, président, vous me donnez le tournis.'],
    derriere: ['Il faut un second attaquant. Je leur laisse cinq minutes.', 'Ils perdent tous les seconds ballons.', 'Ne criez pas, président. Ils entendent tout.'],
    rouge: ['À dix, on se met en deux lignes. Vite.', 'Il faut tout réorganiser, et je n’ai qu’un marqueur.'],
  },
  buvette: {
    pour: ['Tournée ! Enfin… chacun la sienne.', 'Je l’ai raté, je rendais la monnaie !', 'Le comptoir a tremblé, vous avez senti ?'],
    contre: ['Silence au bar. Mauvais signe.', 'Ça, ça va se payer en bières tristes.', 'J’ai compris au bruit. Pas besoin de regarder.'],
    devant: ['Quand on mène, ils laissent un pourboire.', 'S’ils tiennent, il me faudra un fût de plus.', 'Vous servez, président ? Il reste un tablier.'],
    egal: ['D’ici, on voit la moitié du terrain, mais on entend tout.', 'Celui au bout, il est là depuis dix heures.', 'Ça parle plus du barbecue que du match.'],
    derriere: ['Les gens boivent plus vite quand on perd.', 'Le fond du bar refait déjà l’équipe.', 'Deux sont déjà partis. Ils reviendront, ils ont laissé leur veste.'],
    rouge: ['Rouge ! Là, je vais vendre des calmants.', 'Le bar vient de siffler plus fort que l’arbitre.'],
  },
  loge: {
    pour: ['Bravo ! Il est de chez nous, ce garçon ?', 'Mon panneau était juste derrière le but. Parfait.', 'Voilà pourquoi je viens !'],
    contre: ['Ah. C’est ennuyeux.', 'Ce sont des choses qui arrivent, n’est-ce pas ?', 'Il me reste un peu de café, vous en voulez ?'],
    devant: ['On parle de vous en ville, vous savez.', 'Si ça continue, j’amène mon associé au prochain.', 'Vous avez des projets pour le stade ?'],
    egal: ['Expliquez-moi : pourquoi il a levé son drapeau ?', 'Vous êtes combien à faire tourner tout ça ?', 'Il y a du monde. Plus que je ne pensais.'],
    derriere: ['Vous restez calme. Moi, à votre place…', 'L’important, c’est l’accueil. Et l’accueil est bon.', 'Et l’entraîneur, vous le gardez ?'],
    rouge: ['Il est exclu ? Pour toute la partie ?', 'Oh. Il avait pourtant l’air gentil.'],
  },
  kop: {
    pour: ['ON EST CHEZ NOUS ! Enfin, presque !', 'Une heure de route, et ça valait chaque minute !', 'Chantez, président ! Tout le monde chante !'],
    contre: ['On chante quand même. Plus fort.', 'Ils ne nous feront pas taire pour si peu.', 'Allez… Allez ! ALLEZ !'],
    devant: ['Le retour va être beau.', 'On les entend moins, ceux d’en face, hein ?', 'C’est la première fois qu’un président vient ici avec nous.'],
    egal: ['On est vingt, on fait du bruit comme cent.', 'Tenez l’autre bout de la banderole, voulez-vous ?', 'Un point ici, je signe tout de suite.'],
    derriere: ['On a payé notre place, on chante jusqu’au bout.', 'Le retour va être long…', 'Ils nous regardent. Montrez-leur qu’on y croit.'],
    rouge: ['Voleur ! … Pardon, président.', 'À dix, on les aime encore plus.'],
  },
  hote: {
    pour: ['Joli. Je vous le dis à contrecœur, mais joli.', 'Votre joueur, là… il est sous contrat jusque quand ?', 'Bon. On va dire que je n’ai rien vu.'],
    contre: ['Je ne vais pas vous mentir : ça fait du bien.', 'Il vient de notre école, celui-là. Depuis ses six ans.', 'Ne m’en voulez pas de me lever.'],
    devant: ['Vous jouez bien. C’est agaçant.', 'Vous me raconterez comment vous payez tout ça.', 'Un petit verre ? Moi, j’en ai besoin.'],
    egal: ['Un partage, et on se quitte bons amis ?', 'Chez vous aussi, les bénévoles se font rares ?', 'L’arbitre est bien, aujourd’hui. Pour l’instant.'],
    derriere: ['Restez manger après, la cuisine est bonne.', 'On a connu ça l’an dernier, à votre place.', 'Votre équipe vaut mieux que ça, je le pense vraiment.'],
    rouge: ['Sévère. Même moi, je trouve ça sévère.', 'Mon défenseur en rajoute un peu, je l’avoue.'],
  },
};
const PRO: Partial<Record<PlaceMatch, Partial<Record<Moment, readonly string[]>>>> = {
  buvette: { devant: ['Quand on mène, la file double à la mi-temps.', 'S’ils tiennent, on ferme une heure plus tard.', 'Un verre, président ? C’est rare de vous voir ici.'], egal: ['D’ici, on voit la moitié du terrain, mais on entend tout.', 'Celui au bout, il vient depuis trente ans.', 'Ça parle déjà du match de la semaine prochaine.'], derriere: ['Les gens boivent plus vite quand on perd.', 'Le fond du bar refait déjà l’équipe.', 'Certains rentrent. Ils écouteront la fin dans la voiture.'] },
  kop: { egal: ['On est cinq cents, on fait du bruit comme cinq mille.', 'Tenez l’autre bout de la banderole, voulez-vous ?', 'Un point ici, je signe tout de suite.'] },
  hote: { egal: ['Un partage, et on se quitte bons amis ?', 'Les droits télé, vous en pensez quoi, vous ?', 'L’arbitre est bien, aujourd’hui. Pour l’instant.'] },
};

/** Ce que dit le voisin à cette minute. La clé change quand il dit autre chose. */
export function proposDuMatch(p: Partie, m: MatchJoue, place: PlaceMatch, minute: number): { cle: string; texte: string } | null {
  if (minute < 1) return null;
  const nous = m.homeId === p.clubId ? 'home' : 'away', passes = m.result.events.filter((e) => e.minute <= minute);
  const net = passes.reduce((a, e) => a + (e.type === 'goal' ? (e.side === nous ? 1 : -1) : 0), 0);
  const fait = [...passes].reverse().find((e) => e.type === 'goal' || (e.type === 'red' && e.side === nous));
  const chaud = fait && minute - fait.minute < 5;
  const moment: Moment = chaud ? (fait.type === 'red' ? 'rouge' : 'side' in fait && fait.side === nous ? 'pour' : 'contre') : net > 0 ? 'devant' : net < 0 ? 'derriere' : 'egal';
  const l = (enPro(p) && PRO[place]?.[moment]) || DITS[place][moment], tranche = chaud ? fait.minute : Math.floor(minute / 13);
  const r = Rng.fromSeed(`propos:${p.seed}:${m.date}:${place}`).int(0, 5), i = chaud ? passes.filter((e) => e.type === fait.type).length : tranche;
  return { cle: `${place}-${moment}-${tranche}`, texte: accorder(p, l[(i + r) % l.length]!) };
}

/** L'endroit où le président a passé le plus de temps, s'il y est vraiment resté. */
export function placeTenue(minutes: Partial<Record<PlaceMatch, number>>): PlaceMatch | null {
  const [id, n] = (Object.entries(minutes) as [PlaceMatch, number][]).sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return id && n >= MINUTES_PLACE ? id : null;
}

/** Après le match : ce que cette place a changé. Une seule fois par match. */
export function reglerPlace(p: Partie, m: MatchJoue, minutes: Partial<Record<PlaceMatch, number>>): string | null {
  const place = placeTenue(minutes), v = place && placesDuMatch(p, m).find((x) => x.id === place);
  if (!place || !v || p.placeMatch?.date === m.date) return null;
  const e = p.placeMatch?.annee === p.pyramid.year ? p.placeMatch : (p.placeMatch = { date: m.date, annee: p.pyramid.year, compte: {} });
  e.date = m.date;
  const n = e.compte[place] = (e.compte[place] ?? 0) + 1, elle = estPrenomFeminin(v.voisin.nom), dire = (t: string) => accorder(p, t, elle), s = assurerSupporters(p);
  const nous = m.homeId === p.clubId ? 'home' : 'away', d = (m.result.homeGoals - m.result.awayGoals) * (nous === 'home' ? 1 : -1);
  switch (place) {
    case 'barriere': case 'kop': {
      const g = effetGeste(p, `place:${place}`, place === 'kop' ? 4 : 2.5); s.humeur = clamp(s.humeur + g);
      if (place === 'kop') return g > 1 ? 'Vous avez crié avec eux jusqu’au bout. Dans le car du retour, on ne parle que de ça.' : 'Les supporters vous ont gardé votre place. Vous faites partie du car, maintenant.';
      return g > 1 ? `Vous avez vécu le match au milieu des supporters. ${v.voisin.nom} raconte déjà la scène à tout le monde.` : 'On vous connaît, à la barrière. On vous y salue comme les autres, et c’est bien ainsi.'.replace('à la barrière', selonClub(p, 'à la barrière', 'dans le kop'));
    }
    case 'banc': {
      // Un président sur le banc rassure une fois, encombre à la longue. En gestion totale, c'est sa place.
      if (p.mode !== 'total' && n >= 4) { const x = assurerVestiaire(p); x.ambiance = clamp(x.ambiance - 1.5); return dire(`${v.voisin.nom} vous prend à part : « Encore vous sur le banc… Les joueurs vous regardent plus que moi. »`); }
      const g = effetGeste(p, 'place:banc', 2), ids = new Set(m.result.players.filter((x) => x.side === nous && x.minutes > 0).map((x) => x.playerId));
      for (const id of ids) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + g); }
      return d < 0 ? 'Vous étiez près d’eux dans la défaite. Les joueurs l’ont remarqué.' : 'Vous étiez à deux pas du banc. Les joueurs ont senti que ce match comptait pour vous.';
    }
    case 'buvette': {
      if (enPro(p)) { s.humeur = clamp(s.humeur + effetGeste(p, 'place:buvette', 2)); return 'Un président au bar des supporters, sans cravate : les photos circulent.'; }
      const g = effetGeste(p, 'place:buvette', 5), l = assurerVie(p).benevoles.filter((b) => b.role === 'buvette'); for (const b of l) b.motivation = clamp(b.motivation + g);
      return l.length ? `Vous avez essuyé des verres entre deux actions. ${l.length > 1 ? `Les ${l.length} bénévoles` : 'La personne'} du bar vous en ${l.length > 1 ? 'parlent' : 'parle'} encore.` : 'Vous avez tenu le bar presque seul. Il manque vraiment des bras, ici.';
    }
    case 'loge': {
      const c = assurerVie(p).comite; c.confiance = clamp(c.confiance + effetGeste(p, 'place:loge', 1.5));
      lierContact(p, v.voisin.visage === 'village-echevin' ? 'village-echevin' : v.voisin.visage.replace('sponsor-', 'sponsor:'), 'Un match vu ensemble', effetGeste(p, 'place:invite', 4));
      return d > 0 ? `Une victoire, un bon accueil : ${v.voisin.nom} repart de très bonne humeur.` : `${v.voisin.nom} retiendra l’accueil plus que le score.`;
    }
    case 'hote': {
      rencontrer(p, `club:${m.homeId}`); lierContact(p, `club:${m.homeId}`, 'Un match vu côte à côte', effetGeste(p, `place:hote:${m.homeId}`, 8));
      return dire(`Quatre-vingt-dix minutes à côté de ${v.voisin.nom}. {Il} vous a donné son numéro : il est dans votre carnet.`);
    }
  }
}
/** Combien de matchs passés à cette place cette saison. */
export function foisPlace(p: Partie, id: PlaceMatch): string { const n = p.placeMatch?.annee === p.pyramid.year ? p.placeMatch.compte[id] ?? 0 : 0; return n ? `${n} match${pluriel(n)} cette saison` : ''; }
