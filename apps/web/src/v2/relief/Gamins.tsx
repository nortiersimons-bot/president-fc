/** Les gamins du club : un mot au bord du terrain, le samedi matin, les voitures du vendredi et la Saint-Nicolas. */
import { useEffect, useRef, useState } from 'react';
import {
  ageGamin, appelerParent, APPELS, assurerGamins, catGamin, chuchoter, COSTUMES, envieEnMots, feterNicolas, matchDuSamedi, motPossible, nicolasPossible, parlerGamin, passerSamedi, PLACES_MINIBUS, PLACES_MOI, PRIX_LOCATION, prixSac, rencontreGamin, reglerTrajet, SACS, samediPossible, SCENES_SAMEDI, trajetEnCours,
  niveau, portraitOf, type Gamin, type Partie, type SacNicolas, type TonGamin, type Trajet,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable } from '../ui.tsx';
import type { EtatGamin, MondeGamin } from './gamin.ts';
import type { EtatNicolas, MondeNicolas } from './nicolas.ts';
import type { EtatRamassage, MondeRamassage } from './ramassage.ts';
import type { EtatSamedi, MondeSamedi } from './samedi.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';

export const visageGamin = (p: Partie, g: Gamin) => ({ ...traitsDe(portraitOf(`${p.seed}:${g.id}`, { kind: 'supporter', age: 17, ...(g.fille ? { femme: true } : {}) })), barbe: 'aucune' as const, ...(g.fille ? { coiffure: (graineDe(g.id) % 2 ? 'long' : 'chignon') as 'long' | 'chignon' } : {}) });
/** De six ans à l'âge adulte : la taille, comme sur le chambranle de la porte. */
const tailleDe = (age: number) => Math.min(1, 0.52 + (Math.max(5, age) - 5) * 0.038);

/* ---------- Un mot au bord du terrain ---------- */
export function GaminEcran({ p, id, onChange, onFin }: Props & { id: string }) {
  const [g] = useState(() => assurerGamins(p).liste.find((x) => x.id === id && motPossible(p, x))), [r] = useState(() => (g ? rencontreGamin(p, id) : null)), [triste] = useState(() => !!g?.souci && g.souci.quoi !== 'anniversaire'), [fin, setFin] = useState(''); useEffect(() => { if (!g || !r) onFin(); }, []);
  if (!g || !r) return null; const age = ageGamin(p, g), etat: EtatGamin = { graine: graineDe(g.id), couleurs: couleurs(p), taille: tailleDe(age), lui: visageGamin(p, g), parent: autrui(p, `parent:${g.id}`, g.parent.nom, 'supporter', {}, g.parent.lien.startsWith('pa') && g.parent.lien !== 'papy' ? 41 : g.parent.lien === 'maman' ? 39 : 68), moi: moiDe(p), triste };
  const corps = (
    <Cadre titre={`${g.prenom}, ${age} ans`} sous={catGamin(p, g)} sortie="Plus tard" fin={fin} bouton="Lui rendre le ballon" onFin={onFin}>
      <h3 role="status">{insecable(r.lui)}</h3>{triste && <p className="mots-note">{r.parent}</p>}
      <div className="entree-choix trois">{(Object.keys(r.ton) as TonGamin[]).map((t) => <button key={t} onClick={() => { setFin(parlerGamin(p, id, t).texte); onChange(); }}><strong>{r.ton[t]}</strong></button>)}</div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Parler à ${g.prenom}`}>
      <Scene<MondeGamin> famille="gamin" cle={JSON.stringify(etat)} creer={(u) => u.creerGamin(etat)} regler={(m) => m.regler(!!fin, g.envie >= 55)} vif vue={(m) => m.vues[fin ? 'lui' : 'eux']!} cleVue={fin ? 'lui' : 'eux'} label={`${g.prenom} et ${g.parent.nom}`} className="relief-plein" marge={marge(fin ? 190 : 260)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le samedi matin ---------- */
const APPELE = [['pied', 'Un lacet défait'], ['coeur', 'Un genou écorché'], ['frites', 'Un euro trop court pour la gaufre'], ['alerte', 'Un papa crie sur l’arbitre'], ['coeur', 'De grosses larmes'], ['ballon', 'Un maillot à l’envers']] as const;
const FAIT = ['Double nœud. « Papa ne fait que des simples. »', 'Un peu d’eau, beaucoup de courage. Ça repart.', 'Vous complétez. La gaufre fait la taille de sa tête.', 'Vous lui tendez un café. Il baisse d’un ton.', '« On perdait ? Je savais pas. » Les larmes s’arrêtent net.', 'À l’endroit, le numéro est quand même plus joli.'];
const RYTHME = 4200, OUVERT = 3500;
export function SamediEcran({ p, onChange, onFin }: Props) {
  const [m] = useState(() => (samediPossible(p) ? matchDuSamedi(p) : null)), [k, setK] = useState(-1), [vif, setVif] = useState<number | null>(null), [la, setLa] = useState<number | null>(null), [n, setN] = useState(0), [dit, setDit] = useState(''), [fin, setFin] = useState(''), compte = useRef(0); useEffect(() => { if (!m) onFin(); }, []);
  const [ordre] = useState(() => { const g = graineDe(p.date); return Array.from({ length: SCENES_SAMEDI }, (_, i) => i).sort((a, b) => ((a * 7 + g) % 11) - ((b * 7 + g) % 11)); });
  const finir = () => { setVif(null); setLa(null); setFin(passerSamedi(p, compte.current).texte); onChange(); };
  useEffect(() => { if (k < 0 || fin) return; if (k >= SCENES_SAMEDI) { finir(); return; } setVif(ordre[k]!); const a = setTimeout(() => setVif(null), OUVERT), b = setTimeout(() => { setLa(null); setK(k + 1); }, RYTHME); return () => { clearTimeout(a); clearTimeout(b); }; }, [k]);
  if (!m) return null; const u = fin ? 1 : Math.max(0, k) / SCENES_SAMEDI, score: [number, number] = [Math.floor(m.buts[0] * u), Math.floor(m.buts[1] * u)], etat: EtatSamedi = { graine: graineDe(p.date), couleurs: couleurs(p), taille: { U7: .56, U9: .64, U11: .73, U13: .83 }[m.cat as 'U7'] ?? .7, cat: m.cat, moi: moiDe(p), buts: m.buts };
  const aller = (i: number) => { if (vif !== i) return; compte.current++; setN(compte.current); setVif(null); setLa(i); setDit(FAIT[i]!); }, commencer = () => { if (animationsReduites()) { compte.current = 4; finir(); } else setK(0); };
  const corps = (
    <Cadre titre={`Les ${m.cat}, samedi 10 h`} sous={`${score[0]} - ${score[1]}`} sortie={k < 0 ? 'Plus tard' : undefined} fin={fin} bouton="Rentrer avec un dessin" onFin={onFin}>
      {k < 0 ? <><h3>{insecable(m.gamins.length ? `${m.gamins.map((g) => g.prenom).join(' et ')} ${m.gamins.length > 1 ? 'jouent' : 'joue'} ce matin. Le café est chaud.` : 'Dix enfants, un ballon, et du café.')}</h3><button className="v2-primary" onClick={commencer}>S’approcher de la barrière</button></>
        : <><h3 role="status">{insecable(vif !== null ? APPELE[vif]![1] : dit || 'Ils courent tous après le ballon. Tous.')}</h3><div className="travail-dix" role="img" aria-label={`${n} coups de main`}>{Array.from({ length: SCENES_SAMEDI }, (_, i) => <i key={i} className={i < n ? 'bon' : ''} />)}</div><button className="v2-primary patron-geste" disabled={vif === null} onClick={() => vif !== null && aller(vif)}>{vif === null ? 'Regarder' : 'Y aller, vite'}</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le samedi matin des petits">
      <Scene<MondeSamedi> famille="samedi" cle={JSON.stringify(etat)} creer={(w) => w.creerSamedi(etat)} regler={(w) => w.regler({ appel: vif, la, score, fini: !!fin })} vif vue={(w) => w.vues.terrain!} cleVue="terrain" label="Le petit terrain" className="relief-plein" marge={marge(fin ? 190 : 230)} repli={corps}
        reperes={vif !== null ? [{ id: `i${vif}`, ton: 'alerte' as const, at: (w: MondeSamedi) => w.atI[vif]!, label: APPELE[vif]![1], contenu: <span className="r"><Icone n={APPELE[vif]![0]} /></span>, onClick: () => aller(vif) }] : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les voitures du vendredi ---------- */
export function RamassageEcran({ p, onChange, onFin }: Props) {
  const [t] = useState(() => trajetEnCours(p)), [appels, setAppels] = useState<ReturnType<typeof appelerParent>[]>([]), [fin, setFin] = useState<{ t: string; x: Trajet } | null>(null), [refus, setRefus] = useState(''), [tel, setTel] = useState(false); useEffect(() => { if (!t) onFin(); }, []); useEffect(() => { if (!tel) return; const x = setTimeout(() => setTel(false), 1600); return () => clearTimeout(x); }, [appels.length]);
  if (!t) return null; const manque = t.enfants - t.places, trouve = appels.reduce((a, x) => a + x.places, 0), reste = Math.max(0, manque - trouve), bus = !!p.gamins?.minibus, dernier = appels.at(-1), etat: EtatRamassage = { graine: graineDe(t.date), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, enfants: t.enfants, places: t.places, taille: { U7: .56, U9: .64, U11: .73, U13: .83, U15: .92 }[t.cat as 'U7'] ?? .75, moi: moiDe(p) };
  const regler = (x: Trajet) => { const r = reglerTrajet(p, x, trouve); if (!r.ok) { setRefus(r.texte); return; } setFin({ t: r.texte, x }); onChange(); };
  const corps = (
    <Cadre titre={`Les ${t.cat} à ${t.ville}`} sous={reste ? `${reste} place${reste > 1 ? 's' : ''} à trouver` : 'Tout le monde est casé'} sortie="Le formateur verra" fin={fin?.t ?? ''} bouton={fin?.x === 'forfait' ? 'Éteindre le parking' : 'Leur faire signe'} onFin={onFin}>
      <h3 role="status">{insecable(refus || (dernier ? `${dernier.nom} : ${dernier.dit}` : `${t.enfants} enfants, ${t.places} places. Les sacs sont déjà là.`))}</h3>
      {reste > 0 ? <div className="entree-choix trois">
        <button disabled={appels.length >= APPELS} onClick={() => { setRefus(''); setTel(true); setAppels((l) => [...l, appelerParent(p, l.length)]); }}><strong>Appeler un parent</strong><small>{APPELS - appels.length ? `Encore ${APPELS - appels.length}` : 'Tout le monde dort'}</small></button>
        <button onClick={() => regler('moi')}><strong>Je conduis</strong><small>{PLACES_MOI} places dans la mienne</small></button>
        {bus ? <button onClick={() => regler('minibus')}><strong>Le minibus</strong><small>{PLACES_MINIBUS} places, à nous</small></button> : <button onClick={() => regler('location')}><strong>Louer une camionnette</strong><small>{euros(PRIX_LOCATION)}</small></button>}
      </div> : <button className="v2-primary" onClick={() => regler('parents')}>En voiture !</button>}
      {reste > 0 && <button className="v2-ghost clair" onClick={() => regler('forfait')}>Déclarer forfait</button>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Trouver des voitures">
      <Scene<MondeRamassage> famille="ramassage" cle={JSON.stringify(etat)} creer={(u) => u.creerRamassage(etat)} regler={(m) => m.regler(appels.filter((x) => x.oui).length, fin?.x ?? null, tel)} vif vue={(m) => m.vues[fin ? 'depart' : 'tout']!} cleVue={fin ? 'depart' : 'tout'} label="Le parking, vendredi soir" className="relief-plein" marge={marge(fin ? 190 : 280)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La Saint-Nicolas ---------- */
export function NicolasEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => nicolasPossible(p)), [ph, setPh] = useState<'sac' | 'qui' | 'file'>('sac'), [sac, setSac] = useState<SacNicolas>('sachets'), [qui, setQui] = useState('moi'), [tour, setTour] = useState(0), [donne, setDonne] = useState(false), [fin, setFin] = useState(''), [refus, setRefus] = useState(''); useEffect(() => { if (!ok) onFin(); }, []);
  const [gamins] = useState(() => { const l = assurerGamins(p).liste.filter((g) => ageGamin(p, g) <= 11).slice(0, 3); return l.map((g) => ({ g, traits: visageGamin(p, g), taille: tailleDe(ageGamin(p, g)) })); }), total = Math.max(1, gamins.length);
  useEffect(() => { if (!donne) return; const t = setTimeout(() => { if (tour + 1 >= total) { const r = feterNicolas(p, sac, qui); if (r.ok) { setFin(r.texte); onChange(); } else { setRefus(r.texte); setPh('sac'); setTour(0); } } else setTour(tour + 1); setDonne(false); }, animationsReduites() ? 0 : 1500); return () => clearTimeout(t); }, [donne]); if (!ok) return null;
  const moi = moiDe(p), etat: EtatNicolas = { graine: graineDe(p.clubId), couleurs: couleurs(p), pro: niveau(p) <= 3, sac, saint: qui === 'moi' ? moi.traits : autrui(p, `nicolas:${qui}`, 'Roger', 'supporter', {}, 66).traits, enfants: gamins.map(({ traits, taille }) => ({ traits, taille })), moi: qui === 'moi' ? null : moi }, g = gamins[tour]?.g;
  const corps = (
    <Cadre titre="La Saint-Nicolas" sous={ph === 'file' && g ? g.prenom : 'Au clubhouse, 15 h'} sortie={ph === 'sac' ? 'Pas maintenant' : undefined} fin={fin} bouton="Balayer les pelures" onFin={onFin}>
      {ph === 'sac' ? <><h3 role="status">{insecable(refus || 'Qu’y aura-t-il dans la hotte ?')}</h3><div className="entree-choix trois">{(Object.keys(SACS) as SacNicolas[]).map((s) => <button key={s} className={sac === s ? 'on' : ''} aria-pressed={sac === s} onClick={() => { setSac(s); setRefus(''); }}><strong>{SACS[s].nom}</strong><small>{SACS[s].note}, {euros(prixSac(p, s))}</small></button>)}</div><button className="v2-primary" onClick={() => setPh('qui')}>Remplir la table</button></>
        : ph === 'qui' ? <><h3>Qui met la barbe ?</h3><div className="entree-choix trois">{Object.entries(COSTUMES).map(([k, c]) => <button key={k} className={qui === k ? 'on' : ''} aria-pressed={qui === k} onClick={() => setQui(k)}><strong>{c.nom}</strong><small>{c.note}</small></button>)}</div><button className="v2-primary" onClick={() => setPh('file')}>Faire entrer les petits</button></>
          : <><h3 role="status">{insecable(donne ? 'Les yeux d’abord, les mains ensuite.' : chuchoter(p, tour))}</h3><button className="v2-primary patron-geste" disabled={donne} onClick={() => setDonne(true)}>{g ? `Pour ${g.prenom}` : 'Pour toi'}</button></>}
    </Cadre>
  );
  const vue = ph === 'file' && !fin ? 'oreille' : 'salle';
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La Saint-Nicolas au clubhouse">
      <Scene<MondeNicolas> famille="nicolas" cle={JSON.stringify(etat)} creer={(u) => u.creerNicolas(etat)} regler={(m) => m.regler(ph === 'file' ? tour : 0, donne, !!fin)} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="Saint Nicolas et la file des enfants" className="relief-plein" marge={marge(fin ? 190 : 260)} repli={corps}>{corps}</Scene>
    </div>
  );
}
