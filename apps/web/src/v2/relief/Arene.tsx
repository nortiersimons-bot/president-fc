/** Le nouveau stade : la maquette, le tour de table, les voisins, le chantier, et le dernier soir à l'ancienne adresse. */
import { vibrer } from '../vibration.ts';
import { useEffect, useState } from 'react';
import {
  arenePossible, avanceeArene, choisirArene, coutArene, coutRiverain, demenagerStade, FINANCEURS, GESTES_CHANTIER, LIEUX_ARENE, LISTE_RIVERAINS, OBJETS_ANCIEN, partClub, peutPayer, placesArene, PLANS_ARENE, refusFinanceur, repondreRiverain, RIVERAINS_ARENE, signerArene, traiteArene, visiteArenePossible, visiterArene,
  type Financeur, type GesteChantier, type LieuArene, type ObjetAncien, type Partie, type PlanArene, type Riverain,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatDemenage, MondeDemenage } from './demenage.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatMaquettes, MondeMaquettes } from './maquettes.ts';
import { Scene } from './Relief.tsx';

const grand = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('fr-BE', { maximumFractionDigits: 1 })}\u00a0millions` : euros(n));
export function AreneEcran({ p, onChange, onFin }: Props) {
  const a = p.arene, [ouvert] = useState(() => !!a && a.etape !== 'fini' || arenePossible(p)), [lieu, setLieu] = useState<LieuArene>(a?.lieu ?? 'ville'), [plan, setPlan] = useState<PlanArene>(a?.plan ?? 'anneau'), [ou, setOu] = useState<'lieu' | 'plan'>('lieu'), [refait, setRefait] = useState(false), [l, setL] = useState<Financeur[]>([]), [chez, setChez] = useState<Riverain | null>(null), [dit, setDit] = useState(''), [geste, setGeste] = useState<GesteChantier | null>(null), [, voir] = useState(0); useEffect(() => { if (!ouvert) onFin(); }, []); if (!ouvert) return null;
  if (a?.etape === 'demenage' || a?.etape === 'fini') return <DemenageEcran p={p} onChange={onChange} onFin={onFin} />;
  const etape = refait || !a ? 'maquette' : a.etape, voisins = etape === 'voisins', k = etape === 'travaux' ? Math.max(.1, Math.round(avanceeArene(p) * 10) / 10 - .02) : etape === 'maquette' && ou === 'plan' || etape === 'argent' ? 1 : 0;
  const etat: EtatMaquettes = { graine: graineDe(p.clubId), couleurs: couleurs(p), lieu: etape === 'maquette' ? lieu : a!.lieu, plan: etape === 'maquette' ? plan : a!.plan, monte: k, nom: PLANS_ARENE[etape === 'maquette' ? plan : a!.plan].nom, moi: moiDe(p), voisins: voisins || etape === 'permis' ? LISTE_RIVERAINS.map((x) => ({ ...autrui(p, `riverain:${x}`, x === 'fermier' ? 'Gaston' : 'Colette', 'supporter', x === 'fermier' ? { type: 'pull', haut: '#6b7d4a' } : {}, x === 'ecole' ? 48 : 68), id: x, nom: RIVERAINS_ARENE[x].nom })) : [] };
  const agir = (r: { ok: boolean; texte: string }, suite?: () => void) => { setDit(r.texte); if (r.ok) { suite?.(); voir((n) => n + 1); onChange(); } }, x = partClub(p, l), v = chez ? RIVERAINS_ARENE[chez] : null, repondu = chez ? a?.voix[chez] !== undefined : false, reste = LISTE_RIVERAINS.filter((q) => a?.voix[q] === undefined).length;
  const corps = (
    <Cadre titre={etape === 'maquette' ? 'Un nouveau stade' : PLANS_ARENE[a!.plan].nom} sous={etape === 'maquette' ? (ou === 'plan' ? grand(coutArene(p, lieu, plan)) : 'Où ?') : etape === 'argent' ? `À trouver : ${grand(x)}` : etape === 'travaux' ? `Prêt le ${dateCourte(a!.fin!)}` : etape === 'permis' ? `Permis le ${dateCourte(a!.fin!)}` : `${reste} voisin${reste > 1 ? 's' : ''} à écouter`} sortie="Sortir" fin="" bouton="Sortir" onFin={onFin}>
      {etape === 'maquette' && ou === 'lieu' && <><h3 role="status">{insecable(LIEUX_ARENE[lieu].effet)}</h3><div className="entree-choix trois">{(Object.keys(LIEUX_ARENE) as LieuArene[]).map((q) => <button key={q} aria-pressed={lieu === q} onClick={() => setLieu(q)}><strong>{LIEUX_ARENE[q].nom}</strong></button>)}</div><button className="v2-primary" onClick={() => setOu('plan')}>Voir les maquettes</button></>}
      {etape === 'maquette' && ou === 'plan' && <><h3 role="status">{insecable(PLANS_ARENE[plan].effet)}</h3><div className="entree-choix trois">{(Object.keys(PLANS_ARENE) as PlanArene[]).map((q) => <button key={q} aria-pressed={plan === q} onClick={() => setPlan(q)}><strong>{PLANS_ARENE[q].nom}</strong><small>{insecable(`${placesArene(p, q).toLocaleString('fr-BE')} places`)}</small></button>)}</div><div className="entree-choix deux"><button onClick={() => setOu('lieu')}><strong>Un autre terrain</strong></button><button onClick={() => agir(choisirArene(p, lieu, plan), () => { setRefait(false); setL([]); })}><strong>Celui-là</strong></button></div></>}
      {etape === 'argent' && <><h3 role="status">{insecable(l.length ? FINANCEURS[l.at(-1)!].effet : dit || `${grand(a!.cout)} à réunir. Qui invitez-vous à table ?`)}</h3>{l.includes('banque') && <p className="mots-note">{insecable(`La traite : ${euros(traiteArene(p))} par mois.`)}</p>}<div className="entree-choix deux">{(Object.keys(FINANCEURS) as Financeur[]).map((f) => { const non = refusFinanceur(p, f); return <button key={f} disabled={!!non} aria-pressed={l.includes(f)} onClick={() => setL((q) => (q.includes(f) ? q.filter((y) => y !== f) : [...q, f]))}><strong>{FINANCEURS[f].nom}</strong><small>{non ?? grand(a!.cout * FINANCEURS[f].part)}</small></button>; })}</div><div className="entree-choix deux"><button onClick={() => { setRefait(true); setDit(''); }}><strong>Revoir la maquette</strong></button><button disabled={!peutPayer(p, x)} onClick={() => agir(signerArene(p, l), () => { vibrer('signature'); setL([]); })}><strong>{peutPayer(p, x) ? 'Signer' : 'Il en manque'}</strong><small>{`Le club : ${grand(x)}`}</small></button></div></>}
      {(voisins || etape === 'permis') && (v && chez ? <><h3 role="status">{insecable(repondu ? dit : v.dit)}</h3>{repondu ? <button className="v2-primary" onClick={() => { setChez(null); setDit(''); }}>{reste ? 'Au suivant' : 'Déposer le permis'}</button> : <><div className="entree-choix deux"><button onClick={() => agir(repondreRiverain(p, chez, true))}><strong>{v.oui}</strong><small>{euros(coutRiverain(p, chez))}</small></button><button onClick={() => agir(repondreRiverain(p, chez, false))}><strong>{v.non}</strong><small>Le permis traînera</small></button></div><button className="v2-ghost clair" onClick={() => setChez(null)}>Plus tard</button></>}</> : <><h3 role="status">{insecable(etape === 'permis' ? 'Le dossier est au troisième étage. L’ascenseur est en panne.' : dit || 'Trois voisins, trois raisons de dire non.')}</h3>{etape === 'permis' ? <button className="v2-primary" onClick={onFin}>Attendre</button> : <div className="entree-choix trois">{LISTE_RIVERAINS.map((q) => <button key={q} disabled={a!.voix[q] !== undefined} onClick={() => { setDit(''); setChez(q); }}><strong>{RIVERAINS_ARENE[q].nom}</strong></button>)}</div>}</>)}
      {etape === 'travaux' && <><h3 role="status">{insecable(geste ? dit : visiteArenePossible(p) ? 'Un casque, des bottes, et tout le monde vous regarde.' : 'Le chef de chantier vous a assez vu. Revenez dans quelques semaines.')}</h3>{!geste && visiteArenePossible(p) ? <div className="entree-choix trois">{(Object.keys(GESTES_CHANTIER) as GesteChantier[]).map((g) => <button key={g} onClick={() => agir(visiterArene(p, g), () => setGeste(g))}><strong>{GESTES_CHANTIER[g].nom}</strong><small>{GESTES_CHANTIER[g].effet}</small></button>)}</div> : <button className="v2-primary" onClick={onFin}>Rendre le casque</button>}</>}
    </Cadre>
  );
  const vue = etat.voisins.length ? 'voisins' : 'maquette';
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le nouveau stade">
      <Scene<MondeMaquettes> famille="maquettes" cle={JSON.stringify(etat)} creer={(u) => u.creerMaquettes(etat)} regler={(m) => m.regler({ voix: { ...a?.voix }, chez, geste })} vif viser={(m, r) => { const q = m.viser(r) as Riverain | null; if (q && voisins && a?.voix[q] === undefined) { setDit(''); setChez(q); } }} vue={(m) => m.vues[vue]!} cleVue={vue} label={k ? 'Le stade en miniature' : 'Le terrain du futur stade'} className="relief-plein" marge={marge(etape === 'argent' ? 350 : 280)} repli={corps}>{corps}</Scene>
    </div>
  );
}

function DemenageEcran({ p, onChange, onFin }: Props) {
  const [o, setO] = useState<ObjetAncien | null>(null), [charge, setCharge] = useState(''), [fin, setFin] = useState(''), [etat] = useState<EtatDemenage>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, moi: moiDe(p) })); useEffect(() => { if (!charge) return; const x = setTimeout(() => setFin(charge), 2300); return () => clearTimeout(x); }, [charge]);
  const charger = () => { if (!o) return; const r = demenagerStade(p, o); if (r.ok) { setCharge(r.texte); onChange(); } };
  const corps = (
    <Cadre titre="Le dernier soir" sous="Un seul objet" sortie={charge ? undefined : 'Pas ce soir'} fin={fin} bouton="Découvrir le stade" onFin={onFin}>
      {charge ? <h3 role="status">Doucement. Encore. Voilà.</h3> : <><h3 role="status">{insecable(o ? `${OBJETS_ANCIEN[o].effet}.` : 'Les autres choses resteront ici. Laquelle emportez-vous ?')}</h3><div className="entree-choix deux">{(Object.keys(OBJETS_ANCIEN) as ObjetAncien[]).map((x) => <button key={x} aria-pressed={o === x} onClick={() => setO(x)}><strong>{OBJETS_ANCIEN[x].nom}</strong></button>)}</div><button className="v2-primary" disabled={!o} onClick={charger}>Charger le camion</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le déménagement">
      <Scene<MondeDemenage> famille="demenage" cle={JSON.stringify(etat)} creer={(u) => u.creerDemenage(etat)} regler={(m) => m.regler({ choisi: o, charge: !!charge })} vif viser={(m, r) => { const x = m.viser(r); if (x && !charge) setO(x as ObjetAncien); }} vue={(m) => m.vues.cour!} cleVue="cour" label="Le vieux stade, un camion et quatre souvenirs" className="relief-plein" marge={marge(fin || charge ? 190 : 290)} repli={corps}>{corps}</Scene>
    </div>
  );
}

export function AreneCarte({ p }: { p: Partie }) {
  const a = p.arene; if (!a && !arenePossible(p)) return null;
  const dit = !a ? 'Trois terrains, trois maquettes, beaucoup d’avis' : { maquette: 'La maquette attend', argent: `Il manque ${grand(partClub(p, []))} et des amis`, voisins: 'Les voisins veulent vous voir', permis: `Le permis tombe le ${dateCourte(a.fin ?? p.date)}`, travaux: `${Math.round(avanceeArene(p) * 100)}\u00a0% construit, prêt le ${dateCourte(a.fin ?? p.date)}`, demenage: 'Prêt. Reste à faire les cartons', fini: a.objet ? `${OBJETS_ANCIEN[a.objet].nom} vient de l’ancien stade` : '' }[a.etape];
  return (
    <Card title={a?.etape === 'fini' ? 'Votre stade' : 'Le nouveau stade'}>
      <ul className="v2-ecoles"><li><div><strong>{a ? a.nom ?? PLANS_ARENE[a.plan].nom : 'Construire ailleurs'}</strong><small>{insecable(dit)}</small></div>{a?.etape !== 'fini' && <button className="v2-ghost" onClick={() => allerA({ quoi: 'arene' })}>{a ? 'Y aller' : 'Rêver un peu'}</button>}</li>
        {a?.traite && a.traite.reste > 0 && <li><div><strong>La traite</strong><small>{insecable(`${euros(a.traite.montant)} par mois, encore ${a.traite.reste} mois`)}</small></div></li>}</ul>
    </Card>
  );
}
