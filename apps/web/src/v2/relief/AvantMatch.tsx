/** Avant le coup d'envoi : le car avec l'équipe, le pari entre présidents, le plan de la police et le rond-point bloqué. */
import { useEffect, useRef, useState } from 'react';
import {
  ARRETS_CAR, banderoleTribune, repriseDuJour, besoinsPolice, carEnPanne, carPossible, coutRenfortPolice, coutSoupe, echarpeRivale, EQUIPES_POLICE, facteurPari, finirCar, grevePossible, GREVISTES, jourDeReport, LIEUX_POLICE, MISES_PARI, MOMENTS_POLICE, motDuCar, pariAPayer, pariPropose, passagersCar, passerRondPoint, payerPari, peutPayer, PLACES_CAR, policeEnCours, POUSSEES, presidentDe, prochainRendezVous, RENFORT_POLICE, repondrePari, repondrePolice, reportGreve, visagePresident,
  type MisePari, type Partie, type PlaceCar,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { Card, insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import type { EtatAutocar, MondeAutocar } from './autocar.ts';
import type { EtatDispositif, MondeDispositif } from './dispositif.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatPariScene, MondePari } from './pari.ts';
import type { EtatPiquet, MondePiquet } from './piquet.ts';
import { Scene } from './Relief.tsx';

const de = (p: Partie, id: string): [string, string] => { const c = p.pyramid.clubs[id]?.colors ?? ['#8f3a3a', '#f3efe4']; return [c[0], c[1]]; };
const court = (p: Partie, id: string) => p.pyramid.clubs[id]?.short ?? 'le visiteur';

/* ---------- Le car ---------- */
const MESURE = 1.25;
export function CarEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => carPossible(p)), [qui] = useState(() => passagersCar(p)), [casse] = useState(() => carEnPanne(p)), [ph, setPh] = useState<'route' | 'panne' | 'pousse' | 'fini'>('route'), [vus, setVus] = useState<PlaceCar[]>([]), [dit, setDit] = useState(''), [n, setN] = useState(0), [coup, setCoup] = useState(false), [rates, setRates] = useState(0), [fin, setFin] = useState(''), jauge = useRef<HTMLElement>(null), t0 = useRef(0), dernier = useRef(-1);
  useEffect(() => { if (!ok) onFin(); }, []);
  useEffect(() => { if (ph !== 'pousse') return; let id = 0; t0.current = performance.now(); const pas = () => { id = requestAnimationFrame(pas); if (jauge.current) jauge.current.style.width = `${(((performance.now() - t0.current) / 1000 / MESURE) % 1) * 100}%`; }; id = requestAnimationFrame(pas); return () => cancelAnimationFrame(id); }, [ph]); if (!ok) return null;
  const club = p.pyramid.clubs[p.clubId]!, vers = prochainRendezVous(p)!.homeId, joueur = (id?: string) => (id ? autrui(p, id, p.players[id]!.firstName, 'player', { type: 'training', haut: club.colors[0], bas: '#2b333a' }) : autrui(p, 'joueur', 'Tom', 'player')), [etat] = useState<EtatAutocar>(() => ({ graine: graineDe(p.clubId + p.date), couleurs: couleurs(p), club: club.short, gens: qui.map((x) => ({ cle: x.cle, ...(x.cle === 'chauffeur' ? autrui(p, 'chauffeur-car', 'Gaston', 'staff', { type: 'pull', haut: '#3f5566' }) : x.cle === 'coach' ? autrui(p, 'coach-car', 'Marc', 'staff', { type: 'training', haut: '#28303d' }) : x.cle === 'cartes' ? autrui(p, 'cartes-a', 'Tom', 'player', { type: 'training', haut: club.colors[0], bas: '#2b333a' }) : joueur(x.id)) })), cartes: autrui(p, 'cartes-b', 'Luc', 'player', { type: 'training', haut: club.colors[0], bas: '#2b333a' }), moi: moiDe(p) }));
  const finir = (x: number | null, l = vus) => { const r = finirCar(p, l, x); setPh('fini'); setFin(r.texte); onChange(); }, arriver = () => { if (casse) { setPh('panne'); vibrer('rate'); } else finir(null); };
  const asseoir = (c: PlaceCar | null) => { if (ph !== 'route' || !c || vus.includes(c) || vus.length >= ARRETS_CAR) return; vibrer('toc'); setVus([...vus, c]); setDit(motDuCar(p, c)); };
  const pousser = () => { if (ph !== 'pousse') return; const u = (performance.now() - t0.current) / 1000 / MESURE, k = Math.floor(u); if (dernier.current === k) return; dernier.current = k; setCoup(true); setTimeout(() => setCoup(false), 380); if (u % 1 >= .72) { vibrer('bon'); const m = n + 1; setN(m); if (m >= POUSSEES) finir(m); } else { vibrer('toc'); const m = rates + 1; setRates(m); if (m >= 4) finir(n); } };
  const dehors = ph === 'panne' || ph === 'pousse' || (ph === 'fini' && casse), reste = ARRETS_CAR - vus.length;
  const corps = (
    <Cadre titre={dehors ? 'Dans la côte' : 'Le car'} sous={dehors ? (ph === 'panne' ? 'Le moteur fume' : `${n} sur ${POUSSEES}`) : `Vers ${court(p, vers)}`} sortie={ph === 'route' && !vus.length ? 'Y aller en voiture' : undefined} fin={fin} bouton="Entrer au stade" onFin={onFin}>
      {ph === 'route' ? <><h3 role="status">{insecable(dit || 'La porte se referme. Où vous asseyez-vous ?')}</h3>{reste > 0 && <div className="live-places corps" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)' }}>{qui.filter((x) => !vus.includes(x.cle)).map((x) => <button key={x.cle} style={{ gridColumn: 'span 2' }} onClick={() => asseoir(x.cle)}>{PLACES_CAR[x.cle]}</button>)}</div>}<button className={reste ? 'v2-ghost clair' : 'v2-primary'} disabled={!vus.length} onClick={arriver}>{reste ? `Rester là (encore ${reste} place${reste > 1 ? 's' : ''} possible${reste > 1 ? 's' : ''})` : 'Regarder par la vitre'}</button></>
        : ph === 'panne' ? <><h3>{insecable('Un bruit de casserole, puis plus de bruit du tout. Gaston regarde la côte. La côte regarde Gaston.')}</h3><div className="entree-choix deux"><button onClick={() => { if (animationsReduites()) finir(POUSSEES); else setPh('pousse'); }}><strong>On pousse</strong><small>Tous ensemble, en mesure</small></button><button onClick={() => finir(0)}><strong>Appeler la dépanneuse</strong><small>Au chaud, et en retard</small></button></div></>
          : <><h3 role="status">{coup ? 'Hisse !' : 'Oh…'}</h3><div className="barre-tonte" aria-hidden="true"><i ref={jauge} style={{ width: 0 }} /></div><p className="mots-note">Poussez quand la barre est presque pleine.</p><button className="v2-primary patron-geste" onPointerDown={pousser} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); pousser(); } }}>Pousser</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le car de l’équipe">
      <Scene<MondeAutocar> famille="autocar" cle={JSON.stringify(etat)} creer={(u) => u.creerAutocar(etat)} regler={(m) => m.regler({ avec: vus.at(-1) ?? null, vus, roule: !dehors, poussees: n, pousse: coup, parti: ph === 'fini' && n >= POUSSEES })} vif viser={(m, r) => asseoir(m.viser(r))} vue={(m) => m.vues[dehors ? 'cote' : 'dedans']!} cleVue={dehors ? 'cote' : 'dedans'} label="Le car et ses passagers" className="relief-plein" marge={marge(ph === 'fini' ? 190 : 290)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le pari ---------- */
export function PariEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => { const q = pariPropose(p) ?? pariAPayer(p); return q ? { ...q } : null; }), [fait, setFait] = useState<number[]>([]), [flash, setFlash] = useState(0), [fin, setFin] = useState(''), [serre, setSerre] = useState(false); useEffect(() => { if (!x) onFin(); }, []); if (!x) return null;
  const qui = presidentDe(p, x.adv), offre = x.etat === 'propose', perdu = x.etat === 'perdu', nous = court(p, p.clubId), eux = court(p, x.adv), lui = autrui(p, visagePresident(x.adv), qui.split(' ')[0]!, 'partner'), moi = moiDe(p), mise = x.mise ?? 'echarpe';
  const [etat] = useState<EtatPariScene>(() => ({ graine: graineDe(x.adv), mode: offre ? 'serment' : mise, chez: perdu ? de(p, x.adv) : couleurs(p), siens: perdu ? couleurs(p) : de(p, x.adv), club: perdu ? eux : nous, perdant: perdu || offre ? moi : lui, gagnant: perdu || offre ? lui : moi }));
  const repondre = (m: MisePari | null) => { const r = repondrePari(p, m); setSerre(!!m); if (m) vibrer('signature'); setFin(r.texte); onChange(); };
  const nouer = (i: number | null) => { if (offre || fin || i === null || fait.length >= 3 || (mise === 'tablier' && fait.includes(i))) return; vibrer('toc'); setFait([...fait, mise === 'tablier' ? i : fait.length]); }, payer = () => { setFlash(flash + 1); vibrer('bon'); const r = payerPari(p); setFin(r.texte); onChange(); }, suivant = [0, 1, 2].find((i) => !fait.includes(i)) ?? null;
  const corps = (
    <Cadre titre={offre ? `${qui} appelle` : perdu ? 'Pari perdu' : 'Pari gagné'} sous={offre ? `Avant ${eux}` : MISES_PARI[mise].nom} sortie={offre ? 'Rappeler plus tard' : 'Pas aujourd’hui'} fin={fin} bouton={offre ? 'Raccrocher' : 'Ranger la photo'} onFin={onFin}>
      {offre ? <><h3>{insecable('« Alors, on a peur ? Je vous parie que non, vous ne pariez pas. »')}</h3><div className="entree-choix deux">{(Object.keys(MISES_PARI) as MisePari[]).map((m) => <button key={m} onClick={() => repondre(m)}><strong>{MISES_PARI[m].nom}</strong><small>{MISES_PARI[m].note}</small></button>)}</div><button className="v2-ghost clair" onClick={() => repondre(null)}>Je ne parie pas</button></>
        : fait.length < 3 ? <><h3 role="status">{insecable(mise === 'echarpe' ? (perdu ? ['Elle pique, leur écharpe.', 'Un tour. On siffle au fond.', 'Encore un, pour la photo.'] : [`${qui} tend le cou.`, 'Un tour. On applaudit au bar.', 'Encore un, bien serré.'])[fait.length]! : (perdu ? ['Leur tablier est trop petit. Exprès.', 'Un client content, deux qui rient.', 'Le dernier veut une paille.'] : [`${qui} noue votre tablier.`, 'Josiane surveille la mousse.', 'Le dernier demande un reçu.'])[fait.length]!)}</h3><button className="v2-primary" onClick={() => nouer(suivant)}>{mise === 'echarpe' ? 'Un tour d’écharpe' : 'Servir le suivant'}</button></>
          : <><h3>{perdu ? 'Souriez.' : `${qui} ne sourit pas. C’est parfait.`}</h3><button className="v2-primary" onClick={payer}>La photo</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le pari entre présidents">
      <Scene<MondePari> famille="pari" cle={JSON.stringify(etat)} creer={(u) => u.creerPari(etat)} regler={(m) => m.regler({ fait, flash, fini: serre || (!!fin && !offre) })} vif viser={(m, r) => nouer(m.viser(r))} vue={(m) => m.vues.scene!} cleVue="scene" label="Deux présidents devant un bar" className="relief-plein" marge={marge(offre ? 280 : 200)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le plan de la police ---------- */
const VIDE = () => [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
export function PoliceEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => { const q = policeEnCours(p); return q ? { ...q } : null; }), [ph, setPh] = useState<'choix' | 'plan' | 'fini'>('choix'), [plan, setPlan] = useState<number[][]>(VIDE), [m, setM] = useState(0), [renfort, setRenfort] = useState(false), [juge, setJuge] = useState(false), [dit, setDit] = useState(''), [fin, setFin] = useState(''); useEffect(() => { if (!x) onFin(); }, []); if (!x) return null;
  const [etat] = useState<EtatDispositif>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), visiteurs: de(p, x.adv), besoins: besoinsPolice(p), noms: [...LIEUX_POLICE] })), max = EQUIPES_POLICE + (renfort ? RENFORT_POLICE : 0), l = plan[m]!, libres = max - l.reduce((a, b) => a + b, 0), lundi = jourDeReport(p, 1);
  const repondre = (c: 'plan' | 'lundi' | 'seuls') => { const r = repondrePolice(p, c, plan, renfort); if (r.ok) { setPh('fini'); setFin(r.texte); vibrer('bon'); onChange(); } else { setDit(r.texte); setJuge(true); const faux = etat.besoins.findIndex((b, i) => b.some((n, j) => plan[i]![j]! < n)); if (faux >= 0) setM(faux); vibrer('rate'); } };
  const envoyer = (i: number | null) => { if (ph !== 'plan' || i === null) return; if (!libres) { setDit('Plus personne à envoyer. Rappelez-les, et recommencez.'); return; } setJuge(false); setDit(''); vibrer('toc'); setPlan(plan.map((q, k) => (k === m ? q.map((n, j) => (j === i ? n + 1 : n)) : q))); };
  const corps = (
    <Cadre titre={ph === 'choix' ? 'La commune appelle' : MOMENTS_POLICE[m]!} sous={ph === 'choix' ? `Contre ${court(p, x.adv)}` : `${libres} équipe${libres > 1 ? 's' : ''} à placer`} sortie={ph === 'choix' ? 'Rappeler plus tard' : undefined} fin={fin} bouton="Replier la carte" onFin={onFin}>
      {ph === 'choix' ? <><h3>{insecable('« Il y a une braderie, une course cycliste et vous. Il me manque des policiers. »')}</h3><div className="entree-choix trois"><button onClick={() => setPh('plan')}><strong>Refaire le plan</strong><small>Six équipes, bien placées</small></button><button disabled={!lundi} onClick={() => repondre('lundi')}><strong>Un soir de semaine</strong><small>{lundi ? `Le ${lundi.split('-').reverse().slice(0, 2).join('/')}, moins de monde` : 'Le calendrier est plein'}</small></button><button onClick={() => repondre('seuls')}><strong>Sans visiteurs</strong><small>Calme, et un club fâché</small></button></div>{dit && <p className="mots-note" role="status">{dit}</p>}</>
        : <><h3 role="status">{insecable(dit || (m === 0 ? 'Un groupe de supporters, une équipe. Touchez l’endroit où l’envoyer.' : m === 1 ? 'Ils se sont assis. Enfin, presque tous.' : 'Et maintenant, tout le monde rentre en même temps.'))}</h3>
          <div className="live-places corps" role="tablist" aria-label="Le moment">{MOMENTS_POLICE.map((t, i) => <button key={t} role="tab" aria-selected={i === m} className={i === m ? 'on' : ''} onClick={() => setM(i)}>{t}</button>)}</div>
          <div className="entree-choix deux"><button className="v2-ghost clair" disabled={!l.some(Boolean)} onClick={() => { setPlan(plan.map((q, k) => (k === m ? [0, 0, 0, 0] : q))); setJuge(false); setDit(''); }}>Les rappeler</button>{!renfort && <button className="v2-ghost clair" disabled={!peutPayer(p, coutRenfortPolice(p))} onClick={() => setRenfort(true)}>Stewards, {euros(coutRenfortPolice(p))}</button>}</div>
          <button className="v2-primary" onClick={() => (m < 2 ? setM(m + 1) : repondre('plan'))}>{m < 2 ? 'Et ensuite' : 'Montrer au commissaire'}</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le plan de la police">
      <Scene<MondeDispositif> famille="dispositif" cle={JSON.stringify(etat)} creer={(u) => u.creerDispositif(etat)} regler={(w) => w.regler({ moment: m, plan: l, juge })} vif viser={(w, r) => envoyer(w.viser(r))} vue={(w) => w.vues.plan!} cleVue="plan" label="Le stade et ses abords, vus d’en haut" className="relief-plein" marge={marge(ph === 'fini' ? 190 : 330)} repli={<>{ph === 'plan' && <div className="live-places corps">{LIEUX_POLICE.map((t, i) => <button key={t} onClick={() => envoyer(i)}>{t} : {l[i]} pour {etat.besoins[m]![i]}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le rond-point ---------- */
const TEMPS_PIQUET = 28;
export function PiquetEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => grevePossible(p)), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [faim, setFaim] = useState<number[]>([]), [servis, setServis] = useState<number[]>([]), [s, setS] = useState(TEMPS_PIQUET), [dit, setDit] = useState(''), [fin, setFin] = useState(''), [passe, setPasse] = useState(false), l = useRef<number[]>([]); l.current = servis; useEffect(() => { if (!ok) onFin(); }, []);
  const finir = (n: number | null) => { const r = passerRondPoint(p, n); if (!r.ok) { setDit(r.texte); return; } setPh('fini'); setPasse(n !== null); setFin(r.texte); vibrer(n === GREVISTES ? 'victoire' : 'bon'); onChange(); };
  useEffect(() => { if (ph !== 'jeu') return; const t0 = performance.now(); let k = 0; const tour = () => { const r = [...Array(GREVISTES).keys()].filter((i) => !l.current.includes(i)); setFaim(r.length ? [r[(k * 5 + 2) % r.length]!, ...(r.length > 4 ? [r[(k * 3) % r.length]!] : [])] : []); k++; }; tour(); const a = setInterval(tour, 1700), b = setInterval(() => { const r = Math.max(0, Math.ceil(TEMPS_PIQUET - (performance.now() - t0) / 1000)); setS(r); if (!r) { clearInterval(a); clearInterval(b); finir(l.current.length); } }, 250); return () => { clearInterval(a); clearInterval(b); }; }, [ph]);
  useEffect(() => { if (ph !== 'jeu' || servis.length < GREVISTES) return; const t = setTimeout(() => finir(GREVISTES), 700); return () => clearTimeout(t); }, [servis.length]); if (!ok) return null;
  const n = prochainRendezVous(p) ?? { homeId: p.clubId, awayId: p.clubId }, [adv] = useState(n.homeId === p.clubId ? n.awayId : n.homeId), [report] = useState(() => reportGreve(p)), [etat] = useState<EtatPiquet>(() => ({ graine: graineDe(p.clubId + p.date), couleurs: couleurs(p), visiteurs: de(p, adv), club: court(p, adv), moi: moiDe(p) }));
  const servir = (i: number | null) => { if (ph !== 'jeu' || i === null || servis.includes(i)) return; if (!faim.includes(i)) { setDit('Il se réchauffe les mains. Il lèvera le bras.'); return; } vibrer('toc'); setServis([...servis, i]); setDit(['« C’est du vrai potiron ? »', '« Vous êtes le président de quoi ? »', '« Mon fils joue chez vous. En poussins. »', '« Encore une louche, et je pousse la barrière. »'][servis.length % 4]!); };
  const corps = (
    <Cadre titre="Le rond-point" sous={ph === 'jeu' ? `${servis.length} bol${servis.length > 1 ? 's' : ''} sur ${GREVISTES} · ${s} s` : 'Grève nationale'} sortie={ph === 'avant' ? 'Attendre au club' : undefined} fin={fin} bouton="Rentrer au stade" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable(`Le car de ${court(p, adv)} est derrière la barrière. Derrière la barrière, il y a aussi l’arbitre.`)}</h3><div className="entree-choix deux"><button disabled={!peutPayer(p, coutSoupe(p))} onClick={() => { if (animationsReduites()) finir(GREVISTES); else setPh('jeu'); }}><strong>Apporter la soupe</strong><small>{euros(coutSoupe(p))} de potiron</small></button><button disabled={!report} onClick={() => finir(null)}><strong>Jouer un autre soir</strong><small>{report ? `Le ${report.split('-').reverse().slice(0, 2).join('/')}` : 'Aucun soir n’est libre'}</small></button></div></> : <h3 role="status">{insecable(dit || 'Celui qui lève le bras a faim. Touchez-le.')}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le rond-point bloqué">
      <Scene<MondePiquet> famille="piquet" cle={JSON.stringify(etat)} creer={(u) => u.creerPiquet(etat)} regler={(w) => w.regler({ faim: ph === 'jeu' ? faim : [], servis, passe })} vif viser={(w, r) => servir(w.viser(r))} vue={(w) => w.vues.rond!} cleVue="rond" label="Des grévistes autour d’un brasero" className="relief-plein" marge={marge(ph === 'jeu' ? 130 : 240)} repli={<>{ph === 'jeu' && <button className="v2-primary" onClick={() => finir(GREVISTES)}>Servir tout le monde</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/** Les rendez-vous d'avant match, et les paris passés. */
export function AvantMatchCarte({ p }: { p: Partie }) {
  const pe = p.pendant, e = p.avantMatch, a = pariAPayer(p), o = pariPropose(p), po = policeEnCours(p), s = e?.paris, porte = echarpeRivale(p); if (!a && !o && !po && !s && !e?.police && e?.pari?.etat !== 'tenu' && !porte && facteurPari(p) === 1 && !pe?.repos && !pe?.labo && !pe?.arret && !pe?.exclus) return null;
  return (
    <Card title="Autour du match">
      <ul className="v2-ecoles">
        {pe?.arret && <li><div><strong>Un match à finir</strong><small>{insecable(`Contre ${court(p, pe.arret.adv)}, le ${pe.arret.date.split('-').reverse().slice(0, 2).join('/')}, à partir de la ${pe.arret.minute}e minute, sans public`)}</small></div>{repriseDuJour(p) && <button className="v2-ghost" onClick={() => allerA({ quoi: 'reprise' })}>Préparer</button>}</li>}
        {pe?.repos && p.players[pe.repos.id] && <li><div><strong>Un choc à la tête</strong><small>{insecable(`${p.players[pe.repos.id]!.lastName} se repose jusqu’au ${pe.repos.jusqua.split('-').reverse().slice(0, 2).join('/')}`)}</small></div></li>}
        {pe?.labo && p.players[pe.labo.id] && <li><div><strong>Le laboratoire</strong><small>{insecable(`Le flacon de ${p.players[pe.labo.id]!.lastName} est parti. Réponse vers le ${pe.labo.date.split('-').reverse().slice(0, 2).join('/')}`)}</small></div></li>}
        {pe?.exclus && <li><div><strong>Exclus à vie</strong><small>{insecable(`${pe.exclus} personne${pe.exclus > 1 ? 's' : ''} qui ne franchira plus la grille${banderoleTribune(p) ? '. La banderole est toujours là' : ''}`)}</small></div></li>}
        {(po || e?.police) && <li><div><strong>La police</strong><small>{insecable(po ? 'Il manque des policiers pour le prochain match' : e!.police!.reponse === 'plan' ? 'Votre plan est accepté' : e!.police!.reponse === 'lundi' ? `Match déplacé au ${e!.police!.date!.split('-').reverse().slice(0, 2).join('/')}` : 'Pas de supporters visiteurs')}</small></div>{po && <button className="v2-ghost" onClick={() => allerA({ quoi: 'police' })}>Répondre</button>}</li>}
        {(a || o || s || e?.pari || porte || facteurPari(p) > 1) && <li><div><strong>Les paris entre présidents</strong><small>{insecable([e?.pari?.etat === 'tenu' ? `Contre ${court(p, e.pari.adv)} : ${MISES_PARI[e.pari.mise!].nom.toLowerCase()}` : a ? `${court(p, a.adv)} : ${a.etat === 'gagne' ? 'on vous doit' : 'vous devez'} ${a.mise === 'tablier' ? 'une soirée au bar' : 'une photo'}` : o ? `${presidentDe(p, o.adv)} vous attend au téléphone` : '', porte ? `Vous portez l’écharpe de ${court(p, porte)}` : '', facteurPari(p) > 1 ? 'Le bar se remplit pour voir où il a servi' : '', s ? `${s.gagnes} gagné${s.gagnes > 1 ? 's' : ''}, ${s.perdus} perdu${s.perdus > 1 ? 's' : ''}` : ''].filter(Boolean).join('. '))}</small></div>{(a || o) && <button className="v2-ghost" onClick={() => allerA({ quoi: 'pari' })}>{o ? 'Décrocher' : a!.etat === 'gagne' ? 'Encaisser' : 'Payer'}</button>}</li>}
      </ul>
    </Card>
  );
}
