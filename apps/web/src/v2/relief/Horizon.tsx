/** Au-delà du club : la visite chez un voisin, le collectionneur de stades, la valise d'un international et le trophée. */
import { useEffect, useState } from 'react';
import {
  bancOrphelin, bellesChoses, CURIOSITES, curieuxPresent, curiositesDuClub, enSelection, FICHES, guiderCurieux, INSTALLATIONS, motsInstallation, OBJETS_VALISE, prendreIdee, remplirValise, SECRETS_VOISIN, SUITES_TROPHEE, suiteTrophee, tropheeOuvert, valiseOuverte, visitePossible, voterTrophee,
  type Curiosite, type Installation, type ObjetValise, type Partie, type SecretVoisin, type SuiteTrophee,
} from '@president-fc/engine';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { MondeClub } from './club.ts';
import type { EtatCurieux, MondeCurieux } from './curieux.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { empreinte, graineDe } from './etat.ts';
import type { EtatGala, MondeGala } from './gala.ts';
import { joueursAssis } from './Ecrans.tsx';
import { stadeDe } from './Match.tsx';
import { Icone, Scene, type Repere } from './Relief.tsx';
import type { EtatValise, MondeValise } from './valise.ts';

const TENUE = (haut: string, bas = '#2c3440') => ({ type: 'pull' as const, haut, bas });

/* ---------- Chez le voisin ---------- */
export function VisiteVoisinEcran({ p, onChange, onFin, id }: Props & { id: string }) {
  const ouvert = visitePossible(p, id), [c] = useState(() => p.pyramid.clubs[id]), [l] = useState(() => (ouvert ? bellesChoses(p, id) : [])), [i, setI] = useState<Installation | null>(null), [fin, setFin] = useState(''); useEffect(() => { if (!ouvert) onFin(); }, []);
  const [etat] = useState(() => (c ? { ...stadeDe(p, id, 15), match: false, affluence: 0, remplissage: 0 } : null)); if (!c || !etat) return null;
  const prendre = (q: SecretVoisin) => { const r = prendreIdee(p, id, i!, q); if (r.ok) { setFin(r.texte); onChange(); } };
  const reperes: Repere<MondeClub>[] = fin ? [] : l.filter((x) => !i || x === i).map((x) => ({ id: x, on: i === x, ton: 'or' as const, at: (m: MondeClub) => m.at[x === 'terrain' ? 'pelouse' : x === 'vestiaires' ? 'vestiaire' : x], label: `${motsInstallation(p, x).nom} : regarder de près`, contenu: <><Icone n={x === 'buvette' ? 'biere' : x === 'eclairage' ? 'lampe' : x === 'terrain' ? 'ballon' : x === 'tribune' ? 'public' : 'maillot'} /><b>{FICHES[x].nom}</b></>, onClick: () => setI(x) }));
  const corps = (
    <Cadre titre={c.short} sous="En visite" sortie="Rentrer" fin={fin} bouton="Rentrer avec l’idée" onFin={onFin}>
      {i ? <><h3 role="status">{insecable(`${motsInstallation(p, i).nom} : comme chez vous, en mieux. Que lui demandez-vous ?`)}</h3><div className="entree-choix deux">{(Object.keys(SECRETS_VOISIN) as SecretVoisin[]).map((k) => <button key={k} onClick={() => prendre(k)}><strong>{SECRETS_VOISIN[k].nom}</strong><small>{SECRETS_VOISIN[k].effet}</small></button>)}</div></>
        : <><h3 role="status">{insecable(l.length ? 'Leur président vous fait le tour. Touchez ce que vous aimeriez avoir.' : 'Rien que vous n’ayez déjà. Vous rentrez un peu plus grand.')}</h3>{l.length > 0 && <div className={`entree-choix ${l.length === 1 ? '' : l.length === 3 ? 'trois' : 'deux'}`}>{l.map((x) => <button key={x} onClick={() => setI(x)}><strong>{FICHES[x].nom}</strong></button>)}</div>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`En visite à ${c.short}`}>
      <Scene<MondeClub> famille="voisin" cle={empreinte(etat)} creer={(u) => u.creerClub(etat)} regler={(m) => m.regler(etat)} vif reperes={reperes} vue={(m) => { const v = m.vues.club!, a = i ? m.at[i === 'terrain' ? 'pelouse' : i === 'vestiaires' ? 'vestiaire' : i] : null; return a ? { ...v, t: [a[0], 1, a[2]], p: 46, l: 84 } : { ...v, p: Math.min(v.p, 120), l: Math.min(v.l, 200) }; }} cleVue={i ?? 'tour'} label={`Le terrain de ${c.short}`} className="relief-plein" marge={marge(fin ? 180 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le collectionneur ---------- */
export function CurieuxEcran({ p, onChange, onFin }: Props) {
  const [c] = useState(() => curieuxPresent(p)), [l] = useState(() => (c ? curiositesDuClub(p) : [])), [choix, setChoix] = useState<Curiosite | null>(null), [fin, setFin] = useState(''); useEffect(() => { if (!c) onFin(); }, []);
  const [etat] = useState<EtatCurieux | null>(() => (c ? { graine: graineDe(c.nom + p.date), couleurs: couleurs(p), moi: moiDe(p), lui: autrui(p, `curieux:${c.nom}`, c.nom, 'supporter', TENUE('#c8643a', '#5b5f4a'), 52), choses: l, banc: bancOrphelin(p) } : null)); if (!c || !etat) return null;
  const montrer = (k: Curiosite | null) => { if (!k || choix) return; const r = guiderCurieux(p, k); if (r.ok) { setChoix(k); setFin(r.texte); onChange(); } };
  const corps = (
    <Cadre titre={c.nom} sous={`Venu de ${c.de}`} sortie="Le laisser flâner" fin={fin} bouton="Lui souhaiter bonne route" onFin={onFin}>
      <h3 role="status">« J’ai vu 1 214 stades. Le vôtre a quelque chose ? »</h3>
      <div className={`entree-choix ${l.length === 3 ? 'trois' : 'deux'}`}>{l.map((k) => <button key={k} onClick={() => montrer(k)}><strong>{CURIOSITES[k].nom}</strong><small>{CURIOSITES[k].effet}</small></button>)}</div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Un collectionneur de stades">
      <Scene<MondeCurieux> famille="curieux" cle={JSON.stringify(etat)} creer={(u) => u.creerCurieux(etat)} regler={(m) => m.regler({ choix })} vif viser={(m, r) => montrer(m.viser(r))} vue={(m) => m.vues.pre!} cleVue="pre" label="Un voyageur avec un gros sac regarde votre club" className="relief-plein" marge={marge(fin ? 210 : 270)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La valise ---------- */
export function ValiseEcran({ p, onChange, onFin }: Props) {
  const [s] = useState(() => valiseOuverte(p)), [o, setO] = useState<ObjetValise | null>(null), [fin, setFin] = useState(''); useEffect(() => { if (!s) onFin(); }, []);
  const [etat] = useState<EtatValise | null>(() => { const j = s && p.players[s.id]; if (!s || !j) return null; const [c1] = couleurs(p), q = (id: string) => { const x = p.players[id]!; return autrui(p, id, x.firstName, 'player', { type: 'training', haut: c1, bas: '#22282b' }, 25); }; return { graine: graineDe(s.id), couleurs: couleurs(p), numero: String(joueursAssis(p).find((x) => x.id === s.id)?.num ?? 10), nom: j.lastName, lui: q(s.id), moi: moiDe(p), equipe: (p.squads[p.clubId] ?? []).filter((x) => x !== s.id && p.players[x]).slice(0, 5).map(q) }; }); if (!s || !etat) return null;
  const fermer = () => { if (!o) return; const r = remplirValise(p, s.id, o); if (r.ok) { setFin(r.texte); onChange(); } };
  const corps = (
    <Cadre titre={s.nom} sous="Appelé en sélection" sortie="Le laisser faire" fin={fin} bouton="Bon voyage" onFin={onFin}>
      <h3 role="status">{insecable(o ? `${OBJETS_VALISE[o].nom}. ${OBJETS_VALISE[o].effet}.` : 'Il reste une seule place dans la valise. Que glissez-vous dedans ?')}</h3>
      <div className="entree-choix trois">{(Object.keys(OBJETS_VALISE) as ObjetValise[]).map((k) => <button key={k} aria-pressed={o === k} className={o === k ? 'motif-choisi' : ''} onClick={() => setO(k)}><strong>{OBJETS_VALISE[k].nom}</strong></button>)}</div>
      <button className="v2-primary" disabled={!o} onClick={fermer}>Fermer la valise</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La valise de la sélection">
      <Scene<MondeValise> famille="valise" cle={JSON.stringify(etat)} creer={(u) => u.creerValise(etat)} regler={(m) => m.regler({ objet: o, fermee: !!fin })} vif viser={(m, r) => { const x = m.viser(r); if (x && !fin) setO(x); }} vue={(m) => m.vues.banc!} cleVue="banc" label="Une valise ouverte dans le vestiaire" className="relief-plein" marge={marge(fin ? 190 : 260)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le trophée ---------- */
export function TropheeEcran({ p, onChange, onFin }: Props) {
  const [t] = useState(() => tropheeOuvert(p)), [choisi, setChoisi] = useState<string | null>(t?.vote ?? null), [vote, setVote] = useState(!!t?.vote), [montre, setMontre] = useState(false), [dit, setDit] = useState(''), [fin, setFin] = useState(''); useEffect(() => { if (!t) onFin(); }, []); useEffect(() => { if (!vote) return; const x = setTimeout(() => setMontre(true), 4300); return () => clearTimeout(x); }, [vote]);
  const [etat] = useState<EtatGala | null>(() => (t ? { graine: graineDe(p.seriesId + t.annee), couleurs: couleurs(p), moi: moiDe(p), nommes: t.candidats.map((x) => { const c = p.pyramid.clubs[x.clubId]!, k = [...c.colors] as [string, string]; return { ...autrui(p, x.id, x.nom.split(' ')[0]!, 'player', { type: 'joueur', haut: k[0], bas: k[1] }, 25), id: x.id, nom: x.nom.split(' ').slice(1).join(' ') || x.nom, club: x.club, couleurs: k, nous: x.nous }; }), salle: ['Rita', 'Paul', 'Mia', 'Hugo'].map((n, i) => autrui(p, `gala:${n}`, n, 'partner', TENUE(['#4b6a7d', '#7a4c5e', '#5e7a5a', '#3f4c5e'][i]!), 50)) } : null)); if (!t || !etat) return null;
  const voter = () => { if (!choisi) return; const r = voterTrophee(p, choisi); setDit(r.texte); if (r.ok) { setVote(true); onChange(); } }, x = t.candidats.find((c) => c.id === choisi), g = t.candidats.find((c) => c.id === t.gagnant), suite = (s: SuiteTrophee | null) => { const r = suiteTrophee(p, s); onChange(); if (r.texte) setFin(r.texte); else onFin(); };
  const corps = (
    <Cadre titre="Meilleur joueur" sous="Un vote par club" sortie={vote ? undefined : 'Plus tard'} fin={fin} bouton="Rentrer se coucher" onFin={onFin}>
      {!vote ? <><h3 role="status">{insecable(dit || (x ? `${x.nom}, ${x.club}. ${x.buts} but${x.buts > 1 ? 's' : ''} cette saison.` : 'Trois joueurs, une urne, votre bulletin.'))}</h3><div className="entree-choix trois">{t.candidats.map((c) => <button key={c.id} aria-pressed={choisi === c.id} className={choisi === c.id ? 'motif-choisi' : ''} onClick={() => { setChoisi(c.id); setDit(''); }}><strong>{c.nom.split(' ').slice(1).join(' ') || c.nom}</strong><small>{c.nous ? 'De chez vous' : c.club}</small></button>)}</div><button className="v2-primary" disabled={!choisi} onClick={voter}>Glisser le bulletin</button></>
        : !montre ? <h3 role="status">On dépouille. Quelqu’un a voté pour l’arbitre.</h3>
          : g?.nous ? <><h3 role="status">{insecable(`${g.nom} ! On vous tend le micro.`)}</h3><div className="entree-choix trois">{(Object.keys(SUITES_TROPHEE) as SuiteTrophee[]).map((s) => <button key={s} onClick={() => suite(s)}><strong>{SUITES_TROPHEE[s].nom}</strong><small>{SUITES_TROPHEE[s].effet}</small></button>)}</div></>
            : <><h3 role="status">{insecable(`${g!.nom}, ${g!.club}. ${g!.id === choisi ? 'Votre voix a compté : son président vous serre la main.' : 'Vous applaudissez poliment.'}`)}</h3><button className="v2-primary" onClick={() => suite(null)}>Finir le dessert</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La soirée du meilleur joueur">
      <Scene<MondeGala> famille="gala" cle={JSON.stringify(etat)} creer={(u) => u.creerGala(etat)} regler={(m) => m.regler({ choisi, voix: vote ? t.voix ?? null : null, gagnant: t.gagnant ?? null })} vif viser={(m, r) => { const id = m.viser(r); if (id && !vote) { setChoisi(id); setDit(''); } }} vue={(m) => m.vues.scene!} cleVue="scene" label="Trois joueurs sur une scène" className="relief-plein" marge={marge(260)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** « Plus loin que le village » : idées rapportées, joueurs partis, trophées et visiteurs. */
export function HorizonCarte({ p }: { p: Partie }) {
  const h = p.horizon, c = curieuxPresent(p), v = valiseOuverte(p), t = tropheeOuvert(p), partis = enSelection(p), idees = INSTALLATIONS.filter((i) => h?.idees[i]), venus = h?.venus && h.venus.jusqua >= p.date ? h.venus : null, laureats = h?.laureats ?? [];
  if (!c && !v && !t && !partis.length && !idees.length && !venus && !laureats.length) return null;
  return (
    <Card title="Plus loin que le village">
      <ul className="v2-ecoles">
        {t && <li><div><strong>Meilleur joueur de la série</strong><small>Trois joueurs, un bulletin par club</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'trophee' })}>{t.vote ? 'Y retourner' : 'Voter'}</button></li>}
        {v && <li><div><strong>La valise de {v.nom}</strong><small>{insecable(`Il part le ${dateCourte(v.part)}`)}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'valise' })}>La remplir</button></li>}
        {c && <li><div><strong>{c.nom}, de {c.de}</strong><small>Il collectionne les stades</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'curieux' })}>L’accueillir</button></li>}
        {partis.map((s) => <li key={s.id}><div><strong>{s.nom}</strong><small>{insecable(`En sélection jusqu’au ${dateCourte(s.retour)}`)}</small></div></li>)}
        {idees.map((i) => <li key={i}><div><strong>{FICHES[i].nom}, comme à {h!.idees[i]!.de}</strong><small>{SECRETS_VOISIN[h!.idees[i]!.quoi].effet}</small></div></li>)}
        {venus && <li><div><strong>{venus.n} collectionneurs par match</strong><small>{insecable(`Ils viennent voir ${CURIOSITES[h!.carnet!.at(-1)!.quoi].nom.toLowerCase()}, jusqu’au ${dateCourte(venus.jusqua)}`)}</small></div></li>}
        {laureats.slice(-3).map((x) => <li key={x.annee}><div><strong>{x.nom}</strong><small>Meilleur joueur de la série {x.annee}-{x.annee + 1}</small></div></li>)}
      </ul>
    </Card>
  );
}
