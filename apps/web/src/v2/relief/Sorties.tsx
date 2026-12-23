/** L'équipe U23, le salon un soir de match, et deux jours en Europe. */
import { useEffect, useState } from 'react';
import {
  appelerU23, appelsRestants, aPreterU23, ARRETS_SALON, equipeU23, espoirsU23, NUITS_EUROPE, NUITS_MAX, parlerTable, placeU23, playerAbility, preterU23, pretesU23, quitterSalon, remplirAvion, salonOuvert, SIEGES_AVION, soireeEurope, soireeSalon, TABLES, TABLES_SALON, tablesVues, U23_PLACES, visagePresident, voyageEnCours, voyageEurope,
  type NuitEurope, type Partie, type SiegesAvion, type TableSalon,
} from '@president-fc/engine';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, insecable } from '../ui.tsx';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import type { EtatEscale, MondeEscale } from './escale.ts';
import { graineDe } from './etat.ts';
import type { EtatNavette, MondeNavette } from './navette.ts';
import { Scene } from './Relief.tsx';
import type { EtatTablesVip, MondeTablesVip } from './tablesvip.ts';

/* ---------- Les U23 ---------- */
export function NavetteEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => !!equipeU23(p)), [l] = useState(() => (ouvert ? [...new Set([...pretesU23(p), ...aPreterU23(p)])].slice(0, 6) : [])), [bord, setBord] = useState(() => pretesU23(p).filter((x) => l.includes(x)).slice(0, U23_PLACES)), [porte, setPorte] = useState(false), [sel, setSel] = useState<string | null>(null), [montes, setMontes] = useState<string[]>([]), [dit, setDit] = useState(''), [parti, setParti] = useState(''), [fin, setFin] = useState(''); useEffect(() => { if (!ouvert) onFin(); }, []); useEffect(() => { if (!parti) return; const x = setTimeout(() => setFin(parti), 1900); return () => clearTimeout(x); }, [parti]);
  const [gosses] = useState(() => (ouvert ? espoirsU23(p) : [])), [etat] = useState<EtatNavette>(() => { const [c1, c2] = couleurs(p), t = { type: 'training', haut: c1, bas: c2 } as const; return { graine: graineDe(p.clubId), couleurs: [c1, c2], moi: moiDe(p), joueurs: l.map((id) => ({ ...autrui(p, id, p.players[id]!.firstName, 'player', t, 21), id, nom: p.players[id]!.lastName })), espoirs: gosses.map((j) => ({ ...autrui(p, j.id, j.firstName, 'player', { ...t, haut: c2, bas: c1 }, 18), id: j.id, nom: j.firstName })) }; }); if (!ouvert) return null;
  const s = placeU23(p), j = gosses.find((x) => x.id === sel), reste = appelsRestants(p), basculer = (id: string) => { if (parti) return; setBord((b) => (b.includes(id) ? b.filter((x) => x !== id) : b.length < U23_PLACES ? [...b, id] : b)); };
  const partir = () => { const r = preterU23(p, bord); if (r.ok) { setParti(r.texte); onChange(); } }, monter = () => { if (!j) return; const r = appelerU23(p, j.id); setDit(r.texte); if (r.ok) { setMontes((m) => [...m, j.id]); setSel(null); onChange(); } }, talent = (a: number, pot: number) => (pot - a > 2.5 ? 'Il ira loin' : pot - a > 1.7 ? 'Il a de la marge' : 'Il est prêt tôt');
  const corps = (
    <Cadre titre={porte ? 'La porte' : 'Le bus des U23'} sous={s ? `${s.rang}${s.rang === 1 ? 'er' : 'e'} sur ${s.sur} · ${s.points} point${s.points > 1 ? 's' : ''}` : ''} sortie={parti ? undefined : 'Sortir'} fin={fin} bouton="Bon match" onFin={onFin}>
      {parti ? <h3 role="status">Le bus s’en va.</h3> : porte ? <><h3 role="status">{insecable(dit || (j ? `${j.firstName} ${j.lastName}, ${p.pyramid.year - Number(j.birthDate.slice(0, 4))} ans. ${talent(playerAbility(j), j.potential)}. Contrat de trois ans, et les U23 perdent un titulaire.` : reste ? `Trois gamins attendent. Vous pouvez encore en faire monter ${reste} cette saison.` : 'Deux gamins sont montés. Les autres attendront l’an prochain.'))}</h3><div className="entree-choix trois">{gosses.filter((x) => !montes.includes(x.id)).map((x) => <button key={x.id} aria-pressed={sel === x.id} className={sel === x.id ? 'motif-choisi' : ''} disabled={!reste} onClick={() => { setSel(x.id); setDit(''); }}><strong>{x.firstName}</strong><small>{{ CB: 'Défenseur', CM: 'Milieu', ST: 'Buteur', W: 'Ailier', FB: 'Latéral' }[x.position as string] ?? 'Joueur'}</small></button>)}</div>{j && <button className="v2-primary" onClick={monter}>Lui ouvrir la porte</button>}<button className="v2-ghost clair" onClick={() => { setPorte(false); setDit(''); setSel(null); }}>Retour au bus</button></>
        : <><h3 role="status">{insecable(bord.length ? `${bord.length} à bord sur ${U23_PLACES}. Ils joueront chaque week-end avec les U23.` : 'Ceux-là jouent peu. Touchez-les pour les faire monter.')}</h3><div className="entree-choix trois">{l.map((id) => <button key={id} aria-pressed={bord.includes(id)} className={bord.includes(id) ? 'motif-choisi' : ''} disabled={!bord.includes(id) && bord.length >= U23_PLACES} onClick={() => basculer(id)}><strong>{p.players[id]!.lastName}</strong><small>{bord.includes(id) ? 'À bord' : `Forme ${p.players[id]!.form > 0 ? 'bonne' : p.players[id]!.form < 0 ? 'basse' : 'moyenne'}`}</small></button>)}</div><div className="entree-choix deux"><button onClick={() => setPorte(true)}><strong>Voir les gamins</strong></button><button className="motif-choisi" onClick={partir}><strong>Faire partir le bus</strong></button></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le bus des U23">
      <Scene<MondeNavette> famille="navette" cle={JSON.stringify(etat)} creer={(u) => u.creerNavette(etat)} regler={(m) => m.regler({ bord, choisi: porte ? sel : null, montes, parti: !!parti })} vif viser={(m, ray) => { const x = m.viser(ray); if (x?.joueur && !porte) basculer(x.joueur); if (x?.espoir && porte && reste && !montes.includes(x.espoir)) { setSel(x.espoir); setDit(''); } }} vue={(m) => m.vues[porte ? 'porte' : 'bus']!} cleVue={porte ? 'porte' : 'bus'} label="Le minibus des U23 devant le centre" className="relief-plein" marge={marge(fin || parti ? 190 : 330)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le salon ---------- */
export function TablesVipEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => soireeSalon(p)), [chez, setChez] = useState<TableSalon | null>(null), [dit, setDit] = useState(''), [vues, setVues] = useState(() => tablesVues(p)), [fin, setFin] = useState(''); useEffect(() => { if (!ouvert) onFin(); }, []);
  const [etat] = useState<EtatTablesVip>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), moi: moiDe(p), tables: TABLES.map((t) => { const femme = t === 'banque', q = (k: string, nom: string, age: number, h = {}) => autrui(p, `salon:${t}:${k}`, nom, 'partner', h, age); return { ...q('a', femme ? 'Sophie' : 'Jean', t === 'fidele' ? 72 : 52, t === 'fidele' ? { type: 'pull', haut: couleurs(p)[0] } : {}), id: t, nom: TABLES_SALON[t].nom, voisins: [q('b', 'Anne', 45), q('c', 'Marc', 50)] }; }) })); if (!ouvert) return null;
  const f = chez ? TABLES_SALON[chez] : null, reste = ARRETS_SALON - vues.length, aller = (t: string | null) => { if (!t || fin || !reste || vues.includes(t as TableSalon)) return; setDit(''); setChez(t as TableSalon); };
  const repondre = (i: 0 | 1) => { if (!chez) return; const r = parlerTable(p, chez, i); setDit(r.texte); if (r.ok) { setVues([...tablesVues(p)]); onChange(); } }, faite = !!chez && vues.includes(chez), sortir = () => { if (vues.length) { quitterSalon(p); onChange(); } onFin(); };
  const corps = (
    <Cadre titre={f ? f.nom : 'Le salon'} sous={reste ? `Match dans ${reste * 20} min` : 'Les joueurs entrent'} sortie="Sortir" fin={fin} bouton="Regagner la tribune" onFin={sortir}>
      {f ? <><h3 role="status">{insecable(dit || f.question)}</h3>{faite ? <button className="v2-primary" onClick={() => { if (reste) { setChez(null); setDit(''); } else setFin('Les joueurs entrent. Trois tables vous ont vu, deux autres jurent que vous étiez là.'); }}>{reste ? 'Se lever' : 'Finir son verre'}</button> : <><p className="mots-note">{f.qui}.</p><div className="entree-choix deux">{f.reponses.map((r, i) => <button key={r.dit} onClick={() => repondre(i as 0 | 1)}><strong>{r.dit}</strong><small>{r.effet}</small></button>)}</div><button className="v2-ghost clair" onClick={() => { setChez(null); setDit(''); }}>Passer à une autre table</button></>}</>
        : <><h3 role="status">{insecable(`Cinq tables, le temps d’en voir ${reste === 1 ? 'une dernière' : reste}. Où vous asseyez-vous ?`)}</h3><div className="entree-choix trois">{TABLES.map((t) => <button key={t} disabled={vues.includes(t)} onClick={() => aller(t)}><strong>{TABLES_SALON[t].nom}</strong></button>)}</div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le salon, avant le match">
      <Scene<MondeTablesVip> famille="tablesvip" cle={JSON.stringify(etat)} creer={(u) => u.creerTablesVip(etat)} regler={(m) => m.regler({ chez, vues })} vif viser={(m, r) => { if (!chez) aller(m.viser(r)); }} vue={(m) => m.vues[chez ?? 'salle']!} cleVue={chez ?? 'salle'} label="Cinq tables rondes devant la pelouse" className="relief-plein" marge={marge(fin ? 190 : f && !faite ? 330 : 240)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'Europe ---------- */
export function EscaleEcran({ p, onChange, onFin }: Props) {
  const [v] = useState(() => voyageEurope(p)), [q, setQ] = useState<SiegesAvion | null>(() => voyageEnCours(p)?.places ?? null), [monte, setMonte] = useState(() => !!voyageEnCours(p)?.places), [arrive, setArrive] = useState(() => !!voyageEnCours(p)?.places), [ou, setOu] = useState<NuitEurope | null>(null), [faits, setFaits] = useState<NuitEurope[]>(() => [...(voyageEnCours(p)?.nuit ?? [])]), [dit, setDit] = useState(''), [fin, setFin] = useState(''); useEffect(() => { if (!v) onFin(); }, []); useEffect(() => { if (!monte || arrive) return; const x = setTimeout(() => { setArrive(true); setDit(''); }, 4200); return () => clearTimeout(x); }, [monte, arrive]);
  const [etat] = useState<EtatEscale | null>(() => { if (!v) return null; const c = p.pyramid.clubs[v.chez], [c1, c2] = couleurs(p); return { graine: graineDe(v.chez), couleurs: [c1, c2], leurs: [...(c?.colors ?? ['#39434a', '#ffffff'])] as [string, string], ville: c?.short ?? 'Europe', moi: moiDe(p), hote: autrui(p, visagePresident(v.chez), 'Luca', 'partner', {}, 58), joueurs: (p.squads[p.clubId] ?? []).slice(0, 3).map((id) => autrui(p, id, p.players[id]!.firstName, 'player', { type: 'training', haut: c1, bas: c2 }, 24)) }; }); if (!v || !etat) return null;
  const embarquer = () => { if (!q) return; const r = remplirAvion(p, q); if (r.ok) { setDit(r.texte); setMonte(true); onChange(); } }, sortir = (n: NuitEurope) => { if (ou || faits.includes(n)) return; const r = soireeEurope(p, n); if (r.ok) { setOu(n); setDit(r.texte); setFaits((f) => [...f, n]); onChange(); } }, fini = faits.length >= NUITS_MAX, vue = fin ? 'fanion' : arrive ? ou ?? 'ville' : 'avion';
  const corps = (
    <Cadre titre={arrive ? etat.ville : 'Le vol'} sous={arrive ? (fini ? 'Demain, le match' : `Encore ${NUITS_MAX - faits.length} sortie${NUITS_MAX - faits.length > 1 ? 's' : ''} ce soir`) : `Vers ${etat.ville}`} sortie={monte && !arrive ? undefined : 'Sortir'} fin={fin} bouton="Garder le fanion" onFin={onFin}>
      {monte && !arrive ? <h3 role="status">{insecable(dit)}</h3> : !arrive ? <><h3 role="status">Il reste vingt sièges dans l’avion. Pour qui ?</h3><div className="entree-choix trois">{(Object.keys(SIEGES_AVION) as SiegesAvion[]).map((x) => <button key={x} aria-pressed={q === x} className={q === x ? 'motif-choisi' : ''} onClick={() => setQ(x)}><strong>{SIEGES_AVION[x].nom}</strong><small>{SIEGES_AVION[x].effet}</small></button>)}</div><button className="v2-primary" disabled={!q} onClick={embarquer}>Fermer les portes</button></>
        : ou ? <><h3 role="status">{insecable(dit)}</h3><button className="v2-primary" onClick={() => { if (fini) setFin(`Le président de ${etat.ville} vous tend son fanion. Vous tendez le vôtre. Il ira au mur de votre bureau.`); else setOu(null); }}>{fini ? 'Aller au stade' : 'Reprendre la rue'}</button></>
          : <><h3 role="status">La nuit tombe. Où allez-vous ?</h3><div className="entree-choix trois">{(Object.keys(NUITS_EUROPE) as NuitEurope[]).map((n) => <button key={n} disabled={faits.includes(n)} onClick={() => sortir(n)}><strong>{NUITS_EUROPE[n].nom}</strong><small>{NUITS_EUROPE[n].effet}</small></button>)}</div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le déplacement en Europe">
      <Scene<MondeEscale> famille="escale" cle={JSON.stringify(etat)} creer={(u) => u.creerEscale(etat)} regler={(m) => m.regler({ places: q, monte: monte, ou, faits, fanion: !!fin })} vif viser={(m, r) => { const x = m.viser(r); if (!x || fin) return; if (!monte && x in SIEGES_AVION) setQ(x as SiegesAvion); else if (arrive && x in NUITS_EUROPE) sortir(x as NuitEurope); }} vue={(m) => m.vues[vue]!} cleVue={vue} label={arrive ? 'La ville, la veille du match' : 'L’avion du club et les voyageurs'} className="relief-plein" marge={marge(fin || ou || (monte && !arrive) ? 200 : 310)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** Les U23 dans leur série, en tête de la page « Réserve ». */
export function U23Carte({ p }: { p: Partie }) {
  const s = placeU23(p); if (!s) return null; const l = pretesU23(p);
  return (
    <Card title="Les U23">
      <ul className="v2-ecoles"><li><div><strong>{s.serie}</strong><small>{insecable(`${s.rang}${s.rang === 1 ? 'er' : 'e'} sur ${s.sur}, ${s.points} point${s.points > 1 ? 's' : ''}`)}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'u23' })}>Le bus</button></li>
        {l.length > 0 && <li><div><strong>{l.map((id) => p.players[id]!.lastName).join(', ')}</strong><small>{l.length > 1 ? 'Jouent avec eux le week-end' : 'Joue avec eux le week-end'}</small></div></li>}</ul>
    </Card>
  );
}
/** L'avion et les fanions, sous le parcours européen. */
export function EscaleCarte({ p }: { p: Partie }) {
  const v = voyageEurope(p), f = p.sorties?.fanions ?? [], a = p.sorties?.amis ?? []; if (!v && !f.length) return null;
  return (
    <Card title="En déplacement">
      <ul className="v2-ecoles">{v && <li><div><strong>{p.pyramid.clubs[v.chez]?.short ?? 'L’étranger'}</strong><small>L’avion attend sur la piste</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'escale' })}>Embarquer</button></li>}
        {f.slice(-4).map((x) => <li key={x.date + x.chez}><div><strong>{x.nom}</strong><small>{a.includes(x.chez) ? 'Fanion au mur, amical chaque été' : 'Fanion au mur'}</small></div></li>)}</ul>
    </Card>
  );
}
export function SalonCarte({ p }: { p: Partie }) {
  if (!soireeSalon(p) || !salonOuvert(p)) return null;
  return <Card title="Le salon"><ul className="v2-ecoles"><li><div><strong>Cinq tables ce soir</strong><small>Avant le coup d’envoi</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'salonvip' })}>Entrer</button></li></ul></Card>;
}
