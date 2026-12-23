/** Les rendez-vous du club, sur place : la soirée de table en table, les cartons de gaufres, la brocante et la marche gourmande. */
import { useEffect, useRef, useState } from 'react';
import {
  acompteMarche, attendusMarche, brocanteDuJour, brocantePossible, chinerBrocante, coffreLibre, COLS_BROCANTE, dateBrocante, dateMarche, enPro, ENTREE_BROCANTE, ETAPES_MARCHE, exposantsBrocante, JOURS_VENTE, lancerVente, marcheDuJour, meteoDu, motVendeur, obstacleMarche, obstacleVente, passerTables, preparerBrocante, preparerMarche, PRIX_BROCANTE, PRIX_MARCHE, PRODUITS_VENTE, QUOTAS_VENTE, RANGS_BROCANTE, repondreVendeur, soireeDuJour, standsAccessibles, tablesSoiree, trouvaillesBrocante, vendeursLas, venteEnCours, VISITES_SOIREE, vivreMarche,
  type BilanTable, type Partie, type ProduitVente, type ReponseVendeur, type TableSoiree,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatBanquet, MondeBanquet } from './banquet.ts';
import type { EtatCartons, MondeCartons } from './cartons.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatEtals, MondeEtals } from './etals.ts';
import type { EtatRavito, MondeRavito } from './ravito.ts';
import { Icone, Scene } from './Relief.tsx';
import { LignesCommerces } from './Commerces.tsx';
import { LignesVeillees } from './Veillees.tsx';

/* ---------- De table en table ---------- */
const GENRES: Record<TableSoiree, 'partner' | 'player' | 'supporter' | 'staff'> = { commercant: 'partner', echevin: 'partner', joueurs: 'player', anciens: 'supporter', habitue: 'supporter', cuisine: 'staff', parents: 'supporter', voisin: 'supporter' };
export function TablesEcran({ p, onChange, onFin }: Props) {
  const [s] = useState(() => soireeDuJour(p)), [l] = useState(() => (s ? tablesSoiree(p) : [])), [faites, setFaites] = useState<{ id: TableSoiree; geste: 0 | 1 }[]>([]), [ou, setOu] = useState<number | null>(null), [bon, setBon] = useState<boolean | null>(null), [bilan, setBilan] = useState<{ texte: string; effets: BilanTable[] } | null>(null); useEffect(() => { if (!s) onFin(); }, []); if (!s) return null;
  const c = couleurs(p), t = ou === null ? null : l[ou]!, reste = VISITES_SOIREE - faites.length;
  const etat: EtatBanquet = { graine: graineDe(p.clubId + p.date), couleurs: c, quoi: s.quoi, titre: s.nom, chic: enPro(p), moi: moiDe(p), hotes: l.map((x) => ({ ...autrui(p, x.id === 'echevin' ? 'village-echevin' : `table:${x.id}:${p.date}`, '', GENRES[x.id], x.id === 'echevin' ? { type: 'costume', haut: '#28303d', bas: '#28303d' } : x.id === 'joueurs' ? { type: 'training', haut: c[0], bas: '#2b333a' } : x.id === 'cuisine' ? { type: 'pull', haut: '#f4f2ea' } : {}, x.id === 'anciens' || x.id === 'habitue' ? 70 : undefined) })) };
  const finir = (f = faites) => { const r = passerTables(p, f); if (r.ok) { setOu(null); setBon(null); setBilan(r); onChange(); } }, choisir = (g: 0 | 1) => { setBon(g === t!.bon); setFaites([...faites, { id: t!.id, geste: g }]); }, suite = () => { if (!reste) finir(); else { setOu(null); setBon(null); } }, aller = (k: number) => { if (bon === null && reste > 0) setOu(k); };
  const corps = (
    <Cadre titre={s.nom} sous={bilan ? 'Minuit passé' : reste ? `Encore ${reste} table${reste > 1 ? 's' : ''}` : 'Il se fait tard'} sortie={faites.length || bilan ? undefined : 'Plus tard'} fin="" bouton="" onFin={onFin}>
      {bilan ? <><h3 role="status">{insecable(bilan.texte)}</h3><ul className="bilan-tables">{bilan.effets.map((x) => <li key={x.id} className={x.bon ? 'g' : ''}><span>{l.find((q) => q.id === x.id)!.nom}</span><strong>{insecable(x.effet)}</strong></li>)}</ul><button className="v2-primary" onClick={onFin}>Éteindre la salle</button></>
        : t && bon !== null ? <><h3 role="status">{insecable(bon ? t.oui : t.non)}</h3><button className="v2-primary" onClick={suite}>{reste ? 'Une autre table' : 'Raccompagner tout le monde'}</button></>
          : t ? <><h3 role="status">{insecable(t.dit)}</h3><div className="entree-choix">{t.gestes.map((g, i) => <button key={g} onClick={() => choisir(i as 0 | 1)}><strong>{g}</strong></button>)}</div><button className="v2-ghost clair" onClick={() => setOu(null)}>Passer son chemin</button></>
            : <><h3>{insecable('La salle se remplit. À quelle table vous arrêtez-vous ?')}</h3><div className="live-places corps par-trois">{l.map((x, k) => <button key={x.id} disabled={faites.some((f) => f.id === x.id)} onClick={() => aller(k)}>{x.nom}</button>)}</div>{faites.length > 0 && <button className="v2-ghost clair" onClick={() => finir()}>Rentrer maintenant</button>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={s.nom}>
      <Scene<MondeBanquet> famille="banquet" cle={JSON.stringify(etat)} creer={(u) => u.creerBanquet(etat)} regler={(m) => m.regler({ ou, bon })} vif vue={(m) => m.vues[ou === null ? 'salle' : `t${ou}`]!} cleVue={ou === null ? 'salle' : `t${ou}`} label="La salle, six tables et des guirlandes" className="relief-plein" marge={marge(bilan ? 330 : 270)} repli={corps}
        reperes={ou === null && !bilan ? l.flatMap((x, k) => (faites.some((f) => f.id === x.id) ? [] : [{ id: x.id, ton: 'or' as const, at: (m: MondeBanquet) => m.at[`t${k}`]!, label: `Aller à la table : ${x.nom}`, contenu: <span className="r"><Icone n={x.id === 'cuisine' ? 'frites' : x.id === 'joueurs' ? 'maillot' : x.id === 'commercant' ? 'billet' : 'biere'} /></span>, onClick: () => aller(k) }])) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les cartons ---------- */
const REPONSES: Record<ReponseVendeur, [string, string]> = { reprendre: ['Les mettre dans mon coffre', 'Je les vendrai. Quelque part.'], insister: ['« Encore un effort »', 'Il ira. À reculons.'], dispenser: ['Le laisser tranquille', 'Ses cartons repartent'] };
export function CartonsEcran({ p, onChange, onFin }: Props) {
  const [mode] = useState<'lancer' | 'las' | null>(() => (vendeursLas(p).length ? 'las' : obstacleVente(p) === null ? 'lancer' : null)), [produit, setProduit] = useState<ProduitVente>(() => venteEnCours(p)?.produit ?? 'gaufres'), [quota, setQuota] = useState<number>(() => venteEnCours(p)?.quota ?? 20), [eux] = useState(() => (mode === 'las' ? vendeursLas(p).map((x) => x.id) : (p.squads[p.clubId] ?? []).slice(0, 3))), [rep, setRep] = useState<(ReponseVendeur | null)[]>([null, null, null]), [qui, setQui] = useState<number | null>(null), [dit, setDit] = useState(''), [fin, setFin] = useState('');
  useEffect(() => { if (!mode) onFin(); }, []); if (!mode) return null;
  const noms = eux.map((id) => p.players[id]!), etat: EtatCartons = { graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, joueurs: eux.map((id) => autrui(p, id, '', 'player').traits), moi: moiDe(p) }, reste = eux.length - rep.filter(Boolean).length;
  const vendus = (i: number) => venteEnCours(p)?.vendeurs.find((x) => x.id === eux[i])?.vendu ?? 0, pile = Math.round(quota / 5), dire = (x: ReponseVendeur) => { const r = repondreVendeur(p, eux[qui!]!, x); if (!r.ok) { setDit(r.texte); return; } setRep(rep.map((q, i) => (i === qui ? x : q))); setDit(r.texte); onChange(); };
  const corps = mode === 'lancer' ? (
    <Cadre titre="La vente des joueurs" sous={insecable(`${euros(PRODUITS_VENTE[produit].gain)} par vente`)!} sortie="Plus tard" fin={fin} bouton="Ouvrir les portes du camion" onFin={onFin}>
      <h3>{insecable('Que vendent-ils, et combien chacun ?')}</h3>
      <div className="entree-choix trois">{(Object.keys(PRODUITS_VENTE) as ProduitVente[]).map((k) => <button key={k} className={produit === k ? 'on' : ''} aria-pressed={produit === k} onClick={() => setProduit(k)}><strong>{PRODUITS_VENTE[k].nom}</strong><small>{insecable(PRODUITS_VENTE[k].note)}</small></button>)}</div>
      <div className="entree-choix trois">{QUOTAS_VENTE.map((n) => <button key={n} className={quota === n ? 'on' : ''} aria-pressed={quota === n} onClick={() => setQuota(n)}><strong>{n}</strong><small>{n === 10 ? 'La famille suffit' : n === 20 ? 'Il faudra sonner' : 'Ils vont râler'}</small></button>)}</div>
      <button className="v2-primary" onClick={() => { const r = lancerVente(p, produit, quota); if (r.ok) { setFin(r.texte); onChange(); } }}>{insecable(`Vendre pendant ${JOURS_VENTE / 7} semaines`)}</button>
    </Cadre>
  ) : (
    <Cadre titre="Ils en ont assez" sous={insecable(reste ? `Encore ${reste}` : 'C’est réglé')!} sortie={reste === eux.length ? 'Plus tard' : undefined} fin="" bouton="" onFin={onFin}>
      {qui !== null && rep[qui] ? <><h3 role="status">{insecable(dit)}</h3><button className="v2-primary" onClick={() => { if (!reste) onFin(); else { setQui(null); setDit(''); } }}>{reste ? 'Le suivant' : 'Fermer le coffre'}</button></>
        : qui !== null ? <><h3 role="status">{insecable(dit || motVendeur(p, eux[qui]!))}</h3><p className="mots-note">{insecable(`${noms[qui]!.firstName} : ${vendus(qui)} sur ${quota}`)}</p><div className="entree-choix trois">{(Object.keys(REPONSES) as ReponseVendeur[]).map((k) => <button key={k} disabled={k === 'reprendre' && !coffreLibre(p)} onClick={() => dire(k)}><strong>{REPONSES[k][0]}</strong><small>{k === 'reprendre' && !coffreLibre(p) ? 'Le coffre est plein' : REPONSES[k][1]}</small></button>)}</div></>
          : <><h3>{insecable('Ils vous attendent derrière le vestiaire, avec leurs cartons. Votre coffre est ouvert.')}</h3><div className="live-places corps">{noms.map((j, i) => <button key={j.id} disabled={!!rep[i]} onClick={() => setQui(i)}>{j.firstName}</button>)}</div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La vente des joueurs">
      <Scene<MondeCartons> famille="cartons" cle={JSON.stringify(etat)} creer={(u) => u.creerCartons(etat)} regler={(m) => m.regler({ produit, piles: eux.map((_, i) => (mode === 'las' ? Math.max(1, Math.round((quota - (rep[i] ? 0 : vendus(i))) / 5)) : pile)), reponses: rep, qui })} vif vue={(m) => m.vues[qui === null ? 'tous' : `j${qui}`]!} cleVue={qui === null ? 'tous' : `j${qui}`} label="Trois joueurs et leurs cartons" className="relief-plein" marge={marge(mode === 'lancer' ? 370 : 270)} repli={corps}
        reperes={mode === 'las' && qui === null ? noms.flatMap((j, i) => (rep[i] ? [] : [{ id: j.id, ton: 'or' as const, at: (m: MondeCartons) => m.at[`j${i}`]!, label: `Écouter ${j.firstName} ${j.lastName}`, contenu: <span>{j.firstName}</span>, onClick: () => setQui(i) }])) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- La brocante ---------- */
const CASES = COLS_BROCANTE * RANGS_BROCANTE;
export function BrocanteEcran({ p, onChange, onFin }: Props) {
  const [mode] = useState<'plan' | 'jour' | null>(() => (brocanteDuJour(p) ? 'jour' : brocantePossible(p) ? 'plan' : null)), [places, setPlaces] = useState<number[]>(() => p.agapes?.brocante?.places ?? []), [prix, setPrix] = useState<number>(15), [fin, setFin] = useState(''), [ici, setIci] = useState<number | null>(null), [trouve, setTrouve] = useState<'club' | 'autre' | null>(null), [l] = useState(() => (mode === 'jour' ? trouvaillesBrocante(p) : [])), monde = useRef<MondeEtals | null>(null);
  useEffect(() => { if (!mode) onFin(); }, []); if (!mode) return null;
  const bons = standsAccessibles(places), perdus = places.length - bons.length, max = exposantsBrocante(p, prix), n = Math.min(bons.length, max), b = p.agapes?.brocante, choisis = b ? [b.places[Math.floor(b.places.length * .15)]!, b.places[Math.floor(b.places.length * .5)]!, b.places[Math.floor(b.places.length * .85)]!] : [];
  const etat: EtatEtals = { graine: graineDe(p.clubId), couleurs: couleurs(p), cols: COLS_BROCANTE, rangs: RANGS_BROCANTE, entree: ENTREE_BROCANTE, jour: mode === 'jour', pluie: mode === 'jour' && meteoDu(p, p.date).type === 'pluie', moi: moiDe(p) };
  const poser = (i: number | null) => { if (mode === 'plan' && !fin && i !== null) setPlaces((x) => (x.includes(i) ? x.filter((k) => k !== i) : [...x, i])); }, o = ici === null ? null : l[ici]!, chiner = (i: number | null) => { const r = chinerBrocante(p, i); if (!r.ok) return; setTrouve(i === null ? null : r.club ? 'club' : 'autre'); setFin(r.texte); onChange(); };
  const corps = mode === 'plan' ? (
    <Cadre titre="La brocante" sous={insecable(`Dimanche ${Number(dateBrocante(p).slice(8))} juin`)!} sortie="Plus tard" fin={fin} bouton="Tracer les emplacements à la craie" onFin={onFin}>
      <h3 role="status">{insecable(perdus ? `${perdus} stand${perdus > 1 ? 's' : ''} sans allée : personne n’y arrivera.` : bons.length > max ? `Il viendra ${max} exposants à ce prix. Le reste sera vide.` : 'Touchez le parking pour poser un stand. Laissez passer les gens.')}</h3>
      <div className="entree-choix trois">{PRIX_BROCANTE.map((x) => <button key={x} className={prix === x ? 'on' : ''} aria-pressed={prix === x} onClick={() => setPrix(x)}><strong>{insecable(euros(x))}</strong><small>{insecable(`${exposantsBrocante(p, x)} intéressés`)}</small></button>)}</div>
      <button className="v2-primary" disabled={bons.length < 4} onClick={() => { const r = preparerBrocante(p, places, prix); if (r.ok) { setPlaces(p.agapes!.brocante!.places); setFin(r.texte); onChange(); } }}>{insecable(n >= 4 ? `Louer ${n} stands, ${euros(n * prix)}` : 'Il faut au moins quatre stands')}</button>
    </Cadre>
  ) : (
    <Cadre titre="La brocante" sous={`${b?.n ?? 0} stands`} sortie={undefined} fin={fin} bouton={trouve === 'club' ? 'Le ramener à la buvette' : 'Boire un café debout'} onFin={onFin}>
      {o ? <><h3 role="status">{insecable(`${o.nom}. ${o.dit}`)}</h3><button className="v2-primary" onClick={() => chiner(ici)}>{insecable(`L’acheter, ${euros(o.prix)}`)}</button><button className="v2-ghost clair" onClick={() => setIci(null)}>Continuer à regarder</button></>
        : <><h3>{insecable('Sept heures du matin, et déjà des poussettes. Trois stands vous font de l’œil.')}</h3><div className="live-places corps">{l.map((x, i) => <button key={x.nom} onClick={() => setIci(i)}>{x.nom}</button>)}</div><button className="v2-ghost clair" onClick={() => chiner(null)}>Ne rien acheter</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La brocante">
      <Scene<MondeEtals> famille="etals" cle={JSON.stringify(etat)} creer={(u) => u.creerEtals(etat)} regler={(m) => { monde.current = m; m.regler({ places, bons: mode === 'jour' ? places : bons, ici: ici === null ? null : choisis[ici]!, trouve }); }} vif vue={(m) => { if (ici === null) return m.vues.plan!; const [x, , z] = m.ou(choisis[ici]!); return { ...m.vues.stand!, t: [x, .7, z + .5] }; }} cleVue={ici === null ? 'plan' : `s${ici}`} toucher={(m, x, z) => poser(m.case(x, z))} label="Le parking, vu d’en haut" className="relief-plein" marge={marge(mode === 'plan' ? 300 : 240)} repli={<>{mode === 'plan' && <div className="live-places corps">{Array.from({ length: CASES }, (_, i) => <button key={i} aria-pressed={places.includes(i)} className={places.includes(i) ? 'on' : ''} onClick={() => poser(i)}>{i + 1}</button>)}</div>}{corps}</>}
        reperes={mode === 'jour' && ici === null && !fin ? l.map((x, i) => ({ id: `o${i}`, ton: 'or' as const, at: (m: MondeEtals) => m.ou(choisis[i]!), label: `Regarder : ${x.nom}`, contenu: <span className="r"><Icone n="loupe" /></span>, onClick: () => setIci(i) })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- La marche gourmande ---------- */
const DUREE = 40, TROP = 6;
/** La vague avance de tente en tente ; une deuxième, plus petite, la suit. */
const arrivees = (k: number, s: number, g: number) => 2.7 * Math.exp(-(((s - 4 - k * 6.6) / 4.2) ** 2)) + 2 * Math.exp(-(((s - 15 - ((k * 2 + g) % 5) * 5) / 2.6) ** 2)) + .35;
export function MarcheEcran({ p, onChange, onFin }: Props) {
  const [mode] = useState<'plan' | 'jour' | null>(() => (marcheDuJour(p) ? 'jour' : obstacleMarche(p) === null ? 'plan' : null)), [prix, setPrix] = useState<number>(28), [ph, setPh] = useState<'plan' | 'jour' | 'fini'>('plan'), [ici, setIci] = useState(0), [f, setF] = useState([0, 0, 0, 0, 0]), [s, setS] = useState(DUREE), [fin, setFin] = useState(''), jeu = useRef({ files: [0, 0, 0, 0, 0], ici: 0, bien: 0, total: 0 });
  useEffect(() => { if (!mode) onFin(); }, []);
  const finir = (note: number) => { const r = vivreMarche(p, note); setPh('fini'); setFin(r.ok ? `${r.texte} ${euros(r.gain)} pour le club.` : r.texte); onChange(); };
  useEffect(() => {
    if (ph !== 'jour') return; const t0 = performance.now(), g = graineDe(p.clubId + p.date) % 5; let avant = t0;
    const t = setInterval(() => { const now = performance.now(), dt = Math.min(.5, (now - avant) / 1000), sec = (now - t0) / 1000, j = jeu.current; avant = now; j.files = j.files.map((q, k) => Math.max(0, Math.min(14, q + dt * (arrivees(k, sec, g) - (k === j.ici ? 3.1 : .95))))); for (const q of j.files) { j.total += dt; j.bien += q <= TROP ? dt : q <= 9 ? dt * .35 : 0; } setF([...j.files]); setS(Math.max(0, Math.ceil(DUREE - sec))); if (sec >= DUREE) { clearInterval(t); finir(Math.max(0, (j.bien / j.total - .45) / .5)); } }, 200);
    return () => clearInterval(t);
  }, [ph]);
  if (!mode) return null; const m = p.agapes?.marche, aller = (k: number) => { jeu.current.ici = k; setIci(k); }, etat: EtatRavito = { graine: graineDe(p.clubId), couleurs: couleurs(p), pluie: mode === 'jour' && meteoDu(p, p.date).type === 'pluie', etapes: [...ETAPES_MARCHE], moi: moiDe(p) }, d = dateMarche(p);
  const corps = mode === 'plan' ? (
    <Cadre titre="La marche gourmande" sous={dateCourte(d)} sortie="Plus tard" fin={fin} bouton="Compter les louches" onFin={onFin}>
      <h3>{insecable('Huit kilomètres, cinq arrêts, une seule paire de bottes. Combien, le repas ?')}</h3>
      <div className="entree-choix trois">{PRIX_MARCHE.map((x) => <button key={x} className={prix === x ? 'on' : ''} aria-pressed={prix === x} onClick={() => setPrix(x)}><strong>{insecable(euros(x))}</strong><small>{insecable(`Vers ${attendusMarche(p, x)} marcheurs`)}</small></button>)}</div>
      <p className="mots-note">{insecable('Les bénévoles en sortiront fatigués. Plus on attend aux tentes, plus ils le seront.')}</p>
      <button className="v2-primary" onClick={() => { const r = preparerMarche(p, prix); if (r.ok) { setFin(r.texte); onChange(); } }}>{insecable(`Avancer ${euros(acompteMarche(p))} aux fournisseurs`)}</button>
    </Cadre>
  ) : (
    <Cadre titre="La marche gourmande" sous={ph === 'jour' ? `${s} s` : insecable(`${m?.inscrits ?? p.agapes?.marches?.at(-1)?.marcheurs ?? 0} marcheurs`)!} sortie={ph === 'plan' ? 'Plus tard' : undefined} fin={fin} bouton="Enlever ses bottes" onFin={onFin}>
      {ph === 'plan' ? <><h3>{insecable('Ils sont partis. Courez là où la file s’allonge : vous servez comme trois.')}</h3><button className="v2-primary" onClick={() => { if (animationsReduites()) finir(.75); else setPh('jour'); }}>Nouer son tablier</button></>
        : <><h3 role="timer">{insecable(f.some((q) => q > 9) ? `${ETAPES_MARCHE[f.indexOf(Math.max(...f))]} : on siffle dans la file` : `Vous servez : ${ETAPES_MARCHE[ici]!.toLowerCase()}`)}</h3><div className="live-places corps marche-tentes">{ETAPES_MARCHE.map((nom, k) => <button key={nom} className={`${k === ici ? 'on' : ''}${f[k]! > TROP ? ' trop' : ''}`} onClick={() => aller(k)}>{nom.replace(/^(L’|La |Le )/, '')}<small>{Math.round(f[k]!)}</small></button>)}</div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La marche gourmande">
      <Scene<MondeRavito> famille="ravito" cle={JSON.stringify(etat)} creer={(u) => u.creerRavito(etat)} regler={(w) => w.regler({ files: f, ici, phase: ph })} vif vue={(w) => w.vues.tout!} cleVue="tout" label="Un chemin, cinq tentes" className="relief-plein" marge={marge(mode === 'plan' ? 290 : 190)} repli={corps}
        reperes={ph === 'jour' ? ETAPES_MARCHE.map((nom, k) => ({ id: `s${k}`, ton: f[k]! > TROP ? 'alerte' as const : 'or' as const, on: k === ici, at: (w: MondeRavito) => w.at[`s${k}`]!, label: `Aller servir : ${nom}`, contenu: <span>{k === ici ? 'Vous' : Math.round(f[k]!)}</span>, onClick: () => aller(k) })) : []}>{corps}</Scene>
    </div>
  );
}

/** Les rendez-vous à lancer ou à vivre, dans Public › Le village. */
export function AgapesCarte({ p }: { p: Partie }) {
  if (enPro(p) && !soireeDuJour(p)) return null;
  const s = soireeDuJour(p), v = venteEnCours(p), las = vendeursLas(p).length, nonV = obstacleVente(p), dv = p.agapes?.derniereVente, b = p.agapes?.brocante, db = p.agapes?.brocantes?.at(-1), m = p.agapes?.marche, dm = p.agapes?.marches?.at(-1), nonM = obstacleMarche(p);
  return (
    <Card title="Les rendez-vous du club">
      <ul className="v2-ecoles">
        {s && <li><div><strong>{s.nom}</strong><small>C’est ce soir. La salle se remplit</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'tables' })}>Y aller</button></li>}
        {!enPro(p) && <>
          <li><div><strong>La vente des joueurs</strong><small>{insecable(v ? (las ? `${las} joueur${las > 1 ? 's en ont' : ' en a'} assez` : `${v.vendeurs.reduce((a, x) => a + x.vendu, 0)} vendus, fin le ${dateCourte(v.fin)}`) : nonV ?? (dv ? `La dernière fois : ${euros(dv.gain)}` : 'Des gaufres, des lasagnes ou du vin'))}</small></div><button className="v2-ghost" disabled={v ? !las : !!nonV} onClick={() => allerA({ quoi: 'cartons' })}>{v ? (las ? 'Les écouter' : 'En cours') : 'Lancer'}</button></li>
          <li><div><strong>La brocante</strong><small>{insecable(b ? `${b.n} stands, le ${dateCourte(b.date)}` : db && db.annee === Number(p.date.slice(0, 4)) ? `${euros(db.gain)} cette année` : brocantePossible(p) ? 'Un dimanche de juin, sur le parking' : 'Se prépare à partir d’avril')}</small></div><button className="v2-ghost" disabled={!brocantePossible(p) && !brocanteDuJour(p)} onClick={() => allerA({ quoi: 'brocante' })}>{brocanteDuJour(p) ? 'Y aller' : b ? 'Prête' : 'Préparer'}</button></li>
          <li><div><strong>La marche gourmande</strong><small>{insecable(m ? `${m.inscrits} inscrits, le ${dateCourte(m.date)}` : nonM ?? (dm ? `La dernière fois : ${dm.marcheurs} marcheurs, ${euros(dm.gain)}` : 'Gros travail, gros bénéfice'))}</small></div><button className="v2-ghost" disabled={!!nonM && !marcheDuJour(p)} onClick={() => allerA({ quoi: 'gourmande' })}>{marcheDuJour(p) ? 'Y aller' : m ? 'Prête' : 'Préparer'}</button></li>
          <LignesVeillees p={p} />
          <LignesCommerces p={p} />
        </>}
      </ul>
    </Card>
  );
}
