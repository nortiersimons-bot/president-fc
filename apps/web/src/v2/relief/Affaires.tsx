/** Les affaires qui se jouent en direct : la table à trois, le dernier soir au bureau, et les recrues de la saison en rang. */
import { vibrer } from '../vibration.ts';
import { useEffect, useRef, useState } from 'react';
import {
  assurerMemoire, bureauDe, appelEnCours, assurerAffaires, assurerVie, commencerSoir, decrocher, enchereEnCours, enPro, HEURES_SOIR, heureSoir, jouerEnchere, monEffectif, motFlair, ouvrirEnchere, penche, playerAbility, portraitOf, presidentDe, repondreSoir, soirEnCours, visagePresident,
  ageDe, type Bilan, type Coup, type Partie, type ReponseSoir, type Verdict,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { insecable, POSTES, Stars } from '../ui.tsx';
import { graineDe } from './etat.ts';
import type { EtatRecrues, MondeRecrues } from './recrues.ts';
import { Icone, Scene } from './Relief.tsx';
import type { EtatSoir, MondeSoir } from './soir.ts';
import type { EtatTable, MondeTable } from './table.ts';

interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];

/* ---------- Deux présidents, un joueur ---------- */
const envie = (n: number, nom: string): string => (n >= 2 ? `${nom} vous regarde déjà comme son président.` : n > 0 ? `${nom} penche vers vous.` : n > -1 ? `${nom} hésite.` : n > -3 ? `${nom} penche vers l’autre.` : `${nom} a presque dit oui à l’autre.`);
export function EnchereEcran({ p, id, onChange, onFin }: Props & { id: string }) {
  const [init] = useState(() => { const r = ouvrirEnchere(p, id), e = enchereEnCours(p), j = p.players[id]; if (!r.ok || !e || !j) return null; const nous = p.pyramid.clubs[p.clubId]!, eux = p.pyramid.clubs[e.club]!, nom = presidentDe(p, e.club); const etat: EtatTable = { graine: graineDe(id), couleurs: deux(nous.colors), autres: deux(eux.colors), chic: enPro(p), moi: moiDe(p), rival: autrui(p, visagePresident(e.club), nom, 'partner', { type: 'veste' }), joueur: autrui(p, id, j.lastName, 'player', { type: 'training', haut: '#3a4652' }) }; return { etat, rival: nom, club: eux.short, j }; });
  const [, redraw] = useState(0), [refus, setRefus] = useState(''), bouton = useRef<HTMLButtonElement>(null), e = p.affaires?.enchere, fini = !!e?.fin;
  useEffect(() => { if (!init) onFin(); else onChange(); }, []);
  useEffect(() => { if (fini) bouton.current?.focus({ preventScroll: true }); }, [fini]);
  if (!init || !e) return null;
  const { j, etat } = init, jouer = (c: Coup) => { const r = jouerEnchere(p, c); setRefus(r.ok ? '' : r.texte); redraw((v) => v + 1); onChange(); };
  const haut = Math.max(e.moi, e.sorti ? e.moi : e.lui), pk = penche(e), choix: [Coup, string, string][] = e.sorti ? [] : [['monter', `${euros(haut + e.pas)}`, 'Un cran au-dessus'], ['sauter', `${euros(haut + 3 * e.pas)}`, 'Frapper fort']];
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>{POSTES[j.position]}, {ageDe(j, p.date)} ans</b></div>{!fini && <button onClick={() => jouer('laisser')}>Se lever</button>}</div>
      <div className="mots-bas entree table">
        <h3 role="status">{insecable(e.mot)}</h3>
        {fini ? <button ref={bouton} className="v2-primary" onClick={onFin}>{e.fin === 'gagne' ? 'Lui serrer la main' : 'Finir son café'}</button> : (
          <>
            <p>{e.sorti ? `${init.rival} abandonne. ${j.lastName} attend votre stylo.` : envie(pk, j.lastName)}</p>
            <div className="balance" role="img" aria-label={`Entre vous et ${init.club}, ${envie(pk, j.lastName)}`}><span>Vous</span><i><b style={{ left: `${50 - Math.max(-1, Math.min(1, pk / 4)) * 46}%` }} /></i><span>{init.club}</span></div>
            {refus && <p className="panne-mot" role="status">{refus}</p>}
            {choix.length > 0 && <div className="entree-choix horaire">{choix.map(([c, t, n]) => <button key={c} onClick={() => jouer(c)}><strong>{t}</strong><small>{n}</small></button>)}{!e.projet && <button className="large" onClick={() => jouer('projet')}><strong>Parler du projet</strong><small>Sans un euro de plus, une seule fois</small></button>}</div>}
            <button className={e.sorti ? 'v2-primary' : 'clair'} onClick={() => jouer('trancher')}>{e.sorti ? (e.moi ? `Le faire signer, ${euros(e.moi)}` : 'Le faire signer') : 'Lui demander de choisir'}</button>
          </>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`À table avec ${j.lastName} et le président de ${init.club}`}>
      <Scene<MondeTable> famille="table" cle={JSON.stringify(etat)} creer={(u) => u.creerTable(etat)} regler={(m) => m.regler({ moi: e.moi ? euros(e.moi) : '', lui: euros(e.lui), penche: e.fin === 'gagne' ? 4 : e.fin === 'perdu' ? -4 : pk, parle: e.qui, sorti: !!e.sorti, ...(e.fin ? { fin: e.fin } : {}) })} vif vue={(m) => m.vues[fini ? 'fin' : 'table']!} cleVue={fini ? 'fin' : 'table'} label="Une table, deux présidents, un joueur" className="relief-plein" marge={marge(fini ? 200 : 370)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le dernier soir ---------- */
const MINUTES = [360, 420, 480, 540, 600, 660, 705, 720];
export function SoirEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => {
    const s = soirEnCours(p) ?? commencerSoir(p); if (!s) return null; const club = p.pyramid.clubs[p.clubId]!, b = bureauDe(p);
    const etat: EtatSoir = { aide: autrui(p, `encode:${p.clubId}`, 'Dominique', 'staff', { type: 'training', haut: '#46525c' }), bureau: { graine: graineDe(p.clubId) + 3, couleurs: deux(club.colors), rang: b.decor, club: club.short, plis: 2, appels: 0, trophees: Math.min(8, assurerMemoire(p).trophees.length), fanions: Math.min(5, b.fanions), photos: [], ...moiDe(p), nuit: true } }; return { etat };
  });
  const [, redraw] = useState(0), [refus, setRefus] = useState(''), bouton = useRef<HTMLButtonElement>(null), s = soirEnCours(p);
  useEffect(() => { if (!init) onFin(); else onChange(); }, []);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [s?.reponse, s?.fini]);
  // Les deux téléphones sonnent à chaque nouvelle heure de la dernière soirée.
  useEffect(() => { if (s && !s.fini && !s.ligne) vibrer('telephone'); }, [s?.heure]);
  if (!init || !s) return null;
  const a = appelEnCours(s), j = a?.playerId ? p.players[a.playerId] : undefined, h = Math.min(s.heure, HEURES_SOIR.length - 1), dernier = s.heure === HEURES_SOIR.length - 1, eff = monEffectif(p), moy = eff.reduce((x, y) => x + playerAbility(y), 0) / Math.max(1, eff.length);
  const maj = () => { redraw((v) => v + 1); onChange(); }, prendre = (l: 'fixe' | 'mobile') => { if (s.ligne || s.fini) return; decrocher(p, l); setRefus(''); maj(); }, dire = (x: ReponseSoir) => { const r = repondreSoir(p, x); setRefus(r.ok ? '' : r.texte); maj(); }, passer = () => { heureSoir(p); setRefus(''); maj(); };
  const vente = a?.nature === 'vente', vue = s.fini ? 'fin' : a ? 'ligne' : 'salle';
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{s.fini ? 'Minuit' : HEURES_SOIR[h]}</strong><b>{euros(assurerVie(p).caisse)}</b></div>{!s.fini && !a && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree soir">
        {s.fini ? (
          <><h3 role="status">{s.faits.length ? 'Le silence revient d’un coup.' : 'Les téléphones se taisent. Rien n’a bougé.'}</h3>{s.faits.length > 0 && <ul className="soir-faits">{s.faits.map((x) => <li key={x}>{x}</li>)}</ul>}<button ref={bouton} className="v2-primary" onClick={onFin}>Éteindre la lampe</button></>
        ) : !a ? (
          <>
            <h3 role="status">{dernier ? 'Minuit moins le quart. Un papier sur deux n’arrivera plus à temps.' : s.heure === 0 ? 'Deux téléphones sonnent. Vous n’avez que deux oreilles.' : 'Ça sonne encore, des deux côtés.'}</h3>
            <div className="entree-choix horaire">{(['fixe', 'mobile'] as const).map((l) => <button key={l} onClick={() => prendre(l)}><strong>{l === 'fixe' ? 'Le fixe' : 'Le mobile'}</strong><small>{s[l].rappel ? 'Il rappelle' : l === 'fixe' ? 'Numéro inconnu' : 'Numéro masqué'}</small></button>)}</div>
            <button className="passer" onClick={passer}>Laisser sonner</button>
          </>
        ) : (
          <>
            <h3 role="status">{insecable(s.reponse ?? a.mot)}</h3>
            {j && !s.reponse && <div className="soir-fiche"><div><b>{j.firstName} {j.lastName}</b><small>{POSTES[j.position]}, {ageDe(j, p.date)} ans</small></div><Stars value={3 + (playerAbility(j) - moy) * 0.9} /></div>}
            {refus && <p className="panne-mot" role="status">{refus}</p>}
            {s.reponse ? <button ref={bouton} className="v2-primary" onClick={passer}>{dernier ? 'Attendre minuit' : `Attendre ${HEURES_SOIR[s.heure + 1]}`}</button> : (
              <div className="tuyau-choix"><button onClick={() => dire('oui')}>{vente ? `Vendre, ${euros(a.montant)}` : `Le faire signer, ${euros(a.montant)}`}</button>{!dernier && <button onClick={() => dire('attendre')}>{vente ? '« Montez encore. »' : '« Rappelez-moi dans une heure. »'}</button>}<button onClick={() => dire('non')}>{vente ? 'Il n’est pas à vendre' : 'Non merci'}</button></div>
            )}
          </>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le dernier soir du mercato, au bureau">
      <Scene<MondeSoir> famille="soir" cle={JSON.stringify(init.etat)} creer={(u) => u.creerSoir(init.etat)} regler={(m) => m.regler({ minutes: MINUTES[s.fini ? 7 : s.heure]!, fixe: true, mobile: true, ligne: s.ligne ?? null, fini: !!s.fini })} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="Votre bureau, la nuit" className="relief-plein" marge={marge(a && !s.reponse ? 350 : 250)} repli={corps}
        reperes={!a && !s.fini ? [{ id: 'fixe', ton: 'alerte' as const, at: (m: MondeSoir) => m.at.telephone!, label: 'Décrocher le fixe', contenu: <span className="r"><Icone n="telephone" /></span>, onClick: () => prendre('fixe') }, { id: 'mobile', ton: 'alerte' as const, at: (m: MondeSoir) => m.at.mobile!, label: 'Décrocher le mobile', contenu: <span className="r"><Icone n="telephone" /></span>, onClick: () => prendre('mobile') }] : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les recrues de la saison ---------- */
const RANG: Record<Verdict, 0 | 1 | 2> = { reussite: 2, correct: 1, rate: 0 }, NOMS: Record<Verdict, string> = { reussite: 'Une réussite', correct: 'Correct', rate: 'Raté' };
export function RecruesEcran({ p, onChange, onFin }: Props) {
  const [b] = useState<Bilan | null>(() => assurerAffaires(p).bilan ?? null), [i, setI] = useState<number | null>(null);
  useEffect(() => { if (!b) { onFin(); return; } b.vu = true; onChange(); }, []);
  if (!b) return null;
  const club = p.pyramid.clubs[p.clubId]!, etat: EtatRecrues = { graine: graineDe(p.clubId), couleurs: deux(club.colors), club: club.short, gens: b.lignes.map((l) => ({ traits: traitsDe(portraitOf(`${p.seed}:${l.id}`, { kind: 'player' })), rang: RANG[l.verdict] })) }, x = i === null ? null : b.lignes[i]!, bons = b.lignes.filter((l) => l.verdict === 'reussite').length;
  const vue = i === null ? 'tous' : String(i), suite = i === null ? 0 : i + 1;
  const corps = (
    <>
      <div className="mots-haut"><div><strong>Vos recrues, {b.annee}-{b.annee + 1}</strong></div><button onClick={onFin}>Fermer</button></div>
      <div className="mots-bas entree recrues">
        {x ? <><h3 role="status">{x.nom} : {x.mot}</h3><div className="zone-bilan"><span>{POSTES[x.position]} <b>{NOMS[x.verdict]}</b></span><span>Matchs <b>{x.matchs}</b></span>{x.buts > 0 && <span>Buts <b>{x.buts}</b></span>}<span>Coût <b>{x.cout ? euros(x.cout) : 'gratuit'}</b></span></div></> : <><h3 role="status">{bons ? `${bons} réussite${bons > 1 ? 's' : ''} sur ${b.lignes.length} arrivée${b.lignes.length > 1 ? 's' : ''}.` : b.lignes.length > 1 ? `${b.lignes.length} arrivées, et personne n’a marqué la saison.` : 'Une seule arrivée, et elle n’a pas marqué la saison.'}</h3><p>{motFlair(b.apres)}</p></>}
        <button className="v2-primary" onClick={() => (suite < b.lignes.length ? setI(suite) : onFin())}>{suite === 0 ? 'Passer devant eux' : suite < b.lignes.length ? 'Au suivant' : 'Rentrer au bureau'}</button>
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le bilan de vos recrues" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeRecrues> famille="recrues" cle={JSON.stringify(etat)} creer={(u) => u.creerRecrues(etat)} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="Vos recrues devant la tribune" className="relief-plein" marge={marge(230)} repli={corps}
        reperes={i === null ? b.lignes.map((l, k) => ({ id: l.id, at: (m: MondeRecrues) => m.at[k] ?? null, label: `${l.nom}, ${NOMS[l.verdict]}`, contenu: <span className="det-n" style={{ '--c': ['#aeb6bb', '#ffffff', '#ffc72c'][RANG[l.verdict]] } as React.CSSProperties}>{k + 1}</span>, onClick: () => setI(k) })) : []}>{corps}</Scene>
    </div>
  );
}
