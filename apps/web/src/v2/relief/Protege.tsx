/** Protéger le club : la table du courtier, le toit de la buvette au soleil, et la nuit devant quatre écrans. */
import { vibrer } from '../vibration.ts';
import { useEffect, useRef, useState } from 'react';
import {
  ATTENTE_POLICE, assurerVie, caseLibre, COLONNES_TOIT, COUVERTURES, couverturesOffertes, daysBetween, enPro, finirNuit, nuitAgitee, OMBRES, ombreToit, PANNEAUX, passagesNuit, poserAlarme, poserCameras, poserPanneaux, primeMois, prixAlarme, prixCameras, prixToit, RANGS_TOIT, rendementToit, signerPolices, soleilCase, toitureDe, volInutile,
  type Couverture, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { dateCourte, insecable } from '../ui.tsx';
import type { EtatCourtier, MondeCourtier } from './courtier.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { Scene } from './Relief.tsx';
import type { EtatToiture, MondeToiture } from './toiture.ts';
import type { EtatVeille, MondeVeille } from './veille.ts';

/* ---------- Le courtier ---------- */
export function AssurancesEcran({ p, onChange, onFin }: Props) {
  const e = p.protege, offertes = couverturesOffertes(p), avant = Object.keys(e?.polices ?? {}) as Couverture[], [choix, setChoix] = useState<Couverture[]>(avant), [dit, setDit] = useState(''), [fin, setFin] = useState('');
  const total = choix.reduce((s, c) => s + primeMois(p, c), 0), change = choix.length !== avant.length || choix.some((c) => !avant.includes(c)), derniere = e?.indemnites?.at(-1);
  const toucher = (c: Couverture | null) => { if (!c || fin) return; if (c === 'vol' && volInutile(p)) { setDit('« Avec votre alarme ? Je vous vendrais du vent. Gardez votre argent. »'); return; } const a = choix.includes(c); setChoix(a ? choix.filter((x) => x !== c) : [...choix, c]); setDit(a ? '' : COUVERTURES[c].couvre); };
  const signer = () => { const r = signerPolices(p, choix); if (r.ok) { vibrer('signature'); setFin(r.texte); onChange(); } else setDit(r.texte); };
  const etat: EtatCourtier = { graine: graineDe(p.clubId), couleurs: couleurs(p), offertes, courtier: autrui(p, 'courtier', '', 'staff', { type: 'costume', haut: '#3d4a5c', bas: '#28303d' }, 54) };
  const corps = (
    <Cadre titre="Chez le courtier" sous={insecable(`${euros(total)} par mois`)!} sortie="Plus tard" fin={fin} bouton="Reprendre votre stylo" onFin={onFin}>
      <h3 role="status">{insecable(dit || (derniere ? `Depuis le début : ${euros(e!.paye ?? 0)} payés, ${euros(e!.recu ?? 0)} remboursés.` : 'Touchez un malheur : il pose une cloche dessus.'))}</h3>
      <div className="entree-choix deux">{offertes.map((c) => { const q = e?.polices?.[c], j = q ? ATTENTE_POLICE - daysBetween(q.depuis, p.date) : 0; return <button key={c} className={choix.includes(c) ? 'on' : ''} aria-pressed={choix.includes(c)} onClick={() => toucher(c)}><strong>{COUVERTURES[c].nom}</strong><small>{insecable(c === 'vol' && volInutile(p) ? 'L’alarme suffit' : j > 0 ? `Actif dans ${j} jour${j > 1 ? 's' : ''}` : `${euros(primeMois(p, c))} par mois`)}</small></button>; })}</div>
      <button className="v2-primary" disabled={!change} onClick={signer}>{!choix.length && avant.length ? 'Tout arrêter' : avant.length ? 'Changer le contrat' : 'Signer'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Chez le courtier en assurances">
      <Scene<MondeCourtier> famille="courtier" cle={JSON.stringify(etat)} creer={(u) => u.creerCourtier(etat)} regler={(m) => m.regler({ choix, fini: !!fin })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.table!} cleVue="table" label="Quatre petits malheurs sur la table du courtier" className="relief-plein" marge={marge(fin ? 190 : 290)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le toit ---------- */
const MOMENTS: [string, number | null][] = [['Matin', -3.4], ['Midi', 0], ['Soir', 3.4], ['La journée', null]];
export function ToitEcran({ p, onChange, onFin }: Props) {
  const [g] = useState(() => toitureDe(p)), [deja] = useState(() => !!p.commune?.energie.solaire), [prix] = useState(() => prixToit(p)), [cases, setCases] = useState<number[]>(p.protege?.toit?.cases ?? []), [heure, setHeure] = useState<number | null>(null), [dit, setDit] = useState(''), [fin, setFin] = useState(''), pro = enPro(p); useEffect(() => { if (pro) onFin(); }, []); if (pro) return null;
  const toucher = (i: number | null) => { if (i === null || fin) return; if (!caseLibre(g, i)) { setDit(i === g.cheminee[0] + g.cheminee[1] * COLONNES_TOIT ? 'La cheminée tient à sa place.' : 'La fenêtre donne sur la réserve. Raymond y tient.'); return; } if (cases.includes(i)) { setCases(cases.filter((x) => x !== i)); setDit(''); return; } if (cases.length >= PANNEAUX) { setDit('Les douze panneaux sont posés. Touchez-en un pour le reprendre.'); return; } setCases([...cases, i]); const s = soleilCase(g, i); setDit(s > .95 ? 'Plein soleil, du matin au soir.' : s > .8 ? 'Un peu d’ombre dans la journée.' : 'Il sera souvent à l’ombre, celui-là.'); };
  const plein = cases.length === PANNEAUX, q = cases.length ? rendementToit(g, cases) : 1, caisse = assurerVie(p).caisse, signer = () => { const r = poserPanneaux(p, cases); if (r.ok) { setHeure(null); setFin(r.texte); onChange(); } else setDit(r.texte); };
  const etat: EtatToiture = { graine: graineDe(p.clubId), couleurs: couleurs(p), nom: p.pyramid.clubs[p.clubId]!.short, ...g };
  const corps = (
    <Cadre titre="Le toit de la buvette" sous={insecable(plein ? `${q >= 1 ? '+' : '-'} ${Math.abs(Math.round((q - 1) * 100))} % de courant` : `${PANNEAUX - cases.length} panneau${PANNEAUX - cases.length > 1 ? 'x' : ''} à poser`)!} sortie="Plus tard" fin={fin} bouton="Descendre de l’échelle" onFin={onFin}>
      <h3 role="status">{insecable(dit || (deja && !p.protege?.toit ? 'Les panneaux ont été posés au hasard. On peut faire mieux.' : 'Le soleil fait le tour. Évitez les ombres.'))}</h3>
      <div className="entree-choix quatre">{MOMENTS.map(([n, h]) => <button key={n} className={heure === h ? 'on' : ''} aria-pressed={heure === h} onClick={() => setHeure(h)}><strong>{n}</strong></button>)}</div>
      <button className="v2-primary" disabled={!plein || caisse < prix} onClick={signer}>{insecable(deja ? `Les déplacer, ${euros(prix)}` : `Les faire visser, ${euros(prix)}`)}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Poser les panneaux solaires">
      <Scene<MondeToiture> famille="toiture" cle={JSON.stringify(etat)} creer={(u) => u.creerToiture(etat, (x, y, h) => ombreToit(g, x, y, h))} regler={(m) => m.regler({ cases, heure })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.toit!} cleVue="toit" label="Le toit de la buvette et les ombres qui passent" className="relief-plein" marge={marge(fin ? 190 : 230)} repli={<>{!fin && <div className="live-places corps">{Array.from({ length: COLONNES_TOIT * RANGS_TOIT }, (_, i) => i).filter((i) => caseLibre(g, i)).map((i) => <button key={i} aria-pressed={cases.includes(i)} onClick={() => toucher(i)}>{`${cases.includes(i) ? '■' : '□'} Rang ${Math.floor(i / COLONNES_TOIT) + 1}, place ${(i % COLONNES_TOIT) + 1}`}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- La nuit ---------- */
const LIEUX_CAMERA = ['La buvette', 'Les vestiaires', 'Le parking', 'Le terrain'];
export function VeilleEcran({ p, onChange, onFin }: Props) {
  const pro = enPro(p), [nuit] = useState(() => nuitAgitee(p)), [l] = useState(() => passagesNuit(p)), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [i, setI] = useState(-1), [eclaire, setEclaire] = useState(false), [fausses, setFausses] = useState(0), [dit, setDit] = useState(''), [fin, setFin] = useState(''), q = useRef({ i: -1, clair: false, fausses: 0, fini: false }), min = useRef(0);
  useEffect(() => { if (pro) onFin(); return () => clearTimeout(min.current); }, []); if (pro) return null;
  const alarme = !!p.quotidien?.alarme, cameras = !!p.protege?.cameras, caisse = assurerVie(p).caisse, passage = ph === 'jeu' && i >= 0 && l[i] ? { n: i, ecran: l[i]!.ecran, quoi: l[i]!.quoi, duree: l[i]!.quoi === 'voleur' ? 3.6 : 2.5 } : null;
  const finir = (vu: boolean) => { if (q.current.fini) return; q.current.fini = true; clearTimeout(min.current); min.current = window.setTimeout(() => { const r = finirNuit(p, vu, q.current.fausses); setPh('fini'); setFin(r.texte); onChange(); }, vu ? 1500 : 500); };
  const suivant = () => { const c = q.current; c.i++; c.clair = false; setEclaire(false); setDit(''); if (c.i >= l.length) { finir(false); return; } setI(c.i); min.current = window.setTimeout(() => { if (l[c.i]!.quoi === 'voleur') { setDit('L’alarme hurle. Il est reparti par la haie.'); finir(false); } else suivant(); }, (l[c.i]!.quoi === 'voleur' ? 3.6 : 2.5) * 1000 + 350); };
  const lancer = () => { if (animationsReduites()) { setDit(OMBRES.voleur.vu); setPh('jeu'); q.current.i = l.findIndex((x) => x.quoi === 'voleur'); setI(q.current.i); return; } setPh('jeu'); min.current = window.setTimeout(suivant, 700); };
  const toucher = (k: number | null) => { const c = q.current; if (k === null || ph !== 'jeu' || c.clair || c.fini || !l[c.i] || l[c.i]!.ecran !== k) return; c.clair = true; setEclaire(true); clearTimeout(min.current); const o = l[c.i]!.quoi; setDit(OMBRES[o].vu); if (o === 'voleur') { finir(true); return; } c.fausses++; setFausses(c.fausses); min.current = window.setTimeout(suivant, 1300); };
  const acheter = (r: { ok: boolean; texte: string }) => { setDit(r.texte); if (r.ok) onChange(); };
  const etat: EtatVeille = { graine: graineDe(p.clubId), couleurs: couleurs(p), raymond: autrui(p, 'raymond', 'Raymond', 'supporter', { type: 'pull', haut: couleurs(p)[0], bas: '#3d4650' }, 71) };
  const corps = (
    <Cadre titre={nuit ? 'Deux heures dix' : 'La nuit au club'} sous={ph === 'jeu' ? (fausses ? `${fausses} fausse${fausses > 1 ? 's' : ''} alerte${fausses > 1 ? 's' : ''}` : 'Vous veillez') : nuit ? 'L’alarme sonne' : cameras ? 'Tout est calme' : alarme ? 'Alarme posée' : 'Une serrure de 1987'} sortie={ph === 'avant' ? (nuit ? 'Se recoucher' : 'Fermer') : undefined} fin={fin} bouton="Retourner au lit" onFin={onFin}>
      {ph === 'jeu' ? <><h3 role="status">{insecable(dit || 'Ça bouge, là. Ou pas.')}</h3><p className="mots-note">{fausses ? 'Chaque lampe allumée réveille un voisin.' : 'Touchez l’écran seulement si c’est un voleur.'}</p></>
        : nuit ? <><h3>{insecable('Le téléphone vibre sur la table de nuit. Quelque chose bouge au club.')}</h3><p className="mots-note">Un chat, un renard, Raymond… ou un voleur. Touchez l’écran où il est : la lampe s’allume.</p><button className="v2-primary" onClick={lancer}>Regarder les caméras</button></>
          : <><h3 role="status">{insecable(dit || (cameras ? `Rien à signaler.${p.protege?.prises ? ` ${p.protege.prises} voleur${p.protege.prises > 1 ? 's' : ''} surpris depuis la pose.` : ' Un hérisson, peut-être.'}` : alarme ? 'L’alarme prévient. Les caméras montreraient qui.' : 'Une alarme, et le bar ne se fait plus cambrioler.'))}</h3>{!alarme ? <button className="v2-primary" disabled={caisse < prixAlarme(p)} onClick={() => acheter(poserAlarme(p))}>{insecable(`Poser une alarme, ${euros(prixAlarme(p))}`)}</button> : !cameras ? <button className="v2-primary" disabled={caisse < prixCameras(p)} onClick={() => acheter(poserCameras(p))}>{insecable(`Ajouter quatre caméras, ${euros(prixCameras(p))}`)}</button> : <button className="v2-primary" onClick={onFin}>Éteindre l’écran</button>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Les caméras du club, la nuit">
      <div hidden data-veille={passage?.quoi ?? ''} data-ecran={passage?.ecran ?? -1} />
      <Scene<MondeVeille> famille="veille" cle={JSON.stringify(etat)} creer={(u) => u.creerVeille(etat)} regler={(m) => m.regler({ allume: cameras, passage, eclaire })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.ecrans!} cleVue="ecrans" label="Les quatre écrans des caméras" className="relief-plein" marge={marge(210)} repli={<>{ph === 'jeu' && <div className="live-places corps">{LIEUX_CAMERA.map((n, k) => <button key={n} onClick={() => toucher(k)}>{passage?.ecran === k ? `${n} : ça bouge` : n}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/** Trois lignes de plus sous « Posé au club ». */
export function LignesProtege({ p }: { p: Partie }) {
  const e = p.protege, n = Object.keys(e?.polices ?? {}).length, d = e?.indemnites?.at(-1), sol = p.commune?.energie.solaire, pro = enPro(p), al = p.quotidien?.alarme, t = e?.toit;
  return (
    <>
      <li><div><strong>Les assurances</strong><small>{insecable(d ? `Le ${dateCourte(d.date)} : ${d.montant ? `${euros(d.montant)} remboursés` : 'des tôles réparées'}` : n ? `${n} contrat${n > 1 ? 's' : ''}, ${euros((Object.keys(e!.polices!) as Couverture[]).reduce((s, c) => s + primeMois(p, c), 0))} par mois` : 'Seulement ce que la fédération impose')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'assurances' })}>{n ? 'Revoir' : 'Demander'}</button></li>
      {!pro && <li><div><strong>Le toit de la buvette</strong><small>{insecable(!sol ? 'Des tuiles, et du soleil pour rien' : t ? `Douze panneaux, ${t.rendement >= 1 ? '+' : '-'} ${Math.abs(Math.round((t.rendement - 1) * 100))} % grâce à votre pose` : 'Douze panneaux, posés au hasard')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'toit' })}>{sol ? 'Monter' : 'Regarder'}</button></li>}
      {!pro && <li><div><strong>La nuit au club</strong><small>{insecable(nuitAgitee(p) ? 'L’alarme sonne !' : e?.cameras ? 'Alarme et quatre caméras' : al ? 'Une alarme, pas de caméras' : 'Une serrure de 1987')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'veille' })}>{nuitAgitee(p) ? 'Courir' : e?.cameras ? 'Regarder' : 'Équiper'}</button></li>}
    </>
  );
}
