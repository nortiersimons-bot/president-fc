/** Ceux d'en face : leur président avant le match, leur équipe au bar après, et l'heure du prochain match à domicile. */
import { useEffect, useRef, useState } from 'react';
import {
  accueillirPresident, chancesHoraire, choixEquipe, choixPresident, demanderHoraire, enPro, equipeAuBar, estPrenomFeminin, HEURES_MATCH, horairePossible, lienAvec, monEffectif, presidentARecevoir, presidentDe, recevoirEquipe, visagePresident,
  accorder, type AccueilEquipe, type AccueilPresident, type ChoixHoraire, type EquipeAuBar, type Partie, type SoireeAuBar,
} from '@president-fc/engine';
import { autrui, moiDe } from '../moi.ts';
import { occasion } from '../son.ts';
import { dateCourte } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import type { EtatBar } from './bar.ts';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub, graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';
import type { MondeSoiree } from './soirees.ts';

type Props = { p: Partie; onChange: (t?: string) => void; onFin: () => void };
const deux = (c: readonly string[]) => [...c] as [string, string];
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [320, 0]);

function bar(p: Partie, club: string, avant: boolean): EtatBar {
  const nous = p.pyramid.clubs[p.clubId]!, eux = p.pyramid.clubs[club]!, pro = enPro(p), nom = presidentDe(p, club), tenue = (c: readonly string[]) => ({ type: 'training' as const, haut: c[0]!, bas: '#26303a' });
  return {
    graine: graineDe(club + p.date), couleurs: deux(nous.colors), autres: deux(eux.colors), nous: nous.short, eux: eux.short, chic: pro, moi: moiDe(p),
    lui: avant ? autrui(p, visagePresident(club), nom, 'partner', { echarpe: true }) : null,
    visiteurs: avant ? [] : (p.squads[club] ?? [club + '1', club + '2', club + '3', club + '4', club + '5']).slice(0, 5).map((id) => autrui(p, id, '', 'player', tenue(eux.colors))),
    notres: monEffectif(p).slice(0, avant ? 2 : 3).map((j) => autrui(p, j.id, '', avant ? 'supporter' : 'player', avant ? {} : tenue(nous.colors))),
  };
}
/** Où en sont les deux clubs : cinq petites barres, sans chiffre. */
function Entente({ n }: { n: number }) {
  const k = Math.max(0, Math.min(5, Math.round(n / 20))), mot = n >= 68 ? 'amis' : n >= 56 ? 'bonne entente' : n > 44 ? 'on se connaît peu' : n > 30 ? 'froid' : 'fâchés';
  return <span className="entente" role="img" aria-label={`Entente entre les deux clubs : ${mot}`}>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < k ? 'on' : ''} />)}<small>{mot}</small></span>;
}

/* ---------- Leur président ---------- */
const ORDRE_PRESIDENT: AccueilPresident[] = ['verre', 'visite', 'rien'];
export function PresidentEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => presidentARecevoir(p)), [etat] = useState(() => (x ? bar(p, x.club, true) : null)), [r, setR] = useState<{ n: number; texte: string; avant: number } | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!x) onFin(); }, [x]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [r]);
  if (!x || !etat) return null;
  const elle = estPrenomFeminin(x.nom), noms = choixPresident(p), lien = lienAvec(p, x.club);
  const choisir = (c: AccueilPresident) => { const avant = lien, t = accueillirPresident(p, c); if (!t) { onFin(); return; } setR({ n: ORDRE_PRESIDENT.indexOf(c), texte: accorder(p, t, elle), avant }); onChange(); };
  const corps = (
    <>
      <div className="relief-hud"><div><small>{etat.chic ? 'Le salon' : 'La buvette'}</small><strong>Avant le match</strong></div>{!r && <button className="sortir" onClick={onFin}>Plus tard</button>}</div>
      <div className="relief-panneau relief-parole" role="group" aria-label={`Avec ${x.nom}`}>
        <div className="tete"><Visage p={p} id={x.visage} nom={x.nom} genre="partner" taille={54} /><div><h3>{x.nom}</h3><p>{elle ? 'Présidente' : 'Président'} {/^[aeiouyéèêh]/i.test(etat.eux) ? `d’${etat.eux}` : `de ${etat.eux}`}</p><Entente n={lien} /></div></div>
        <p className="dit" role="status">{r?.texte ?? x.bonjour}</p>
        <div className="choix">{r ? <button ref={bouton} className="go" onClick={onFin}>Rejoindre la tribune</button> : ORDRE_PRESIDENT.map((c) => <button key={c} onClick={() => choisir(c)}><strong>{noms[c]}</strong></button>)}</div>
      </div>
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="Recevoir le président adverse" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeSoiree> famille="bar" cle={JSON.stringify(etat)} creer={(u) => u.creerBar(etat)} regler={(w) => w.jouer(r?.n ?? null)} vue={(w) => w.vues[r ? 'reponse' : 'salle']!} cleVue={r ? 'reponse' : 'salle'} label="Leur président au comptoir" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={marge(330)}>{corps}</Scene>
    </div>
  );
}

/* ---------- Leur équipe ---------- */
const ORDRE_EQUIPE: AccueilEquipe[] = ['tournee', 'ouvert', 'non'];
export function EquipeEcran({ p, onChange, onFin }: Props) {
  const [x] = useState<EquipeAuBar | null>(() => equipeAuBar(p)), [etat] = useState(() => (x ? bar(p, x.club, false) : null)), [r, setR] = useState<(SoireeAuBar & { n: number }) | null>(null), [refus, setRefus] = useState<string | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!x) onFin(); }, [x]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [r]);
  if (!x || !etat) return null;
  const noms = choixEquipe(x), vue = !r ? 'salle' : r.n === 2 ? 'depart' : 'reponse';
  const choisir = (c: AccueilEquipe) => { const y = recevoirEquipe(p, c); if (!y.ok) { setRefus(y.texte); return; } if (c !== 'non') occasion(); setR({ ...y, n: y.bagarre ? 3 : ORDRE_EQUIPE.indexOf(c) }); onChange(); };
  const corps = (
    <>
      <div className="relief-hud"><div><small>La buvette</small><strong>Après le match</strong></div>{!r && <button className="sortir" onClick={onFin}>Plus tard</button>}</div>
      <div className="relief-panneau relief-parole" role="group" aria-label={`Les joueurs de ${x.nom}`}>
        <div className="tete"><div><h3>{r ? x.nom : `${x.nom} à la porte`}</h3><Entente n={lienAvec(p, x.club)} /></div></div>
        <p className="dit" role="status">{r?.texte ?? refus ?? x.mot}</p>
        <div className="choix">{r ? <button ref={bouton} className="go" onClick={onFin}>Fermer le bar</button> : ORDRE_EQUIPE.map((c) => <button key={c} onClick={() => choisir(c)}><strong>{noms[c]}</strong></button>)}</div>
      </div>
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="L’équipe adverse au bar" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeSoiree> famille="bar" cle={JSON.stringify(etat)} creer={(u) => u.creerBar(etat)} regler={(w) => w.jouer(r?.n ?? null)} vue={(w) => w.vues[vue]!} cleVue={vue} label="Leur équipe à la porte du bar" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={marge(300)}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'heure du match ---------- */
const mieux = (c: ChoixHoraire): { icone: string; texte: string }[] => (c.autre === 'samedi'
  ? [{ icone: 'biere', texte: 'Le bar tourne plus tard' }, { icone: 'public', texte: 'Un peu moins de familles' }, { icone: 'lampe', texte: `Projecteurs : ${c.lumiere} €` }]
  : [{ icone: 'public', texte: 'Les familles viennent' }, { icone: 'biere', texte: 'On rentre plus tôt souper' }]);
export function HoraireEcran({ p, onChange, onFin }: Props) {
  const [c] = useState(() => horairePossible(p)), [vu, setVu] = useState<'actuel' | 'autre'>('autre'), [r, setR] = useState<{ ok: boolean; texte: string } | null>(null), bouton = useRef<HTMLButtonElement>(null);
  const [base] = useState(() => etatClub(p));
  useEffect(() => { if (!c) onFin(); }, [c]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [r]);
  if (!c) return null;
  const quand = r ? (r.ok ? c.autre : c.actuel) : vu === 'autre' ? c.autre : c.actuel, e = { ...base, match: true, entrainement: false, meteo: 'soleil' as const, heure: quand === 'samedi' ? 20.6 : 15 };
  const adv = p.pyramid.clubs[c.adversaire]!, nom = presidentDe(p, c.adversaire), chances = (repas: boolean) => { const x = chancesHoraire(p, c, repas); return x >= .75 ? 'Il devrait dire oui' : x >= .5 ? 'Ça se tente' : 'Peu de chances'; };
  const appeler = (repas: boolean) => { const y = demanderHoraire(p, repas); setR(y); onChange(); };
  const jour = (q: 'actuel' | 'autre') => { const s = q === 'actuel' ? c.actuel : c.autre, n = q === 'actuel' ? c.voisins : c.voisinsAutre; return <button key={q} role="radio" aria-checked={vu === q} className={vu === q ? 'on' : ''} onClick={() => setVu(q)}><strong>{HEURES_MATCH[s]}</strong><small>{dateCourte(q === 'actuel' ? c.date : c.nouvelle)}{n ? ` · ${n} match${n > 1 ? 's' : ''} dans le coin` : ' · aucun autre match dans le coin'}</small></button>; };
  const corps = (
    <>
      <div className="relief-hud"><div><small>Contre {adv.short}</small><strong>{HEURES_MATCH[quand]}</strong></div>{!r && <button className="sortir" onClick={onFin}>Ne rien changer</button>}</div>
      <div className="relief-panneau relief-parole" role="group" aria-label="L’heure du match">
        {!r && <div className="entree-choix horaire" role="radiogroup" aria-label="Quand jouer">{jour('actuel')}{jour('autre')}</div>}
        {r ? <><div className="tete"><Visage p={p} id={visagePresident(c.adversaire)} nom={nom} genre="partner" taille={54} /><div><h3>{r.ok ? 'C’est convenu' : 'On garde la date'}</h3><p>{HEURES_MATCH[quand]}</p></div></div><p className="dit" role="status">{r.texte}</p></>
          : vu === 'autre' ? <ul className="horaire-plus">{mieux(c).map((m) => <li key={m.texte}><Icone n={m.icone} />{m.texte}</li>)}</ul> : <p className="horaire-rien">L’heure du calendrier. Rien à demander.</p>}
        <div className="choix">
          {r ? <button ref={bouton} className="go" onClick={onFin}>Raccrocher</button> : vu === 'autre' ? <><button className="go" onClick={() => appeler(false)}><strong>Appeler {nom}</strong><small>{chances(false)}</small></button><button onClick={() => appeler(true)}><strong>Offrir aussi le souper ({c.repas} €)</strong><small>{chances(true)}</small></button></> : <button className="go" onClick={onFin}>Garder cette heure</button>}
        </div>
      </div>
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="L’heure du match" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeClub> famille="club" cle={empreinte(base)} creer={(u) => u.creerClub(base)} regler={(m) => m.regler(e)} vue={(m) => m.vues.pelouse!} cleVue="pelouse" label="Le stade à l’heure choisie" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={marge(330)}>{corps}</Scene>
    </div>
  );
}
