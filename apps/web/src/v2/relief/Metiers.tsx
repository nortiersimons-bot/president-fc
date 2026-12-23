/** La semaine des joueurs, en vrai : le patron qu'on va voir, l'emploi chez un partenaire, les voitures du dimanche et la côte de juillet. */
import { useEffect, useRef, useState } from 'react';
import {
  ARGUMENTS_PATRON, CONDUCTEURS, convaincrePatron, ENVIES, envieDeTravail, finirCote, GESTES_PATRON, lieuDuSponsor, LIEUX_TRAVAIL, membre, monEffectif, parkingDuJour, partirEnVoiture, PASSAGERS, patronAVoir, portraitOf, SEANCES_ETE, seanceDEte, souffle, sponsorsQuiEmbauchent, trouverEmploi,
  type ArgumentPatron, type Partie,
} from '@president-fc/engine';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { dateCourte, insecable } from '../ui.tsx';
import type { EtatAtelier, MondeAtelier, PhaseAtelier } from './atelier.ts';
import type { EtatCote, MondeCote } from './cote.ts';
import type { EtatParking, MondeParking } from './parking.ts';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';

interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];
const traits = (p: Partie, id: string) => traitsDe(portraitOf(`${p.seed}:${id}`, { kind: 'player' }));
const PATRONS = ['Marc', 'Nadine', 'Luc', 'Fabienne', 'Serge', 'Carine'];
const patronDe = (p: Partie, cle: string) => { const nom = PATRONS[graineDe(cle) % PATRONS.length]!; return { nom, traits: autrui(p, `patron:${cle}`, nom, 'partner').traits }; };

/* ---------- Le patron ---------- */
export function PatronEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => { const k = patronAVoir(p); if (!k) return null; const j = p.players[k.id]!, x = patronDe(p, k.id), etat: EtatAtelier = { graine: graineDe(k.id), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), lieu: k.lieu, enseigne: `Chez ${x.nom}`, lui: traits(p, k.id), patron: x.traits, moi: moiDe(p) }; return { k, j, x, etat }; });
  const [ph, setPh] = useState<PhaseAtelier>('parler'), [mot, setMot] = useState(''), [faits, setFaits] = useState<ArgumentPatron[]>([]), [fin, setFin] = useState(false), [coups, setCoups] = useState<boolean[]>([]), monde = useRef<MondeAtelier | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!init) onFin(); }, []); useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [fin, ph]);
  if (!init) return null; const { k, j, x, etat } = init, li = LIEUX_TRAVAIL[k.lieu];
  const dire = (a: ArgumentPatron, n = 0) => { const r = convaincrePatron(p, k, a, n); setFaits((f) => [...f, a]); setMot(r.texte); setFin(r.fini); setPh(r.ok ? 'oui' : 'non'); onChange(); };
  const jouer = () => { if (animationsReduites()) { dire('remplacer', 6); return; } setCoups([]); setMot(''); setPh('travail'); monde.current?.regler('travail'); monde.current?.quandPasse(setCoups); monde.current?.quandFini((n) => dire('remplacer', n)); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{li.nom}</strong><b>{j.lastName}, {dateCourte(k.date)}</b></div>{!fin && ph !== 'travail' && <button onClick={onFin}>Sortir</button>}</div>
      <div className="mots-bas entree table">
        {ph === 'travail' ? <><h3>{li.geste}, au bon moment</h3><div className="travail-dix" role="img" aria-label={`${coups.filter(Boolean).length} réussis`}>{Array.from({ length: GESTES_PATRON }, (_, i) => <i key={i} className={i < coups.length ? (coups[i] ? 'bon' : 'rate') : ''} />)}</div><button ref={bouton} className="v2-primary patron-geste" onPointerDown={(e) => { e.preventDefault(); monde.current?.taper(); }} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); monde.current?.taper(); } }}>Attraper</button></>
          : fin ? <><h3 role="status">{insecable(mot)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>{ph === 'oui' ? 'Lui serrer la main' : 'Reprendre la route'}</button></>
            : <><h3 role="status">{insecable(mot || `« J’ai besoin de lui ce jour-là. Vous avez quoi à me proposer ? »`)}</h3><div className="entree-choix trois">{(Object.keys(ARGUMENTS_PATRON) as ArgumentPatron[]).map((a) => <button key={a} disabled={faits.includes(a)} onClick={() => (a === 'remplacer' ? jouer() : dire(a))}><strong>{ARGUMENTS_PATRON[a].nom}</strong><small>{ARGUMENTS_PATRON[a].note}</small></button>)}</div></>}
      </div>
    </>
  );
  const vue = ph === 'travail' ? 'travail' : ph === 'parler' ? 'salle' : 'patron';
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`${li.nom} où travaille ${j.lastName}, avec ${x.nom}`}>
      <Scene<MondeAtelier> famille="atelier" cle={JSON.stringify(etat)} creer={(u) => u.creerAtelier(etat)} regler={(m) => { monde.current = m; m.regler(ph); }} vif vue={(m) => m.vues[vue]!} cleVue={vue} label={li.nom} className="relief-plein" marge={marge(fin ? 200 : 235)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Un emploi chez un partenaire ---------- */
export function EmploiEcran({ p, id, onChange, onFin }: Props & { id: string }) {
  const [l] = useState(() => sponsorsQuiEmbauchent(p)), [i, setI] = useState(0), [fin, setFin] = useState(''), [plait, setPlait] = useState(false), bouton = useRef<HTMLButtonElement>(null), j = p.players[id], s = l[i];
  useEffect(() => { if (!s || !j) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]); if (!s || !j) return null; const lieu = lieuDuSponsor(s.nom), etat: EtatAtelier = { graine: graineDe(s.id), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), lieu, enseigne: s.nom, lui: traits(p, id), patron: patronDe(p, s.id).traits, moi: moiDe(p) };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>Cherche du travail</b></div>{!fin && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        <h3 role="status">{insecable(fin || ENVIES[envieDeTravail(p, id)])}</h3>
        {fin ? <button ref={bouton} className="v2-primary" onClick={onFin}>Les laisser faire connaissance</button> : <>{l.length > 1 && <div className="live-places corps" role="tablist" aria-label="Vos partenaires">{l.map((x, k) => <button key={x.id} role="tab" aria-selected={k === i} className={k === i ? 'on' : ''} onClick={() => setI(k)}>{x.nom}<small>{LIEUX_TRAVAIL[lieuDuSponsor(x.nom)].genre}</small></button>)}</div>}<button className="v2-primary" onClick={() => { const r = trouverEmploi(p, id, s.id); setPlait(!!p.mercato?.candidats.find((c) => c.playerId === id)?.emploi?.plait); setFin(r.texte); onChange(); }}>Le présenter ici</button></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Un travail pour ${j.lastName}`}>
      <Scene<MondeAtelier> famille="atelier" cle={JSON.stringify(etat)} creer={(u) => u.creerAtelier(etat)} regler={(m) => m.regler(!fin ? 'parler' : plait ? 'oui' : 'parler')} vif vue={(m) => m.vues.salle!} cleVue={fin ? 'fin' : 'salle'} label={LIEUX_TRAVAIL[lieu].nom} className="relief-plein" marge={marge(fin ? 180 : 250)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les voitures ---------- */
export function ParkingEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => { const k = parkingDuJour(p); if (!k) return null; const club = p.pyramid.clubs[p.clubId]!, etat: EtatParking = { graine: graineDe(k.date), couleurs: deux(club.colors), club: club.short, voitures: k.voitures.map((v) => ({ conducteur: v.conducteur, lui: traits(p, v.id) })), passagers: k.passagers.map((x) => traits(p, x.id)) }; return { k, etat }; });
  const [places, setPlaces] = useState<(number | null)[]>(() => init?.k.passagers.map(() => null) ?? []), [sel, setSel] = useState<number | null>(0), [fin, setFin] = useState(''), [plein, setPlein] = useState(''), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!init) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]);
  if (!init) return null; const { k, etat } = init, nom = (id: string) => p.players[id]!.lastName, dans = (v: number) => places.filter((x) => x === v).length, tous = places.every((x) => x !== null);
  const asseoir = (v: number) => { if (sel === null || fin) return; if (dans(v) >= k.voitures[v]!.places && places[sel] !== v) { setPlein(`La voiture de ${nom(k.voitures[v]!.id)} est pleine.`); return; } const q = [...places]; q[sel] = v; setPlaces(q); setPlein(''); const n = q.findIndex((x) => x === null); setSel(n < 0 ? null : n); };
  const x = sel === null ? null : k.passagers[sel]!;
  const corps = (
    <>
      <div className="mots-haut"><div><strong>Les voitures</strong><b>Vers {p.pyramid.clubs[k.vers]!.short}</b></div>{!fin && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        {fin ? <><h3 role="status">{insecable(fin)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Les suivre</button></> : (
          <>
            <div className="live-places corps" role="group" aria-label="Ceux qui attendent">{k.passagers.map((q, i) => <button key={q.id} className={sel === i ? 'on' : ''} aria-pressed={sel === i} onClick={() => { setSel(i); setPlein(''); }}>{nom(q.id)}<small>{places[i] === null ? 'attend' : `avec ${nom(k.voitures[places[i]!]!.id)}`}</small></button>)}</div>
            <h3 role="status">{insecable(plein || (x ? PASSAGERS[x.envie].dit : 'Tout le monde est assis.'))}</h3>
            {tous && sel === null ? <button className="v2-primary" onClick={() => { const r = partirEnVoiture(p, k, places.map((q) => q ?? 0)); setFin(r.texte); onChange(); }}>En route</button>
              : <div className="entree-choix trois">{k.voitures.map((v, i) => <button key={v.id} onClick={() => asseoir(i)}><strong>{nom(v.id)}</strong><small>{CONDUCTEURS[v.conducteur].nom}, {dans(i)}/{v.places}</small></button>)}</div>}
          </>
        )}
      </div>
    </>
  );
  const monde = useRef<MondeParking | null>(null);
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Répartir les joueurs dans les voitures">
      <Scene<MondeParking> famille="parking" cle={JSON.stringify(etat)} creer={(u) => u.creerParking(etat)} regler={(m) => { monde.current = m; m.regler(places, sel, !!fin); }} vif vue={(m) => m.vues[fin ? 'depart' : 'tout']!} cleVue={fin ? 'depart' : 'tout'} label="Le parking du stade" className="relief-plein" marge={marge(fin ? 180 : 300)} repli={corps}
        reperes={fin ? [] : k.voitures.map((v, i) => ({ id: `v${i}`, ton: 'or' as const, at: (m: MondeParking) => m.atV[i]!, label: `Voiture de ${nom(v.id)}, ${CONDUCTEURS[v.conducteur].nom.toLowerCase()}`, contenu: <><span className="r"><Icone n="volant" /></span>{nom(v.id)}</>, onClick: () => asseoir(i) }))}>{corps}</Scene>
    </div>
  );
}

/* ---------- La côte ---------- */
const SIGNES: [number, string][] = [[.99, 'Ils plaisantent en regardant la côte. Combien de fois ?'], [.62, 'Ça rit encore, en redescendant.'], [.4, 'On n’entend plus que les pieds et les souffles.'], [.24, 'Deux d’entre eux marchent, les mains sur les hanches.'], [.02, 'Un gars est assis dans l’herbe. Le coach vous regarde.'], [-1, 'Plus personne ne parle.']];
export function CoteEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => { const n = seanceDEte(p); if (!n) return null; const coach = portraitOf(`${p.seed}:${membre(p, 'entraineur')?.id ?? 'coach'}`, { kind: 'staff' }), etat: EtatCote = { graine: graineDe(p.clubId), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), joueurs: monEffectif(p).slice(0, 14).map((x) => { const t = portraitOf(`${p.seed}:${x.id}`, { kind: 'player' }); return { peau: t.skin, cheveux: t.hairColor }; }), coach: traitsDe(coach), moi: moiDe(p) }; return { n, etat }; });
  const [n, setN] = useState(0), [court, setCourt] = useState(false), [fin, setFin] = useState<{ t: string; fond: number; trop: boolean; feu: boolean } | null>(null), monde = useRef<MondeCote | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!init) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]); if (!init) return null; const s = fin ? (fin.trop ? 0 : .7) : souffle(p, n), signe = SIGNES.find(([k]) => s >= k)![1];
  const finir = (k: number) => { const r = finirCote(p, k); setFin({ t: r.texte, fond: r.fond, trop: r.trop, feu: k === 0 }); setCourt(false); onChange(); };
  const monter = () => { const k = n + 1, apres = () => { if (souffle(p, k) <= 0) finir(k); else { setN(k); setCourt(false); } }; setCourt(true); if (animationsReduites() || !monde.current) apres(); else monde.current.monter(apres); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>La côte de juillet</strong><b>Séance {init.n} sur {SEANCES_ETE}</b></div>{!fin && !n && !court && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        {fin ? <><h3 role="status">{insecable(fin.t)}</h3>{fin.fond > 0 && <div className="zone-bilan"><span>Fond <b>+ {fin.fond}</b></span><span>Il durera jusqu’à l’automne</span></div>}<button ref={bouton} className="v2-primary" onClick={onFin}>Rentrer avec eux</button></> : (
          <>
            <h3 role="status">{court ? 'Ils sont partis.' : insecable(signe)}</h3>
            {n > 0 && <div className="cote-montees" role="img" aria-label={`${n} montées`}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>}
            <div className="entree-choix horaire"><button disabled={court} onClick={monter}><strong>{n ? 'Encore une' : 'Première montée'}</strong><small>{n ? 'Le sifflet est prêt' : 'Ils sont frais'}</small></button><button disabled={court} onClick={() => finir(n)}><strong>{n ? 'On rentre' : 'Barbecue'}</strong><small>{n ? 'C’est assez pour aujourd’hui' : 'Repos pour tout le monde'}</small></button></div>
          </>
        )}
      </div>
    </>
  );
  const vue = court || (!n && !fin) ? 'cote' : 'groupe';
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La préparation d’été">
      <Scene<MondeCote> famille="cote" cle={JSON.stringify(init.etat)} creer={(u) => u.creerCote(init.etat)} regler={(m) => { monde.current = m; m.regler(s, !fin ? 'rien' : fin.feu ? 'feu' : fin.trop ? 'trop' : 'bien'); }} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="La côte dans les bois" className="relief-plein" marge={marge(240)} repli={corps}>{corps}</Scene>
    </div>
  );
}
