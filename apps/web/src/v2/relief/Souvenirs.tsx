/** La mémoire et l'entretien du club : garnir les socles du petit musée, souffler les bougies, et le grand nettoyage de printemps. */
import { useEffect, useRef, useState } from 'react';
import {
  anniversaireOuvert, brasMenage, CORVEES, coutGateau, coutJubile, coutMusee, coutTournee, enPro, estJubile, exposer, feterAnniversaire, finirMenage, fixerFondation, fondationConnue, fondationProposee, JUBILES, museeOuvert, objetsMusee, obstacleMenage, ouvrirMusee, PARTS, PUBLICS_MUSEE, propreDehors, quiAttend, SOCLES, soclesMusee, visiteursMusee,
  type Corvee, type FormeJubile, type PartGateau, type Partie, type PublicMusee,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, insecable } from '../ui.tsx';
import type { EtatGalerie, MondeGalerie } from './galerie.ts';
import type { EtatGateau, MondeGateau } from './gateau.ts';
import type { EtatPrintemps, MondePrintemps } from './printemps.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { Scene } from './Relief.tsx';

type Qui = ReturnType<typeof autrui>;
const coiffer = (q: Qui, coiffure: Qui['traits']['coiffure'], cheveux?: string): Qui => ({ ...q, traits: { ...q.traits, coiffure, ...(cheveux ? { cheveux } : {}) } });
const homme = (p: Partie, id: string, nom: string, age: number, haut: string, type: 'veste' | 'pull' = 'pull', echarpe = false) => coiffer(autrui(p, id, nom, 'supporter', { type, haut, bas: '#2c3440', echarpe }, age), age > 60 ? 'degarni' : 'plat', age > 60 ? '#d9d5cc' : undefined);
const femme = (p: Partie, id: string, nom: string, age: number, haut: string, echarpe = false) => { const q = autrui(p, id, nom, 'supporter', { type: 'pull', haut, bas: '#3a3440', echarpe }, age); return age > 60 ? coiffer(q, 'chignon', '#e4e0d8') : q; };
const enfant = (p: Partie, id: string, nom: string) => coiffer(autrui(p, id, nom, 'supporter', { type: 'training', haut: couleurs(p)[0], bas: '#2c3440' }, 9), 'boucle');

/* ---------- Le petit musée ---------- */
export function MuseeEcran({ p, onChange, onFin }: Props) {
  const [i, setI] = useState<number | null>(null), [dit, setDit] = useState(''), ouvert = museeOuvert(p), l = objetsMusee(p), s = soclesMusee(p), v = visiteursMusee(p), total = v.anciens + v.enfants + v.curieux, o = i === null ? null : s[i] ?? null, libres = l.filter((x) => x.id === o?.id || !s.some((y) => y?.id === x.id));
  const [gens] = useState<EtatGalerie['gens']>(() => [{ quoi: 'anciens', qui: homme(p, 'musee:a', 'Marcel', 74, '#6b6248', 'veste', true) }, { quoi: 'anciens', qui: femme(p, 'musee:b', 'Monique', 72, '#7a4c5e') }, { quoi: 'enfants', qui: enfant(p, 'musee:c', 'Tom') }, { quoi: 'enfants', qui: enfant(p, 'musee:d', 'Hugo') }, { quoi: 'curieux', qui: homme(p, 'musee:e', 'Philippe', 45, '#4b6a7d', 'veste') }, { quoi: 'curieux', qui: femme(p, 'musee:f', 'Sophie', 41, '#5e7a5a') }]);
  const etat: EtatGalerie = { couleurs: couleurs(p), objets: l.map(({ id, forme, force }) => ({ id, forme, force })), gens }, tourner = (k: 1 | -1) => { if (i === null) return; const ids: (string | null)[] = [null, ...libres.map((x) => x.id)], n = (ids.indexOf(o?.id ?? null) + k + ids.length) % ids.length; const r = exposer(p, i, ids[n]!); setDit(r.texte); onChange(); }, choisir = (x: number | null) => { if (x === null || !ouvert) return; setI(x); setDit(''); };
  const corps = (
    <Cadre titre="Le petit musée" sous={ouvert ? `${total} visite${total > 1 ? 's' : ''} par mois` : 'Au grenier'} sortie="Sortir" fin="" bouton="" onFin={onFin}>
      {!ouvert ? <><h3 role="status">{insecable(dit || 'Des cartons, de la poussière, et cent ans d’histoires que personne ne raconte.')}</h3><p className="mots-note">Cinq socles suffisent. Ce que vous y posez décide de qui viendra.</p><button className="v2-primary" onClick={() => { const r = ouvrirMusee(p); setDit(r.texte); if (r.ok) onChange(); }}>{insecable(`Ouvrir le musée, ${euros(coutMusee(p))}`)}</button></>
        : i === null ? <><h3 role="status">{insecable(dit || (total ? (v.coin ? `${PUBLICS_MUSEE[v.coin].nom} ont leur coin. Le mot est passé.` : 'Un peu de tout, pour un peu tout le monde.') : 'Cinq socles vides. Même la poussière s’ennuie.'))}</h3><p className="mots-note">Touchez un socle. Trois objets pour le même public, et ça se dit au village.</p></>
          : <><h3 role="status">{insecable(o ? o.nom : 'Un socle vide')}</h3><p className="mots-note">{insecable(o ? `${dit || `${o.note}.`} ${PUBLICS_MUSEE[o.attire].nom} viendront.` : 'Fouillez dans les cartons.')}</p>
            <div className="entree-choix trois fleches"><button aria-label="Objet précédent" onClick={() => tourner(-1)}><strong>‹</strong></button><span className="motif-choisi">{o ? '★'.repeat(o.force) : '—'}</span><button aria-label="Objet suivant" onClick={() => tourner(1)}><strong>›</strong></button></div>
            <button className="v2-ghost clair" onClick={() => { setI(null); setDit(''); }}>Reculer d’un pas</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le petit musée">
      <Scene<MondeGalerie> famille="galerie" cle={JSON.stringify(etat)} creer={(u) => u.creerGalerie(etat)} regler={(m) => m.regler({ socles: s.map((x) => x?.id ?? null), choisi: i, venus: { anciens: v.anciens, enfants: v.enfants, curieux: v.curieux } })} vif viser={(m, r) => choisir(m.viser(r))} vue={(m) => m.vues.salle!} cleVue="salle" label="Cinq socles sous verre, et leurs visiteurs" className="relief-plein" marge={marge(i === null ? 190 : 270)} repli={<>{ouvert && <div className="live-places corps">{Array.from({ length: SOCLES }, (_, k) => <button key={k} onClick={() => choisir(k)}>{`Socle ${k + 1}`}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'anniversaire ---------- */
const TOUS: PartGateau[] = ['doyenne', 'petit', 'cuisine', 'patron'];
export function AnniversaireEcran({ p, onChange, onFin }: Props) {
  const [a] = useState(() => anniversaireOuvert(p)), [an, setAn] = useState(() => fondationConnue(p) ?? fondationProposee(p)), [sur, setSur] = useState(() => fondationConnue(p) !== null), [souffle, setSouffle] = useState(0), [forme, setForme] = useState<FormeJubile | null>(null), [part, setPart] = useState<PartGateau | null>(null), [fin, setFin] = useState(''), [dit, setDit] = useState(''), [attend] = useState(() => quiAttend(p)); useEffect(() => { if (!a) onFin(); }, []);
  const [gens] = useState(() => [femme(p, 'gateau:doyenne', 'Ginette', 82, '#6b5a7a', true), enfant(p, 'gateau:petit', 'Tom'), femme(p, 'gateau:cuisine', 'Josiane', 58, '#f4efe2'), homme(p, 'gateau:patron', 'Philippe', 50, '#2b333d', 'veste')]); if (!a) return null;
  const age = a.annee - an, jub = estJubile(age), dire = (k: number) => setAn((x) => Math.max(1880, Math.min(a.annee - 1, x + k))), pret = souffle >= 3 && (!jub || !!forme) && !part, servir = (x: PartGateau | null) => { if (!x || !pret) return; const r = feterAnniversaire(p, x, forme ?? undefined); if (!r.ok) { setDit(r.texte); return; } setPart(x); onChange(); window.setTimeout(() => setFin(r.texte), 900); }, etat: EtatGateau = { couleurs: couleurs(p), jubile: sur && jub, gens };
  const corps = (
    <Cadre titre="L’anniversaire du club" sous={sur ? `${age} ans` : `Né en ${an} ?`} sortie={souffle ? undefined : 'Plus tard'} fin={fin} bouton="Ranger les assiettes" onFin={onFin}>
      {!sur ? <><h3 role="status">Le registre a pris l’eau. En quelle année le club est-il né ?</h3><p className="mots-note">Si vous connaissez la vraie, c’est le moment. On ne la changera plus.</p>
        <div className="entree-choix quatre">{([[-10, '− 10'], [-1, '− 1'], [1, '+ 1'], [10, '+ 10']] as const).map(([k, t]) => <button key={k} aria-label={k < 0 ? `${-k} an${k < -1 ? 's' : ''} plus tôt` : `${k} an${k > 1 ? 's' : ''} plus tard`} onClick={() => dire(k)}><strong>{t}</strong></button>)}</div><button className="v2-primary" onClick={() => { const r = fixerFondation(p, an); if (r.ok) { setSur(true); setDit(r.texte); onChange(); } }}>{`C’était en ${an}`}</button></>
        : part ? <h3 role="status">{insecable(PARTS[part].nom)}</h3>
          : souffle < 3 ? <><h3 role="status">{insecable(dit || (souffle === 0 ? `${age} ans. ${jub ? 'Tout le village est là, même ceux d’en face.' : 'Le gâteau penche un peu, comme la tribune.'}` : souffle === 1 ? 'Presque. Quelqu’un a ri.' : 'Encore un peu de souffle, président.'))}</h3><p className="mots-note">{insecable(`Le gâteau coûte ${euros(coutGateau(p))}. Il est déjà coupé des yeux.`)}</p><button className="v2-primary" onClick={() => { setDit(''); setSouffle((x) => x + 1); }}>Souffler</button></>
            : jub && !forme ? <><h3 role="status">{`${age} ans, ça se fête une fois. Comment ?`}</h3><div className="entree-choix">{(Object.keys(JUBILES) as FormeJubile[]).map((f) => <button key={f} onClick={() => setForme(f)}><strong>{insecable(`${JUBILES[f].nom}, ${euros(coutJubile(p, f))}`)}</strong><small>{JUBILES[f].effet}</small></button>)}</div></>
              : <><h3 role="status">{insecable(dit || `${PARTS[attend].attend}.`)}</h3><p className="mots-note">À qui la première part ? Touchez quelqu’un.</p></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’anniversaire du club">
      <Scene<MondeGateau> famille="gateau" cle={JSON.stringify(etat)} creer={(u) => u.creerGateau(etat)} regler={(m) => m.regler({ age, souffle, part, attend })} vif viser={(m, r) => servir(m.viser(r))} vue={(m) => m.vues.table!} cleVue="table" label="Un gâteau, des bougies, quatre invités" className="relief-plein" marge={marge(fin ? 210 : sur && souffle >= 3 && jub && !forme ? 330 : 230)} repli={<>{pret && <div className="live-places corps">{TOUS.map((k) => <button key={k} onClick={() => servir(k)}>{PARTS[k].nom}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le grand nettoyage ---------- */
const COINS: Corvee[] = ['tribune', 'buvette', 'vestiaires', 'cloture', 'fleurs', 'terrain'];
export function MenageEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleMenage(p) === null), [bras] = useState(() => brasMenage(p)), [faites, setFaites] = useState<Corvee[]>([]), [ici, setIci] = useState<Corvee | null>(null), [dit, setDit] = useState(''), [fin, setFin] = useState(''), [verres, setVerres] = useState(false), t = useRef(0); useEffect(() => { if (!ok) onFin(); return () => clearTimeout(t.current); }, []);
  const [etat] = useState<EtatPrintemps>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), gens: [homme(p, 'menage:a', 'Luc', 48, '#5a6b52'), femme(p, 'menage:b', 'Chantal', 44, '#a0644a'), homme(p, 'menage:c', 'Marcel', 67, '#4b6a7d'), enfant(p, 'menage:d', 'Hugo')] })); if (!ok) return null;
  const reste = bras - faites.length, aller = (c: Corvee | null) => { if (!c || ici || reste <= 0 || faites.includes(c)) return; setIci(c); setDit(''); t.current = window.setTimeout(() => { setFaites((l) => [...l, c]); setIci(null); setDit(CORVEES[c].fait); }, 2300); }, finir = (tournee: boolean) => { const r = finirMenage(p, faites, tournee); if (!r.ok) { setDit(r.texte); return; } setVerres(tournee); setFin(r.texte); onChange(); };
  const corps = (
    <Cadre titre="Le grand nettoyage" sous={ici ? CORVEES[ici].nom : reste ? `${reste} coin${reste > 1 ? 's' : ''}` : 'Midi'} sortie={faites.length || ici ? undefined : 'Un autre jour'} fin={fin} bouton="Rentrer les outils" onFin={onFin}>
      <h3 role="status">{insecable(dit || (ici ? CORVEES[ici].effet : `Six coins à refaire, une matinée. On en fera ${bras}, pas un de plus.`))}</h3>
      {reste > 0 ? <p className="mots-note">{enPro(p) ? 'Les abonnés ont pris leurs gants. Touchez un coin du décor.' : 'Touchez un coin du décor. Le reste attendra l’an prochain.'}</p> : !ici && <div className="entree-choix"><button onClick={() => finir(true)}><strong>{insecable(`Une tournée pour tous, ${euros(coutTournee(p))}`)}</strong></button><button onClick={() => finir(false)}><strong>Merci, et à dimanche</strong></button></div>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le grand nettoyage de printemps">
      <Scene<MondePrintemps> famille="printemps" cle={JSON.stringify(etat)} creer={(u) => u.creerPrintemps(etat)} regler={(m) => m.regler({ faites, ici, fini: reste <= 0, verres })} vif viser={(m, r) => aller(m.viser(r))} vue={(m) => m.vues.club!} cleVue="club" label="Six coins du club à remettre en état" className="relief-plein" marge={marge(reste > 0 ? 180 : 230)} repli={<>{reste > 0 && <div className="live-places corps">{COINS.filter((c) => !faites.includes(c)).map((c) => <button key={c} disabled={!!ici} onClick={() => aller(c)}>{CORVEES[c].nom}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/** « La mémoire du club » : au-dessus de l'histoire du club. */
export function SouvenirsCarte({ p }: { p: Partie }) {
  const v = visiteursMusee(p), n = v.anciens + v.enfants + v.curieux, a = anniversaireOuvert(p), m = obstacleMenage(p), ne = fondationConnue(p), propre = propreDehors(p), qui = (Object.keys(PUBLICS_MUSEE) as PublicMusee[]).filter((k) => v[k]).map((k) => PUBLICS_MUSEE[k].nom.toLowerCase());
  return (
    <Card title="Prendre soin du club">
      <ul className="v2-ecoles">
        <li><div><strong>Le petit musée</strong><small>{insecable(!museeOuvert(p) ? 'Des cartons attendent au grenier' : n ? `${n} visites par mois : ${qui.join(', ')}` : 'Les socles sont vides')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'musee' })}>{museeOuvert(p) ? 'Y entrer' : 'Monter voir'}</button></li>
        <li><div><strong>L’anniversaire</strong><small>{insecable(a ? (a.age === null ? 'C’est cette semaine' : `${a.age} ans cette semaine`) : ne === null ? 'Personne n’est d’accord sur l’année' : `Le club est né en ${ne}`)}</small></div>{a && <button className="v2-ghost" onClick={() => allerA({ quoi: 'anniversaire' })}>Souffler</button>}</li>
        <li><div><strong>Le nettoyage de printemps</strong><small>{insecable(!m ? 'Les outils sont sortis' : propre.length ? `Encore propre : ${propre.map((c) => CORVEES[c].nom.toLowerCase()).join(', ')}` : m)}</small></div>{!m && <button className="v2-ghost" onClick={() => allerA({ quoi: 'menage' })}>Y aller</button>}</li>
      </ul>
    </Card>
  );
}
