/** Le public autour du match : la fan-zone et ses camions, les gobelets du club, et le stade à choisir pour un grand match de coupe. */
import { useEffect, useRef, useState } from 'react';
import {
  assurerVie, attraitZone, besoinGobelets, choisirGobelets, choisirStade, coutGobelets, coutStand, coutZone, estCamion, fanzonePossible, fouleZone, gobeletsManquent, gobeletsPlusTard, installerZone, lavageMain,
  nomStand, enPro, parTerre, prevoirGobelets, prixMachine, refuserZone, selonClub, stadeAChoisir, STANDS_ZONE, type ChoixGobelets, type Lavage, type Meteo, type Partie, type PlanZone, type Stand,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { dateCourte } from '../ui.tsx';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub, graineDe, type EtatClub } from './etat.ts';
import { stadeDe } from './Match.tsx';
import type { MondePlace } from './place.ts';
import { Icone, Scene, type Repere } from './Relief.tsx';
import type { MondeVerres } from './verres.ts';

type Props = { p: Partie; onChange: (t?: string) => void; onFin: () => void };
const nb = (n: number) => Math.round(n).toLocaleString('fr-BE');
const ICONES: Record<Stand, string> = { bar: 'biere', musique: 'chant', jeux: 'ballon', frites: 'frites', burger: 'burger', gaufres: 'gaufre' };
const CIEL: Record<Meteo, string> = { soleil: 'Grand soleil annoncé', nuages: 'Temps sec annoncé', pluie: 'Pluie annoncée', vent: 'Du vent annoncé', froid: 'Grand froid annoncé', neige: 'Neige annoncée' };
const couleurs = (p: Partie) => [...p.pyramid.clubs[p.clubId]!.colors] as [string, string];

/* ---------- La fan-zone ---------- */
export function FanzoneEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => fanzonePossible(p)), [plan, setPlan] = useState<PlanZone>([null, null, null, null, null]), [i, setI] = useState(0), [refus, setRefus] = useState(''), [film, setFilm] = useState<number[] | null>(null), [k, setK] = useState(0), bouton = useRef<HTMLButtonElement>(null);
  const [etat] = useState(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, pro: enPro(p), meteo: x?.meteo ?? 'nuages' as Meteo }));
  useEffect(() => { if (!x) onFin(); }, []);
  const fini = !!film && k >= film.length - 1;
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [fini]);
  useEffect(() => { if (!film) return; if (animationsReduites()) { setK(film.length - 1); return; } const t = setInterval(() => setK((n) => { if (n >= film.length - 1) { clearInterval(t); return n; } return n + 1; }), 15000 / film.length); return () => clearInterval(t); }, [film]);
  if (!x) return null;
  const c = coutZone(p, plan, x.attendus), part = attraitZone(plan, x.meteo), maxi = Math.round(part * x.attendus), camions = plan.filter(estCamion).length, l = film?.[k] ?? 0, adv = p.pyramid.clubs[x.adversaire]!.short;
  const mettre = (s: Stand) => { setRefus(''); const n = plan.map((y, j) => (j === i ? (y === s ? null : s) : y)); setPlan(n); if (n[i]) { const v = [1, 2, 3, 4].map((d) => (i + d) % 5).find((j) => !n[j]); if (v !== undefined) setI(v); } };
  const reserver = () => { const r = installerZone(p, plan); if (!r.ok) { setRefus(r.texte); return; } setFilm(fouleZone(plan, x.meteo)); onChange(); };
  const reperes: Repere<MondePlace>[] = film ? [] : plan.map((s, j) => ({ id: `l${j}`, at: (m) => m.at[`l${j}`]!, on: i === j, label: `Emplacement ${j + 1} : ${s ? nomStand(p, s).nom : 'libre'}`, onClick: () => setI(j), contenu: <span className="r">{s ? <Icone n={ICONES[s]} /> : <b>+</b>}</span> }));
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{film ? (fini ? 'Les portes s’ouvrent' : 'Sur la place') : `Fan-zone contre ${adv}`}</strong>{film && !fini && <b role="timer">{120 - k * 2} min</b>}</div>{!film && <button onClick={onFin}>Fermer</button>}</div>
      <div className="mots-bas">
        {!film ? (
          <>
            <p className="zone-ciel">{x.jours ? dateCourte(x.date) : 'Aujourd’hui'} · {nb(x.attendus)} personnes attendues · {CIEL[x.meteo]}</p>
            <div className="entree-choix trois zone-stands" role="group" aria-label={`Que mettre à l’emplacement ${i + 1}`}>
              {STANDS_ZONE.map((s) => { const v = coutStand(p, s, x.attendus), n = nomStand(p, s); return <button key={s} aria-pressed={plan[i] === s} className={plan[i] === s ? 'on' : ''} onClick={() => mettre(s)}><Icone n={ICONES[s]} /><strong>{n.nom}</strong><small className={v < 0 ? 'gain' : ''}>{v < 0 ? `+ ${euros(-v)}` : euros(v)}</small></button>; })}
            </div>
            <div className="zone-bilan" aria-live="polite"><span><b>{nb(maxi)}</b> sur la place</span><span><b>{c.frais > c.loyers ? '−' : '+'} {euros(Math.abs(c.loyers - c.frais))}</b> avant les ventes</span>{camions > 0 && <span className="moins">Les camions prennent des ventes à {selonClub(p, 'la buvette', 'nos bars')}</span>}</div>
            {refus && <p role="alert">{refus}</p>}
            <button className="v2-primary" disabled={!plan.some(Boolean)} onClick={reserver}>{x.jours ? 'Réserver la place' : 'Ouvrir la place'}</button>
            <button className="passer" onClick={() => { refuserZone(p); onChange(); onFin(); }}>Pas de fan-zone cette fois</button>
          </>
        ) : fini ? (
          <><h3 aria-live="polite">{part > .42 ? 'La place était noire de monde !' : part > .22 ? 'Une belle place avant le match.' : 'Quelques curieux, pas plus.'}</h3><p>{x.jours ? 'Tout est réservé. Les comptes tomberont après le match.' : 'Les comptes tomberont après le match.'}</p><button ref={bouton} className="v2-primary" onClick={onFin}>Retour au club</button></>
        ) : <><h3>{nb(l * x.attendus)} personnes sur la place</h3><button className="passer" onClick={() => setK(film.length - 1)}>Passer</button></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La fan-zone" onKeyDown={(e) => { if (e.key === 'Escape' && (!film || fini)) onFin(); }}>
      <Scene<MondePlace> famille="place" cle={JSON.stringify(etat)} creer={(u) => u.creerPlace(etat)} regler={(m) => { m.plan(plan); const avant = film?.[k - 1] ?? 0; m.foule(film ? l : part * .55, film && l < avant ? -1 : 1); }} vue={(m) => m.vues[film ? 'film' : 'place']!} cleVue={film ? 'film' : 'place'} reperes={reperes} label="La place devant le stade" className="relief-plein" vif={!!film} repli={<div className="relief relief-plein"><div className="zone-repli">{plan.map((s, j) => <button key={j} aria-pressed={i === j} onClick={() => setI(j)}>{s ? nomStand(p, s).nom : `Place ${j + 1}`}</button>)}</div>{corps}</div>} marge={() => (innerWidth < 900 ? [0, film ? 190 : 400] : [-460, 0])}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le stade d'un grand soir de coupe ---------- */
export function StadeCoupeEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => stadeAChoisir(p)), [ici, setIci] = useState(true), [mot, setMot] = useState<string | null>(null), [ok, setOk] = useState(false), bouton = useRef<HTMLButtonElement>(null);
  const [etats] = useState<[EtatClub, EtatClub] | null>(() => { if (!x) return null; const soir = { match: true, entrainement: false, heure: 20.7, meteo: 'nuages' as const, fete: null, chantiers: [] }; return [{ ...etatClub(p), ...soir, remplissage: 1 }, { ...stadeDe(p, x.louer.club, 20.7, x.louer.capacite), ...soir, remplissage: x.louer.attendus / x.louer.capacite }]; });
  useEffect(() => { if (!x) onFin(); }, []);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [ok]);
  if (!x || !etats) return null;
  const e = etats[ici ? 0 : 1], eux = p.pyramid.clubs[x.adversaire]!.short, dehors = Math.max(0, x.demande - x.places), prix = assurerVie(p).prixEntree;
  const jouer = () => { const r = choisirStade(p, !ici); setMot(r.texte); setOk(r.ok); if (r.ok) onChange(); };
  const corps = (
    <>
      <div className="relief-hud"><div><small>{x.tour} · {dateCourte(x.date)}</small><strong>{eux} vient chez nous !</strong></div>{!ok && <button className="sortir" onClick={onFin}>Plus tard</button>}</div>
      <div className="relief-panneau relief-parole" role="group" aria-label="Où jouer ce match">
        {!ok && <div className="feuille-cotes" role="radiogroup" aria-label="Le stade"><button role="radio" aria-checked={ici} className={ici ? 'on' : ''} onClick={() => { setIci(true); setMot(null); }}>Chez nous</button><button role="radio" aria-checked={!ici} className={ici ? '' : 'on'} onClick={() => { setIci(false); setMot(null); }}>{x.louer.nom}</button></div>}
        {!ok && <div className="faits"><div><strong>{nb(ici ? x.places : x.louer.capacite)}</strong>places</div><div><strong>{ici ? nb(dehors) : nb(x.louer.attendus)}</strong>{ici ? 'restent dehors' : 'attendus'}</div><div><strong>{euros((ici ? x.places : x.louer.attendus) * prix)}</strong>{ici ? 'aux caisses' : `aux caisses, ${euros(x.louer.cout)} à payer`}</div></div>}
        <p className="dit" role="status">{mot ?? (ici ? 'Notre pelouse, nos bosses, notre bruit. Ils n’aimeront pas ça.' : `À ${x.louer.km} km. Plus de monde, mais un terrain que personne ne connaît, et la moitié du bar pour nos hôtes.`)}</p>
        <div className="choix"><button ref={bouton} className="go" onClick={ok ? onFin : jouer}>{ok ? 'Retour au club' : ici ? 'On joue chez nous' : `Louer pour ${euros(x.louer.cout)}`}</button></div>
      </div>
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="Choisir le stade" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeClub> famille="club" cle={empreinte(e)} creer={(u) => u.creerClub(e)} regler={(w) => { w.regler(e); w.remplir(e.remplissage); }} vue={(w) => w.vues.pelouse!} cleVue={ici ? 'ici' : 'ailleurs'} label={ici ? 'Notre stade plein' : 'Le stade à louer'} className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={() => (innerWidth < 900 ? [0, 330] : [320, 0])}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les gobelets ---------- */
export function GobeletsEcran({ p, onChange, onFin }: Props) {
  const g = p.gobelets, main = lavageMain(p), manque = gobeletsManquent(p), [c, setC] = useState<ChoixGobelets>(() => (g ? { club: g.club, caution: g.caution, lavage: g.lavage } : { club: true, caution: 1, lavage: main ? 'benevoles' : 'societe' })), [vu, setVu] = useState<'gobelet' | 'caution' | 'lavage' | null>(g ? 'gobelet' : null), [mot, setMot] = useState(''), [ok, setOk] = useState(false), bouton = useRef<HTMLButtonElement>(null);
  const [etat] = useState(() => { const b = assurerVie(p).benevoles.find((y) => y.role === 'buvette'); return { graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, pro: enPro(p), barman: autrui(p, b?.id ?? 'barman', b?.nom ?? '', 'supporter', { type: 'pull' }) }; });
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [ok, vu === null]);
  const x = prevoirGobelets(p, c), cout = coutGobelets(p, c), pareil = !!g && g.club === c.club && g.caution === c.caution && g.lavage === c.lavage && !cout;
  const changer = (y: Partial<ChoixGobelets>) => { setC({ ...c, ...y }); setMot(''); setOk(false); };
  const LAV: [Lavage, string, string][] = [...(main ? [['benevoles', 'À la main', 'Les bénévoles, après le match'] as [Lavage, string, string]] : []), ['machine', 'Une machine', g?.machine ? 'Elle est là' : euros(prixMachine(p))], ['societe', 'Une société', 'Elle vient les chercher']];
  const choix = <T,>(v: T, actuel: T, nom: string, petit: string, f: () => void) => <button key={nom} role="radio" aria-checked={v === actuel} className={v === actuel ? 'on' : ''} onClick={f}><strong>{nom}</strong><small>{petit}</small></button>;
  const valider = () => { const r = choisirGobelets(p, c); setMot(r.texte); setOk(r.ok); if (r.ok) onChange(); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{vu === null ? 'Après le match' : manque && !ok ? 'Il manque des gobelets' : 'Les gobelets'}</strong></div><button onClick={() => { if (!p.gobelets) { gobeletsPlusTard(p); onChange(); } onFin(); }}>{p.gobelets ? 'Fermer' : 'Plus tard'}</button></div>
      <div className="mots-bas entree">
        {vu === null ? <><h3 className="verres-titre">Deux heures de ramassage, encore une fois.</h3><p>{selonClub(p, 'Un bénévole propose des gobelets que l’on rend au bar.', 'Le responsable des bars propose des gobelets que l’on rend.')}</p><button ref={bouton} className="v2-primary" onClick={() => setVu('gobelet')}>Voir les gobelets</button></>
          : <>
            <div className="live-places" role="tablist" aria-label="Les gobelets">{([['gobelet', 'biere', 'Gobelet'], ['caution', 'billet', 'Caution'], ['lavage', 'goutte', 'Lavage']] as const).map(([k, i, n]) => <button key={k} role="tab" aria-selected={vu === k} className={vu === k ? 'on' : ''} onClick={() => setVu(k)}><Icone n={i} />{n}</button>)}</div>
            <div className={`entree-choix ${vu === 'gobelet' ? 'horaire' : LAV.length < 3 && vu === 'lavage' ? 'horaire' : 'trois'}`} role="radiogroup" aria-label={vu}>
              {vu === 'gobelet' ? <>{choix(true, c.club, 'À nos couleurs', `${nb(besoinGobelets(p))} gobelets à nous`, () => changer({ club: true }))}{choix(false, c.club, 'En location', 'Livrés avant chaque match', () => changer({ club: false }))}</>
                : vu === 'caution' ? ([0, 1, 2] as const).map((v) => choix(v, c.caution, v ? `${v} €` : 'Aucune', ['On compte sur les gens', 'Le geste habituel', 'Certains boiront moins'][v]!, () => changer({ caution: v })))
                  : LAV.map(([v, n, t]) => choix(v, c.lavage, n, t, () => changer({ lavage: v })))}
            </div>
            <div className="zone-bilan" aria-live="polite"><span><b>{nb(x.perdus)}</b> ne reviennent pas</span><span><b>{x.net < 0 ? '−' : '+'} {euros(Math.abs(x.net))}</b> par match</span></div>
            {mot && <p role="status" className="panne-mot">{mot}</p>}
            <button ref={bouton} className="v2-primary" disabled={!ok && pareil} onClick={ok ? onFin : valider}>{ok ? 'Retour au club' : cout ? `Commander pour ${euros(cout)}` : pareil ? 'C’est déjà notre choix' : 'Choisir ces gobelets'}</button>
          </>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots" role="dialog" aria-modal="true" aria-label="Les gobelets" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeVerres> famille="verres" cle={JSON.stringify(etat)} creer={(u) => u.creerVerres(etat)} regler={(m) => m.regler(vu === null ? { genre: 'jetable', caution: 0, lavage: null, terre: 1 } : { genre: c.club ? 'club' : 'loue', caution: c.caution, lavage: c.lavage, terre: parTerre(c) })} vue={(m) => m.vues[vu === 'lavage' ? 'lavage' : 'salle']!} cleVue={vu === 'lavage' ? 'lavage' : 'salle'} label="Le bar et les gobelets" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={() => (innerWidth < 900 ? [0, vu === null ? 220 : 320] : [-460, 0])}>{corps}</Scene>
    </div>
  );
}
