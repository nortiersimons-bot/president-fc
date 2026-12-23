/** Avant un match à domicile : le président compose l'entrée des joueurs, puis la regarde. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HOMMAGES, STYLES_SPEAKER, assurerVie, choisirSpeaker, enPro, entreeDuJour, motsSpeaker, preparerEntree, speakersPossibles, type CategorieJeunes, type ChoixEntree, type Partie, type TypeHommage } from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { tenues } from '../LiveMatch.tsx';
import { tenueDuJour } from './Garderobe.tsx';
import { animationsReduites } from '../reglages.ts';
import { clameur } from '../son.ts';
import { Visage } from '../Visage.tsx';
import type { MondeEntree } from './entree.ts';
import { graineDe } from './etat.ts';
import { Icone, reliefPossible, Scene } from './Relief.tsx';

type Volet = 'enfants' | 'ballon' | 'ramasseurs' | 'speaker' | 'haie' | 'hommage';
export function EntreeEcran({ p, onChange, onFin }: { p: Partie; onChange: (t?: string) => void; onFin: () => void }) {
  const [n] = useState(() => entreeDuJour(p)), speakers = speakersPossibles(p), [fait, setFait] = useState<string | null>(null), [fini, setFini] = useState(false), [ligne, setLigne] = useState(0), lance = useRef(false), bouton = useRef<HTMLButtonElement>(null);
  const [volet, setVolet] = useState<Volet>(n?.hommage ? 'hommage' : n?.champion ? 'haie' : 'enfants'), [c, setC] = useState<ChoixEntree>({ enfants: null, ramasseurs: null, ballon: null, haie: false, hommage: null });
  useEffect(() => { if (!n) onFin(); }, []);
  useEffect(() => { if (!fait || fini) return; const t = setInterval(() => setLigne((x) => x + 1), 4200); return () => clearInterval(t); }, [fait, fini]);
  const seul = !reliefPossible() || animationsReduites();
  useEffect(() => { if (fait && seul) setFini(true); }, [fait]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [fini]);
  if (!n) return null;
  const nous = p.pyramid.clubs[p.clubId]!, eux = p.pyramid.clubs[n.adversaire]!, k = tenues(tenueDuJour(p, { date: p.date, homeId: p.clubId, awayId: n.adversaire }) ?? nous.colors, eux.colors), taille = (cat: CategorieJeunes | null) => n.equipes.find((e) => e.cat === cat)?.enfants ?? null;
  const etat = { graine: graineDe(p.seed), club: nous.short, eux: eux.short, couleurs: [...k.home] as [string, string], autres: [...k.away] as [string, string], pro: enPro(p), public: enPro(p) ? .9 : Math.min(1, .35 + assurerVie(p).derniereAffluence / 350), figure: n.hommage?.nom ?? null };
  const mots = p.speaker ? motsSpeaker(p, p.speaker, n, c) : [], vue = fait ? (fini ? 'rang' : 'film') : volet;
  const regler = (m: MondeEntree) => { m.composer({ enfants: taille(c.enfants), ramasseurs: taille(c.ramasseurs), donateur: c.ballon, haie: c.haie, hommage: !!c.hommage, speaker: !!p.speaker || volet === 'speaker' }); if (fait && !lance.current) { lance.current = true; m.entrer(() => { setFini(true); clameur(true); }, seul); } };
  const lancer = () => { const r = preparerEntree(p, c); if (!r.ok) { onFin(); return; } setFait(r.texte || 'Les équipes sont entrées, sans cérémonie.'); onChange(); };
  const volets: [Volet, string, string, boolean][] = [...(n.hommage ? [['hommage', 'coeur', 'Hommage', !!c.hommage] as [Volet, string, string, boolean]] : []), ...(n.champion ? [['haie', 'coupe', 'Haie', c.haie] as [Volet, string, string, boolean]] : []),
    ['enfants', 'public', 'Enfants', !!c.enfants], ['ballon', 'ballon', 'Ballon', !!c.ballon], ['ramasseurs', 'pied', 'Ramasseurs', !!c.ramasseurs], ['speaker', 'chant', 'Speaker', !!p.speaker]];
  const carte = (cle: string, on: boolean, clic: () => void, corps: ReactNode) => <button key={cle} role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={clic}>{corps}</button>;
  const equipes = (champ: 'enfants' | 'ramasseurs', autre: CategorieJeunes | null) => n.equipes.filter((e) => champ === 'enfants' ? Number(e.cat.slice(1)) <= 13 || n.equipes.length < 3 : Number(e.cat.slice(1)) >= 9).map((e) => carte(e.cat, c[champ] === e.cat, () => setC({ ...c, [champ]: c[champ] === e.cat ? null : e.cat, ...(autre === e.cat ? { [champ === 'enfants' ? 'ramasseurs' : 'enfants']: null } : {}) }), <><strong>{e.cat}</strong><small>{e.enfants} enfants</small></>));
  const corps = (
    <>
      <div className="relief-hud"><div><small>{fait ? `${nous.short} – ${eux.short}` : 'Avant le match'}</small><strong>L’entrée des joueurs</strong></div>{!fait ? <button className="sortir" onClick={onFin}>Plus tard</button> : !fini && <button className="sortir" onClick={() => setFini(true)}>Passer</button>}</div>
      {fait && !fini && mots.length > 0 && <div className="live-propos entree-voix" key={ligne} role="status"><Visage p={p} id={p.speaker!.id} nom={p.speaker!.nom} genre="supporter" taille={46} /><p><small>{p.speaker!.nom}, au micro</small>{mots[ligne % mots.length]}</p></div>}
      {fini && <div className="mots-bas"><div className="mt-bilan"><p className="entree-bilan" role="status">{fait}</p><button ref={bouton} className="v2-primary" onClick={onFin}>Au match</button></div></div>}
      {!fait && (
        <div className="mots-bas entree">
          {volet === 'hommage' && n.hommage && <><p>{n.hommage.nom} nous a quittés cette semaine. {n.hommage.qui}</p><div className="entree-choix" role="radiogroup" aria-label="Hommage">{(Object.keys(HOMMAGES) as TypeHommage[]).map((h) => carte(h, c.hommage === h, () => setC({ ...c, hommage: c.hommage === h ? null : h }), <strong>{HOMMAGES[h]}</strong>))}</div></>}
          {volet === 'haie' && <><p>{eux.short} est déjà champion.</p><div className="entree-choix" role="radiogroup" aria-label="Haie d’honneur">{carte('oui', c.haie, () => setC({ ...c, haie: true }), <strong>Lui faire une haie d’honneur</strong>)}{carte('non', !c.haie, () => setC({ ...c, haie: false }), <strong>Un match comme un autre</strong>)}</div></>}
          {volet === 'enfants' && <><p>Qui donne la main aux joueurs ?</p><div className="entree-choix trois" role="radiogroup" aria-label="Les enfants">{equipes('enfants', c.ramasseurs)}</div></>}
          {volet === 'ramasseurs' && <><p>Qui ramasse les ballons ?</p><div className="entree-choix trois" role="radiogroup" aria-label="Les ramasseurs">{equipes('ramasseurs', c.enfants)}</div></>}
          {volet === 'ballon' && <><p>Qui offre le ballon et donne le coup d’envoi ?</p><div className="entree-choix" role="radiogroup" aria-label="Le ballon">{n.donateurs.map((d) => carte(d.nom, c.ballon === d.nom, () => setC({ ...c, ballon: c.ballon === d.nom ? null : d.nom }), <><strong>{d.nom}</strong><small>{d.qui} +{euros(d.don)}</small></>))}</div></>}
          {volet === 'speaker' && <><p>Qui prend le micro ? Il restera les prochains matchs.</p><div className="entree-choix trois" role="radiogroup" aria-label="Le speaker">{speakers.map((s) => carte(s.id, p.speaker?.id === s.id, () => { choisirSpeaker(p, s.id); onChange(); }, <><Visage p={p} id={s.id} nom={s.nom} genre="supporter" taille={44} /><strong>{s.nom}</strong><small>{STYLES_SPEAKER[s.style].nom}</small></>))}</div>{p.speaker && <p className="entree-note">{STYLES_SPEAKER[p.speaker.style].texte}</p>}</>}
          <div className="live-places" role="tablist" aria-label="À préparer">{volets.map(([v, i, t, ok]) => <button key={v} role="tab" aria-selected={volet === v} aria-label={`${t}${ok ? ', choisi' : ''}`} className={volet === v ? 'on' : ''} onClick={() => setVolet(v)}><Icone n={i} />{t}{ok && <i className="entree-ok" />}</button>)}</div>
          <button className="v2-primary" onClick={lancer}>Faire entrer les équipes</button>
        </div>
      )}
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="L’entrée des joueurs" onKeyDown={(x) => { if (x.key === 'Escape' && !fait) onFin(); }}>
      <Scene<MondeEntree> famille="entree" cle={JSON.stringify(etat)} creer={(u) => u.creerEntree(etat)} regler={regler} vue={(w) => w.vues[vue]!} cleVue={vue} label="Le terrain, juste avant le match" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={() => (innerWidth < 900 ? [0, fait ? (fini ? 150 : 0) : 290] : [0, 0])}>{corps}</Scene>
    </div>
  );
}
