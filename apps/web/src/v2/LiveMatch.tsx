/**
 * Match en direct : le stade en relief (ou un terrain vu d'en haut en 2D), le chrono, les buts, les cartons et les ordres du président.
 * Le match est déjà calculé par le moteur ; le direct le raconte minute par minute (on peut accélérer ou sauter).
 */
import { tenueDuJour } from './relief/Garderobe.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FORMATIONS, MI_TEMPS, STYLES_ARBITRE, arbitreDuMatch, tirMilieuPossible, type ResultatMilieu, buvettePossible, ordresPossibles, placesDuMatch, proposDuMatch, type PlaceMatch, type CauserieMiTemps, type MatchJoue, type OrdreJeu, type OrdreMatch, type Partie } from '@president-fc/engine';
import { auditeursDuMatch, matchHuisClos, phraseRadio, salutPossible, voixRadio, type IssuePanne } from '@president-fc/engine';
import { ordreSortie, sonneDuMatch, viseParLeCri, type IssueIncident, type Sonne, type TypeIncident, relevePapa } from '@president-fc/engine';
import { revuesVideo, type Revue } from '@president-fc/engine';
import { RalentiEcran } from './relief/Ralenti.tsx';
import { Banc } from './Banc.tsx';
import { Ailleurs } from './relief/Ailleurs.tsx';
import { TelephoneEcran } from './relief/Vies.tsx';
import { CalmeEcran, CriEcran, SonneEcran } from './relief/Pendant.tsx';
import { PanneEcran } from './relief/Panne.tsx';
import { SalutEcran } from './relief/Salut.tsx';
import { dire, taire } from './voix.ts';
import { MiTempsEcran, type ServiceFait } from './relief/MiTemps.tsx';
import { TirMilieuEcran, TirsAuBut } from './relief/Tirs.tsx';
import { contrast } from './ui.tsx';
import { animationsReduites } from './reglages.ts';
import { commentaires, tempsForts } from './commentaire.ts';
import { Elan, MatchEnRelief, type Camera } from './relief/Match.tsx';
import type { MatchRelief } from './relief/match.ts';
import { Visage } from './Visage.tsx';
import { Icone, reliefPossible } from './relief/Relief.tsx';
import { vibrer } from './vibration.ts';
import { clameur, occasion, reglerSon, sifflet, sonActif } from './son.ts';

/** Places de base (en % du terrain, l'équipe attaque vers le haut) dans l'ordre des postes de la formation. */
const BASE: Record<string, [number, number][]> = {
  '4-4-2': [[50, 94], [15, 74], [38, 78], [62, 78], [85, 74], [15, 52], [38, 55], [62, 55], [85, 52], [40, 32], [60, 32]],
  '4-3-3': [[50, 94], [15, 74], [38, 78], [62, 78], [85, 74], [50, 62], [32, 50], [68, 50], [18, 32], [50, 28], [82, 32]],
  '4-5-1': [[50, 94], [15, 74], [38, 78], [62, 78], [85, 74], [12, 50], [50, 64], [33, 54], [66, 44], [88, 50], [50, 28]],
};

function rgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function proches(a: string, b: string): boolean {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110;
}
/** Tenue de l'équipe visiteuse : la deuxième couleur, ou une tenue neutre si elle se confond avec celle de l'hôte. */
export function tenues(h: [string, string], a: [string, string]): { home: [string, string]; away: [string, string] } {
  if (!proches(h[0], a[0])) return { home: h, away: a };
  if (!proches(h[0], a[1])) return { home: h, away: [a[1], a[0]] };
  const neutre = proches(h[0], '#f4f4f4') ? '#1d2733' : '#f4f4f4';
  return { home: h, away: [neutre, a[0]] };
}

const L = 105, W = 68; // dimensions du terrain (m)
const VITESSES = [1, 2, 4] as const;
const ICONE_PLACE: Record<PlaceMatch, string> = { barriere: 'public', banc: 'maillot', buvette: 'biere', loge: 'coupe', kop: 'chant', hote: 'coupe' };
export type TempsAuxPlaces = Partial<Record<PlaceMatch, number>>;
const ICONE_ORDRE: Record<OrdreMatch, string> = { comptoir: 'biere', chants: 'chant', tombola: 'billet' };

/** Gestion totale : le match se rejoue à chaque ordre, et n'est joué pour de bon qu'au coup de sifflet final. */
export interface Pilote {
  rejouer: (jeu: OrdreJeu[], miTemps: CauserieMiTemps | null) => MatchJoue | null;
  jouer: (jeu: OrdreJeu[], miTemps: CauserieMiTemps | null) => MatchJoue | null;
}

/** Ce qui arrêtera le match ; `sortir` le rejoue avec ce remplacement, `arreter` le remet à plus tard. */
export interface IncidentPrevu { type: TypeIncident; minute: number; sortir: (o: OrdreJeu) => MatchJoue | null; arreter: () => void }

export function LiveMatch({ p, m: m0, onFin, pilote, panne, onRemis, incident, depart = 0 }: { incident?: IncidentPrevu; /** Fin d'un match arrêté : la minute où il reprend. */ depart?: number; p: Partie; m: MatchJoue; onFin: (m: MatchJoue, ordres: OrdreMatch[], places: TempsAuxPlaces, service: ServiceFait | null, milieu: ResultatMilieu | null, panne: IssuePanne | null, incident: IssueIncident | null) => void; pilote?: Pilote; /** Minute où tout s'éteint. */ panne?: number; onRemis?: () => void }) {
  const [m, setM] = useState(m0);
  const [consigne, setConsigne] = useState<CauserieMiTemps | null>(null);
  const [jeu, setJeu] = useState<OrdreJeu[]>([]);
  const [banc, setBanc] = useState(false);
  const joue = useRef(false);
  const attente = !!pilote && !consigne;
  const r = m.result;
  const home = p.pyramid.clubs[m.homeId]!;
  const away = p.pyramid.clubs[m.awayId]!;
  const nosCouleurs = tenueDuJour(p, m), kit = tenues((m.homeId === p.clubId && nosCouleurs) || home.colors, (m.awayId === p.clubId && nosCouleurs) || away.colors);
  const [minute, setMinute] = useState(depart);
  const [vitesse, setVitesse] = useState<(typeof VITESSES)[number]>(1);
  const [pause, setPause] = useState(false);
  const t0 = useRef<number | null>(null);
  const last = useRef(0);
  const fin = 90 + (r.extraTime ? 30 : 0);
  const forts = useMemo(() => tempsForts(r.events), [r]);
  const [revoir, setRevoir] = useState<number | null>(null);
  const cible = revoir !== null ? forts[revoir] : undefined;
  // La mi-temps : au vestiaire en gestion totale, et derrière le bar dans les clubs qui le tiennent eux-mêmes.
  const barOuvert = useMemo(() => buvettePossible(p, m0), [m0]), [repris, setRepris] = useState(depart > 45), [service, setService] = useState<ServiceFait | null>(null), [auBar, setAuBar] = useState(false);
  // Une fois par mois, un supporter descend tirer depuis le rond central.
  const tirPossible = useMemo(() => tirMilieuPossible(p, m0), [m0]), [milieu, setMilieu] = useState<ResultatMilieu | null>(null), [auMilieu, setAuMilieu] = useState(false);
  const [auxTirs, setAuxTirs] = useState(false), [tirsVus, setTirsVus] = useState(false), arbitre = useMemo(() => arbitreDuMatch(p, m0), [m0]);
  const pauseBar = !pilote && (barOuvert || tirPossible) && !repris;
  // La lumière s'éteint : le match attend qu'elle revienne.
  const [issuePanne, setIssuePanne] = useState<IssuePanne | null>(null), noir = panne !== undefined && !issuePanne ? panne : null;
  // Un joueur sonné, un cri, des objets sur la pelouse : le match attend une réponse.
  const [issueIncident, setIssueIncident] = useState<IssueIncident | null>(null), sonne = useMemo<Sonne | null>(() => (incident?.type === 'sonne' && !issueIncident ? sonneDuMatch(p, m, incident.minute) : null), [m, issueIncident]), vise = useMemo(() => incident?.type !== 'cri' || !!viseParLeCri(p, m, incident.minute), [m]);
  const releve = useMemo(() => (incident?.type === 'telephone' ? relevePapa(p, m, incident.minute) : null), [m]);
  const repondreTelephone = (prevenu: boolean) => { if (prevenu && releve && incident) { if (pilote) ordonner(releve); else { const x = incident.sortir(releve); if (x) setM(x); } } setIssueIncident({ type: 'telephone', prevenu }); };
  const halte = incident && !issueIncident && vise && (incident.type !== 'sonne' || sonne) ? incident.minute : null;
  const etape = attente || pauseBar ? 45 : fin, butee = cible ? Math.min(fin, cible.minute + 1.5) : Math.min(etape, noir ?? etape, halte ?? etape);
  const reduit = animationsReduites();
  const [son, setSon] = useState(sonActif());
  const nomCourt = (id: string) => { const j = p.players[id]; return j ? `${j.firstName[0]}. ${j.lastName}` : ''; };
  // L'arbitrage vidéo : le match s'arrête, on revoit l'action.
  const revues = useMemo(() => revuesVideo(p, m), [m]), [appel, setAppel] = useState<Revue | null>(null), [video, setVideo] = useState<Revue | null>(null);
  const lignes = useMemo(() => commentaires(r.events, r.pressure, nomCourt, { home: home.short, away: away.short }, fin, revues), [r]);
  const nous: 'home' | 'away' = m.homeId === p.clubId ? 'home' : 'away';

  // Le match en relief : il retient le chrono le temps que le ballon entre, puis pendant la fête.
  const [relief, setRelief] = useState(reliefPossible);
  const scene = useRef<MatchRelief | null>(null), chrono = useRef(depart), bas = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useState<Camera>('ballon');
  // Où l'on regarde le match, et combien de temps on y est resté.
  const places = useMemo(() => placesDuMatch(p, m0), [m0]), temps = useRef<TempsAuxPlaces>({}), ou = useRef(camera); ou.current = camera;
  const place = camera === 'ballon' || camera === 'stade' ? null : places.find((x) => x.id === camera) ?? null;
  const rester = (minutes: number) => { const c = ou.current; if (revoir === null && minutes > 0 && minutes < 2 && c !== 'ballon' && c !== 'stade') temps.current[c] = (temps.current[c] ?? 0) + minutes; };
  const [ordres, setOrdres] = useState<OrdreMatch[]>([]);
  const possibles = useMemo(() => ordresPossibles(p, m0), [m0]);
  const [auSalut, setAuSalut] = useState(false), [salue, setSalue] = useState(false);
  // La webradio du club : on l'écoute, ou on la laisse aux absents.
  const voix = useMemo(() => voixRadio(p), [m0]), [antenne, setAntenne] = useState(false), [parole, setParole] = useState<{ cle: string; texte: string } | null>(null), auditeurs = voix ? auditeursDuMatch(p, m0) : 0;
  const annoncer = (texte: string, cle: string, urgent = false) => { if (!voix || !antenne) return; setParole({ cle, texte }); dire(texte, voix.style, urgent); };
  useEffect(() => () => taire(), []);
  const [flash, setFlash] = useState<{ cle: number; nom: string; couleur: string } | null>(null);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 3300); return () => clearTimeout(t); }, [flash]);
  useEffect(() => { chrono.current = minute; }, [minute]);
  const arrete = pause || banc || !!video || minute >= butee;
  useEffect(() => { scene.current?.figer(arrete); });

  // Sons : sifflets et réactions du public quand le chrono passe sur un fait (pas pendant les temps forts rejoués).
  const vu = useRef(depart);
  const finSifflee = useRef(false);
  useEffect(() => {
    const avant = vu.current;
    vu.current = minute;
    if (minute <= avant || minute - avant > 5) {
      if (revoir === null && minute >= fin && avant < fin && avant > 0 && !finSifflee.current) { finSifflee.current = true; sifflet(3); }
      return;
    }
    if (revoir === null) {
      if (avant === 0 && minute > 0) sifflet(1);
      if (avant < 45 && minute >= 45) sifflet(2);
      if (avant < fin && minute >= fin && !finSifflee.current) { finSifflee.current = true; sifflet(3); annoncer(phraseRadio(voix?.style ?? 'pose', 'fin', 0, { s: `${r.homeGoals}-${r.awayGoals}` }), 'fin', true); }
      // Entre deux buts, la voix du club raconte ce qui se passe.
      const l = lignes.find((x) => x.minute > avant && x.minute <= minute && ['ambiance', 'shot', 'video', 'yellow', 'debut'].includes(x.type)); if (l) annoncer(l.texte, `l${l.minute}`);
    }
    const rv = revoir === null ? revues.find((x) => x.quand > avant && x.quand <= minute) : undefined; if (rv) { setAppel(rv); if (rv.annule && !matchHuisClos(p, m0)) clameur(rv.side === nous); }
    for (const e of r.events) {
      if (e.minute <= avant || e.minute > minute) continue;
      if (e.type === 'goal' || e.type === 'red') annoncer(phraseRadio(voix?.style ?? 'pose', e.type === 'red' ? 'rouge' : e.side === nous ? 'pour' : 'contre', e.minute, { j: nomCourt(e.playerId) }), `${e.type}${e.minute}`, true);
      if (e.type === 'goal') vibrer(e.side === nous ? 'but' : 'contre'); else if (e.type === 'red' && e.side === nous) vibrer('rouge');
      if (matchHuisClos(p, m0)) continue;
      if (e.type === 'goal') clameur(e.side === nous);
      else if (e.type === 'shot' && e.xg >= 0.3) occasion();
      else if (e.type === 'red') sifflet(1);
    }
  }, [minute]);

  // On laisse le temps de fêter avant que l'arbitre ne porte la main à l'oreille.
  useEffect(() => { if (!appel) return; const t = setTimeout(() => { setAppel(null); if (chrono.current - appel.quand < 4) { sifflet(1); setVideo(appel); } }, appel.penalty || (!appel.accorde && !appel.annule) ? 250 : 3000 / (.7 + vitesse * .45)); return () => clearTimeout(t); }, [appel]);

  // Temps forts : on rejoue chaque moment, puis on passe au suivant.
  useEffect(() => {
    if (revoir === null || !cible || minute < butee) return;
    const t = setTimeout(() => {
      const suivant = revoir + 1;
      if (suivant < forts.length) { setRevoir(suivant); setMinute(Math.max(0, forts[suivant]!.minute - 2.5)); }
      else { setRevoir(null); setMinute(fin); }
    }, 1400);
    return () => clearTimeout(t);
  }, [revoir, minute >= butee]);
  const lancerRevoir = () => { if (!forts.length) return; setPause(false); setVitesse(1); setRevoir(0); setMinute(Math.max(0, forts[0]!.minute - 2.5)); };

  useEffect(() => {
    if (pause || banc || video || appel || minute >= butee) return;
    let raf = 0;
    const step = (t: number) => {
      if (t0.current === null) t0.current = t;
      const dt = (t - (last.current || t)) / 1000;
      last.current = t;
      if (!relief) { rester(Math.min(.25, dt) * 2 * vitesse); setMinute((x) => Math.min(butee, x + dt * 2 * vitesse)); } // 90 minutes en 45 secondes à vitesse 1
      else if (scene.current) {
        // En relief, une minute par seconde ; l'écran n'est redessiné que quand quelque chose change.
        const x = chrono.current, y = Math.min(butee, scene.current.avancer(x, Math.min(.25, dt) * vitesse, vitesse));
        chrono.current = y; rester(y - x);
        const but = r.events.find((e) => e.type === 'goal' && e.minute > x && e.minute <= y);
        if (but && but.type === 'goal') setFlash({ cle: but.minute, nom: nomCourt(but.playerId), couleur: kit[but.side][0] });
        const nul = revues.find((q) => q.annule && q.minute > x && q.minute <= y); if (nul) setFlash({ cle: nul.minute + .5, nom: nomCourt(nul.joueur), couleur: kit[nul.side][0] });
        if (but || nul || y >= butee || Math.floor(y) !== Math.floor(x) || r.events.some((e) => e.minute > x && e.minute <= y)) setMinute(y);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); last.current = 0; };
  }, [pause, banc, video, appel, vitesse, butee, minute >= butee, relief]);

  const passes = r.events.filter((e) => e.minute <= minute);
  const score = { h: passes.filter((e) => e.type === 'goal' && e.side === 'home').length, a: passes.filter((e) => e.type === 'goal' && e.side === 'away').length };
  const dernierBut = [...passes].reverse().find((e) => e.type === 'goal');
  const celebre = dernierBut && minute - dernierBut.minute < 3 ? dernierBut : null;
  const expulses = new Set(passes.filter((e) => e.type === 'red').map((e) => (e as { playerId: string }).playerId));
  const sortis = new Set(passes.flatMap((e) => (e.type === 'sub' ? [e.offId] : [])));
  const entres = new Map(passes.flatMap((e) => (e.type === 'sub' ? [[e.offId, e.onId] as const] : [])));

  // Domination : part du danger créé par l'équipe à domicile dans la tranche en cours.
  const seg = Math.min((r.pressure?.length ?? 1) - 1, Math.floor(minute / 5));
  const dom = r.pressure?.[Math.max(0, seg)] ?? 0.5;
  const tt = minute * 1.7;
  // Le ballon : il penche vers le camp de l'équipe qui domine, file au but sur un but.
  let bx = L / 2 + (dom - 0.5) * 60 + Math.sin(tt * 1.3) * 14 + Math.sin(tt * 0.37) * 8;
  let by = W / 2 + Math.sin(tt * 0.9 + 1) * 20 + Math.cos(tt * 0.41) * 6;
  if (celebre) {
    bx = celebre.side === 'home' ? L - 1 : 1;
    by = W / 2;
  }
  bx = Math.max(2, Math.min(L - 2, bx));
  by = Math.max(2, Math.min(W - 2, by));

  const joueurs = useMemo(() => {
    const out: { id: string; side: 'home' | 'away'; bx: number; by: number; num: number }[] = [];
    (['home', 'away'] as const).forEach((side) => {
      const lu = r.lineups[side];
      const base = BASE[lu.formation] ?? BASE['4-4-2']!;
      lu.starters.forEach((s, i) => {
        const [px, py] = base[i] ?? [50, 50];
        // Passage en coordonnées du terrain horizontal : domicile attaque vers la droite.
        const x = side === 'home' ? ((100 - py) / 100) * L * 0.92 + 2 : L - (((100 - py) / 100) * L * 0.92 + 2);
        const y = side === 'home' ? (px / 100) * W : W - (px / 100) * W;
        out.push({ id: s.playerId, side, bx: x, by: y, num: i + 1 });
      });
    });
    return out;
  }, [r]);
  void FORMATIONS;

  const fil = revoir !== null && cible ? lignes.filter((l) => l.minute === cible.minute && l.type === cible.type) : lignes.filter((l) => l.minute <= minute && !(antenne && l.texte === parole?.texte)).reverse().slice(0, relief ? (place ? 1 : 2) : 6);
  const propos = place && !(pauseBar && minute >= 45) && revoir === null && minute < fin && !(attente && minute >= 45) ? proposDuMatch(p, m, place.id, Math.floor(minute)) : null;
  const tirs = (side: 'home' | 'away') => passes.filter((e) => (e.type === 'goal' || e.type === 'shot') && e.side === side);
  const cadres = (side: 'home' | 'away') => tirs(side).filter((e) => e.type === 'goal' || (e.type === 'shot' && e.onTarget)).length;
  const tranches = r.pressure?.slice(0, Math.max(1, Math.floor(minute / 5) + 1)) ?? [];
  const posDom = tranches.length ? Math.round((tranches.reduce((a, b) => a + b, 0) / tranches.length) * 100) : 50;
  const auBord = halte !== null && minute >= halte && revoir === null;
  const repondreSonne = (sorti: boolean) => { if (!sonne || !incident) return; if (sorti) { if (pilote) ordonner(ordreSortie(sonne)); else { const x = incident.sortir(ordreSortie(sonne)); if (x) setM(x); } } setIssueIncident({ type: 'sonne', sonne, sorti }); };
  const dansLeNoir = noir !== null && minute >= noir && revoir === null;
  const termine = minute >= fin && revoir === null;
  const auRepos = pauseBar && minute >= 45 && revoir === null;
  const auVestiaire = attente && minute >= 45, aLaPause = auVestiaire || auRepos;
  const boutonBar = barOuvert && !service && <button className="live-bar" onClick={() => setAuBar(true)}><Icone n="biere" /><span>Aider à la buvette{auRepos && <small>Tout le monde arrive en même temps</small>}</span></button>;
  const boutonMilieu = tirPossible && (milieu ? <p className="bar-fait">{milieu.nom} a tiré du milieu : {milieu.reussi ? 'dedans !' : 'raté.'}</p> : <button className="live-bar" onClick={() => setAuMilieu(true)}><Icone n="ballon" /><span>Le tir du milieu<small>Un supporter, un ballon, un but vide</small></span></button>);
  const tirsAVoir = termine && !tirsVus && !!r.penalties?.kicks?.length, finir = () => onFin(m, ordres, temps.current, service, milieu, issuePanne, issueIncident);
  const choisir = (c: CauserieMiTemps) => { setConsigne(c); const x = pilote?.rejouer(jeu, c); if (x) setM(x); };
  const ordonner = (o: OrdreJeu) => {
    // Une nouvelle consigne pour la même tranche remplace la précédente.
    const suite = [...jeu.filter((x) => !(o.type === 'consigne' && x.type === 'consigne' && x.minute === o.minute)), o];
    setJeu(suite);
    const x = pilote?.rejouer(suite, consigne);
    if (x) setM(x);
  };
  useEffect(() => {
    if (!pilote || !termine || joue.current) return;
    joue.current = true;
    const x = pilote.jouer(jeu, consigne);
    if (x) setM(x);
  }, [termine]);
  const bancOuvert = banc && !termine && !auVestiaire;

  const boutonSon = <button className="v2-ghost" aria-pressed={son} onClick={() => { reglerSon(!son); setSon(!son); }} aria-label={son ? 'Couper le son' : 'Activer le son'}>{son ? '🔊' : '🔇'}</button>;
  const contenu = (
    <>
        {(!relief || termine || aLaPause) && <dl className="v2-live-stats">
          <div><dd>{tirs('home').length} ({cadres('home')})</dd><dt>Tirs (cadrés)</dt><dd>{tirs('away').length} ({cadres('away')})</dd></div>
          <div><dd>{posDom} %</dd><dt>Domination</dt><dd>{100 - posDom} %</dd></div>
        </dl>}
        {revoir !== null && <p className="v2-live-tf" aria-live="polite">Temps fort {revoir + 1} sur {forts.length}</p>}
        {m.ailleurs && revoir === null && !aLaPause && <Ailleurs p={p} m={m} minute={minute} />}
        {antenne && voix && parole && !termine && !aLaPause && revoir === null && <div className="live-propos" key={parole.cle}><Visage p={p} id={voix.id} nom={voix.nom} genre="staff" taille={46} /><p><small>À l’antenne, {auditeurs} auditeur{auditeurs > 1 ? 's' : ''}</small>{parole.texte}</p></div>}
        {propos && !(antenne && parole) && place && <div className="live-propos" key={propos.cle}><Visage p={p} id={place.voisin.visage} nom={place.voisin.nom} genre={place.voisin.genre} taille={46} /><p><small>{place.voisin.nom}</small>{propos.texte}</p></div>}
        {!(relief && aLaPause) && <ul className="v2-live-fil" aria-live="polite">
          {minute < 5 && revoir === null && <li className="amb"><span className="mn"><Icone n="sifflet" /></span><span>{arbitre.nom} au sifflet. {STYLES_ARBITRE[arbitre.style].nom}.</span></li>}
          {fil.map((l, i) => (
            <li key={`${l.minute}-${i}`} className={`${l.side}${l.fort ? ' fort' : ''}${l.type === 'ambiance' ? ' amb' : ''}`}>
              <span className="mn">{l.minute}'</span>
              {l.fort ? <strong>{l.texte}</strong> : <span>{l.texte}</span>}
            </li>
          ))}
        </ul>}
        {auVestiaire && (
          <div className="v2-mitemps" role="group" aria-label="Mi-temps">
            {boutonBar}{boutonMilieu}
            <strong>Mi-temps : que dites-vous au vestiaire ?</strong>
            <div className="v2-choice">
              {(Object.keys(MI_TEMPS) as CauserieMiTemps[]).map((c) => (
                <button key={c} onClick={() => choisir(c)}><strong>{MI_TEMPS[c].nom}</strong><small>{MI_TEMPS[c].texte}</small></button>
              ))}
            </div>
          </div>
        )}
        {auRepos && (
          <div className="v2-mitemps" role="group" aria-label="Mi-temps">
            {boutonBar || (service && <p className="bar-fait">{service.servis} commandes servies, {service.partis} client{service.partis > 1 ? 's' : ''} reparti{service.partis > 1 ? 's' : ''} sans rien.</p>)}
            {boutonMilieu}
            <button className="v2-primary" onClick={() => setRepris(true)}>Reprendre le match</button>
          </div>
        )}
        {bancOuvert && <Banc p={p} m={m} minute={minute} ordres={jeu} onOrdre={ordonner} onFermer={() => setBanc(false)} />}
        {relief && !bancOuvert && !termine && !aLaPause && revoir === null && possibles.length > 0 && (
          <div className="relief-ordres" role="group" aria-label="Vos ordres">
            {possibles.map((o) => { const fait = ordres.includes(o.id); return <button key={o.id} className={fait ? 'fait' : ''} disabled={fait || !o.possible} onClick={() => { setOrdres([...ordres, o.id]); if (o.id === 'chants') { scene.current?.chanter(); clameur(true); } }}><Icone n={ICONE_ORDRE[o.id]} />{o.nom}<small>{fait ? 'C’est lancé' : o.detail}</small></button>; })}
          </div>
        )}
        {!bancOuvert && !termine && !aLaPause && revoir === null && (
          <div className="live-places" role="radiogroup" aria-label="D’où regardez-vous le match ?">
            {([['ballon', 'ballon', 'Télé', 'Comme à la télé'], ['stade', 'chantier', 'Stade', 'Tout le stade'], ...places.map((x) => [x.id, ICONE_PLACE[x.id], x.court, x.nom])] as [Camera, string, string, string][]).filter(([c]) => relief || c !== 'stade').map(([c, i, t, nom]) => <button key={c} role="radio" aria-checked={camera === c} aria-label={nom} className={camera === c ? 'on' : ''} onClick={() => setCamera(c)}><Icone n={i} />{t}</button>)}
          </div>
        )}
        {termine && !tirsAVoir && !salue && salutPossible(p, m) && <button className="live-bar" onClick={() => setAuSalut(true)}><Icone n="chant" /><span>Saluer la tribune<small>Ils attendent un geste</small></span></button>}
        {!bancOuvert && <div className="v2-actions">
          {!termine && !aLaPause && (
            <>
              <button className="v2-ghost" aria-label={pause ? 'Reprendre' : 'Pause'} onClick={() => setPause((x) => !x)}>{relief ? (pause ? '▶' : '❚❚') : pause ? 'Reprendre' : 'Pause'}</button>
              {boutonSon}
              {voix && <button className={`v2-ghost antenne ${antenne ? 'on' : ''}`} aria-pressed={antenne} aria-label={antenne ? 'Couper la webradio' : `Écouter la webradio avec ${voix.nom}`} onClick={() => { if (antenne) taire(); else { const t = `Bonjour à tous, ici ${voix.nom.split(' ')[0]}, en direct pour la radio du club !`; setParole({ cle: `b${minute}`, texte: t }); dire(t, voix.style, true); } setAntenne(!antenne); }}><Icone n="micro" /></button>}
              <div className="v2-seg" role="radiogroup" aria-label="Vitesse">
                {VITESSES.map((v) => <button key={v} role="radio" aria-checked={vitesse === v} className={vitesse === v ? 'on' : ''} onClick={() => setVitesse(v)}>×{v}</button>)}
              </div>
            </>
          )}
          {pilote && !termine && !aLaPause && revoir === null && minute < fin - 6 && <button className="v2-ghost" onClick={() => setBanc(true)}>Banc</button>}
          {(termine || aLaPause) && boutonSon}
          {termine && forts.length > 0 && <button className="v2-ghost" onClick={lancerRevoir}>Revoir les temps forts</button>}
          {revoir !== null && <button className="v2-ghost" onClick={() => { setRevoir(null); setMinute(fin); }}>Passer</button>}
          {!aLaPause && revoir === null && <button className="v2-primary" onClick={() => (tirsAVoir ? setAuxTirs(true) : termine ? finir() : (setRepris(true), setMinute(Math.min(attente ? 45 : fin, noir ?? fin, halte ?? fin))))}>{tirsAVoir ? 'Place aux tirs au but' : termine ? 'Voir la feuille de match' : attente ? 'Aller à la mi-temps' : 'Aller au résultat'}</button>}
        </div>}
    </>
  );
  return (
    <div className="v2-modal v2-live-wrap" role="dialog" aria-modal="true" aria-label="Match en direct">
      <div className={`v2-live ${relief ? 'en-relief' : ''}`}>
        {relief && <MatchEnRelief sombre={panne !== undefined} p={p} m={m} base={BASE} kit={kit} minute={() => chrono.current} camera={termine || aLaPause ? 'stade' : camera} prise={scene} perdu={() => setRelief(false)} marge={() => (innerWidth < 900 ? [0, Math.max(0, (bas.current?.offsetHeight ?? 0) - 90)] : [aLaPause || termine ? -380 : 0, 0])} />}
        <div className="v2-live-score">
          <span className="t" style={{ background: kit.home[0], color: contrast(kit.home[0]) }}>{home.short}</span>
          <span className="s" aria-live="polite">{score.h} – {score.a}</span>
          <span className="t" style={{ background: kit.away[0], color: contrast(kit.away[0]) }}>{away.short}</span>
          {r.penalties && termine && tirsVus && <span className="clock">{r.penalties.home}–{r.penalties.away} t.a.b.</span>}
          <span className="clock">{termine ? 'Fin' : aLaPause ? 'Mi-temps' : `${Math.floor(minute)}'`}</span>
        </div>
        {relief ? <Elan m={m} minute={minute} fin={fin} couleurs={[kit.home[0], kit.away[0]]} /> : <>
        <svg viewBox={`-3 -3 ${L + 6} ${W + 6}`} className="v2-live-pitch" role="img" aria-label="Terrain">
          {Array.from({ length: 10 }, (_, i) => <rect key={i} x={(i * L) / 10} y={0} width={L / 10} height={W} fill={i % 2 ? 'var(--pitch)' : 'var(--pitch-stripe)'} />)}
          <g fill="none" stroke="rgb(255 255 255 / .55)" strokeWidth=".4">
            <rect x={0} y={0} width={L} height={W} />
            <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
            <circle cx={L / 2} cy={W / 2} r={9.15} />
            <rect x={0} y={W / 2 - 20.15} width={16.5} height={40.3} />
            <rect x={L - 16.5} y={W / 2 - 20.15} width={16.5} height={40.3} />
            <rect x={0} y={W / 2 - 9.16} width={5.5} height={18.32} />
            <rect x={L - 5.5} y={W / 2 - 9.16} width={5.5} height={18.32} />
            <rect x={-2} y={W / 2 - 3.66} width={2} height={7.32} />
            <rect x={L} y={W / 2 - 3.66} width={2} height={7.32} />
          </g>
          {joueurs.map((j, i) => {
            const remplacant = entres.get(j.id);
            if (expulses.has(j.id) || (sortis.has(j.id) && !remplacant)) return null;
            const c = kit[j.side];
            const k = i * 0.7;
            const pousse = (j.side === 'home' ? dom - 0.5 : 0.5 - dom) * 16;
            const versBallon = reduit ? 0 : 0.12;
            const x = j.bx + pousse * (j.side === 'home' ? 1 : -1) + (bx - j.bx) * versBallon + (reduit ? 0 : Math.sin(tt * 0.8 + k) * 2.5);
            const y = j.by + (by - j.by) * versBallon + (reduit ? 0 : Math.cos(tt * 0.7 + k) * 2.5);
            return (
              <g key={j.id} transform={`translate(${Math.max(1, Math.min(L - 1, x))} ${Math.max(1, Math.min(W - 1, y))})`}>
                <circle r={1.9} fill={c[0]} stroke={c[1]} strokeWidth=".6" />
                <text y={0.75} textAnchor="middle" fontSize="2" fontWeight="800" fill={contrast(c[0])}>{j.num}</text>
              </g>
            );
          })}
          <circle cx={bx} cy={by} r={1} fill="#fff" stroke="#111" strokeWidth=".25" />
          {celebre && <text x={L / 2} y={W / 2 + 3} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" stroke="#000" strokeWidth=".3" className="v2-but">BUT !</text>}
        </svg>
        <div className="v2-live-bar" aria-hidden="true"><i style={{ width: `${(minute / fin) * 100}%` }} /></div>
        </>}
        {relief && flash && <div className="relief-flash" aria-hidden="true" key={flash.cle}><div style={{ '--c': flash.couleur } as React.CSSProperties}>BUT !<small>{flash.nom}</small></div></div>}
        {relief ? <div className="relief-bas" ref={bas}>{contenu}</div> : contenu}
      </div>
      {video && <RalentiEcran p={p} m={m} revue={video} kit={kit} nous={video.side === nous} onFin={() => setVideo(null)} />}
      {dansLeNoir && <PanneEcran p={p} m={m} minute={Math.floor(noir!)} onFin={(x) => { if (x === 'remis') onRemis?.(); else setIssuePanne(x); }} />}
      {auBord && sonne && <SonneEcran p={p} m={m} sonne={sonne} onFin={repondreSonne} />}
      {auBord && incident?.type === 'telephone' && <TelephoneEcran p={p} m={m} minute={incident.minute} remplacant={releve?.type === 'remplacement' ? p.players[releve.entre]?.lastName ?? null : null} onFin={repondreTelephone} />}
      {auBord && incident?.type === 'cri' && <CriEcran p={p} m={m} minute={incident.minute} onFin={setIssueIncident} />}
      {auBord && incident?.type === 'arret' && <CalmeEcran p={p} m={m} minute={incident.minute} onFin={(calme) => { if (calme) setIssueIncident({ type: 'arret', calme: true }); else incident.arreter(); }} />}
      {auSalut && <SalutEcran sombre={panne !== undefined} p={p} m={m} onFin={() => { setAuSalut(false); setSalue(p.salut === m.date); }} />}
      {auBar && <MiTempsEcran p={p} m={m} renfort={ordres.includes('comptoir')} onFin={(x) => { setAuBar(false); if (x) setService(x); }} />}
      {auMilieu && <TirMilieuEcran p={p} m={m} onFin={(x) => { setAuMilieu(false); if (x) setMilieu(x); }} />}
      {auxTirs && <TirsAuBut p={p} m={m} kit={kit} onFin={() => { setAuxTirs(false); setTirsVus(true); finir(); }} />}
    </div>
  );
}
