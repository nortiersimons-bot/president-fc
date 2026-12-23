/** Ce que l'on pose au club : le padel et son premier match, le terminal du bar, la visite du contrôleur, le tuyau de l'été. */
import { useEffect, useRef, useState } from 'react';
import {
  acheterCiterne, aDeja, ajouterMur, apportPadel, arroserTerrain, assurerVie, controleAttendu, COUT_MUR, coutPadel, construirePadel, DEFAUTS_BAR, defautsBar, eauCiterne, ECHANGES_PADEL, enPro, fraisTerminal, heuresPadel, inaugurationPadel, jouerPadel, mensualitePadel, MOIS_CREDIT, obstaclePadel, padelOuvert, PART_NETTE, passerControle, PLACES_PADEL, poserTerminal, prixArrosage, prixCiterne, PRIX_PADEL, reglerPadel, TERMINAUX, terrainSec, ventesBarMois,
  type DefautBar, type Partie, type PlacePadel, type TypeTerminal,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatArrosoir, MondeArrosoir } from './arrosoir.ts';
import type { EtatComptoir, MondeComptoir } from './comptoir.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { BallePadel, EtatPadel, MondePadel } from './padel.ts';
import { LignesProtege } from './Protege.tsx';
import { Scene } from './Relief.tsx';

/* ---------- Le padel ---------- */
const etatPadel = (p: Partie): EtatPadel => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, echevin: autrui(p, 'village-echevin', '', 'supporter', { type: 'pull', haut: '#f4f2ea', bas: '#28303d' }), moi: { ...moiDe(p), habit: { type: 'joueur', haut: couleurs(p)[0], bas: '#22282b' } } });
export function PadelEcran(x: Props) { const [m] = useState(() => (inaugurationPadel(x.p) ? 'jeu' : x.p.installes?.padel ? 'gerer' : obstaclePadel(x.p) === null ? 'plan' : null)); useEffect(() => { if (!m) x.onFin(); }, []); return m === 'jeu' ? <JeuPadel {...x} /> : m ? <PlanPadel {...x} pose={m === 'gerer'} /> : null; }
function PlanPadel({ p, onChange, onFin, pose }: Props & { pose: boolean }) {
  const a = p.installes?.padel, [place, setPlace] = useState<PlacePadel>(a?.place ?? 'maisons'), [mur, setMur] = useState(a?.mur ?? false), [soir, setSoir] = useState(a?.soir ?? false), [prix, setPrix] = useState<number>(a?.prix ?? 26), [etape, setEtape] = useState(0), [fin, setFin] = useState(''), [dit, setDit] = useState('');
  const h = heuresPadel(p, { place, soir, prix }), net = Math.round(h * prix * PART_NETTE), caisse = assurerVie(p).caisse, voisins = place === 'champ' ? 'Personne n’entendra rien, sauf les vaches.' : mur ? 'Avec le mur, les voisins n’entendent presque plus rien.' : soir ? 'Poc, poc, poc jusqu’à vingt-deux heures. Les voisins vont écrire à la commune.' : 'Les voisins entendront chaque balle. La commune aussi, par courrier.';
  const signer = (credit: boolean) => { const r = construirePadel(p, { place, mur, soir, prix, credit }); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); }, garder = () => { reglerPadel(p, { soir, prix }); onChange(); onFin(); }, monter = () => { const r = ajouterMur(p); if (r.ok) { setMur(true); onChange(); } setDit(r.texte); }, etat = etatPadel(p);
  const heures = <div className="entree-choix deux">{[false, true].map((s) => <button key={String(s)} className={soir === s ? 'on' : ''} aria-pressed={soir === s} onClick={() => { setSoir(s); setDit(''); }}><strong>{insecable(s ? 'Jusqu’à 22 h' : 'Jusqu’à 20 h')}</strong></button>)}</div>, tarifs = <div className="entree-choix trois">{PRIX_PADEL.map((x) => <button key={x} className={prix === x ? 'on' : ''} aria-pressed={prix === x} onClick={() => setPrix(x)}><strong>{insecable(euros(x))}</strong><small>de l’heure</small></button>)}</div>;
  const corps = (
    <Cadre titre="Le padel" sous={pose ? insecable(a!.ouvre > p.date ? `Ouvre le ${dateCourte(a!.ouvre)}` : `${a!.total >= 0 ? '+ ' : '- '}${euros(Math.abs(a!.total))} depuis le début`)! : insecable(euros(coutPadel(mur)))!} sortie={pose ? 'Fermer' : 'Plus tard'} fin={fin} bouton="Prévenir l’échevin" onFin={onFin}>
      {pose ? <><h3 role="status">{insecable(dit || `${h} heures louées en mai, à ces conditions.`)}</h3>{heures}{tarifs}{!mur && place === 'maisons' && <button className="v2-ghost clair" onClick={monter}>{insecable(`Monter un mur antibruit, ${euros(COUT_MUR)}`)}</button>}<button className="v2-primary" onClick={garder}>Garder ces réglages</button></>
        : etape === 0 ? <><h3 role="status">{insecable(voisins)}</h3><div className="entree-choix deux">{(Object.keys(PLACES_PADEL) as PlacePadel[]).map((k) => <button key={k} className={place === k ? 'on' : ''} aria-pressed={place === k} onClick={() => setPlace(k)}><strong>{PLACES_PADEL[k].nom}</strong><small>{insecable(k === 'maisons' ? 'On le voit en passant' : 'À cent mètres de tout')}</small></button>)}</div><div className="entree-choix deux"><button className={mur ? '' : 'on'} aria-pressed={!mur} onClick={() => setMur(false)}><strong>Sans mur</strong></button><button className={mur ? 'on' : ''} aria-pressed={mur} onClick={() => setMur(true)}><strong>Mur antibruit</strong><small>{insecable(`+ ${euros(COUT_MUR)}`)}</small></button></div><button className="v2-primary" onClick={() => setEtape(1)}>Choisir les heures</button></>
          : <><h3 role="status">{insecable(dit || `Vers ${h} heures louées en mai : ${euros(net)} par mois. L’hiver, la moitié.`)}</h3>{heures}{tarifs}<div className="entree-choix deux"><button disabled={caisse < coutPadel(mur)} onClick={() => signer(false)}><strong>Payer comptant</strong><small>{insecable(euros(coutPadel(mur)))}</small></button><button disabled={caisse < apportPadel(mur)} onClick={() => signer(true)}><strong>{insecable(`${euros(apportPadel(mur))} puis ${euros(mensualitePadel(mur))} par mois`)}</strong><small>{insecable(`Pendant ${MOIS_CREDIT / 12} ans`)}</small></button></div><button className="v2-ghost clair" onClick={() => setEtape(0)}>Revoir l’emplacement</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le terrain de padel">
      <Scene<MondePadel> famille="padel" cle={JSON.stringify(etat)} creer={(u) => u.creerPadel(etat)} regler={(m) => m.regler({ place, mur, soir, jeu: false, balle: null, coup: 0, fin: null })} vif vue={(m) => m.vues.plan!} cleVue="plan" label="Le terrain de padel et ses voisins" className="relief-plein" marge={marge(fin ? 190 : etape || pose ? 370 : 310)} repli={corps}>{corps}</Scene>
    </div>
  );
}
const FAUTES = 2;
function JeuPadel({ p, onChange, onFin }: Props) {
  const [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [n, setN] = useState(0), [fautes, setFautes] = useState(0), [balle, setBalle] = useState<BallePadel | null>(null), [coup, setCoup] = useState<-1 | 0 | 1>(0), [dit, setDit] = useState(''), [fin, setFin] = useState(''), j = useRef({ k: 0, n: 0, f: 0, t0: 0, balle: null as BallePadel | null, joue: false }), minuteur = useRef(0), etat = etatPadel(p);
  useEffect(() => () => clearTimeout(minuteur.current), []);
  const finir = (x: number) => { clearTimeout(minuteur.current); const r = jouerPadel(p, x); setPh('fini'); setBalle(null); setFin(r.texte); onChange(); };
  const envoyer = (vers: 'moi' | 'lui') => {
    const q = j.current, b: BallePadel = { n: ++q.k, vers, cote: ((graineDe(p.clubId) + q.k * 7 + (q.k >> 2)) % 5) % 2 ? 1 : -1, duree: vers === 'lui' ? 1 : Math.max(1.05, 1.9 - q.n * .09) }; q.balle = b; q.t0 = performance.now(); q.joue = false; setBalle(b); if (vers === 'moi') setCoup(0); clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => { if (vers === 'lui') { envoyer('moi'); return; } rater('La balle est passée. L’échevin s’excuse, très mal.'); }, b.duree * 1000 * (vers === 'moi' ? 1.12 : 1));
  };
  const rater = (t: string) => { const q = j.current; q.joue = true; q.f++; setFautes(q.f); setDit(t); clearTimeout(minuteur.current); if (q.f >= FAUTES) { minuteur.current = window.setTimeout(() => finir(q.n), 900); setBalle(null); } else minuteur.current = window.setTimeout(() => { setDit('Deuxième service.'); envoyer('moi'); }, 1300); };
  const frapper = (c: -1 | 1) => { const q = j.current; if (ph !== 'jeu' || !q.balle || q.balle.vers !== 'moi' || q.joue) return; const u = (performance.now() - q.t0) / 1000 / q.balle.duree; setCoup(c); if (u < .5) return; if (c !== q.balle.cote) { rater('De l’autre côté ! Vous frappez le vent, avec style.'); return; } q.joue = true; q.n++; setN(q.n); setDit(''); if (q.n >= ECHANGES_PADEL) { finir(q.n); return; } envoyer('lui'); };
  const lancer = () => { if (animationsReduites()) finir(6); else { setPh('jeu'); setDit(''); minuteur.current = window.setTimeout(() => envoyer('moi'), 700); } };
  const corps = (
    <Cadre titre="L’ouverture du padel" sous={ph === 'avant' ? 'Contre l’échevin' : `${n} balle${n > 1 ? 's' : ''}`} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Ranger la raquette" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable('Il a acheté une raquette pour l’occasion. Elle a encore son étiquette.')}</h3><p className="mots-note">Quand la balle arrive, touchez le côté où elle tombe.</p><button className="v2-primary" onClick={lancer}>Prendre une raquette</button></>
        : <><h3 role="status">{insecable(dit || (n < 1 ? 'Il sert.' : n < 5 ? 'On joue, on joue…' : 'Tout le monde s’est tu.'))}</h3><div className="entree-choix deux padel-coups" data-cote={balle?.vers === 'moi' ? balle.cote : 0} data-balle={balle?.n ?? 0}><button onClick={() => frapper(-1)}><strong>À gauche</strong></button><button onClick={() => frapper(1)}><strong>À droite</strong></button></div><p className="mots-note">{fautes ? 'Encore une faute et c’est fini.' : 'Vous avez droit à une faute.'}</p></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’ouverture du padel">
      <Scene<MondePadel> famille="padel" cle={JSON.stringify(etat)} creer={(u) => u.creerPadel(etat)} regler={(m) => m.regler({ place: p.installes!.padel!.place, mur: p.installes!.padel!.mur, soir: p.installes!.padel!.soir, jeu: true, balle, coup, fin: ph === 'fini' ? (n >= ECHANGES_PADEL ? 'gagne' : 'perdu') : null })} vif vue={(m) => m.vues.jeu!} cleVue="jeu" label="Le court, vu de derrière vous" className="relief-plein" marge={marge(220)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le terminal ---------- */
export function TerminalEcran({ p, onChange, onFin }: Props) {
  const a = p.installes?.terminal, [type, setType] = useState<TypeTerminal | null>(a?.type ?? null), [fin, setFin] = useState(''), v = ventesBarMois(p); useEffect(() => { if (enPro(p)) onFin(); }, []); if (enPro(p)) return null;
  const etat: EtatComptoir = { graine: graineDe(p.clubId), couleurs: couleurs(p), mode: 'terminal', defauts: [], barman: autrui(p, 'bar:service', 'Josiane', 'supporter', { type: 'pull', haut: couleurs(p)[0] }, 57), controleur: autrui(p, 'controleur', '', 'staff') }, valider = () => { const r = poserTerminal(p, type); if (r.ok) { setFin(r.texte); onChange(); } };
  const corps = (
    <Cadre titre="Payer au bar" sous={insecable(`${euros(v)} par mois`)!} sortie="Plus tard" fin={fin} bouton="Commander un café, par carte" onFin={onFin}>
      <h3 role="status">{insecable(type === null ? 'La file est longue. On cherche des pièces dans toutes les poches.' : 'Bip. La file avance deux fois plus vite, et on reprend plus facilement un verre.')}</h3>
      <div className="entree-choix trois">{([null, 'achat', 'abo'] as const).map((k) => <button key={k ?? 'non'} className={type === k ? 'on' : ''} aria-pressed={type === k} onClick={() => setType(k)}><strong>{k ? TERMINAUX[k].nom : 'En espèces'}</strong><small>{insecable(k ? `${TERMINAUX[k].achat ? `${euros(TERMINAUX[k].achat)}, puis ` : ''}environ ${euros(fraisTerminal(k, v))} par mois` : 'La boîte à cigares')}</small></button>)}</div>
      {a && a.type === type && <p className="mots-note">{insecable(`Frais depuis la pose : ${euros(Math.round(a.frais))}`)}</p>}
      <button className="v2-primary" disabled={(a?.type ?? null) === type} onClick={valider}>{type === null ? 'Rendre le terminal' : a ? 'Changer d’appareil' : 'Le poser sur le comptoir'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Payer au bar">
      <Scene<MondeComptoir> famille="comptoir" cle={JSON.stringify(etat)} creer={(u) => u.creerComptoir(etat)} regler={(m) => m.regler({ terminal: type, regles: [], arrive: false })} vif vue={(m) => m.vues.bar!} cleVue="bar" label="Le comptoir et la file" className="relief-plein" marge={marge(fin ? 190 : 290)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le contrôleur ---------- */
const VU: Record<DefautBar, [string, string]> = { frigo: ['Le frigo : onze degrés', 'Le frigo : quatre degrés'], etiquette: ['Un bac : sans date', 'Un bac : daté'], caisse: ['La caisse : tiroir ouvert', 'La caisse : relevé à jour'], registre: ['Le registre : à moitié vide', 'Le registre : rempli'], poubelle: ['La poubelle : elle déborde', 'La poubelle : fermée'], planche: ['La planche : pain et viande', 'Les planches : une pour chacun'], torchon: ['Le torchon : gris', 'Le papier : propre'], savon: ['L’évier : flacon vide', 'L’évier : du savon'] };
const TEMPS_BAR = 25;
export function ControleEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => controleAttendu(p)), [l] = useState(() => defautsBar(p)), [ph, setPh] = useState<'avant' | 'jeu' | 'visite' | 'fini'>('avant'), [regles, setRegles] = useState<DefautBar[]>([]), [s, setS] = useState(TEMPS_BAR), [dit, setDit] = useState(''), [fin, setFin] = useState(''), perdu = useRef(0), dernier = useRef(regles); dernier.current = regles;
  useEffect(() => { if (!ok) onFin(); }, []); const entrer = () => { setPh('visite'); setTimeout(() => { const r = passerControle(p, dernier.current); setPh('fini'); setFin(r.texte); onChange(); }, animationsReduites() ? 100 : 2200); };
  useEffect(() => { if (ph !== 'jeu' || animationsReduites()) return; const t0 = performance.now(), t = setInterval(() => { const r = Math.max(0, Math.ceil(TEMPS_BAR - perdu.current - (performance.now() - t0) / 1000)); setS(r); if (!r) { clearInterval(t); entrer(); } }, 250); return () => clearInterval(t); }, [ph]);
  if (!ok) return null; const toucher = (k: DefautBar | null) => { if (ph !== 'jeu' || !k || regles.includes(k)) return; if (l.includes(k)) { setRegles([...regles, k]); setDit(DEFAUTS_BAR[k].regle); } else { perdu.current += 3; setDit('C’était en ordre. Trois secondes perdues.'); } };
  const etat: EtatComptoir = { graine: graineDe(p.clubId), couleurs: couleurs(p), mode: 'controle', defauts: l, barman: autrui(p, 'bar:service', 'Josiane', 'supporter', { type: 'pull', haut: couleurs(p)[0] }, 57), controleur: autrui(p, 'controleur', '', 'staff', { type: 'costume', haut: '#5a6470', bas: '#2c3440' }, 48) };
  const corps = (
    <Cadre titre="Le contrôleur" sous={ph === 'avant' ? 'Il est au club voisin' : ph === 'jeu' ? (animationsReduites() ? 'Il arrive' : `${s} s`) : 'Il est là'} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Refermer la porte" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable('Le voisin vous appelle, tout bas : « Il sort d’ici. Il arrive chez vous. »')}</h3><p className="mots-note">Touchez ce qui n’est pas en ordre derrière le bar.</p><button className="v2-primary" onClick={() => setPh('jeu')}>Courir à la buvette</button></>
        : <><h3 role="status">{insecable(ph === 'visite' ? 'Il dit bonjour. Personne ne répond tout de suite.' : dit || 'Vite, qu’est-ce qui cloche ?')}</h3><button className="v2-primary" disabled={ph !== 'jeu'} onClick={entrer}>{regles.length ? `Le faire entrer (${regles.length} réglé${regles.length > 1 ? 's' : ''})` : 'Le faire entrer'}</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le contrôleur de la buvette">
      <Scene<MondeComptoir> famille="comptoir" cle={JSON.stringify(etat)} creer={(u) => u.creerComptoir(etat)} regler={(m) => m.regler({ terminal: null, regles, arrive: ph === 'visite' || ph === 'fini' })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.bar!} cleVue="bar" label="Derrière le bar" className="relief-plein" marge={marge(190)} repli={<>{ph === 'jeu' && <div className="live-places corps">{(Object.keys(VU) as DefautBar[]).map((k) => <button key={k} onClick={() => toucher(k)}>{VU[k][l.includes(k) && !regles.includes(k) ? 0 : 1]}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'arrosage ---------- */
const TEMPS_EAU = 25;
export function ArrosageEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => terrainSec(p)), [prix] = useState(() => prixArrosage(p)), [aCiterne] = useState(() => aDeja(p, 'citerne')), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [part, setPart] = useState(0), [eau, setEau] = useState(1), [fin, setFin] = useState(''), [dit, setDit] = useState(''), monde = useRef<MondeArrosoir | null>(null); useEffect(() => { if (!ok) onFin(); }, []);
  const finir = (x: number) => { const r = arroserTerrain(p, x); setPh('fini'); setFin(r.texte); onChange(); };
  useEffect(() => { if (ph !== 'jeu') return; let vu = performance.now(), passe = 0; const t = setInterval(() => { const n = performance.now(); passe += Math.min(260, n - vu); vu = n; /* un téléphone qui peine ne vide pas la citerne */ const e = Math.max(0, 1 - passe / 1000 / TEMPS_EAU), q = monde.current?.part() ?? 0; setEau(e); setPart(q); if (!e || q > .97) { clearInterval(t); finir(q); } }, 200); return () => clearInterval(t); }, [ph]); if (!ok) return null;
  const caisse = assurerVie(p).caisse, etat: EtatArrosoir = { graine: graineDe(p.clubId + p.date), couleurs: couleurs(p), citerne: aCiterne, moi: moiDe(p) }, acheter = () => { const r = acheterCiterne(p); setDit(r.texte); onChange(); }, pose = aDeja(p, 'citerne');
  const corps = (
    <Cadre titre="Le terrain a soif" sous={ph === 'jeu' ? `Eau : ${Math.round(eau * 100)} %` : prix ? insecable(`Eau de ville, ${euros(prix)}`)! : insecable(`Citerne à ${eauCiterne(p)} %`)!} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Enrouler le tuyau" onFin={onFin}>
      {ph === 'avant' ? <><h3 role="status">{insecable(dit || 'Deux semaines sans vraie pluie. On voit d’ici les taches jaunes.')}</h3><p className="mots-note">Glissez le doigt : l’eau suit.</p><button className="v2-primary" disabled={prix > caisse} onClick={() => { if (animationsReduites()) finir(.9); else setPh('jeu'); }}>{insecable(prix ? `Ouvrir le robinet, ${euros(prix)}` : 'Ouvrir la citerne')}</button>{!pose && <button className="v2-ghost clair" disabled={caisse < prixCiterne(p)} onClick={acheter}>{insecable(`Enterrer une citerne, ${euros(prixCiterne(p))}`)}</button>}</>
        : <><h3>{part < .1 ? 'Cherchez le jaune.' : part < .7 ? 'Ça reverdit.' : 'Il reste les coins.'}</h3><div className="barre-tonte" role="progressbar" aria-valuenow={Math.round(part * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${part * 100}%` }} /></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Arroser le terrain">
      <Scene<MondeArrosoir> famille="arrosoir" cle={JSON.stringify(etat)} creer={(u) => u.creerArrosoir(etat)} regler={(m) => { monde.current = m; m.regler({ actif: ph === 'jeu', eau }); }} vif glisser={(m, x, z, d) => m.aller(x, z, d)} vue={(m) => m.vues.haut!} cleVue="haut" label="Le terrain jauni, vu d’en haut" className="relief-plein" marge={marge(fin ? 180 : 210)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** Ce qui est posé, et ce qui peut l'être. */
export function InstallesCarte({ p }: { p: Partie }) {
  if (enPro(p)) return <Card title="Protéger le club"><ul className="v2-ecoles"><LignesProtege p={p} /></ul></Card>; const x = p.installes?.padel, t = p.installes?.terminal, m = x?.mois?.at(-1), c = aDeja(p, 'citerne'), sec = terrainSec(p);
  return (
    <Card title="Posé au club">
      <ul className="v2-ecoles">
        {controleAttendu(p) && <li><div><strong>Le contrôleur</strong><small>Il fait le tour des buvettes du village</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'controleur' })}>Courir</button></li>}
        <li><div><strong>Le padel</strong><small>{insecable(!x ? `Un court à louer, dès ${euros(apportPadel(false))} d’apport` : !padelOuvert(p) ? `En chantier, ouverture le ${dateCourte(x.ouvre)}` : m ? `Le mois passé : ${m.heures} heures, ${euros(m.gain)}` : 'Ouvert. Les premières réservations tombent')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'padel' })}>{!x ? 'Regarder' : inaugurationPadel(p) ? 'L’ouvrir' : 'Régler'}</button></li>
        <li><div><strong>Le paiement au bar</strong><small>{insecable(t ? `Par carte, ${euros(Math.round(t.frais))} de frais depuis la pose` : 'En espèces, dans une boîte à cigares')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'terminal' })}>{t ? 'Revoir' : 'Changer'}</button></li>
        <li><div><strong>L’eau du terrain</strong><small>{insecable(`${c ? `Citerne remplie à ${eauCiterne(p)} %` : 'Eau de ville'}${sec ? '. Le terrain jaunit' : ''}`)}</small></div><button className="v2-ghost" disabled={!sec} onClick={() => allerA({ quoi: 'arrosage' })}>{sec ? 'Arroser' : 'Pas soif'}</button></li>
        <LignesProtege p={p} />
      </ul>
    </Card>
  );
}
