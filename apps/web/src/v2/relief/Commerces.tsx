/** Les commerçants et leurs patrons : la rue à pied, la carte de membre, la table du cercle, et les penaltys de juin. */
import { useEffect, useRef, useState } from 'react';
import {
  aborderCommerce, assurerVie, avantagesCarte, carteEnCours, COMMERCES_RUE, convivesTable, COTISATIONS_CERCLE, cotisationCercle, COUT_CARTE, COUT_JOURNEE, COUT_TABLE, demanderCommerce, demandesCommerce, enPro, finirJournee, fonderCercle, HUMEURS_COMMERCE, humeurCommerce, lancerCarte, membresCercle, membresPrevus, noterTable, obstacleCarte, obstacleCercle, obstacleJournee, obstacleTournee, PRIX_CARTE, rueCommercante, tablePossible, tenirTable, tireursJournee, VISITES_TOURNEE,
  type DemandeCommerce, type HumeurCommerce, type Partie, type TypeCommerce,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable } from '../ui.tsx';
import type { EtatCarteMembre, MondeCarteMembre } from './cartemembre.ts';
import type { EtatConvives, MondeConvives } from './convives.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatMarchands, MondeMarchands } from './marchands.ts';
import type { EtatPelouse, MondePelouse } from './pelouse.ts';
import type { Vue } from './kit.ts';
import { Scene } from './Relief.tsx';

const PRENOMS_F = ['Sophie', 'Monique', 'Chantal', 'Josiane', 'Ginette'];

/** Un prénom d'homme derrière un carré long se lit mal à cette distance : coupe courte pour eux. */
const visage: typeof autrui = (p, id, prenom, ...reste) => { const q = autrui(p, id, prenom, ...reste); return !PRENOMS_F.includes(prenom) && /long|chignon/.test(q.traits.coiffure) ? { ...q, traits: { ...q.traits, coiffure: 'plat' } } : q; };

/* ---------- La tournée ---------- */
const DEMANDES: Record<DemandeCommerce, string> = { lot: 'Un lot pour la tombola', avantage: 'Un avantage pour nos membres', panneau: 'Un panneau au terrain' };
/** Fixe : la vue peut être demandée avant que l'intérieur du magasin soit construit. */
const VUE_COMPTOIR: Vue = { t: [-.1, 1.75, -1.1], az: .06, el: .13, p: 4.3, l: 9 };
export function TourneeEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleTournee(p) === null), [rue] = useState(() => rueCommercante(p)), [i, setI] = useState(0), [dans, setDans] = useState<TypeCommerce | null>(null), [humeur, setHumeur] = useState<HumeurCommerce>('calme'), [re, setRe] = useState<'oui' | 'non' | null>(null), [dit, setDit] = useState(''), [fait, setFait] = useState(false), [fin, setFin] = useState(''), [bilan, setBilan] = useState<string[]>([]); useEffect(() => { if (!ok) onFin(); }, []); if (!ok) return null;
  const vus = p.commerces?.tournee?.date === p.date ? p.commerces.tournee.vus : [], c = rue[i]!, k = dans ? rue.find((x) => x.id === dans)! : null, reste = VISITES_TOURNEE - vus.length;
  const entrer = () => { setHumeur(humeurCommerce(p, c.id)); setDans(c.id); setRe(null); setDit(''); setFait(false); };
  const aborder = (m: HumeurCommerce) => { const r = aborderCommerce(p, dans!, m); setRe(r.ok ? 'oui' : 'non'); setDit(r.texte); if (!r.ok) setFait(true); onChange(); };
  const demander = (q: DemandeCommerce) => { const r = demanderCommerce(p, dans!, q); setDit(r.texte); setFait(true); if (r.ok) setBilan([...bilan, q === 'panneau' ? 'une offre de panneau' : q === 'lot' ? 'un lot' : 'un avantage']); onChange(); };
  const sortir = () => { setDans(null); if (reste <= 0) setFin(bilan.length ? `Vous rentrez avec ${bilan.join(', ').replace(/, ([^,]*)$/, ' et $1')}. Et un kilo de trop, on vous a fait goûter.` : 'Vous rentrez les mains vides, mais tout le monde sait que vous êtes passé.'); };
  const etat: EtatMarchands = { graine: graineDe(p.clubId), couleurs: couleurs(p), rue: rue.map((x) => ({ id: x.id, nom: x.nom, ami: !!x.avantage })), moi: moiDe(p), dedans: k ? { id: k.id, nom: k.nom, humeur, patron: visage(p, `commerce:${k.id}`, k.patron, 'supporter', { type: 'pull', haut: k.id === 'garage' ? '#4b6a8a' : '#7a8a94', bas: '#2c3440' }, 48) } : null };
  const offres = k && re === 'oui' && !fait ? demandesCommerce(p, k.id) : [];
  const corps = (
    <Cadre titre={k ? k.nom : 'La rue des commerces'} sous={k ? k.patron : `${reste} visite${reste > 1 ? 's' : ''}`} sortie={k ? undefined : 'Rentrer'} fin={fin} bouton="Rentrer au club" onFin={onFin}>
      {k ? <><h3 role="status">{insecable(dit || HUMEURS_COMMERCE[humeur].dit)}</h3>{re === null ? <div className="entree-choix">{(Object.keys(HUMEURS_COMMERCE) as HumeurCommerce[]).map((m) => <button key={m} onClick={() => aborder(m)}><strong>{HUMEURS_COMMERCE[m].approche}</strong></button>)}</div> : offres.length ? <div className="entree-choix">{offres.map((q) => <button key={q} onClick={() => demander(q)}><strong>{DEMANDES[q]}</strong></button>)}</div> : <button className="v2-primary" onClick={sortir}>{reste > 0 ? 'Ressortir' : 'Finir la tournée'}</button>}</>
        : <><h3 role="status">{insecable(vus.includes(c.id) ? `${c.nom} : déjà vu aujourd’hui.` : c.relation >= 65 ? `${c.nom}. On vous fait signe derrière la vitre.` : c.relation >= 45 ? `${c.nom}. On vous a reconnu.` : `${c.nom}. On vous prend pour un client.`)}</h3><div className="entree-choix deux fleches"><button aria-label="Commerce précédent" onClick={() => setI((i + rue.length - 1) % rue.length)}><strong>‹</strong></button><button aria-label="Commerce suivant" onClick={() => setI((i + 1) % rue.length)}><strong>›</strong></button></div><button className="v2-primary" disabled={vus.includes(c.id)} onClick={entrer}>Pousser la porte</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La tournée des commerçants">
      <Scene<MondeMarchands> famille="marchands" cle={JSON.stringify(etat)} creer={(u) => u.creerMarchands(etat)} regler={(m) => m.regler({ choisi: i, vus: vus.map((x) => rue.findIndex((q) => q.id === x)), reaction: re })} vif vue={(m) => (k ? VUE_COMPTOIR : m.vues.rue ? m.vueDe(i) : { t: [(i - (rue.length - 1) / 2) * 5.2, 2.05, -.8], az: .08, el: .1, p: 6, l: 13 })} cleVue={k ? `dans${k.id}` : `rue${i}`} label={k ? 'Le comptoir' : 'La rue des commerces'} className="relief-plein" marge={marge(fin ? 190 : k ? (re === null || offres.length ? 300 : 190) : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La carte de membre ---------- */
export function CarteMembreEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleCarte(p) === null || !!carteEnCours(p)), a = carteEnCours(p), [teinte, setTeinte] = useState<0 | 1 | 2>(a?.teinte ?? 0), [prix, setPrix] = useState<number>(a?.prix ?? 8), [dos, setDos] = useState(false), [fin, setFin] = useState(''), [dit, setDit] = useState(''); useEffect(() => { if (!ok) onFin(); }, []); if (!ok) return null;
  const l = avantagesCarte(p), n = membresPrevus(p, prix), signer = () => { const r = lancerCarte(p, prix, teinte); if (r.ok) { setDos(false); setFin(r.texte); onChange(); } else setDit(r.texte); };
  const etat: EtatCarteMembre = { couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, saison: `${p.pyramid.year}-${String(p.pyramid.year + 1).slice(2)}`, titulaire: p.president?.nom ?? 'Le président', avantages: l.map((c) => ({ nom: c.nom, texte: COMMERCES_RUE[c.id].avantage })) };
  const corps = (
    <Cadre titre="La carte de membre" sous={insecable(a ? `${a.membres} membre${a.membres > 1 ? 's' : ''}` : euros(prix))!} sortie={a ? 'Ranger' : 'Plus tard'} fin={fin} bouton="La glisser dans votre portefeuille" onFin={onFin}>
      <h3 role="status">{insecable(dit || (a ? `${a.gain >= 0 ? `${euros(a.gain)} de bénéfice` : `Encore ${euros(-a.gain)} avant de couvrir l’imprimeur`}, et ${l.length} commerçants qui voient passer du monde.` : `Vers ${n} membres à ce prix : ${euros(n * prix)}.`))}</h3>
      {!a && <><div className="entree-choix trois">{(['Premières couleurs', 'Secondes couleurs', 'Nuit'] as const).map((t, k) => <button key={t} className={teinte === k ? 'on' : ''} aria-pressed={teinte === k} onClick={() => { setTeinte(k as 0 | 1 | 2); setDos(false); }}><strong>{t}</strong></button>)}</div><div className="entree-choix trois">{PRIX_CARTE.map((x) => <button key={x} className={prix === x ? 'on' : ''} aria-pressed={prix === x} onClick={() => setPrix(x)}><strong>{insecable(euros(x))}</strong></button>)}</div></>}
      <button className="v2-ghost clair" onClick={() => setDos(!dos)}>{dos ? 'Revoir le devant' : 'La retourner'}</button>
      {!a && <button className="v2-primary" onClick={signer}>{insecable(`L’imprimer, ${euros(COUT_CARTE)}`)}</button>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La carte de membre">
      <Scene<MondeCarteMembre> famille="cartemembre" cle={JSON.stringify(etat)} creer={(u) => u.creerCarteMembre(etat)} regler={(m) => m.regler({ teinte, dos, fini: !!fin })} vif toucher={() => setDos((d) => !d)} vue={(m) => m.vues.carte!} cleVue="carte" label="La carte de membre du club" className="relief-plein" marge={marge(fin ? 190 : a ? 170 : 340)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le cercle ---------- */
export function CercleEcran({ p, onChange, onFin }: Props) {
  const [mode] = useState(() => (obstacleCercle(p) === null ? 'fonder' : tablePossible(p) ? 'table' : null)), [l] = useState(() => convivesTable(p)), [places, setPlaces] = useState([0, 1, 2, 3, 4, 5]), [pris, setPris] = useState<number | null>(null), [vu, setVu] = useState(0), [fin, setFin] = useState(''), [dit, setDit] = useState(''), [prix, setPrix] = useState<number>(180); useEffect(() => { if (!mode) onFin(); }, []); if (!mode) return null;
  const note = noterTable(l, places), c = l[vu]!, toucher = (g: number | null) => { if (g === null || fin || mode !== 'table') return; setVu(g); setDit(''); if (pris === null) { setPris(g); return; } if (pris !== g) { const a = [...places], x = a.indexOf(pris), y = a.indexOf(g); [a[x], a[y]] = [a[y]!, a[x]!]; setPlaces(a); } setPris(null); };
  const fonder = () => { const r = fonderCercle(p, prix); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); }, servir = () => { const r = tenirTable(p, places); if (r.ok) { setPris(null); setFin(r.texte); onChange(); } else setDit(r.texte); };
  const gens = l.map((x, i) => { const f = /ière$|euse$/.test(x.metier); return { ...visage(p, `convive:${x.nom}`, f ? PRENOMS_F[i % 5]! : '', 'staff', { type: i % 3 ? 'costume' : 'pull', haut: ['#3d4a5c', '#7a4c5e', '#4b6a7d', '#5e7a5a', '#8a7a4a', '#5b5f66'][i]!, bas: '#2c3440' }, 50), nom: x.metier }; });
  const etat: EtatConvives = { graine: graineDe(p.clubId), couleurs: couleurs(p), gens }, corps = (
    <Cadre titre="Le cercle des entrepreneurs" sous={mode === 'fonder' ? insecable(`${euros(cotisationCercle(p, prix))} par an`)! : `${note.affaires.length} affaire${note.affaires.length > 1 ? 's' : ''} en vue`} sortie="Plus tard" fin={fin} bouton={mode === 'fonder' ? 'Commander le vin' : 'Payer l’addition'} onFin={onFin}>
      {mode === 'fonder' ? <><h3 role="status">{insecable(dit || 'Vos sponsors ne se connaissent pas. Une table par mois, et ils feront des affaires grâce au club.')}</h3><div className="entree-choix trois">{COTISATIONS_CERCLE.map((k) => <button key={k} className={prix === k ? 'on' : ''} aria-pressed={prix === k} onClick={() => setPrix(k)}><strong>{insecable(euros(cotisationCercle(p, k)))}</strong><small>{insecable(`${membresCercle(p, k)} membre${membresCercle(p, k) > 1 ? 's' : ''}`)}</small></button>)}</div><button className="v2-primary" onClick={fonder}>Fonder le cercle</button></>
        : <><h3 role="status">{insecable(dit || `${c.metier} : « ${c.cherche !== undefined ? `Je voudrais parler à ${article(l[c.cherche]!.metier)}.` : ''}${c.cherche !== undefined && c.fuit !== undefined ? ' ' : ''}${c.fuit !== undefined ? `Pas à côté ${duDe(l[c.fuit]!.metier)}, par pitié.` : ''}${c.cherche === undefined && c.fuit === undefined ? 'Moi, tant qu’il y a du dessert…' : ''} »`)}</h3><p className="mots-note">{pris !== null ? 'Touchez une autre personne pour échanger leurs places.' : 'Touchez quelqu’un pour l’écouter et le déplacer.'}</p><button className="v2-primary" disabled={assurerVie(p).caisse < COUT_TABLE} onClick={servir}>{insecable(`Servir le repas, ${euros(COUT_TABLE)}`)}</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La table du cercle des entrepreneurs">
      <Scene<MondeConvives> famille="convives" cle={JSON.stringify(etat)} creer={(u) => u.creerConvives(etat)} regler={(m) => m.regler({ places, pris, fini: !!fin, affaires: note.affaires, froids: note.froids })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.table!} cleVue="table" label="La table et ses six convives" className="relief-plein" marge={marge(fin ? 190 : 240)} repli={<>{mode === 'table' && !fin && <div className="live-places corps">{places.map((g, i) => <button key={g} aria-pressed={pris === g} onClick={() => toucher(g)}>{`Place ${i + 1} : ${l[g]!.metier}`}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}
const article = (m: string) => (/^[AEIÉO]/.test(m) ? `l’${m.toLowerCase()}` : /ière$|euse$/.test(m) ? `la ${m.toLowerCase()}` : `le ${m.toLowerCase()}`), duDe = (m: string) => { const a = article(m); return a.startsWith('le ') ? `du ${a.slice(3)}` : `de ${a}`; };

/* ---------- La journée des sponsors ---------- */
const VOL = 1.25;
export function JourneeEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleJournee(p) === null), [l] = useState(() => (ok ? tireursJournee(p) : [])), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [qui, setQui] = useState(0), [tir, setTir] = useState<{ cote: -1 | 1; duree: number } | null>(null), [plonge, setPlonge] = useState<-1 | 0 | 1>(0), [issue, setIssue] = useState<'but' | 'arret' | null>(null), [joie, setJoie] = useState<boolean | null>(null), [ravis, setRavis] = useState<string[]>([]), [dit, setDit] = useState(''), [fin, setFin] = useState(''), q = useRef({ qui: 0, t0: 0, cote: 0 as -1 | 0 | 1, tot: false, ravis: [] as string[] }), min = useRef<number[]>([]);
  useEffect(() => { if (!ok) onFin(); return () => min.current.forEach(clearTimeout); }, []); if (!ok) return null; const apres = (f: () => void, ms: number) => { min.current.push(window.setTimeout(f, ms)); }, t = l[qui];
  const finir = (r: string[]) => { const x = finirJournee(p, r); setPh('fini'); setFin(x.texte); onChange(); };
  const tirer = () => { const c = q.current; c.t0 = performance.now(); c.cote = 0; c.tot = false; setPlonge(0); setIssue(null); setJoie(null); setDit(''); setTir({ cote: l[c.qui]!.cote, duree: VOL }); apres(juger, VOL * 1000); };
  const juger = () => { const c = q.current, x = l[c.qui]!, arret = c.cote === x.cote, bien = x.vrai ? arret : !arret && c.cote !== 0 && !c.tot; setIssue(arret ? 'arret' : 'but'); setJoie(bien); if (bien) { c.ravis = [...c.ravis, x.id]; setRavis(c.ravis); } setDit(x.vrai ? (bien ? 'Arrêté. « Ça, c’est un gardien ! » Il est aux anges.' : '« Vous m’avez laissé marquer, avouez. »') : arret ? 'Arrêté. Son petit-fils filmait.' : c.cote === 0 ? '« Vous dormiez, président ? »' : c.tot ? 'Vous étiez par terre avant son tir. Il a vu.' : 'But ! Il court vers le corner, la cravate au vent.'); apres(() => { if (c.qui + 1 >= l.length) { finir(c.ravis); return; } c.qui++; setQui(c.qui); setTir(null); setPlonge(0); setIssue(null); setJoie(null); setDit(''); }, 2100); };
  const plonger = (c: -1 | 1) => { const x = q.current; if (!tir || x.cote || issue) return; x.cote = c; x.tot = (performance.now() - x.t0) / 1000 < .3; setPlonge(c); };
  const etat: EtatPelouse = { graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, tireurs: l.map((x, i) => ({ ...visage(p, `sponsor:${x.id}`, '', 'staff', { type: i % 2 ? 'veste' : 'costume', haut: ['#3d4a5c', '#7a4c5e', '#5e7a5a', '#5b5f66', '#8a7a4a'][i % 5]!, bas: '#2c3440' }, 52) })), moi: moiDe(p) };
  const corps = (
    <Cadre titre="La journée des sponsors" sous={ph === 'avant' ? `${l.length} tireurs` : `${ravis.length} ravi${ravis.length > 1 ? 's' : ''}`} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Rejoindre le barbecue" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable('Ils ont tous rêvé de tirer un penalty ici. Vous êtes le gardien.')}</h3><p className="mots-note">La plupart veulent marquer. Plongez du mauvais côté, mais pas trop tôt : ça se voit.</p><button className="v2-primary" disabled={assurerVie(p).caisse < COUT_JOURNEE} onClick={() => { if (animationsReduites()) finir(l.map((x) => x.id)); else setPh('jeu'); }}>{insecable(`Enfiler les gants, ${euros(COUT_JOURNEE)} de barbecue`)}</button></>
        : tir ? <><h3 role="status">{insecable(dit || 'Il s’élance…')}</h3><div className="entree-choix deux gants-coups" data-cote={tir.cote} data-vrai={t?.vrai ? 1 : 0}><button disabled={plonge !== 0} onClick={() => plonger(-1)}><strong>À gauche</strong></button><button disabled={plonge !== 0} onClick={() => plonger(1)}><strong>À droite</strong></button></div></>
          : <><h3 role="status">{insecable(`${t?.nom} : ${t?.vrai ? '« J’ai joué en provinciale. Pas de cadeau, hein. »' : ['« Mon petit-fils filme. »', '« J’ai mis mes chaussures de chantier. »', '« Je n’ai plus tapé dans un ballon depuis 1991. »'][qui % 3]}`)}</h3><button className="v2-primary" onClick={tirer}>Taper dans vos gants</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La journée des sponsors">
      <Scene<MondePelouse> famille="pelouse" cle={JSON.stringify(etat)} creer={(u) => u.creerPelouse(etat)} regler={(m) => m.regler({ qui, tir, plonge, issue, joie })} vif vue={(m) => m.vues.but!} cleVue="but" label="Le but, et un sponsor qui prend son élan" className="relief-plein" marge={marge(210)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** Quatre lignes sous « Les rendez-vous du club ». */
export function LignesCommerces({ p }: { p: Partie }) {
  const non = obstacleTournee(p), av = p.commerces?.rue?.filter((c) => c.avantage).length ?? 0, lots = p.commerces?.lots ?? 0, k = carteEnCours(p), nk = obstacleCarte(p), c = p.commerces?.cercle, nc = obstacleCercle(p), t = tablePossible(p), nj = obstacleJournee(p);
  return (
    <>
      <li><div><strong>La tournée des commerçants</strong><small>{insecable(non ?? (av || lots ? `${av} avantage${av > 1 ? 's' : ''}, ${lots} lot${lots > 1 ? 's' : ''} pour la tombola` : 'Cinq vitrines, et une bonne raison d’entrer'))}</small></div><button className="v2-ghost" disabled={!!non} onClick={() => allerA({ quoi: 'tournee' })}>Y aller</button></li>
      <li><div><strong>La carte de membre</strong><small>{insecable(k ? `${k.membres} membre${k.membres > 1 ? 's' : ''}, ${euros(k.membres * k.prix)}` : nk ?? 'Les commerçants sont prêts')}</small></div><button className="v2-ghost" disabled={!k && !!nk} onClick={() => allerA({ quoi: 'cartemembre' })}>{k ? 'Voir' : 'Dessiner'}</button></li>
      <li><div><strong>Le cercle des entrepreneurs</strong><small>{insecable(c ? `${c.membres} membre${c.membres > 1 ? 's' : ''}, ${c.affaires} affaire${c.affaires > 1 ? 's' : ''} conclue${c.affaires > 1 ? 's' : ''}` : nc ?? 'Vos sponsors ne se connaissent pas')}</small></div><button className="v2-ghost" disabled={c ? !t : !!nc} onClick={() => allerA({ quoi: 'cercle' })}>{c ? (t ? 'Mettre la table' : 'Le mois prochain') : 'Fonder'}</button></li>
      {!enPro(p) && <li><div><strong>La journée des sponsors</strong><small>{insecable(nj ?? 'Ils voudraient tirer un penalty')}</small></div><button className="v2-ghost" disabled={!!nj} onClick={() => allerA({ quoi: 'journeesponsors' })}>Les inviter</button></li>}
    </>
  );
}
