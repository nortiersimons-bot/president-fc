/** Le club et ceux qui l'entourent : s'asseoir à la maison de repos, tenir la table de la collecte de sang, et ramer quand la rivière sort. */
import { useEffect, useRef, useState } from 'react';
import {
  coutRefuge, crueAFaire, crueEnCours, demandeSang, donneursSang, finirCrue, finirSang, manqueBuvette, motsResident, obstacleRepos, ouvrirRefuge, PORTES, promesseRepos, reagir, repondreSang, RESIDENTS, sangDuJour, TOURS_CRUE, visiterRepos, VISITES_REPOS,
  type Partie, type Porte, type Resident,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatCrue, MondeCrue } from './crue.ts';
import type { EtatDon, MondeDon } from './don.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { Scene } from './Relief.tsx';
import { animationsReduites } from '../reglages.ts';
import type { EtatSalon, MondeSalon } from './salon.ts';

type Qui = ReturnType<typeof autrui>;
const quelquun = (p: Partie, id: string, nom: string, age: number, haut: string, type: 'veste' | 'pull' | 'training' = 'pull', echarpe = false): Qui => { const q = autrui(p, id, nom, 'supporter', { type, haut, bas: '#2c3440', echarpe }, age), dame = ['Sophie', 'Monique', 'Ginette', 'Chantal', 'Josiane'].includes(nom); return { ...q, traits: { ...q.traits, ...(age > 60 ? { cheveux: '#dedad2', coiffure: dame ? 'chignon' : 'degarni' } : dame ? {} : { coiffure: 'plat' }) } as Qui['traits'] }; };

/* ---------- La maison de repos ---------- */
const EUX: Resident[] = ['gardien', 'cuisiniere', 'delegue'];
export function ReposEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleRepos(p) === null), [rep, setRep] = useState<Partial<Record<Resident, 0 | 1 | 2>>>({}), [c, setC] = useState<Resident | null>(null), [dit, setDit] = useState(''), [fin, setFin] = useState(''), [humeur, setHumeur] = useState(0); useEffect(() => { if (!ok) onFin(); }, []);
  const [etat] = useState<EtatSalon>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), boite: !p.entraide?.repos?.boite, moi: moiDe(p), gens: [quelquun(p, 'repos:g', 'Marcel', 78, '#4b5a6d', 'pull', true), quelquun(p, 'repos:c', 'Ginette', 81, '#a05a6a'), quelquun(p, 'repos:d', 'Gaston', 84, '#5a5346', 'veste')] })); if (!ok) return null;
  const vus = Object.keys(rep) as Resident[], choisir = (x: Resident | null) => { if (!x || fin || x === c) return; if (rep[x] === undefined && vus.length >= VISITES_REPOS) return; setC(x); setDit(''); setHumeur(0); }, m = c ? motsResident(p, c) : null;
  const dire = (i: 0 | 1 | 2) => { const t = reagir(p, c!, i), n = { ...rep, [c!]: i }; setRep(n); setDit(t); setHumeur(/journal|fenêtre/.test(t) ? -1 : 1); }, partir = () => { const r = visiterRepos(p, rep); setC(null); setFin(r.texte); onChange(); }, plein = vus.length >= VISITES_REPOS;
  const corps = (
    <Cadre titre={c ? RESIDENTS[c].nom : 'La maison de repos'} sous={c ? RESIDENTS[c].role : plein ? 'Le goûter' : `${VISITES_REPOS - vus.length} visite${VISITES_REPOS - vus.length > 1 ? 's' : ''}`} sortie={vus.length ? undefined : 'Une autre fois'} fin={fin} bouton="Reprendre la voiture" onFin={onFin}>
      <h3 role="status">{insecable(dit || (m ? `« ${m.dit} »` : plein ? 'La cloche du goûter. On ne discute pas avec la cloche.' : vus.length ? 'Encore le temps de s’asseoir une fois.' : 'Trois fauteuils, une chaise. Le goûter sonne dans une heure.'))}</h3>
      {c && !dit ? <div className="entree-choix">{m!.choix.map((t, i) => <button key={t} onClick={() => dire(i as 0 | 1 | 2)}><strong>{t}</strong></button>)}</div>
        : plein ? <button className="v2-primary" onClick={partir}>Prendre une part de tarte</button>
          : c ? <button className="v2-ghost clair" onClick={() => { setC(null); setDit(''); }}>Se lever</button> : <><p className="mots-note">Touchez quelqu’un pour vous asseoir près de lui.</p>{vus.length > 0 && <button className="v2-ghost clair" onClick={partir}>Y aller, il se fait tard</button>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="À la maison de repos">
      <Scene<MondeSalon> famille="salon" cle={JSON.stringify(etat)} creer={(u) => u.creerSalon(etat)} regler={(w) => w.regler({ choisi: c, vus, humeur })} vif viser={(w, r) => choisir(w.viser(r))} vue={(w) => w.vues.salon!} cleVue="salon" label="Trois résidents dans leurs fauteuils" className="relief-plein" marge={marge(fin ? 190 : c && !dit ? 310 : 210)} repli={<>{!fin && !c && <div className="live-places corps">{EUX.map((k) => <button key={k} disabled={plein} onClick={() => choisir(k)}>{RESIDENTS[k].nom}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- La collecte de sang ---------- */
export function SangEcran({ p, onChange, onFin }: Props) {
  const [d] = useState(() => demandeSang(p)), [fin, setFin] = useState(''), [jour] = useState(() => (sangDuJour(p) ? true : false)); useEffect(() => { if (!jour && !d) onFin(); }, []); const [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [ch, setCh] = useState([-2, -2, -2, -2]), [n, setN] = useState({ bien: 0, tombes: 0, reste: 30 }), jeu = useRef({ ch: [-2, -2, -2, -2], qui: [0, 1, 2, 3], but: [0, 0, 0, 0], libre: [.4, 1.4, 2.6, 3.8], bien: 0, tombes: 0, passe: 0, suite: 4 });
  const [etat] = useState<EtatDon>(() => { const N = ['Marc', 'Josiane', 'Philippe', 'Chantal', 'Luc', 'Sophie', 'Greg', 'Monique'], H = ['#4b6a7d', '#a0644a', '#5e7a5a', '#7a4c5e', '#3f4c5e', '#8a7a4a', '#22282f', '#6b5a7a']; return { graine: graineDe(p.clubId), couleurs: couleurs(p), moitie: p.entraide?.sang?.accord?.salle === 'moitie', gens: N.map((x, i) => quelquun(p, `sang:${x}`, x, 28 + i * 4, H[i]!)), lits: ['Steve', 'Ginette', 'Tom'].map((x, i) => quelquun(p, `lit:${x}`, x, 30 + i * 9, H[i + 2]!)) }; }), [total] = useState(() => (jour ? donneursSang(p) : 0));
  const finir = (k: number) => { const r = finirSang(p, k); setPh('fini'); setFin(r.texte); onChange(); };
  useEffect(() => {
    if (ph !== 'jeu') return; const j = jeu.current; let vu = performance.now();
    const t = setInterval(() => { const m = performance.now(), dt = Math.min(260, m - vu) / 1000; vu = m; j.passe += dt;
      for (let i = 0; i < 4; i++) { const v = j.ch[i]!; if (v === -2) { j.libre[i]! -= dt; if (j.libre[i]! <= 0 && j.passe < 26) { j.ch[i] = 0; j.but[i] = -(1 + Math.random() * 2.6); j.qui[i] = [0, 1, 2, 3, 4, 5, 6, 7].find((x) => !j.qui.some((y, k) => y === x && k !== i && j.ch[k]! > -2) && x !== j.qui[i]) ?? i; } } else if (v >= 0 && v < 1) { j.but[i]! += dt; if (j.but[i]! > 0) j.ch[i] = Math.min(1, j.but[i]! / (4.2 - Math.min(1.6, j.passe / 16))); if (j.ch[i]! >= 1) { j.ch[i] = 2; j.tombes++; j.libre[i] = 2.2; } } else { j.libre[i]! -= dt; if (j.libre[i]! <= 0) { j.ch[i] = -2; j.libre[i] = .7 + Math.random() * 1.2; } } }
      setCh([...j.ch]); setN({ bien: j.bien, tombes: j.tombes, reste: Math.max(0, Math.ceil(30 - j.passe)) }); if (j.passe >= 30) { clearInterval(t); finir(j.bien / Math.max(1, j.bien + j.tombes)); } }, 90); return () => clearInterval(t);
  }, [ph]); if (!jour && !d) return null;
  const servir = (i: number | null) => { const j = jeu.current; if (i === null || ph !== 'jeu' || !(j.ch[i]! > .12 && j.ch[i]! < 1)) return; j.ch[i] = -1; j.libre[i] = 1.5; j.bien++; setCh([...j.ch]); };
  const repondre = (r: 'toute' | 'moitie' | 'non') => { const x = repondreSang(p, r); setFin(x.texte); onChange(); };
  const corps = !jour ? (
    <Cadre titre="La collecte de sang" sous={d ? dateCourte(d.jour) : 'Merci'} sortie="Plus tard" fin={fin} bouton="Refermer la porte" onFin={onFin}>
      <h3 role="status">Ils cherchent une salle pour un soir. La vôtre a l’eau chaude et des gaufres.</h3>
      <div className="entree-choix"><button onClick={() => repondre('toute')}><strong>Toute la salle</strong><small>{insecable(`Le bar reste fermé : ${euros(manqueBuvette(p, 'toute'))} de moins`)}</small></button><button onClick={() => repondre('moitie')}><strong>La moitié, avec un rideau</strong><small>{insecable(`Le bar tourne à moitié : ${euros(manqueBuvette(p, 'moitie'))} de moins`)}</small></button><button onClick={() => repondre('non')}><strong>Pas chez nous</strong></button></div>
    </Cadre>
  ) : (
    <Cadre titre="La collecte de sang" sous={ph === 'jeu' ? `${n.reste} s · ${n.tombes} par terre` : `${total} donneurs`} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Empiler les chaises" onFin={onFin}>
      {ph === 'avant' ? <><h3 role="status">Vous tenez la table des gaufres. Les plus costauds tombent les premiers.</h3><p className="mots-note">Quelqu’un verdit ? Touchez-le avant qu’il ne glisse.</p><button className="v2-primary" onClick={() => { if (animationsReduites()) finir(.9); else setPh('jeu'); }}>Nouer le tablier</button></>
        : <h3 role="status">{insecable(n.tombes ? `Votre arrière droit est par terre. Il dira qu’il a glissé.` : n.bien ? `${n.bien} gaufre${n.bien > 1 ? 's' : ''} au bon moment.` : 'Ils sourient tous. Méfiez-vous.')}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La collecte de sang">
      <Scene<MondeDon> famille="don" cle={JSON.stringify(etat)} creer={(u) => u.creerDon(etat)} regler={(m) => m.regler({ chaises: jour ? (ph === 'avant' ? [0, 0, 0, 0] : ch) : [-2, -2, -2, -2], qui: jeu.current.qui })} vif viser={(m, r) => servir(m.viser(r))} vue={(m) => m.vues.salle!} cleVue="salle" label="Des lits au fond, quatre chaises devant" className="relief-plein" marge={marge(fin ? 200 : jour ? (ph === 'jeu' ? 130 : 210) : 300)} repli={<>{ph === 'jeu' && <div className="live-places corps">{ch.map((v, i) => <button key={i} disabled={!(v > .12 && v < 1)} onClick={() => servir(i)}>{`Chaise ${i + 1}`}</button>)}</div>}{corps}</>}>{ph === 'jeu' && <span hidden className="don-chaises" data-chaises={ch.map((v) => v.toFixed(2)).join(',')} />}{corps}</Scene>
    </div>
  );
}

/* ---------- La crue ---------- */
const PORTES_L: Porte[] = ['dame', 'boulangerie', 'ecole', 'garage', 'famille'];
export function CrueEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => crueAFaire(p)), [ouvert, setOuvert] = useState(() => !!crueEnCours(p)?.ouvert), [refuse, setRefuse] = useState(false), [aidees, setAidees] = useState<Porte[]>([]), [ici, setIci] = useState<Porte | null>(null), [c, setC] = useState<Porte | null>(null), [dit, setDit] = useState(''), [fin, setFin] = useState(''), t = useRef(0); useEffect(() => { if (!ok) onFin(); return () => clearTimeout(t.current); }, []);
  const [etat] = useState<EtatCrue>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), equipe: [quelquun(p, 'crue:a', 'Luc', 27, couleurs(p)[0], 'training'), quelquun(p, 'crue:b', 'Marc', 33, '#c98d3a')], dame: quelquun(p, 'crue:dame', 'Ginette', 79, '#7a4c5e') })); if (!ok) return null;
  const pris = aidees.reduce((n, x) => n + PORTES[x].tours, 0), reste = TOURS_CRUE - pris, choisir = (x: Porte | null) => { if (!x || ici || fin || !(ouvert || refuse) || aidees.includes(x) || reste <= 0) return; setC(x); setDit(''); };
  const ramer = () => { const x = c!; if (PORTES[x].tours > reste) return; setIci(x); setDit(''); t.current = window.setTimeout(() => { setAidees((l) => [...l, x]); setIci(null); setC(null); setDit(PORTES[x].aidee); }, 2200 * PORTES[x].tours); }, terminer = () => { const r = finirCrue(p, aidees); setFin(r.texte); onChange(); }, peut = PORTES_L.some((x) => !aidees.includes(x) && PORTES[x].tours <= reste);
  const corps = (
    <Cadre titre={c && !fin ? PORTES[c].nom : 'La rivière est sortie'} sous={fin ? 'La décrue' : !(ouvert || refuse) ? 'On frappe' : reste > 0 ? `${reste} demi-journée${reste > 1 ? 's' : ''}` : 'La nuit tombe'} sortie={ouvert || refuse ? undefined : 'Plus tard'} fin={fin} bouton="Rincer les bottes" onFin={onFin}>
      {!(ouvert || refuse) ? <><h3 role="status">Quinze personnes devant le clubhouse, avec des sacs et un perroquet.</h3><div className="entree-choix"><button onClick={() => { const r = ouvrirRefuge(p, 'tout'); if (r.ok) { setOuvert(true); onChange(); } setDit(r.texte); }}><strong>{insecable(`Ouvrir tout le club, ${euros(coutRefuge(p, 'tout'))}`)}</strong><small>Matelas, douches, soupe</small></button><button onClick={() => { const r = ouvrirRefuge(p, 'salle'); if (r.ok) { setOuvert(true); onChange(); } setDit(r.texte); }}><strong>{insecable(`Ouvrir la buvette, ${euros(coutRefuge(p, 'salle'))}`)}</strong><small>Du café et des chaises</small></button><button onClick={() => { setRefuse(true); setDit('La commune ouvre la salle des fêtes. Reste la barque, au hangar.'); }}><strong>Les envoyer à la salle des fêtes</strong></button></div></>
        : c && !ici ? <><h3 role="status">{insecable(PORTES[c].dit)}</h3><p className="mots-note">{PORTES[c].tours > reste ? 'Il faudrait deux demi-journées. Il n’en reste qu’une.' : PORTES[c].tours > 1 ? 'Deux demi-journées de pompe. L’eau n’attendra pas ailleurs.' : 'Une demi-journée, avec tout le monde.'}</p><button className="v2-primary" disabled={PORTES[c].tours > reste} onClick={ramer}>Y aller</button></>
          : <><h3 role="status">{insecable(ici ? 'La pompe tousse, puis elle avale.' : dit || 'L’équipe a trouvé une barque. Par où commencer ?')}</h3>{!ici && (peut ? <p className="mots-note">Touchez une maison. Vous ne les sauverez pas toutes.</p> : <button className="v2-primary" onClick={terminer}>Regarder l’eau descendre</button>)}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La crue">
      <Scene<MondeCrue> famille="crue" cle={JSON.stringify(etat)} creer={(u) => u.creerCrue(etat)} regler={(m) => m.regler({ ici, aidees, niveau: pris, choisi: c, fini: !!fin })} vif viser={(m, r) => choisir(m.viser(r))} vue={(m) => m.vues.rue!} cleVue="rue" label="Cinq maisons dans l’eau, une barque" className="relief-plein" marge={marge(!(ouvert || refuse) ? 330 : 210)} repli={<>{(ouvert || refuse) && !fin && <div className="live-places corps">{PORTES_L.filter((x) => !aidees.includes(x)).map((x) => <button key={x} disabled={!!ici} onClick={() => choisir(x)}>{PORTES[x].nom}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/** « Autour du club » : dans la page de la commune, avec ceux qui n'ont pas oublié. */
export function EntraideCarte({ p }: { p: Partie }) {
  const o = obstacleRepos(p), pr = promesseRepos(p), d = demandeSang(p), s = p.entraide?.sang, m = p.entraide?.merci ?? [], r = p.entraide?.repos;
  return (
    <Card title="Donner un coup de main">
      <ul className="v2-ecoles">
        <li><div><strong>La maison de repos</strong><small>{insecable(pr ? `Odette vous attend avant le ${dateCourte(pr)}` : o ?? (r ? 'Vos fauteuils habituels vous attendent' : 'D’anciens du club y regardent passer les dimanches'))}</small></div><button className="v2-ghost" disabled={!!o} onClick={() => allerA({ quoi: 'repos' })}>Y passer</button></li>
        {(d || s?.accord || !!s?.poches) && <li><div><strong>La collecte de sang</strong><small>{insecable(d ? 'Une demande attend votre réponse' : s?.accord ? `Au clubhouse le ${dateCourte(s.accord.jour)}` : `${s!.poches} poches données chez nous, ${s!.habitues} habitués`)}</small></div>{(d || sangDuJour(p)) && <button className="v2-ghost" onClick={() => allerA({ quoi: 'sang' })}>{d ? 'Répondre' : 'Y aller'}</button>}</li>}
        {crueAFaire(p) && <li><div><strong>La rivière est sortie</strong><small>Le bas du village a de l’eau aux genoux</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'crue' })}>Y aller</button></li>}
        {m.slice(-5).map((x) => <li key={x.porte + x.date}><div><strong>{PORTES[x.porte].nom}</strong><small>{insecable(x.quoi)}</small></div></li>)}
        {r?.recette && <li><div><strong>Les boulettes d’Odette</strong><small>À la carte de la buvette depuis votre visite</small></div></li>}
      </ul>
    </Card>
  );
}
