/** Le lundi : le journal à feuilleter, un ancien accoudé à la main courante, et l'ancien entraîneur qui dessine en face. */
import { useEffect, useRef, useState } from 'react';
import {
  ANNONCES, annonceFaite, annoncerElu, ancienCoachEnFace, ancienPresent, buteursSerie, casierDemande, coutTourneeElu, equipeType, gazette, GESTES_ANCIEN, lireCoach, lireJournal, photoPromise, photoUne, PLANS, promettrePhoto, recevoirAncien, reperer, repondreCasier, seriesTable, suiviDe, SUJETS_UNE,
  type AnnonceElu, type GesteAncien, type Partie, type Plan, type ReponseCasier, type SujetUne,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatAccoude, MondeAccoude } from './accoude.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { type EtatJournal, type ImageUne, type MondeJournal } from './journal.ts';
import { Scene } from './Relief.tsx';
import type { EtatChevalet, MondeChevalet } from './chevalet.ts';

const deux = (p: Partie, id: string): [string, string] => { const c = p.pyramid.clubs[id]?.colors ?? []; return [c[0] ?? '#8a8a8a', c[1] ?? '#ffffff']; };

/* ---------- Le journal ---------- */
const PETITES = ['Cherche gardien, même enrhumé. Demander au clubhouse.', 'Perdu : une chaussure gauche, taille 43, derrière le but.', 'Donne chat calme. Contre chien calme.', 'Vends friteuse, peu servie, un peu brûlée.', 'Échange tondeuse contre silence le dimanche.', 'Retrouvé un dentier à la mi-temps. Discrétion assurée.', 'Le chœur recrute des basses. Le hurlement ne compte pas.'];
function imprimer(p: Partie): EtatJournal {
  const g = gazette(p), club = p.pyramid.clubs[p.clubId]!, pr = photoUne(p), m = g && [...p.matchs].reverse().find((x) => x.date < g.date && Date.parse(g.date) - Date.parse(x.date) < 10 * 864e5), e = m ? (m.homeId === p.clubId ? 1 : -1) * (m.result.homeGoals - m.result.awayGoals) : null, image: ImageUne = pr ?? (e === null ? 'calme' : e > 0 ? 'victoire' : e < 0 ? 'defaite' : 'nul'), graine = graineDe(p.clubId + (g?.date ?? p.date));
  return {
    graine, couleurs: couleurs(p), club: club.short, date: dateCourte(g?.date ?? p.date), image, titre: g?.une.titre ?? `Semaine calme du côté de ${club.short}`, chapeau: g?.une.texte ?? 'Pas de match. Le chien du terrain a dormi au rond central.', legende: pr ? SUJETS_UNE[pr].legende : { victoire: 'La joie, avant les étirements', nul: 'Tout le monde serre la main de tout le monde', defaite: 'Le banc a regardé ses chaussures', calme: 'Le terrain, sans personne pour le contredire' }[image as 'calme'],
    type: equipeType(p).map((x) => ({ id: x.id, nom: x.nom, club: p.pyramid.clubs[x.club]?.short ?? '?', ligne: x.ligne, note: Math.min(10, x.note), nous: x.club === p.clubId, couleurs: deux(p, x.club) })), buteurs: buteursSerie(p).map((x) => ({ nom: x.nom, club: x.club, n: x.buts, nous: x.nous })),
    table: seriesTable(p.pyramid, p.seriesId).map((r, i) => ({ pos: i + 1, club: p.pyramid.clubs[r.clubId]!.short, pts: r.points, nous: r.clubId === p.clubId })), ailleurs: g?.ailleurs ?? [], anciens: (p.lundi?.anciens ?? []).map((a) => ({ id: a.id, nom: a.nom, club: a.club, fait: a.faits.at(-1)?.texte ?? '', buts: a.buts })), annonces: [0, 3, 5].map((k) => PETITES[(graine + k) % PETITES.length]!),
  };
}
const PAGES = 4;
const TITRES = ['La une', 'L’équipe type', 'La série', 'Les anciens'];
export function JournalEcran({ p, onChange, onFin }: Props) {
  const [etat] = useState(() => imprimer(p)), [page, setPage] = useState(0), [qui, setQui] = useState<string | null>(null), [dit, setDit] = useState(''), [photo, setPhoto] = useState(false), d = useRef<number | null>(null); useEffect(() => { lireJournal(p); onChange(); }, []);
  const tourner = (n: number) => { setPage((x) => Math.max(0, Math.min(PAGES - 1, x + n))); setQui(null); setDit(''); setPhoto(false); }, elu = page === 1 ? etat.type.find((x) => x.id === qui) : undefined, an = page === 3 ? p.lundi?.anciens.find((x) => x.id === qui) : undefined, choisir = (id: string | null) => { if (!id) return; setQui(id); setDit(''); };
  const annoncer = (a: AnnonceElu) => { const r = annoncerElu(p, elu!.id, a); setDit(r.texte); onChange(); }, voir = () => { const r = reperer(p, elu!.id); setDit(r.texte); onChange(); }, commander = (s: SujetUne) => { const r = promettrePhoto(p, s); setDit(r.texte); setPhoto(false); onChange(); }, promise = photoPromise(p);
  const corps = (
    <Cadre titre={TITRES[page]!} sous={`${page + 1} / ${PAGES}`} sortie="Replier" fin="" bouton="Replier" onFin={onFin}>
      {dit ? <h3 role="status">{insecable(dit)}</h3>
        : elu ? <><h3 role="status">{insecable(`${elu.nom}, ${elu.club}`)}</h3>{elu.nous ? (annonceFaite(p, elu.id) ? <p className="mots-note">Il le sait. Tout le monde le sait.</p> : <div className="entree-choix trois">{(Object.keys(ANNONCES) as AnnonceElu[]).map((k) => <button key={k} onClick={() => annoncer(k)}><strong>{ANNONCES[k].nom}{k === 'tournee' ? `, ${euros(coutTourneeElu(p))}` : ''}</strong><small>{ANNONCES[k].effet}</small></button>)}</div>) : suiviDe(p, elu.id) ? <p className="mots-note">Quelqu’un de chez vous est déjà au bord du terrain.</p> : <button className="v2-ghost clair" onClick={voir}>Envoyer quelqu’un le voir jouer</button>}</>
          : an ? <><h3 role="status">{insecable(`${an.nom}, ${an.matchs} match${an.matchs > 1 ? 's' : ''} à ${an.club}`)}</h3><p className="mots-note">{insecable(an.faits.slice(-3).map((f) => `${dateCourte(f.date)} : ${f.texte}`).join('. '))}.</p>{an.etat === 'libre' && <button className="v2-primary" onClick={() => allerA({ quoi: 'ancien' })}>Lui répondre</button>}</>
            : photo ? <><h3 role="status">Qui voulez-vous en première page lundi prochain ?</h3><div className="entree-choix quatre">{(Object.keys(SUJETS_UNE) as SujetUne[]).map((s) => <button key={s} onClick={() => commander(s)}><strong>{SUJETS_UNE[s].nom}</strong><small>{SUJETS_UNE[s].effet}</small></button>)}</div></>
              : page === 0 ? (promise ? <p className="mots-note">{insecable(`Lundi prochain en une : ${SUJETS_UNE[promise].nom.toLowerCase()}.`)}</p> : <button className="v2-ghost clair" onClick={() => setPhoto(true)}>Choisir la photo de lundi prochain</button>) : page === 1 ? <p className="mots-note">{etat.type.some((x) => x.nous) ? 'Le rond doré, c’est un des vôtres. Touchez un maillot.' : etat.type.length ? 'Touchez un maillot pour savoir qui c’est.' : 'Pas de match, pas d’équipe. La page est restée blanche.'}</p> : page === 3 && etat.anciens.length ? <p className="mots-note">Touchez un ancien pour lire la suite.</p> : null}
      <div className="entree-choix deux journal-pages"><button disabled={page === 0} onClick={() => tourner(-1)}><strong>Page précédente</strong></button><button disabled={page === PAGES - 1} onClick={() => tourner(1)}><strong>Page suivante</strong></button></div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le journal du lundi">
      <Scene<MondeJournal> famille="journal" cle={JSON.stringify(etat)} creer={(u) => u.creerJournal(etat)} regler={(m) => m.regler({ page, choisi: qui })} vif viser={(m, r) => choisir(m.viser(r))} glisser={(_, x, __, debut) => { if (debut) { d.current = x; return; } if (d.current === null) return; const e = x - d.current; if (Math.abs(e) > .55) { d.current = null; tourner(e < 0 ? 1 : -1); } }} vue={(m) => m.vues.journal!} cleVue="journal" label="Le journal ouvert sur le bureau" className="relief-plein" marge={marge(elu?.nous && !dit && !annonceFaite(p, elu.id) ? 350 : photo ? 330 : 190)}
        repli={<><div className="live-places corps">{page === 1 ? etat.type.map((x) => <button key={x.id} onClick={() => choisir(x.id)}>{x.nom}, {x.club}</button>) : page === 3 ? etat.anciens.map((x) => <button key={x.id} onClick={() => choisir(x.id)}>{x.nom}</button>) : <p>{page === 0 ? `${etat.titre}. ${etat.chapeau}` : etat.table.map((t) => `${t.pos}. ${t.club} ${t.pts}`).join(' · ')}</p>}</div>{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'ancien ---------- */
const jeune = (q: ReturnType<typeof autrui>): ReturnType<typeof autrui> => ({ ...q, traits: { ...q.traits, cheveux: '#3a2a1e', coiffure: 'plat' as const } });
const CASIER: Record<ReponseCasier, { nom: string; effet: string }> = { casier: { nom: 'Lui rendre son casier', effet: 'Il arrive sur la liste du mercato, moins cher' }, jeunes: { nom: 'Lui confier les gamins', effet: 'Des jeunes mieux entraînés, et plus nombreux' }, non: { nom: 'Lui souhaiter bonne route', effet: 'Son casier est pris' } };
export function AncienEcran({ p, onChange, onFin }: Props) {
  const [v] = useState(() => ancienPresent(p)), [l] = useState(() => (v ? null : casierDemande(p))), a = v ?? l, [g, setG] = useState<GesteAncien | null>(null), [c, setC] = useState<ReponseCasier | null>(null), [fin, setFin] = useState(''), t = useRef(0); useEffect(() => { if (!a) onFin(); return () => clearTimeout(t.current); }, []);
  const [etat] = useState<EtatAccoude | null>(() => { if (!a) return null; const [pr, ...n] = a.nom.split(' '); void n; const [c1, c2] = couleurs(p), G = ['Tom', 'Léa', 'Nino', 'Sam', 'Zoé'], q = (i: number) => { const x = autrui(p, `ancien:petit${i}`, G[i]!, 'supporter', { type: 'joueur', haut: i % 2 ? c2 : c1, bas: '#22282b' }, 9); return { traits: { ...x.traits, barbe: 'aucune' as const, lunettes: false }, habit: x.habit }; }; return { graine: graineDe(p.clubId), couleurs: [c1, c2], sac: !v, lui: jeune(autrui(p, a.id, pr!, 'player', { type: 'training', haut: '#3f5c7a', bas: '#2c3440', echarpe: !!v }, 27)), moi: moiDe(p), petits: G.map((_, i) => q(i)) }; }); if (!a || !etat) return null;
  const envoyer = (x: GesteAncien | null) => { if (!x || g || !v) return; setG(x); const r = recevoirAncien(p, x); t.current = window.setTimeout(() => { setFin(r.texte); onChange(); }, 3400); }, repondre = (x: ReponseCasier) => { setC(x); const r = repondreCasier(p, a.id, x); t.current = window.setTimeout(() => { setFin(r.texte); onChange(); }, 1500); };
  const corps = (
    <Cadre titre={a.nom} sous={v ? a.club : 'Sans club'} sortie={g || c ? undefined : 'Plus tard'} fin={fin} bouton={v ? 'Regagner sa place' : 'Refermer la grille'} onFin={onFin}>
      {v ? <><h3 role="status">{insecable(g ? GESTES_ANCIEN[g].nom : a.etat === 'blesse' ? '« Genou en vacances. Je peux servir à quelque chose ? »' : '« Je passais. Vous avez repeint, ou c’est moi qui vieillis ? »')}</h3>{!g && <><p className="mots-note">Touchez où l’envoyer, il ne fera qu’une chose.</p><div className="entree-choix trois">{(Object.keys(GESTES_ANCIEN) as GesteAncien[]).map((k) => <button key={k} onClick={() => envoyer(k)}><strong>{GESTES_ANCIEN[k].nom}</strong><small>{GESTES_ANCIEN[k].effet}</small></button>)}</div></>}</>
        : <><h3 role="status">{insecable(c ? CASIER[c].nom : `« ${a.club} ne me garde pas. Mon casier, il est pris ? »`)}</h3>{!c && <div className="entree-choix trois">{(Object.keys(CASIER) as ReponseCasier[]).map((k) => <button key={k} onClick={() => repondre(k)}><strong>{CASIER[k].nom}</strong><small>{CASIER[k].effet}</small></button>)}</div>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`${a.nom} est de passage`}>
      <Scene<MondeAccoude> famille="accoude" cle={JSON.stringify(etat)} creer={(u) => u.creerAccoude(etat)} regler={(m) => m.regler({ geste: g, retour: c })} vif viser={(m, r) => envoyer(m.viser(r))} vue={(m) => (v ? m.vues.rail! : m.vues.sac!)} cleVue={v ? 'rail' : 'sac'} label="Un ancien joueur accoudé à la main courante" className="relief-plein" marge={marge(g || c || fin ? 200 : 340)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'ancien entraîneur en face ---------- */
export function CoachEcran({ p, onChange, onFin }: Props) {
  const [c] = useState(() => ancienCoachEnFace(p)), [ph, setPh] = useState<'avant' | 'dessin' | 'cache'>('avant'), [n, setN] = useState(0), [fin, setFin] = useState(''), [juste, setJuste] = useState<boolean | null>(null); useEffect(() => { if (!c) onFin(); }, []);
  useEffect(() => { if (ph !== 'dessin') return; const d0 = performance.now(), t = setInterval(() => { const k = (performance.now() - d0) / 1000; setN(Math.min(1, k / 2.3)); if (k > 3) { clearInterval(t); setPh('cache'); } }, 60); return () => clearInterval(t); }, [ph]);
  const [etat] = useState<EtatChevalet | null>(() => { if (!c) return null; const eux = deux(p, c.clubId); return { graine: graineDe(c.clubId), couleurs: couleurs(p), eux, plan: c.plan, lui: autrui(p, `coach:${c.nom}`, c.nom.split(' ')[0]!, 'staff', { type: 'training', haut: eux[0], bas: '#22282b' }, 52), joueurs: ['Marc', 'Tom', 'Greg'].map((x, i) => autrui(p, `banc:${i}`, x, 'player', { type: 'training', haut: eux[0], bas: '#22282b' }, 24)) }; }); if (!c || !etat) return null;
  const lire = (x: Plan) => { const r = lireCoach(p, x); setJuste(r.juste ?? false); setFin(r.texte); onChange(); };
  const corps = (
    <Cadre titre={c.nom} sous={p.pyramid.clubs[c.clubId]!.short} sortie={ph === 'avant' ? 'Le laisser' : undefined} fin={fin} bouton="Prévenir l’équipe" onFin={onFin}>
      {ph === 'avant' ? <><h3 role="status">Il connaît vos joueurs, vos corners et votre café. Il est en train de dessiner.</h3><p className="mots-note">Il retournera son tableau dès qu’il vous verra. Regardez bien les flèches.</p><button className="v2-primary" onClick={() => setPh('dessin')}>S’approcher sans bruit</button></>
        : ph === 'dessin' ? <h3 role="status">Il n’a pas levé la tête.</h3> : <><h3 role="status">« Président ! Toujours aussi discret. » Que préparait-il ?</h3><div className="entree-choix trois">{(Object.keys(PLANS) as Plan[]).map((x) => <button key={x} onClick={() => lire(x)}><strong>{PLANS[x].nom}</strong><small>{PLANS[x].parade}</small></button>)}</div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Votre ancien entraîneur, en face">
      <Scene<MondeChevalet> famille="chevalet" cle={JSON.stringify(etat)} creer={(u) => u.creerChevalet(etat)} regler={(m) => m.regler({ depuis: ph === 'avant' ? 0 : ph === 'dessin' ? n : 1, cache: ph === 'cache', juste })} vif vue={(m) => m.vues.banc!} cleVue="banc" label="Votre ancien entraîneur devant son tableau" className="relief-plein" marge={marge(ph === 'cache' && !fin ? 330 : 210)} repli={<><p className="mots-note">{PLANS[c.plan].dessin}.</p>{corps}</>}>{corps}</Scene>
    </div>
  );
}

/** « Le lundi » : dans la page des supporters, à côté de la mémoire du club. */
export function LundiCarte({ p }: { p: Partie }) {
  const a = p.lundi?.anciens.filter((x) => x.etat !== 'fini') ?? [], r = p.lundi?.rival, c = casierDemande(p);
  return (
    <Card title="Le lundi">
      <ul className="v2-ecoles">
        <li><div><strong>Le journal</strong><small>{insecable(photoPromise(p) ? `Lundi prochain en une : ${SUJETS_UNE[photoPromise(p)!].nom.toLowerCase()}` : 'Quatre pages, de l’encre sur les doigts')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'journal' })}>Lire</button></li>
        {a.map((x) => <li key={x.id}><div><strong>{x.nom}</strong><small>{insecable(`${x.club} · ${x.faits.at(-1)?.texte ?? ''}`)}</small></div>{c?.id === x.id && <button className="v2-ghost" onClick={() => allerA({ quoi: 'ancien' })}>Lui répondre</button>}</li>)}
        {r && <li><div><strong>{r.nom}</strong><small>{insecable(`Votre ancien entraîneur est à ${p.pyramid.clubs[r.clubId]?.short ?? '?'}${r.juste ? `, son tableau lu ${r.juste} fois` : ''}`)}</small></div></li>}
      </ul>
    </Card>
  );
}
