/** Ce que le club porte et vend : dessiner le maillot extérieur, choisir un maillot d'époque, le vendre au marteau, préparer les colis. */
import { useEffect, useRef, useState } from 'react';
import {
  assurerSupporters, colisAPreparer, commanderExterieur, commanderRetro, commandesPrevues, coutExterieur, coutRetro, coutWeb, departEnchere, enPro, envoyerColis, EPOQUES, epoqueAimee, exterieurLivre, fermerWeb, finirVenteRetro, jugerExterieur, mainsLevees, MOIS_WEB, motifDuKop, MOTIFS_EXTERIEUR, OBJETS_COLIS, obstacleExterieur, obstacleRetro, obstacleWeb, ouvrirWeb, pasEnchere, PORT, reglerWeb, retroPorte, TISSUS, venteRetroOuverte,
  type EpoqueRetro, type MatchJoue, type MotifMaillot, type ObjetColis, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, insecable, Maillot, MOTIFS_MAILLOT } from '../ui.tsx';
import type { DessinMaillot, EtatCouture, MondeCouture } from './couture.ts';
import type { EtatEmballage, MondeEmballage, Pile } from './emballage.ts';
import type { EtatEncan, MondeEncan } from './encan.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { Scene } from './Relief.tsx';

/* ---------- Ce que l'équipe porte un jour de match ---------- */
/** Nos couleurs ce jour-là : d'époque chez nous quand elles sont commandées, extérieures en déplacement quand elles sont livrées. */
export function tenueDuJour(p: Partie, m: Pick<MatchJoue, 'date' | 'homeId' | 'awayId'>): [string, string] | null {
  const [c1, c2] = couleurs(p); if (m.homeId === p.clubId) { const e = retroPorte(p, m.date); return e === 1955 ? [c1, '#efe3c8'] : e === 1974 ? [c2, c1] : e === 1988 ? [c1, '#1c2126'] : null; }
  const x = m.awayId === p.clubId ? exterieurLivre(p, m.date) : null; return x ? [x.base, x.second] : null;
}

/* ---------- Le maillot extérieur ---------- */
export function ExterieurEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleExterieur(p) === null), [c1] = couleurs(p), [d, setD] = useState<DessinMaillot>(() => { const x = p.garderobe?.exterieur; return x ? { motif: x.motif, base: x.base, second: x.second } : { motif: 'uni', base: TISSUS.find((t) => !jugerExterieur(p, 'uni', t.hex, t.hex).refus)!.hex, second: TISSUS.reduce((a, t) => (dist(t.hex, c1) < dist(a.hex, c1) ? t : a)).hex }; }), [part, setPart] = useState<'base' | 'second'>('base'), [fin, setFin] = useState(''), [dit, setDit] = useState(''); useEffect(() => { if (!ok) onFin(); }, []); if (!ok) return null;
  const j = jugerExterieur(p, d.motif, d.base, d.second), teindre = (i: number | null) => { if (i === null || fin) return; setDit(''); setD({ ...d, [part]: TISSUS[i]!.hex }); }, motif = (k: 1 | -1) => { const l = MOTIFS_EXTERIEUR, i = (l.indexOf(d.motif) + k + l.length) % l.length; setDit(''); setD({ ...d, motif: l[i]! }); };
  const coudre = () => { const r = commanderExterieur(p, d.motif, d.base, d.second); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); }, etat: EtatCouture = { couleurs: couleurs(p), tissus: TISSUS.map((t) => t.hex), dessin: { motif: 'uni', base: '#f4f4f0', second: '#1c2126' } }, nomDe = (h: string) => TISSUS.find((t) => t.hex === h)?.nom ?? '';
  const corps = (
    <Cadre titre="Le maillot extérieur" sous={j.refus ? 'Refusé' : `Le kop : ${j.note.toLocaleString('fr-BE')} sur 10`} sortie="Plus tard" fin={fin} bouton="Rouler le mètre ruban" onFin={onFin}>
      <h3 role="status">{insecable(dit || j.refus || `« ${j.avis} »`)}</h3>
      <p className="mots-note">{insecable(`Touchez un rouleau pour teindre ${part === 'base' ? 'le tissu' : 'le motif et le col'}. Le kop réclame ${DU_KOP[motifDuKop(p)]}.`)}</p>
      <div className="entree-choix deux">{(['base', 'second'] as const).map((k) => <button key={k} className={part === k ? 'on' : ''} aria-pressed={part === k} onClick={() => setPart(k)}><strong>{k === 'base' ? 'Le tissu' : 'Le motif'}</strong><small>{nomDe(d[k])}</small></button>)}</div>
      <div className="entree-choix trois fleches"><button aria-label="Motif précédent" onClick={() => motif(-1)}><strong>‹</strong></button><span className="motif-choisi">{MOTIFS_MAILLOT[d.motif]}</span><button aria-label="Motif suivant" onClick={() => motif(1)}><strong>›</strong></button></div>
      <button className="v2-primary" disabled={!!j.refus} onClick={coudre}>{insecable(`Le faire coudre, ${euros(coutExterieur(p))}`)}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Dessiner le maillot extérieur">
      <Scene<MondeCouture> famille="couture" cle={JSON.stringify(etat)} creer={(u) => u.creerCouture(etat)} regler={(m) => m.regler({ dessin: d, pris: d[part], fini: !!fin })} vif viser={(m, r) => teindre(m.viser(r))} vue={(m) => m.vues.atelier!} cleVue="atelier" label="Le maillot sur son buste et dix rouleaux de tissu" className="relief-plein" marge={marge(fin ? 200 : 330)} repli={<>{!fin && <div className="live-places corps">{TISSUS.map((t, i) => <button key={t.hex} aria-pressed={d[part] === t.hex} onClick={() => teindre(i)}>{t.nom}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}
const dist = (a: string, b: string) => { const f = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }, x = f(a), y = f(b); return Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!); };
const DU_KOP: Record<MotifMaillot, string> = { uni: 'un maillot uni', rayures: 'des rayures', cerceaux: 'des cerceaux', moitie: 'un moitié-moitié', echarpe: 'une écharpe en travers', manches: 'des manches de couleur' };

/* ---------- Le maillot d'époque ---------- */
export function RetroEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleRetro(p) === null), [e, setE] = useState<EpoqueRetro>(1974), [fin, setFin] = useState(''), [dit, setDit] = useState(''), [c1, c2] = couleurs(p); useEffect(() => { if (!ok) onFin(); }, []); if (!ok) return null;
  const dessin: DessinMaillot = e === 1974 ? { motif: 'uni', base: c2, second: c1, epoque: e } : { motif: 'uni', base: c1, second: c2, epoque: e }, etat: EtatCouture = { couleurs: [c1, c2], tissus: [], dessin }, [cle] = useState(() => JSON.stringify(etat)), commander = () => { const r = commanderRetro(p, e); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); };
  const corps = (
    <Cadre titre="Le maillot d’époque" sous={EPOQUES[e].nom} sortie="Plus tard" fin={fin} bouton="Reposer l’album" onFin={onFin}>
      <h3 role="status">{insecable(dit || EPOQUES[e].dit)}</h3><p className="mots-note">{insecable(EPOQUES[epoqueAimee(p)].indice)}</p>
      <div className="entree-choix trois">{([1955, 1974, 1988] as const).map((k) => <button key={k} className={e === k ? 'on' : ''} aria-pressed={e === k} onClick={() => { setE(k); setDit(''); }}><strong>{k}</strong></button>)}</div>
      <button className="v2-primary" onClick={commander}>{insecable(`En faire coudre onze, ${euros(coutRetro(p))}`)}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le maillot d’époque">
      <Scene<MondeCouture> famille="couture" cle={cle} creer={(u) => u.creerCouture(etat)} regler={(m) => m.regler({ dessin, pris: '', fini: !!fin })} vif vue={(m) => m.vues.atelier!} cleVue="atelier" label="Un maillot d’époque sur son buste" className="relief-plein" marge={marge(fin ? 190 : 250)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La vente au marteau ---------- */
export function VenteRetroEcran({ p, onChange, onFin }: Props) {
  const [v] = useState(() => venteRetroOuverte(p)), [epoque] = useState(() => p.garderobe?.retro?.epoque ?? 1974), pas = pasEnchere(p), depart = departEnchere(p), [i, setI] = useState(0), [prix, setPrix] = useState(depart), [coup, setCoup] = useState(0), [vendus, setVendus] = useState<number[]>([]), [dit, setDit] = useState(''), [adj, setAdj] = useState(false), [fin, setFin] = useState(''), min = useRef(0); useEffect(() => { if (!v) onFin(); return () => clearTimeout(min.current); }, []); if (!v) return null;
  const l = v.lots[Math.min(i, v.lots.length - 1)]!, mains = adj ? 0 : mainsLevees(l, prix), total = vendus.reduce((a, b) => a + b, 0);
  const adjuger = (x: number, t: string) => { const n = [...vendus, x]; setAdj(true); setCoup((k) => k + 1); setVendus(n); setDit(t); min.current = window.setTimeout(() => { if (i + 1 >= v.lots.length) { const r = finirVenteRetro(p, n); setFin(r.texte); onChange(); return; } setI(i + 1); setPrix(depart); setAdj(false); setDit(''); }, 1900); };
  const monter = (k: number) => { const np = prix + k * pas, n = mainsLevees(l, np); if (!n) { const x = Math.max(depart, prix - pas); adjuger(x, `Plus personne. On reprend plus bas : ${euros(x)}.`); return; } setPrix(np); setDit(n === 1 ? `${euros(np)}. Une seule main, et elle tremble.` : `${euros(np)}. ${n} mains.`); };
  const [etat] = useState<EtatEncan>(() => ({ graine: graineDe(v.date), couleurs: couleurs(p), epoque, numeros: v.lots.map((x) => x.num), gens: ['Marc', 'Monique', 'Luc', 'Josiane', 'Philippe'].map((n, k) => autrui(p, `encan:${n}`, n, 'supporter', { type: k % 2 ? 'pull' : 'veste', haut: ['#5a6b52', '#8a4c4c', '#4c5a78', '#8a7a4a', '#3f4a55'][k]!, bas: '#2c3440', echarpe: k === 0 || k === 3 }, 34 + k * 8)) }));
  const corps = (
    <Cadre titre={`Le ${l.num} de ${l.nom}`} sous={insecable(fin ? euros(total + v.reste) : euros(adj ? vendus.at(-1)! : prix))!} sortie={i === 0 && !adj && prix === depart ? 'Plus tard' : undefined} fin={fin} bouton="Ranger le marteau" onFin={onFin}>
      <h3 role="status">{insecable(dit || `${l.note}. On commence à ${euros(prix)}.`)}</h3>
      <div className="entree-choix deux encheres" data-mains={mains} data-haut={l.offres[0]} data-prix={prix}><button disabled={adj} onClick={() => monter(1)}><strong>{insecable(`+ ${euros(pas)}`)}</strong></button><button disabled={adj} onClick={() => monter(4)}><strong>{insecable(`+ ${euros(pas * 4)}`)}</strong></button></div>
      <button className="v2-primary" disabled={adj} onClick={() => adjuger(prix, `Adjugé, ${euros(prix)} !`)}>Adjugé !</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La vente des maillots d’époque">
      <Scene<MondeEncan> famille="encan" cle={JSON.stringify(etat)} creer={(u) => u.creerEncan(etat)} regler={(m) => m.regler({ lot: fin ? v.lots.length : i, mains, coup, vendus: vendus.length })} vif vue={(m) => m.vues.salle!} cleVue="salle" label="La salle, cinq acheteurs et leurs palettes" className="relief-plein" marge={marge(fin ? 190 : 230)} repli={<>{!fin && <p className="mots-note">{mains} mains levées</p>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- La boutique en ligne ---------- */
export function WebEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleWeb(p) === null), w = p.garderobe?.web, [l] = useState(() => [...colisAPreparer(p)]), [i, setI] = useState(0), [dedans, setDedans] = useState<ObjetColis[]>([]), [papier, setPapier] = useState(false), [phase, setPhase] = useState<'ouvert' | 'ferme' | 'parti'>('ouvert'), [dit, setDit] = useState(''), [fin, setFin] = useState(''), [offert, setOffert] = useState(w?.offert ?? false), [bons, setBons] = useState(0), min = useRef<number[]>([]); useEffect(() => { if (!ok) onFin(); return () => min.current.forEach(clearTimeout); }, []); if (!ok) return null;
  const mode = !w ? 'ouvrir' : l.length ? 'colis' : 'regler', c = l[Math.min(i, l.length - 1)], apres = (f: () => void, ms: number) => { min.current.push(window.setTimeout(f, ms)); };
  const toucher = (o: Pile | 'boite' | null) => { if (mode !== 'colis' || phase !== 'ouvert' || fin || !o) return; setDit(''); if (o === 'papier') { setPapier(!papier); return; } if (o === 'boite') { setDedans(dedans.slice(0, -1)); return; } if (dedans.length < 6) setDedans([...dedans, o]); };
  const fermer = () => { if (!c) return; setPhase('ferme'); apres(() => { const r = envoyerColis(p, c.id, dedans, papier), n = bons + (r.defaut ? 0 : 1); setBons(n); setDit(r.texte); setPhase('parti'); onChange(); apres(() => { if (i + 1 >= l.length) { setFin(n === l.length ? `${n > 1 ? `${n} colis sans une erreur` : 'Un colis sans une erreur'}. Le facteur vous appelle « collègue ».` : `${n} colis juste${n > 1 ? 's' : ''} sur ${l.length}. Les autres reviendront vous voir.`); return; } setI(i + 1); setDedans([]); setPapier(false); setDit(''); setPhase('ouvert'); }, r.defaut ? 2600 : 1300); }, 800); };
  const ouvrir = () => { const r = ouvrirWeb(p, offert); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); }, port = (o: boolean) => { setOffert(o); if (w) { setDit(reglerWeb(p, o).texte); onChange(); } }, n = Math.round(commandesPrevues(p, offert) * 4), s = assurerSupporters(p).boutique, vide = (['echarpe', 'bonnet', 'mug', 'maillot'] as const).filter((a) => s.stock[a] <= 0).length;
  const [etat] = useState<EtatEmballage>(() => ({ couleurs: couleurs(p) })), liste = c ? (Object.keys(OBJETS_COLIS) as ObjetColis[]).flatMap((o) => { const k = c.articles.filter((x) => x === o).length; return k ? [`${k} ${pluriel(OBJETS_COLIS[o].nom, k)}`] : []; }).join(', ') : '';
  const corps = (
    <Cadre titre={mode === 'colis' && !fin ? `Colis ${i + 1} sur ${l.length}` : 'La boutique en ligne'} sous={w ? `${w.note.toLocaleString('fr-BE', { maximumFractionDigits: 1 })} sur 5` : insecable(euros(coutWeb(p)))!} sortie={phase === 'ouvert' ? 'Plus tard' : undefined} fin={fin} bouton={mode === 'colis' ? 'Ranger le ruban' : 'Rafraîchir la page'} onFin={onFin}>
      {mode === 'colis' ? <><h3 role="status">{insecable(dit || liste)}</h3><p className="mots-note">{insecable(`${c!.client}, ${c!.ville} : « ${c!.mot} »`)}</p><div className="entree-choix"><button disabled={phase !== 'ouvert' || (!dedans.length && !papier)} onClick={() => { setDedans([]); setPapier(false); }}><strong>Tout ressortir</strong></button></div><button className="v2-primary" disabled={phase !== 'ouvert' || !dedans.length} onClick={fermer}>Fermer et envoyer</button></>
        : <><h3 role="status">{insecable(dit || (mode === 'ouvrir' ? `Vers ${n} commandes par mois. Les colis se font ici, sur cette table.` : `${w!.envoyes} colis envoyés, ${euros(w!.recette)} de recette. Vers ${n} commandes par mois.`))}</h3>{vide > 0 && <p className="mots-note">{vide === 4 ? 'Il n’y a rien en stock : le site sera beau, et vide.' : `${vide} article${vide > 1 ? 's' : ''} sur quatre en rupture : ces commandes-là partiront ailleurs.`}</p>}<div className="entree-choix deux">{[false, true].map((o) => <button key={String(o)} className={offert === o ? 'on' : ''} aria-pressed={offert === o} onClick={() => port(o)}><strong>{o ? 'Port offert' : 'Port payé'}</strong><small>{insecable(o ? `${euros(PORT)} par colis` : 'par le client')}</small></button>)}</div>{mode === 'ouvrir' ? <button className="v2-primary" onClick={ouvrir}>{insecable(`Ouvrir, puis ${euros(MOIS_WEB)} par mois`)}</button> : <button className="v2-ghost clair" onClick={() => { const r = fermerWeb(p); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); }}>Fermer le site</button>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La boutique en ligne">
      <Scene<MondeEmballage> famille="emballage" cle={JSON.stringify(etat)} creer={(u) => u.creerEmballage(etat)} regler={(m) => m.regler({ colis: i, dedans, papier, phase })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.table!} cleVue="table" label="La table des colis" className="relief-plein" marge={marge(fin ? 190 : 260)} repli={<>{mode === 'colis' && !fin && <div className="live-places corps">{(Object.keys(OBJETS_COLIS) as ObjetColis[]).map((o) => <button key={o} onClick={() => toucher(o)}>{OBJETS_COLIS[o].nom}{dedans.includes(o) ? ` × ${dedans.filter((x) => x === o).length}` : ''}</button>)}<button aria-pressed={papier} onClick={() => toucher('papier')}>Papier bulle</button></div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}
const pluriel = (n: string, k: number) => { const m = n.toLowerCase(); return k < 2 ? m : m.split(' ').map((x, i) => (i && x === 'enfant' ? x : `${x}s`)).join(' '); };

/** « La garde-robe » : sur la page des supporters, à côté de la boutique. */
export function GarderobeCarte({ p }: { p: Partie }) {
  const g = p.garderobe, x = g?.exterieur, nx = obstacleExterieur(p), r = g?.retro, nr = obstacleRetro(p), v = venteRetroOuverte(p), w = g?.web, n = colisAPreparer(p).length;
  return (
    <Card title="La garde-robe">
      <ul className="v2-ecoles">
        <li><div>{x && <span style={{ float: 'left', marginRight: '.6rem' }}><Maillot colors={[x.base, x.second]} motif={x.motif} size={44} /></span>}<strong>Le maillot extérieur</strong><small>{insecable(x ? (p.date < x.livre ? 'Chez la couturière, livré sous quinzaine' : `Porté en déplacement, ${x.note.toLocaleString('fr-BE')} sur 10 selon le kop`) : 'Vous jouez avec celui du catalogue')}</small></div><button className="v2-ghost" disabled={!!nx} onClick={() => allerA({ quoi: 'exterieur' })}>{nx ? 'Cousu' : 'Dessiner'}</button></li>
        <li><div><strong>Le maillot d’époque</strong><small>{insecable(v ? 'Au fil, avec la boue du match' : r?.recette !== undefined && r.annee === p.pyramid.year ? `Porté une fois, vendu ${euros(r.recette)}` : nr ?? 'Un match en 1955, en 1974 ou en 1988')}</small></div><button className="v2-ghost" disabled={!v && !!nr} onClick={() => allerA({ quoi: v ? 'venteretro' : 'retro' })}>{v ? 'Vendre' : 'Choisir'}</button></li>
        {!enPro(p) && <li><div><strong>La boutique en ligne</strong><small>{insecable(w ? (n ? `${n} colis à préparer` : `${w.note.toLocaleString('fr-BE', { maximumFractionDigits: 1 })} sur 5, ${w.envoyes} colis envoyés`) : 'Un supporter à Montréal attend son écharpe')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'web' })}>{w ? (n ? 'Préparer' : 'Régler') : 'Ouvrir'}</button></li>}
      </ul>
    </Card>
  );
}
