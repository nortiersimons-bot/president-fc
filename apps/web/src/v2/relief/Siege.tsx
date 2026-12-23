/** Le siège à la fédération, et la relève du président. */
import { useEffect, useState } from 'react';
import {
  adieuxPossibles, auGenre, estPrenomFeminin, auSiege, candidatsReleve, choisirReleve, CLES_CLUB, cleApprise, confierCle, convaincreFede, coutEnvie, DONS_DEPART, ENVIES_FEDE, JOURS_CLE, addDays, LISTE_CLES, ouvrirScrutin, PAROLES_FEDE, PASSES, passerEcharpe, portraitDuLook, REGLES_FEDE, reglesEnVigueur, reglesProposables, relevePossible, scrutinEnCours, scrutinPossible, visagePresident, voterFede,
  type CleClub, type DonDepart, type Heritier, type Partie, type RegleFede, type ScrutinFede,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, habitDuLook, moiDe, traitsDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatCles, MondeCles } from './cles.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatHemicycle, MondeHemicycle } from './hemicycle.ts';
import type { EtatPassage, MondePassage } from './passage.ts';
import { Scene } from './Relief.tsx';

/* ---------- La salle ---------- */
export function SiegeEcran({ p, onChange, onFin }: Props) {
  const [quoi] = useState(() => scrutinPossible(p)), [s, setS] = useState<ScrutinFede | null>(() => { if (!quoi) return null; if (quoi === 'siege') ouvrirScrutin(p, 'siege'); return scrutinEnCours(p); }), [sel, setSel] = useState<string | null>(null), [dit, setDit] = useState(''), [vote, setVote] = useState(false), [attend, setAttend] = useState(''), [fin, setFin] = useState(''), [, voir] = useState(0);
  useEffect(() => { if (!quoi) onFin(); }, []); useEffect(() => { if (!attend) return; const x = setTimeout(() => setFin(attend), 3000); return () => clearTimeout(x); }, [attend]);
  const eux = s?.voix.map((v) => v.club) ?? p.pyramid.series[p.seriesId]!.clubIds.filter((x) => x !== p.clubId).slice(0, 11);
  const [etats] = useState<Record<string, EtatHemicycle>>({}), cle = eux.join(), etat = (etats[cle] ??= { graine: graineDe(p.seriesId), couleurs: couleurs(p), moi: moiDe(p), eux: eux.map((id) => { const c = p.pyramid.clubs[id]!, nom = s?.voix.find((v) => v.club === id)?.nom ?? ''; return { ...autrui(p, visagePresident(id), nom, 'partner', {}, 56), club: id, court: c.short, couleurs: [...c.colors] as [string, string] }; }) }); if (!quoi) return null;
  const v = s?.voix.find((x) => x.club === sel) ?? null, avis = Object.fromEntries((s?.voix ?? []).map((x) => [x.club, x.avis])), pour = (s?.voix ?? []).filter((x) => x.avis === 'pour').length + 1, contre = (s?.voix ?? []).filter((x) => x.avis === 'contre').length, flou = (s?.voix.length ?? 0) + 1 - pour - contre;
  const parler = (oui: boolean) => { if (!v) return; const r = convaincreFede(p, v.club, oui); setDit(r.texte); if (r.ok) { voir((n) => n + 1); onChange(); setSel(null); } }, voter = () => { const r = voterFede(p); if (r.ok) { setVote(true); setAttend(r.texte); onChange(); } }, poserRegle = (x: RegleFede) => { if (ouvrirScrutin(p, x).ok) { setS(scrutinEnCours(p)); onChange(); } };
  const toucher = (id: string | null) => { if (!id || vote || !s) return; setDit(''); setSel(id === sel ? null : id); }, c = v ? coutEnvie(p, v.veut) : 0;
  const corps = (
    <Cadre titre={quoi === 'siege' ? 'L’élection' : 'Le texte'} sous={s ? `${pour} pour${flou ? ` · ${flou} hésite${flou > 1 ? 'nt' : ''}` : ''} · ${contre} contre` : 'Un texte par an'} sortie={vote ? undefined : 'Sortir'} fin={fin} bouton="Ranger les cartons" onFin={onFin}>
      {!s ? <><h3 role="status">Quel texte mettez-vous au vote ?</h3><div className="entree-choix trois">{reglesProposables(p).map((x) => <button key={x} onClick={() => poserRegle(x)}><strong>{REGLES_FEDE[x].nom}</strong><small>{REGLES_FEDE[x].effet}</small></button>)}</div></>
        : vote ? <h3 role="status">Les cartons se lèvent.</h3>
          : v ? <><h3 role="status">{insecable(v.avis === 'pour' ? auGenre(estPrenomFeminin(v.nom), `${v.nom} est déjà pour. Il vous fait un clin d’œil.`) : v.parle ? auGenre(estPrenomFeminin(v.nom), `${v.nom} a dit tout ce qu’il pensait.`).replace('qu’il pensait', estPrenomFeminin(v.nom) ? 'qu’elle pensait' : 'qu’il pensait') : s.reste ? `${v.nom} : ${ENVIES_FEDE[v.veut].dit}` : 'La cloche sonne. Plus le temps de parler.')}</h3>{v.avis !== 'pour' && !v.parle && s.reste > 0 ? <div className="entree-choix deux"><button onClick={() => parler(true)}><strong>{ENVIES_FEDE[v.veut].oui}</strong>{c > 0 && <small>{euros(c)}</small>}</button><button onClick={() => parler(false)}><strong>Dire non</strong></button></div> : <button className="v2-ghost clair" onClick={() => setSel(null)}>Voir la salle</button>}</>
            : <><h3 role="status">{insecable(dit || (quoi === 'siege' ? 'Un siège se libère. Vert pour vous, rouge contre, blanc ils hésitent.' : `${REGLES_FEDE[s.quoi as RegleFede].nom}. Touchez ceux qu’il faut convaincre.`))}</h3><p className="mots-note">{s.reste ? `Encore ${s.reste} conversation${s.reste > 1 ? 's' : ''} sur ${PAROLES_FEDE} avant la cloche.` : 'La cloche a sonné.'}</p><div className="live-places corps salle-voix" role="group" aria-label="Les présidents">{s.voix.filter((x) => x.avis !== 'pour' && !x.parle).map((x) => <button key={x.club} disabled={!s.reste} onClick={() => toucher(x.club)}>{p.pyramid.clubs[x.club]!.short}<small>{x.avis === 'contre' ? 'Contre' : 'Hésite'}</small></button>)}</div><button className="v2-primary" onClick={voter}>Passer au vote</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La salle de la fédération">
      <Scene<MondeHemicycle> famille="hemicycle" cle={cle} creer={(u) => u.creerHemicycle(etat)} regler={(m) => m.regler({ avis, choisi: sel, vote })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.salle!} cleVue="salle" label="Les présidents de la série, un carton à la main" className="relief-plein" marge={marge(fin ? 190 : 290)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les clés ---------- */
export function ReleveEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => relevePossible(p) || !!p.siege?.releve), [l] = useState(() => (p.siege?.releve ? [p.siege.releve] : candidatsReleve(p))), [qui, setQui] = useState<Heritier | null>(p.siege?.releve?.id ?? null), [seul, setSeul] = useState(!!p.siege?.releve), [k, setK] = useState<CleClub | null>(null), [dit, setDit] = useState(''), [, voir] = useState(0); useEffect(() => { if (!ouvert) onFin(); }, []);
  const [etat] = useState<EtatCles>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), moi: moiDe(p), gens: l.map((c) => ({ id: c.id, traits: traitsDe(portraitDuLook(c.look)), habit: habitDuLook(c.look, couleurs(p)) })), anciens: (p.siege?.anciens ?? []).map((a) => traitsDe(portraitDuLook(a.look))), cles: Object.fromEntries(LISTE_CLES.map((x) => [x, CLES_CLUB[x].nom.replace(/^L[ae] /, '')])) as Record<CleClub, string> })); if (!ouvert) return null;
  const r = p.siege?.releve, c = l.find((x) => x.id === qui), donnees = LISTE_CLES.filter((x) => r?.cles[x]), sues = LISTE_CLES.filter((x) => cleApprise(p, x));
  const choisir = () => { if (!qui) return; const x = choisirReleve(p, qui); if (x.ok) { setDit(x.texte); setSeul(true); onChange(); } }, donner = () => { if (!k) return; const x = confierCle(p, k); if (x.ok) { setDit(x.texte); setK(null); voir((n) => n + 1); onChange(); } };
  const corps = (
    <Cadre titre={r ? r.nom : 'La relève'} sous={r ? 'Prendra votre place' : 'Qui, après vous ?'} sortie="Sortir" fin="" bouton="Sortir" onFin={onFin}>
      {!seul ? <><h3 role="status">{insecable(c ? `${c.nom}. ${c.qui}.` : 'Un jour, il faudra quelqu’un d’autre. Qui voyez-vous ?')}</h3>{c && <p className="mots-note">{PASSES[c.passe].atout} {PASSES[c.passe].faiblesse}</p>}<div className="entree-choix deux">{l.map((x) => <button key={x.id} aria-pressed={qui === x.id} className={qui === x.id ? 'motif-choisi' : ''} onClick={() => setQui(x.id)}><strong>{x.nom}</strong><small>{PASSES[x.passe].nom}</small></button>)}</div><button className="v2-primary" disabled={!qui} onClick={choisir}>Lui en parler</button></>
        : <><h3 role="status">{insecable(dit || (k ? auGenre(!!r?.femme, `${CLES_CLUB[k].nom} : ${CLES_CLUB[k].essai.toLowerCase()}, puis il apprend en ${JOURS_CLE} jours.`) : sues.length === 4 ? auGenre(!!r?.femme, 'Il sait tout. Même où est caché le bon café.') : 'Quelle clé lui confiez-vous ?'))}</h3>
          <div className="entree-choix deux">{LISTE_CLES.map((x) => <button key={x} disabled={!!r?.cles[x]} aria-pressed={k === x} className={k === x ? 'motif-choisi' : ''} onClick={() => { setK(x); setDit(''); }}><strong>{CLES_CLUB[x].nom}</strong><small>{sues.includes(x) ? auGenre(!!r?.femme, CLES_CLUB[x].appris) : r?.cles[x] ? insecable(auGenre(r.femme, `Il apprend, jusqu’au ${dateCourte(addDays(r.cles[x]!, JOURS_CLE))}`)) : 'Au tableau'}</small></button>)}</div>
          {k ? <button className="v2-primary" onClick={donner}>Donner la clé</button> : adieuxPossibles(p) && <button className="v2-primary" onClick={() => allerA({ quoi: 'adieux' })}>Lui passer l’écharpe</button>}</>}
    </Cadre>
  );
  const vue = seul ? 'cles' : 'gens';
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La relève">
      <Scene<MondeCles> famille="cles" cle={JSON.stringify(etat)} creer={(u) => u.creerCles(etat)} regler={(m) => m.regler({ qui, seul, donnees, sues, choisie: k })} vif viser={(m, ray) => { const x = m.viser(ray); if (x?.qui) setQui(x.qui); if (x?.cle && !r?.cles[x.cle]) { setK(x.cle); setDit(''); } }} vue={(m) => m.vues[vue]!} cleVue={vue} label="Le couloir des présidents et le tableau des clés" className="relief-plein" marge={marge(seul ? 330 : 370)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'écharpe ---------- */
export function PassageEcran({ p, onChange, onFin }: Props) {
  const [r] = useState(() => (adieuxPossibles(p) ? p.siege!.releve! : null)), [don, setDon] = useState<DonDepart | null>(null), [pret, setPret] = useState(false), [fin, setFin] = useState(''); useEffect(() => { if (!r) onFin(); }, []);
  const [etat] = useState<EtatPassage | null>(() => { if (!r) return null; const [c1, c2] = couleurs(p); return { graine: graineDe(p.clubId), couleurs: [c1, c2], nom: p.president.nom.split(' ')[0]!, moi: moiDe(p), lui: { traits: traitsDe(portraitDuLook(r.look)), habit: habitDuLook(r.look, [c1, c2]) }, joueurs: (p.squads[p.clubId] ?? []).slice(0, 8).map((id) => autrui(p, id, p.players[id]!.firstName, 'player', { type: 'joueur', haut: c1, bas: c2 }, 24)) }; }); if (!r || !etat) return null;
  const passer = () => { if (!don || fin) return; const x = passerEcharpe(p, don); if (x.ok) { setFin(x.texte); onChange(); } };
  const corps = (
    <Cadre titre={pret ? 'Le rond central' : 'Le dernier soir'} sous={`${p.siege?.anciens?.length && fin ? r.nom : p.president.nom}`} sortie="Pas encore" fin={fin} bouton="Au travail" onFin={onFin}>
      {!pret ? <><h3 role="status">{insecable(`Vous laissez le club à ${r.nom}. Que lui donnez-vous en plus ?`)}</h3><div className="entree-choix trois">{(Object.keys(DONS_DEPART) as DonDepart[]).map((d) => <button key={d} aria-pressed={don === d} className={don === d ? 'motif-choisi' : ''} onClick={() => setDon(d)}><strong>{DONS_DEPART[d].nom}</strong><small>{DONS_DEPART[d].effet}</small></button>)}</div><p className="mots-note">On ne revient pas en arrière.</p><button className="v2-primary" disabled={!don} onClick={() => setPret(true)}>Entrer sur le terrain</button></>
        : <><h3 role="status">Faites glisser l’écharpe vers la droite.</h3><button className="v2-ghost clair" onClick={passer}>La lui mettre autour du cou</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le passage de l’écharpe">
      <Scene<MondePassage> famille="passage" cle={JSON.stringify(etat)} creer={(u) => u.creerPassage(etat)} regler={(m) => m.regler({ fini: !!fin })} vif glisser={(m, x, _, d) => { if (pret && m.glisser(x, d)) passer(); }} vue={(m) => m.vues.rond!} cleVue="rond" label="Le rond central, les joueurs font la haie" className="relief-plein" marge={marge(fin ? 190 : pret ? 170 : 330)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** « Votre place » : la fédération et la relève, dans la page du comité. */
export function SiegeCarte({ p }: { p: Partie }) {
  const s = scrutinPossible(p), r = p.siege?.releve, l = reglesEnVigueur(p), avenir = (p.siege?.regles ?? []).filter((x) => x.de > p.pyramid.year), anciens = p.siege?.anciens ?? [];
  if (!s && !r && !l.length && !avenir.length && !anciens.length && !auSiege(p) && !relevePossible(p)) return null;
  return (
    <Card title="Votre place">
      <ul className="v2-ecoles">
        {(s || auSiege(p)) && <li><div><strong>La fédération</strong><small>{insecable(s === 'siege' ? 'Un siège à prendre, onze présidents à convaincre' : s === 'regle' ? 'C’est à vous de proposer un texte' : `Vous y siégez jusqu’en juin ${p.siege!.mandat!.jusqua + 1}`)}</small></div>{s && <button className="v2-ghost" onClick={() => allerA({ quoi: 'siege' })}>{s === 'siege' ? 'Se présenter' : 'Y aller'}</button>}</li>}
        {l.map((x) => <li key={x.id + x.de}><div><strong>{REGLES_FEDE[x.id].nom}</strong><small>{insecable(`Votre règle. Elle vous a ${x.gain < 0 ? 'coûté' : 'rapporté'} ${euros(Math.abs(x.gain))}`)}</small></div></li>)}
        {avenir.map((x) => <li key={x.id + x.de}><div><strong>{REGLES_FEDE[x.id].nom}</strong><small>Votée, dès juillet</small></div></li>)}
        {(r || relevePossible(p)) && <li><div><strong>{r ? r.nom : 'La relève'}</strong><small>{insecable(r ? `${LISTE_CLES.filter((k) => cleApprise(p, k)).length} clé${LISTE_CLES.filter((k) => cleApprise(p, k)).length > 1 ? 's' : ''} sur 4, prendra votre place` : 'Qui prendra votre place, un jour ?')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'releve' })}>{r ? 'Les clés' : 'Y penser'}</button></li>}
        {anciens.slice(-3).map((a) => <li key={a.date}><div><strong>{a.nom}</strong><small>{insecable(`${a.titre} pendant ${a.saisons} saison${a.saisons > 1 ? 's' : ''}, jusqu’au ${dateCourte(a.date)} ${a.date.slice(0, 4)}`)}</small></div></li>)}
      </ul>
    </Card>
  );
}
