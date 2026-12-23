/** Les écrans du club tenus dans une pièce en relief : buvette, comité, boutique, partenaires. */
import { useState } from 'react';
import { allerA } from '../nav.ts';
import {
  bureauDe, salleDe,
  choisirOffre, offresSponsors,
  ARTICLES, assurerBuvette, assurerComite, assurerMemoire, assurerSupporters, assurerVie, BRASSEURS, CARACTERES, commander, commanderArticle, coutAchat, demarcherSponsor, emplacementsLibres, enPro, lotArticle,
  EMPLACEMENTS, niveau, nomEmplacement, ouvertPar, panneauxMax, pointage, portraitOf, prendrePosition, PRODUITS, previsionBuvette, prixRef, promessesEnCours, reglerPrix, reglerPrixArticle, reglerPrixProduit, selonClub, voter,
  type Article, type Emplacement, type Partie, type Produit, type Resultat,
} from '@president-fc/engine';
import { EffetsAcquis } from '../Acquis.tsx';
import { dateCourte } from '../ui.tsx';
import { euros, Pas } from '../ClubVie.tsx';
import { Visage } from '../Visage.tsx';
import { graineDe } from './etat.ts';
import { moiDe } from '../moi.ts';
import { PROMIS } from '../Entourage.tsx';
import { Icone, Scene } from './Relief.tsx';
import type { MondeSalle } from './salles.ts';

type Props = { p: Partie; onChange: (t?: string) => void };
const prixFr = (x: number) => x.toFixed(2).replace('.', ',');
const barre = (v: number) => <span className="barre"><i className={v < 35 ? 'b' : v < 60 ? 'm' : ''} style={{ width: `${Math.round(Math.max(0, Math.min(100, v)))}%` }} /></span>;
const bulle = (icone: string, texte: React.ReactNode) => <><span className="r"><Icone n={icone} /></span>{texte}</>;
const marge = (ouvert: boolean, h: number) => (): [number, number] => (ouvert ? (innerWidth < 900 ? [0, h] : [260, 0]) : [0, 0]);
const cran = (v: number, n: number) => Math.round(v * n) / n;
const couleursDe = (p: Partie) => [...p.pyramid.clubs[p.clubId]!.colors] as [string, string];

/* ---------- Buvette ---------- */
const COURT: Record<Produit, string> = { pils: 'Pils', speciale: 'Spéciales', soft: 'Softs', cafe: 'Café', snack: 'Cuisine', cuvee: 'Bière du club' };
/** Ce que le décor de la buvette montre : stock, carte, brasseur, promesses à l'ardoise. */
export function etatBuvette(p: Partie) {
  const b = assurerBuvette(p), v = assurerVie(p), d = b.derniere;
  const produits = (Object.keys(PRODUITS) as Produit[]).filter((x) => (x !== 'snack' || b.friteuse) && (x !== 'cuvee' || b.cuvee)), prix = (x: Produit) => (x === 'pils' ? v.prixBiere : b.prix[x]);
  const stock = Object.fromEntries((Object.keys(PRODUITS) as Produit[]).map((x) => [x, produits.includes(x) ? cran(Math.min(1, b.stock[x] / Math.max(1, b.cible[x])), 6) : null]));
  return {
    graine: graineDe(p.clubId), couleurs: couleursDe(p), niveau: p.stade?.installations.buvette.niveau ?? 0, propre: cran(b.hygiene / 100, 4), stock, clients: Math.max(2, Math.min(12, Math.round((d?.visiteurs ?? 0) / 18))), enseigne: selonClub(p, 'La buvette', 'Le bar du stade'),
    carte: produits.map((x): [string, string] => [x === 'cuvee' ? 'Bière du club' : PRODUITS[x].nom, `${prixFr(prix(x))} €`]), brasseur: b.brasseur ? BRASSEURS[b.brasseur.id].nom : null, photo: p.photos?.at(-1) ?? null, ...(Object.keys(salleDe(p)).length ? { salle: { ...salleDe(p) }, coupes: bureauDe(p).coupes } : {}), promesses: promessesEnCours(p).map((x): [string, string] => [PROMIS[x.type], `${Number(x.terme.slice(8))}/${Number(x.terme.slice(5, 7))}`]),
  };
}
export function BuvetteRelief({ p, onChange }: Props) {
  const b = assurerBuvette(p), v = assurerVie(p), [sel, setSel] = useState<Produit | null>(null);
  const produits = (Object.keys(PRODUITS) as Produit[]).filter((x) => (x !== 'snack' || b.friteuse) && (x !== 'cuvee' || b.cuvee));
  const part = (x: Produit) => Math.min(1, b.stock[x] / Math.max(1, b.cible[x])), prix = (x: Produit) => (x === 'pils' ? v.prixBiere : b.prix[x]);
  const nom = (x: Produit) => (x === 'cuvee' && b.cuvee ? b.cuvee.nom : PRODUITS[x].nom), d = b.derniere, etat = etatBuvette(p);
  const lot = sel ? PRODUITS[sel].lot : 0;
  return (
    <Scene<MondeSalle>
      famille="buvette" cle={JSON.stringify(etat)} creer={(u) => u.creerBuvette(etat)} vue={(m) => (sel && m.vues[sel]) || m.vues.salle!} cleVue={sel ?? 'salle'} label="La buvette" className="relief-cadre relief-salle" repli={null} marge={marge(!!sel, 300)}
      reperes={produits.map((x) => {
        const q = part(x);
        return { id: x, on: sel === x, ...(q < .25 ? { ton: 'alerte' as const } : {}), at: (m: MondeSalle) => (sel && sel !== x ? null : m.at[x] ?? null), label: `${nom(x)} : ${Math.floor(b.stock[x])} ${PRODUITS[x].unite} en stock`, contenu: bulle(q < .25 ? 'alerte' : 'biere', `${COURT[x]} ${q < .02 ? 'vide' : `${Math.round(q * 100)} %`}`), onClick: () => setSel(sel === x ? null : x) };
      })}
    >
      {!sel && <div className="relief-hud">
        <button className="sortir" onClick={() => allerA({ quoi: 'salle' })}>Aménager la salle</button>
        <div><small>Recette</small><strong>{d ? euros(d.recette) : '–'}</strong></div>
        <div><small>Clients</small><strong>{d ? d.visiteurs.toLocaleString('fr-BE') : '–'}</strong></div>
        <div><small>Hygiène</small><strong>{Math.round(b.hygiene)} %</strong>{barre(b.hygiene)}</div>
      </div>}
      {sel && (
        <div className="relief-panneau" role="group" aria-label={nom(sel)}>
          <div className="tete"><div><h3>{nom(sel)}</h3><p>{Math.floor(b.stock[sel]).toLocaleString('fr-BE')} {PRODUITS[sel].unite} en stock · achat {prixFr(coutAchat(p, sel))} €</p></div><button className="x" aria-label="Fermer" onClick={() => setSel(null)}>✕</button></div>
          <Pas label="Prix au comptoir" aide={`Habituel : ${prixFr(prixRef(p, sel))} €`} valeur={prix(sel)} unite="€" pas={0.1} onSet={(n) => { if (sel === 'pils') reglerPrix(p, 'prixBiere', n); else reglerPrixProduit(p, sel, n); onChange(); }} />
          <p className="v2-small">Prévu cette semaine : <strong>{Math.ceil(previsionBuvette(p).besoin[sel] ?? 0)}</strong> {PRODUITS[sel].unite}</p>
          <div className="boutons"><button className="go" onClick={() => onChange(commander(p, sel, lot * 2).texte)}>Livrer {lot * 2} {PRODUITS[sel].unite} · {euros(Math.round(coutAchat(p, sel) * lot * 2))}</button></div>
        </div>
      )}
    </Scene>
  );
}

/* ---------- Boutique ---------- */
const MOT: Record<Article, string> = { echarpe: 'Écharpes', bonnet: 'Bonnets', maillot: 'Maillots', mug: 'Mugs' };
export function BoutiqueRelief({ p, onChange }: Props) {
  const s = assurerSupporters(p), b = s.boutique, [sel, setSel] = useState<Article | null>(null), articles = Object.keys(ARTICLES) as Article[];
  const part = (a: Article) => Math.min(1, b.stock[a] / (lotArticle(p, a) * 2));
  const etat = { graine: graineDe(p.clubId) + 3, couleurs: couleursDe(p), pro: niveau(p) <= 3, stock: Object.fromEntries(articles.map((a) => [a, cran(part(a), 6)])) as Record<Article, number>, prix: {}, clients: Math.max(1, 9 - niveau(p)) };
  return (
    <Scene<MondeSalle>
      famille="boutique" cle={JSON.stringify(etat)} creer={(u) => u.creerBoutique(etat)} vue={(m) => (sel && m.vues[sel]) || m.vues.salle!} cleVue={sel ?? 'salle'} label="La boutique du club" className="relief-cadre relief-salle" repli={null} marge={marge(!!sel, 230)}
      reperes={articles.map((a) => ({ id: a, on: sel === a, ...(b.stock[a] <= 0 ? { ton: 'alerte' as const } : {}), at: (m: MondeSalle) => (sel && sel !== a ? null : m.at[a] ?? null), label: `${ARTICLES[a].nom} : ${b.stock[a]} en stock`, contenu: bulle(b.stock[a] <= 0 ? 'alerte' : 'maillot', `${MOT[a]} ${b.stock[a] <= 0 ? (a === 'echarpe' ? 'épuisées' : 'épuisés') : b.stock[a].toLocaleString('fr-BE')}`), onClick: () => setSel(sel === a ? null : a) }))}
    >
      {!sel && <div className="relief-hud"><div><small>Boutique, cette saison</small><strong>{euros(b.ventesSaison)}</strong></div><div><small>Humeur des supporters</small><strong>{Math.round(s.humeur)} %</strong>{barre(s.humeur)}</div></div>}
      {sel && (
        <div className="relief-panneau" role="group" aria-label={ARTICLES[sel].nom}>
          <div className="tete"><div><h3>{ARTICLES[sel].nom}</h3><p>{b.stock[sel].toLocaleString('fr-BE')} en stock · achat {euros(ARTICLES[sel].cout)} pièce</p></div><button className="x" aria-label="Fermer" onClick={() => setSel(null)}>✕</button></div>
          <Pas label="Prix de vente" aide="" valeur={b.prix[sel]} unite="€" pas={1} onSet={(x) => { reglerPrixArticle(p, sel, x); onChange(); }} />
          <div className="boutons"><button className="go" onClick={() => onChange(commanderArticle(p, sel).texte)}>Commander {lotArticle(p, sel).toLocaleString('fr-BE')}</button></div>
        </div>
      )}
    </Scene>
  );
}

/* ---------- Partenaires ---------- */
export function PartenairesRelief({ p, onChange }: Props) {
  const v = assurerVie(p), libres = emplacementsLibres(p), [sel, setSel] = useState<Emplacement | null>(null), l = niveau(p);
  const de = (e: Emplacement) => v.sponsors.filter((s) => (s.emplacement ?? 'panneau') === e), tous = (Object.keys(EMPLACEMENTS) as Emplacement[]).filter((e) => l <= EMPLACEMENTS[e].niveauMax && (libres.includes(e) || de(e).length > 0));
  const etat = { couleurs: couleursDe(p), noms: Object.fromEntries(tous.filter((e) => e !== 'panneau').map((e) => [e, de(e)[0]?.nom ?? null])), ouverts: tous as string[], panneaux: de('panneau').map((s) => s.nom).slice(0, 8), places: panneauxMax(p) };
  const contrats = sel ? de(sel) : [], somme = contrats.reduce((a, s) => a + s.montant, 0), offres = offresSponsors(p), offreDe = (e: Emplacement) => offres.find((x) => (x.emplacement ?? 'panneau') === e), o = sel ? offreDe(sel) : undefined;
  const agir = (r: Resultat) => onChange(r.texte);
  return (
    <Scene<MondeSalle>
      famille="partenaires" cle={JSON.stringify(etat)} creer={(u) => u.creerPartenaires(etat)} vue={(m) => (sel && m.vues[sel]) || m.vues.salle!} cleVue={sel ?? 'salle'} label="Les emplacements des partenaires" className="relief-cadre relief-salle" repli={null} marge={marge(!!sel, 170)}
      reperes={tous.map((e) => {
        const n = de(e).length, libre = libres.includes(e), offre = offreDe(e);
        return { id: e, on: sel === e, ...(offre ? { ton: 'alerte' as const } : libre && !n ? { ton: 'or' as const } : {}), at: (m: MondeSalle) => (sel && sel !== e ? null : m.at[e] ?? null), label: `${nomEmplacement(p, e)} : ${n ? `${n} contrat${n > 1 ? 's' : ''}` : 'à vendre'}`, contenu: bulle(offre ? 'lettre' : 'billet', offre ? 'Offre' : e === 'panneau' ? `${n}/${panneauxMax(p)}` : n ? euros(de(e)[0]!.montant) : 'À vendre'), onClick: () => setSel(sel === e ? null : e) };
      })}
    >
      {!sel && <div className="relief-hud"><div><small>Partenaires, par saison</small><strong>{euros(v.sponsors.filter((s) => !s.debut).reduce((a, s) => a + s.montant, 0))}</strong></div><div><small>Contrats</small><strong>{v.sponsors.length}</strong></div></div>}
      {sel && (
        <div className="relief-panneau" role="group" aria-label={nomEmplacement(p, sel)}>
          <div className="tete"><div><h3>{nomEmplacement(p, sel)}</h3><p>{contrats.length === 0 ? 'Personne pour l’instant.' : contrats.length === 1 ? `${contrats[0]!.nom} · ${euros(contrats[0]!.montant)} par saison${contrats[0]!.jusqua ? `, jusqu’en ${contrats[0]!.jusqua! + 1}` : ''}` : `${contrats.length} contrats, ${euros(somme)} par saison`}</p></div><button className="x" aria-label="Fermer" onClick={() => setSel(null)}>✕</button></div>
          {(libres.includes(sel) || o) && <div className="boutons">
            {o && <button className="go" onClick={() => { choisirOffre(p, o.nom); onChange(); setSel(null); setTimeout(() => document.querySelector('.v2-offre')?.scrollIntoView({ block: 'center' }), 60); }}>Offre de {o.nom} : {euros(o.montant)}</button>}
            {libres.includes(sel) && <button className={o ? '' : 'go'} onClick={() => agir(demarcherSponsor(p, sel))}>{enPro(p) ? 'Rencontrer des entreprises' : 'Démarcher les commerçants'}</button>}
          </div>}
        </div>
      )}
    </Scene>
  );
}

/* ---------- Comité ---------- */
const VOIX = { pour: '#7fd67a', hesite: '#ffc72c', contre: '#ff6a55' };
const penche = (x: number) => (x >= .6 ? 'pour' : x <= .4 ? 'contre' : 'hesite') as keyof typeof VOIX;
export function ComiteRelief({ p, onChange }: Props) {
  const c = assurerComite(p), v = assurerVie(p), r = c.reunion, [sel, setSel] = useState<string | null>(null), [vu, setVu] = useState(0);
  const membres = c.administrateurs.slice(0, 8), i = r ? Math.min(vu, r.points.length - 1) : 0, pt = r?.points[i], avis = pt ? pointage(p, i) : [];
  const etat = {
    moi: moiDe(p), graine: graineDe(p.clubId) + 7, couleurs: couleursDe(p), rang: niveau(p) <= 2 ? 2 : niveau(p) <= 5 ? 1 : 0, trophees: Math.min(8, assurerMemoire(p).trophees.length),
    membres: membres.map((m, k) => { const t = portraitOf(`${p.seed}:${m.id}`, { kind: 'owner' }); return { peau: t.skin, cheveux: t.hairColor, veste: ['#39424f', '#5a4a3b', '#2f4a3d', '#4a3b52', '#6b5a45', '#30363b', '#7a4038', '#3f5566'][k % 8]!, humeur: m.satisfaction < 40 ? 20 : m.satisfaction > 65 ? 80 : 50 }; }),
  };
  const m0 = membres.find((m) => m.id === sel), a0 = avis.find((a) => a.id === sel), compte = { pour: 0, hesite: 0, contre: 0 };
  for (const a of avis) compte[penche(a.proba)]++;
  const court = (n: string) => { const [a, ...z] = n.split(' '); return membres.filter((m) => m.nom.startsWith(`${a} `)).length > 1 && z[0] ? `${a} ${z[0][0]}.` : a; };
  return (
    <Scene<MondeSalle>
      famille="conseil" cle={JSON.stringify(etat)} creer={(u) => u.creerConseil(etat)} regler={(m) => m.voix?.(membres.map((x) => { const a = avis.find((y) => y.id === x.id); return a ? VOIX[penche(a.proba)] : null; }))}
      vue={(m) => m.vues.salle!} cleVue="salle" label="La salle du comité" className="relief-cadre relief-salle" repli={null} marge={marge(!!r || !!m0, r ? 125 : 90)}
      reperes={membres.map((x, k) => {
        const a = avis.find((y) => y.id === x.id), coul = a ? VOIX[penche(a.proba)] : x.satisfaction >= 60 ? VOIX.pour : x.satisfaction >= 40 ? VOIX.hesite : VOIX.contre;
        return { id: x.id, ton: 'nom' as const, on: sel === x.id, at: (m: MondeSalle) => m.at[k] ?? null, label: `${x.nom}, ${a ? `penche ${penche(a.proba) === 'hesite' ? 'pour aucun camp' : penche(a.proba)}` : `satisfaction ${Math.round(x.satisfaction)}`}`, contenu: <span style={{ '--c': coul } as React.CSSProperties}>{court(x.nom)}</span>, onClick: () => setSel(sel === x.id ? null : x.id) };
      })}
    >
      <div className="relief-hud">
        <div><small>Confiance du comité</small><strong>{Math.round(v.comite.confiance)} %</strong>{barre(v.comite.confiance)}</div>
        {r && <div><small>{r.assemblee ? 'Assemblée générale' : `Réunion du ${dateCourte(r.date)}`}</small><strong>Point {i + 1} sur {r.points.length}</strong></div>}
      </div>
      {m0 ? (
        <div className="relief-panneau" role="group" aria-label={m0.nom}>
          <div className="tete"><Visage p={p} id={m0.id} nom={m0.nom} moral={m0.satisfaction} taille={56} /><div><h3>{m0.nom}</h3><p>{enPro(p) && m0.fonction === 'responsable buvette' ? 'responsable des salons' : m0.fonction} · {CARACTERES[m0.caractere].toLowerCase()}</p></div><button className="x" aria-label="Fermer" onClick={() => setSel(null)}>✕</button></div>
          <p>{a0 ? `Sur ce point : ${{ pour: 'plutôt pour', hesite: 'hésite', contre: 'plutôt contre' }[penche(a0.proba)]} (${a0.raison}).` : `Satisfaction : ${Math.round(m0.satisfaction)} %.`}</p>
        </div>
      ) : pt && r ? (
        <div className="relief-panneau" role="group" aria-label={`Point ${i + 1} : ${pt.titre}`}>
          <div className="tete"><div><h3>{pt.titre}</h3><p>{pt.texte}{pt.cout > 0 ? ` Coût : ${euros(pt.cout)}.` : ''}</p></div></div>
          {ouvertPar(pt.sujet) && <p className="v2-signes"><EffetsAcquis p={p} id={ouvertPar(pt.sujet)!} /></p>}
          <p className="voix"><span style={{ '--c': VOIX.pour } as React.CSSProperties}>{compte.pour} pour</span><span style={{ '--c': VOIX.hesite } as React.CSSProperties}>{compte.hesite} hésite{compte.hesite > 1 ? 'nt' : ''}</span><span style={{ '--c': VOIX.contre } as React.CSSProperties}>{compte.contre} contre</span></p>
          <div className="boutons">
            {pt.sujet === 'defiance' ? <button disabled>Vous votez contre</button> : (['pour', 'contre'] as const).map((x) => <button key={x} aria-pressed={pt.position === x} className={pt.position === x ? 'choisi' : ''} onClick={() => { prendrePosition(p, i, x); onChange(); }}>{x === 'pour' ? 'Pour' : 'Contre'}</button>)}
            {r.points.length > 1 && i < r.points.length - 1 ? <button className="go" onClick={() => setVu(i + 1)}>Point suivant</button> : <button className="go" onClick={() => { setVu(0); onChange(voter(p).join(' ')); }}>Passer au vote</button>}
            {i > 0 && <button onClick={() => setVu(i - 1)}>Point précédent</button>}
          </div>
        </div>
      ) : null}
    </Scene>
  );
}
