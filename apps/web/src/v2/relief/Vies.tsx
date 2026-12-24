/** La vie de ceux qui jouent : le futur papa et son bébé, la table au coucher du soleil, l'entraîneur que l'on veut nous prendre. */
import { useEffect, useRef, useState } from 'react';
import {
  bebeEnVisite, combienJeunent, coucherDuSoleil, coutTable, demanderPlus, jeuneAccompagne, jeunePropose, montantSuivant, nouveauMensuel, offrirBody, papaDuJour, prixBody, refuserTractation, repondrePapa, retenirCoach, TABLES_JEUNE, tenirTableJeune, tractationEnCours, vendreCoach, visagePresident,
  type MatchJoue, type Partie, type TableJeune,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { clameur } from '../son.ts';
import { Card, insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import { ConfidencesLignes, confidencesVisibles } from './Confidences.tsx';
import type { EtatCoucher, MondeCoucher } from './coucher.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatNaissance, MondeNaissance } from './naissance.ts';
import { Scene } from './Relief.tsx';
import type { EtatTractation, MondeTractation } from './tractation.ts';

const jourMois = (d: string) => d.split('-').reverse().slice(0, 2).join('/'), numeroDe = (id: string) => String(1 + (Number(id.replace(/\D/g, '')) || 6) % 11);
const naissance = (p: Partie, id: string, mode: EtatNaissance['mode'], fille = true): EtatNaissance => { const c = p.pyramid.clubs[p.clubId]!.colors; return { graine: graineDe(id + p.date), mode, couleurs: couleurs(p), joueur: autrui(p, id, p.players[id]?.firstName ?? 'Tom', 'player', mode === 'bebe' ? { type: 'training', haut: c[0], bas: '#2b333a' } : { type: 'joueur', haut: c[0], bas: c[1] }), moi: moiDe(p), fille, numero: numeroDe(id) }; };
const RESTE = { issue: null, body: 0 } as const;

/* ---------- Papa un jour de match ---------- */
export function PapaEcran({ p, onChange, onFin }: Props) {
  const [id] = useState(() => papaDuJour(p)), [issue, setIssue] = useState<'part' | 'reste' | null>(null), [fin, setFin] = useState(''); useEffect(() => { if (!id) onFin(); else vibrer('telephone'); }, []); const [etat] = useState(() => (id ? naissance(p, id, 'parking') : null)); if (!id || !etat) return null; const j = p.players[id]!;
  const dire = (x: 'part' | 'joue') => { const r = repondrePapa(p, x); setIssue(x === 'part' ? 'part' : 'reste'); setFin(r.texte); vibrer(x === 'part' ? 'bon' : 'toc'); onChange(); };
  const corps = (
    <Cadre titre={j.lastName} sous="Ce matin, sur le parking" sortie="Plus tard" fin={fin} bouton="Retourner au match" onFin={onFin}>
      <h3>{insecable('« Président… elle dit que c’est peut-être aujourd’hui. Ou demain. Ou maintenant. »')}</h3>
      <div className="entree-choix deux"><button onClick={() => dire('part')}><strong>« File ! »</strong><small>Vous jouez sans lui</small></button><button onClick={() => dire('joue')}><strong>« Joue, je garde ton téléphone »</strong><small>Il peut sonner pendant le match</small></button></div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Un futur papa">
      <Scene<MondeNaissance> famille="naissance" cle={JSON.stringify(etat)} creer={(u) => u.creerNaissance(etat)} regler={(w) => w.regler({ issue, body: 0 })} vif vue={(w) => w.vues.scene!} cleVue="scene" label="Un joueur en tenue, un téléphone, une voiture" className="relief-plein" marge={marge(fin ? 190 : 240)} repli={corps}>{corps}</Scene>
    </div>
  );
}
/** Pendant le match : le téléphone qu'on vous a confié sonne. */
export function TelephoneEcran({ p, minute, remplacant, onFin }: { p: Partie; m: MatchJoue; minute: number; remplacant: string | null; onFin: (prevenu: boolean) => void }) {
  const id = p.vies!.papa!.id, j = p.players[id]!, [issue, setIssue] = useState<'part' | 'reste' | null>(null), [etat] = useState(() => naissance(p, id, 'touche')); useEffect(() => { vibrer('telephone'); const h = setInterval(() => { if (!issue) vibrer('telephone'); }, 2600); return () => clearInterval(h); }, [issue]);
  const corps = (
    <Cadre titre="Ça sonne !" sous={`${minute}e minute`} fin={issue === 'part' ? `${j.lastName} a compris à votre tête. Il saute la barrière en crampons.${remplacant ? ` ${remplacant} entre.` : ''}` : issue ? 'Vous coupez le son. Ça vibre encore contre votre poitrine. Onze fois.' : ''} bouton="Reprendre le match" onFin={() => onFin(issue === 'part')}>
      <h3>{insecable(`C’est la maternité. ${j.lastName} trottine à vingt mètres de vous, le ballon au pied.`)}</h3>
      <div className="entree-choix deux"><button onClick={() => { setIssue('part'); vibrer('bon'); clameur(true); }}><strong>Crier son nom</strong><small>{remplacant ? `${remplacant} entre` : 'Il part tout de suite'}</small></button><button onClick={() => { setIssue('reste'); vibrer('rate'); }}><strong>Attendre la fin</strong><small>On a besoin de lui</small></button></div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le téléphone sonne">
      <Scene<MondeNaissance> famille="naissance" cle={JSON.stringify(etat)} creer={(u) => u.creerNaissance(etat)} regler={(w) => w.regler({ issue, body: 0 })} vif vue={(w) => w.vues.scene!} cleVue="scene" label="Le bord du terrain, et un téléphone qui sonne" className="relief-plein" marge={marge(240)} repli={corps}>{corps}</Scene>
    </div>
  );
}
export function BebeEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => { const v = bebeEnVisite(p); return v ? { ...v } : null; }), [body, setBody] = useState(0), [fin, setFin] = useState(''); useEffect(() => { if (!x) onFin(); }, []); const [etat] = useState(() => (x ? naissance(p, x.id, 'bebe', x.fille) : null)); if (!x || !etat) return null; const j = p.players[x.id]!;
  const deplier = () => { if (fin || body >= 1) return; const n = animationsReduites() ? 1 : Math.min(1, body + .34); vibrer('toc'); if (n < .99) { setBody(n); return; } const r = offrirBody(p); if (r.ok) { setBody(1); vibrer('bon'); } setFin(r.texte); onChange(); };
  const corps = (
    <Cadre titre={x.enfant} sous={`${j.lastName} a dormi deux heures`} sortie="Plus tard" fin={fin} bouton="Refermer la porte tout doucement" onFin={onFin}>
      <h3 role="status">{insecable(body ? 'Encore un pli. C’est vraiment tout petit.' : `${j.lastName} passe avec quelqu’un à vous présenter. Vous avez quelque chose derrière le dos.`)}</h3>
      <button className="v2-primary patron-geste" onClick={deplier}>{body ? 'Déplier encore' : `Déplier le petit maillot · ${euros(prixBody(p))}`}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La visite du bébé">
      <Scene<MondeNaissance> famille="naissance" cle={JSON.stringify(etat)} creer={(u) => u.creerNaissance(etat)} regler={(w) => w.regler({ ...RESTE, body })} vif viser={(w, r) => { if (w.viser(r)) deplier(); }} vue={(w) => w.vues.bebe!} cleVue="bebe" label="Un père, un bébé et un tout petit maillot" className="relief-plein" marge={marge(190)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La table au coucher du soleil ---------- */
const DUREE = 16, NOMS_PLATS = ['les dattes', 'la soupe', 'l’eau', 'le pain', 'les oranges'];
export function JeuneEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => jeunePropose(p)), [t, setT] = useState<TableJeune | null>(null), [poses, setPoses] = useState<number[]>([]), [s, setS] = useState(0), [fin, setFin] = useState(''), P = useRef(poses), heure = coucherDuSoleil(p.date), lu = (n: number) => `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')}`; P.current = poses; useEffect(() => { if (!ouvert) onFin(); }, []);
  const [etat] = useState<EtatCoucher>(() => { const l = (p.squads[p.clubId] ?? []).slice(0, 5), c = p.pyramid.clubs[p.clubId]!.colors; return { graine: graineDe(p.date), couleurs: couleurs(p), gens: l.map((id) => autrui(p, id, p.players[id]!.firstName, 'player', { type: 'training', haut: c[0], bas: '#2b333a' })), moi: moiDe(p) }; });
  const conclure = (x: TableJeune, soin: number) => { const r = tenirTableJeune(p, x, soin); setFin(r.texte); if (r.ok) vibrer('victoire'); onChange(); };
  useEffect(() => { if (!t || t === 'usage' || fin) return; const t0 = performance.now(), h = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 1000 / DUREE); setS(k); if (k >= 1) { clearInterval(h); conclure(t, P.current.length / 5); } }, 100); return () => clearInterval(h); }, [t]); if (!ouvert) return null;
  const choisir = (x: TableJeune) => { if (x === 'usage') { conclure(x, 0); return; } if (animationsReduites()) { setPoses([0, 1, 2, 3, 4]); setS(1); setT(null); conclure(x, 1); return; } setT(x); }, mettre = (i: number | null) => { if (!t || fin || i === null || P.current.includes(i)) return; P.current = [...P.current, i]; setPoses(P.current); vibrer('toc'); };
  const n = combienJeunent(p), reste = Math.round((1 - s) * 12);
  const corps = (
    <Cadre titre="La table du soir" sous={t ? (reste ? `Encore ${reste} minutes` : 'Maintenant') : `Ce soir à ${lu(heure)}`} sortie={t ? undefined : 'Plus tard'} fin={fin} bouton="Allumer les projecteurs" onFin={onFin}>
      {!t ? <><h3>{insecable(`${n} joueurs font le ramadan. Ils courent le ventre vide, et la moitié de l’équipe mange un sandwich en face d’eux.`)}</h3><div className="entree-choix trois">{(Object.keys(TABLES_JEUNE) as TableJeune[]).map((k) => <button key={k} onClick={() => choisir(k)}><strong>{TABLES_JEUNE[k].nom}</strong><small>{TABLES_JEUNE[k].note}{coutTable(p, k) ? ` · ${euros(coutTable(p, k))}` : ''}</small></button>)}</div></>
        : <h3 role="status">{insecable(poses.length === 5 ? 'Tout est prêt. Personne ne touche à rien. Tout le monde regarde le soleil.' : poses.length ? `Vous posez ${NOMS_PLATS[poses.at(-1)!]}. Une place est encore vide.` : 'Touchez les places vides : la table doit être prête avant lui.')}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La table au coucher du soleil">
      <Scene<MondeCoucher> famille="coucher" cle={JSON.stringify(etat)} creer={(u) => u.creerCoucher(etat)} regler={(w) => w.regler({ poses, soleil: fin ? (t ? 1 : s) : t ? s : .12, mange: !!fin && poses.length > 0 })} vif viser={(w, r) => mettre(w.viser(r))} vue={(w) => w.vues.table!} cleVue="table" label="Une longue table au bord du terrain, face au soleil couchant" className="relief-plein" marge={marge(t && !fin ? 130 : 240)} repli={<>{t && !fin && <div className="live-places corps">{NOMS_PLATS.map((x, i) => <button key={x} disabled={poses.includes(i)} onClick={() => mettre(i)}>{x}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'entraîneur convoité ---------- */
export function TractationEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => { const v = tractationEnCours(p); return v ? { ...v } : null; }), [offre, setOffre] = useState(x?.offre ?? 0), [tour, setTour] = useState(0), [issue, setIssue] = useState<'vendu' | 'garde' | 'parti' | 'refus' | null>(null), [fin, setFin] = useState(''), [garder, setGarder] = useState(false); useEffect(() => { if (!x) onFin(); }, []);
  const [etat] = useState<EtatTractation | null>(() => { if (!x) return null; const c = p.pyramid.clubs[x.club]!, mien = p.pyramid.clubs[p.clubId]!.colors; return { couleurs: couleurs(p), siens: [c.colors[0], c.colors[1]], club: c.short, lui: autrui(p, visagePresident(x.club), x.qui.split(' ')[0]!, 'owner'), coach: autrui(p, x.coach, x.membre.nom.split(' ')[0]!, 'staff', { type: 'training', haut: mien[0], bas: '#2b333a' }), moi: moiDe(p) }; }); if (!x || !etat) return null;
  // Il ne dit jamais son plafond, mais il se tortille de plus en plus à mesure qu'on s'en approche.
  const aise = issue ? 1 : Math.max(0, Math.min(1, 1.12 - Math.pow(offre / x.max, 1.6))), prenom = x.qui.split(' ')[0]!, coach = x.membre.nom.split(' ')[0]!, clore = (r: { ok: boolean; texte: string }, i: 'vendu' | 'garde' | 'refus') => { setFin(r.texte); if (r.ok) setIssue(i); vibrer(i === 'refus' ? 'rate' : 'signature'); onChange(); };
  const plus = () => { const r = demanderPlus(p); if (r.parti) { setIssue('parti'); setFin(r.texte); vibrer('rate'); } else { setOffre(montantSuivant(offre)); setTour(tour + 1); vibrer('toc'); } onChange(); };
  const corps = (
    <Cadre titre={etat.club} sous={`Pour ${x.membre.nom}`} sortie={tour ? undefined : 'Plus tard'} fin={fin} bouton={issue === 'vendu' ? 'Finir votre café, seul' : 'Débarrasser la table'} onFin={onFin}>
      {garder ? <><h3>{insecable(`${coach} vous regarde. Il attend de savoir ce que vaut un « on tient à toi ».`)}</h3><div className="entree-choix deux"><button onClick={() => clore(retenirCoach(p), 'garde')}><strong>Mieux payé</strong><small>{euros(nouveauMensuel(p, x.membre))} par mois, deux ans</small></button><button onClick={() => clore(refuserTractation(p), 'refus')}><strong>« Il est sous contrat »</strong><small>Gratuit. Il fera la tête</small></button></div><button className="v2-ghost clair" onClick={() => setGarder(false)}>Revenir au chiffre</button></>
        : <><h3 role="status">{insecable(tour === 0 ? `${x.qui} pousse une feuille vers vous. ${coach} fixe son café.` : aise > .66 ? `${prenom} corrige le chiffre sans cligner des yeux.` : aise > .33 ? `${prenom} corrige. Il desserre son col.` : `${prenom} corrige, très lentement. Il transpire dans son écharpe.`)}</h3><div className="entree-choix deux"><button onClick={() => clore(vendreCoach(p), 'vendu')}><strong>Serrer la main</strong><small>{euros(offre)}, et il part ce soir</small></button><button onClick={plus}><strong>« Un peu plus »</strong><small>S’il ne se lève pas</small></button></div><button className="v2-ghost clair" onClick={() => setGarder(true)}>Le garder</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="On veut votre entraîneur">
      <Scene<MondeTractation> famille="tractation" cle={JSON.stringify(etat)} creer={(u) => u.creerTractation(etat)} regler={(w) => w.regler({ somme: euros(offre), tour, aise, issue })} vif vue={(w) => w.vues.table!} cleVue="table" label="Trois personnes, trois cafés, une feuille" className="relief-plein" marge={marge(fin ? 190 : 290)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La carte du vestiaire ---------- */
export function ViesCarte({ p }: { p: Partie }) {
  const e = p.vies, x = tractationEnCours(p), b = bebeEnVisite(p), j = jeunePropose(p), marque = e?.marque && p.players[e.marque.id]; if (!confidencesVisibles(p) && !e?.enfants?.length && !x && !b && !j && !marque && !jeuneAccompagne(p) && !e?.boude && !(e?.jeune && e.jeune.annees > 1)) return null;
  return (
    <Card title="La vie du groupe">
      <ul className="v2-ecoles">
        {x && <li><div><strong>{x.membre.nom} est convoité</strong><small>{insecable(`${p.pyramid.clubs[x.club]!.short} propose ${euros(x.offre)}`)}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'tractation' })}>Discuter</button></li>}
        {e?.boude && <li><div><strong>L’entraîneur fait la tête</strong><small>{insecable(`Retenu contre son gré, il en fait moins jusqu’au ${jourMois(e.boude.jusqua)}`)}</small></div></li>}
        {marque && <li><div><strong>{marque.lastName}</strong><small>{insecable(e!.marque!.bien ? 'N’oublie pas que vous l’avez laissé partir à la maternité. Son moral tient bon' : `A raté une naissance pour un match. Son moral restera bas jusqu’au ${jourMois(e!.marque!.jusqua)}`)}</small></div></li>}
        {b && <li><div><strong>{b.enfant}</strong><small>Un petit maillot l’attend</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'bebe' })}>Voir</button></li>}
        {!!e?.enfants?.length && <li><div><strong>Les bébés du club</strong><small>{insecable(e.enfants.slice(-4).map((k) => `${k.nom} ${k.nomPere}${k.joue ? ', chez les tout-petits' : ''}`).join(' · '))}</small></div></li>}
        {(j || jeuneAccompagne(p) || (e?.jeune?.annees ?? 0) > 1) && <li><div><strong>La table du ramadan</strong><small>{insecable(j ? 'Des joueurs aimeraient en parler' : [jeuneAccompagne(p) ? `Entraînement après le coucher du soleil jusqu’au ${jourMois(e!.jeune!.fin)} : on récupère mieux` : '', (e?.jeune?.annees ?? 0) > 1 ? `${e!.jeune!.annees} années de suite` : ''].filter(Boolean).join('. '))}</small></div>{j && <button className="v2-ghost" onClick={() => allerA({ quoi: 'jeune' })}>S’asseoir</button>}</li>}
        <ConfidencesLignes p={p} />
      </ul>
    </Card>
  );
}
