/** La promenade : le président à pied dans son club, l'heure qui avance, et les gens à qui parler. */
import { useEffect, useRef, useState } from 'react';
import { aborder, decisionsOuvertes, estPrenomFeminin, METEO, motPassant, passants, portraitOf, prochainRendezVous, repondrePassant, selonClub, vivreUnJour, type Partie, type Passant } from '@president-fc/engine';
import { animationsReduites } from '../reglages.ts';
import { allerA, demanderOnglet } from '../nav.ts';
import { dateCourte } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import { moiDe } from '../moi.ts';
import type { Croise } from './balade.ts';
import type { Endroit, MondeClub } from './club.ts';
import { empreinte, etatClub, type EtatClub } from './etat.ts';
import { Icone, Scene, useUsine, type Repere } from './Relief.tsx';

type Menu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
/** Heures de jeu par seconde : on se promène, ou on laisse filer la journée. */
const ALLURES = [0, 1 / 22, 1 / 3.2], MATIN = 8, NUIT = 22.5;
const PORTES: [Endroit, string, string, Menu, string][] = [['buvette', 'biere', 'Buvette', 'club', 'buvette'], ['vestiaire', 'maillot', 'Vestiaire', 'effectif', 'vestiaire'], ['bureau', 'bureau', 'Bureau', 'president', 'vous'], ['jeunes', 'ballon', 'École des jeunes', 'club', 'jeunes'], ['tribune', 'public', 'Supporters', 'club', 'supporters']];
const LIEUX: Record<Passant['lieu'], string> = { pelouse: 'sur la pelouse', buvette: 'à la buvette', vestiaire: 'près du vestiaire', bureau: 'au secrétariat', tribune: 'au bord du terrain', jeunes: 'au terrain d’entraînement', parking: 'près du parking', village: 'dans la rue' };
const CIVILS = ['#e8e2d0', '#5a6b4a', '#8a6b45', '#6b4a5a', '#41566b', '#a0573f'];

const croiser = (p: Partie, l: Passant[]): Croise[] => l.map((x, i) => {
  const t = portraitOf(`${p.seed}:${x.visage}`, { kind: x.genre, ...(x.genre !== 'player' && estPrenomFeminin(x.nom) ? { femme: true } : {}) }), c = p.pyramid.clubs[p.clubId]!.colors;
  return { id: x.id, lieu: x.lieu, de: x.de, a: x.a, haut: x.tenue === 'club' ? c[0] : x.tenue === 'travail' ? '#d9822b' : CIVILS[(i * 5 + x.nom.length) % CIVILS.length]!, bas: x.tenue === 'travail' ? '#3d4a55' : '#2c3440', peau: t.skin, cheveux: t.hairColor };
});
const horloge = (h: number) => `${Math.floor(h)} h ${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`;
/** Ce qui oblige vraiment à redessiner le stade pendant la promenade : un chantier fini, pas trois points d'usure. */
const structure = (e: EtatClub) => JSON.stringify([e.assises, e.debout, Object.values(e.inst).map((x) => x.niveau), e.chantiers.map((x) => [x.ou, x.etape]), e.friteuse, e.equipements, e.decor, e.fete, e.maison]);

/** L'heure et l'endroit où l'on reprend après avoir regardé l'entraînement. */
let reprise: { jour: string; heure: number; ou: [number, number] | undefined } | null = null;

export function BaladeEcran({ p, onChange, onFin, onSeance, go }: { onSeance: () => void; p: Partie; onChange: (t?: string) => void; onFin: () => void; go: (m: Menu) => void }) {
  const u = useUsine(), e = etatClub(p), l = passants(p), c = p.pyramid.clubs[p.clubId]!, matchCeJour = prochainRendezVous(p)?.date === p.date;
  const cadre = useRef({ s: structure(e), cle: empreinte(e) }); if (cadre.current.s !== structure(e)) cadre.current = { s: structure(e), cle: empreinte(e) };
  const ici = useRef(reprise?.jour === `${p.seed}:${p.date}` ? reprise : null), heure = useRef(ici.current?.heure ?? 9), ou = useRef<[number, number] | undefined>(ici.current?.ou), mondeRef = useRef<MondeClub | null>(null), jour = useRef(''), allureRef = useRef(1), parleRef = useRef<string | null>(null), nuit = useRef(false);
  const [allure, setAllure0] = useState(1), [affichee, setAffichee] = useState(heure.current), [avec, setAvec] = useState<string | null>(null), [reponse, setReponse] = useState<string | null>(null), [mot, setMot] = useState<string | null>(null), [but, setBut] = useState<string | null>(null);
  const boite = useRef<HTMLDivElement>(null);
  const setAllure = (n: number) => { allureRef.current = n; setAllure0(n); };
  useEffect(() => { reprise = null; boite.current?.focus({ preventScroll: true }); return () => { mondeRef.current?.balade.sortir(); }; }, []);
  useEffect(() => { if (!mot) return; const t = setTimeout(() => setMot(null), 5200); return () => clearTimeout(t); }, [mot]);

  const rencontrer = (id: string) => { parleRef.current = id; mondeRef.current?.balade.parler(id); setBut(null); setReponse(null); setAvec(id); };
  const quitterPersonne = () => { parleRef.current = null; mondeRef.current?.balade.parler(null); setAvec(null); setReponse(null); };
  const demain = () => {
    if (nuit.current) return; nuit.current = true;
    const decisions = decisionsOuvertes(p).length, n = p.nouvelles.length, a = vivreUnJour(p);
    heure.current = MATIN; setAffichee(MATIN); quitterPersonne(); setBut(null);
    const plus = decisionsOuvertes(p).length > decisions, neuf = p.nouvelles.slice(n).filter((x) => x.type === 'club' || x.type === 'saison').at(-1)?.texte;
    if (a.arret === 'nouvelle-saison' || a.arret === 'fin') { onChange(); onFin(); return; }
    if (a.arret === 'jour-de-match' || a.arret === 'reunion' || plus) setAllure(1);
    setMot(a.arret === 'jour-de-match' ? 'Jour de match.' : a.arret === 'reunion' ? 'Le comité vous attend.' : plus ? 'Une décision vous attend à l’accueil.' : neuf ?? null);
    onChange(); nuit.current = false;
  };
  const demainRef = useRef(demain); demainRef.current = demain;
  const vers = (id: string) => { const b = mondeRef.current?.balade; if (!b) return; if (avec) quitterPersonne(); b.vers(id); setBut(id); };
  const assister = () => { reprise = { jour: `${p.seed}:${p.date}`, heure: heure.current, ou: ou.current }; onSeance(); };
  const soir = e.entrainement && affichee >= 17.5 && affichee < 21;
  const sortirVers = (menu: Menu, onglet: string) => { demanderOnglet(onglet); onFin(); go(menu); };

  const regler = (m: MondeClub) => {
    m.regler(e); if (!m.match.actif) m.remplir(0);
    mondeRef.current = m; m.balade.surRencontre = rencontrer; m.balade.ecole = l.some((x) => x.lieu === 'jeunes' && x.de === 13);
    const cle = `${p.clubId}:${p.date}`;
    if (!m.balade.actif) {
      m.balade.entrer(croiser(p, l), { ...moiDe(p), couleurs: [...c.colors] as [string, string] }, heure.current, ou.current);
    } else if (jour.current !== cle) m.balade.gens(croiser(p, l), heure.current);
    jour.current = cle; m.heure = heure.current;
  };
  const suivre = (m: MondeClub): NonNullable<ReturnType<NonNullable<Parameters<typeof Scene<MondeClub>>[0]['suivre']>>> => (rig, dt) => {
    if (!parleRef.current && !nuit.current) heure.current = Math.min(NUIT, heure.current + dt * ALLURES[allureRef.current]!);
    m.heure = heure.current; ou.current = m.balade.ici();
    m.balade.camera(rig, animationsReduites() ? 1 : dt, u?.depuisGeste() ?? 9);
    const pas = Math.floor(heure.current * 6) / 6;
    setAffichee((x) => (x === pas ? x : pas));
    if (heure.current >= NUIT && !nuit.current) { if (matchRef.current) { heure.current = MATIN; } else setTimeout(() => demainRef.current()); }
  };
  const matchRef = useRef(matchCeJour); matchRef.current = matchCeJour;

  const presents = l.filter((x) => affichee >= x.de && affichee < x.a).sort((a, b) => Number(b.attend) - Number(a.attend)), autres = l.filter((x) => affichee < x.de).sort((a, b) => a.de - b.de);
  const parle = l.find((x) => x.id === avec), echange = parle && reponse === null ? aborder(p, parle.id) : null;
  const reperes: Repere<MondeClub>[] = avec ? [] : [
    ...presents.map((x) => ({ id: x.id, ton: x.attend ? 'or' as const : 'nom' as const, on: but === x.id, label: `${x.nom}, ${x.role} : aller lui parler`, at: (m: MondeClub) => m.balade.tete(x.id), contenu: x.attend ? <><span className="r">!</span>{x.nom.split(' ')[0]}</> : <span style={{ '--c': c.colors[0] } as React.CSSProperties}>{x.nom.split(' ')[0]}</span>, onClick: () => vers(x.id) })),
    ...PORTES.map(([lieu, icone, nom, menu, onglet]) => ({ id: `porte-${lieu}`, label: lieu === 'jeunes' && soir ? 'Entraînement : y assister' : `${nom} : entrer`, at: (m: MondeClub) => { const a = m.at[lieu]; return m.balade.distance(a[0], a[2]) < 27 ? a : null; }, contenu: <><span className="r"><Icone n={icone} /></span>{lieu === 'buvette' ? selonClub(p, 'Buvette', 'Bars') : lieu === 'jeunes' && soir ? 'Entraînement' : nom}</>, onClick: () => (lieu === 'jeunes' && soir ? assister() : sortirVers(menu, onglet)) })),
    { id: 'porte-maison', label: 'Chez vous : entrer', at: (m) => { const a = m.at.maison; return m.balade.distance(a[0], a[2]) < 27 ? a : null; }, contenu: <><span className="r"><Icone n="maison" /></span>Chez vous</>, onClick: () => { onFin(); allerA({ quoi: 'maison' }); } },
  ];
  return (
    <div className="relief-balade" ref={boite} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Promenade dans le club" onKeyDown={(k) => { if (k.key === 'Escape') { if (avec) quitterPersonne(); else onFin(); } }}>
      <Scene<MondeClub>
        famille="club" cle={cadre.current.cle} creer={(x) => x.creerClub(e)} regler={regler} vue={(m) => m.vues.pied!} cleVue="pied" vif
        suivre={suivre} toucher={(m, x, z) => { if (parleRef.current) return; setBut(null); m.balade.aller(x, z); }}
        reperes={reperes} label="Votre club, à hauteur d’homme" className="relief-plein" repli={null} marge={() => (avec ? (innerWidth < 900 ? [0, 300] : [320, 0]) : [0, -90])}
      >
        <div className="relief-hud">
          <div><small>{dateCourte(p.date)} · {METEO[e.meteo].nom.toLowerCase()}</small><strong>{horloge(affichee)}</strong></div>
          <div className="allure" role="group" aria-label="Passage du temps">
            {([['Arrêter l’heure', 'M8 5v14M16 5v14'], ['Laisser couler le temps', 'M8 5l9 7-9 7z'], ['Accélérer', 'M4 5l7 7-7 7zM12 5l7 7-7 7z']] as const).map(([nom, d], i) => <button key={nom} aria-label={nom} aria-pressed={allure === i} onClick={() => setAllure(i)}><svg className="relief-i" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg></button>)}
          </div>
          <button className="sortir" onClick={onFin}>Rentrer</button>
        </div>
        {mot && <div className="relief-mot" role="status">{mot}</div>}
        {!avec && (
          <div className="relief-gens">
            {matchCeJour && <button className="or" onClick={onFin}><span><strong>Jour de match</strong><small>Rentrer pour le jouer</small></span></button>}
            {presents.map((x) => <button key={x.id} aria-pressed={but === x.id} className={x.attend ? 'attend' : ''} onClick={() => vers(x.id)}><Visage p={p} id={x.visage} nom={x.nom} genre={x.genre} taille={40} /><span><strong>{x.nom.split(' ')[0]}</strong><small>{x.role}, {LIEUX[x.lieu]}</small></span></button>)}
            {!presents.length && <p>Personne pour l’instant{autres[0] ? `. ${autres[0].nom.split(' ')[0]} arrive vers ${autres[0].de} h.` : '. Le club est fermé pour la nuit.'}</p>}
            {!matchCeJour && <button onClick={demain}><span><strong>Demain</strong><small>Passer au jour suivant</small></span></button>}
          </div>
        )}
        {parle && (
          <div className="relief-panneau relief-parole" role="group" aria-label={`Conversation avec ${parle.nom}`}>
            <div className="tete"><Visage p={p} id={parle.visage} nom={parle.nom} genre={parle.genre} taille={58} /><div><h3>{parle.nom}</h3><p>{parle.role}{motPassant(p, parle.id) ? ` · ${motPassant(p, parle.id).toLowerCase()}` : ''}</p></div><button className="x" aria-label="Fermer" onClick={quitterPersonne}>✕</button></div>
            <p className="dit" role="status">{reponse ?? echange?.dit}</p>
            <div className="choix">
              {reponse === null && echange?.reponses.map((t, i) => <button key={t} onClick={() => { const r = repondrePassant(p, parle.id, i); setReponse(r.texte); onChange(); }}>{t}</button>)}
              {(reponse !== null || !echange?.reponses.length) && <button className="go" onClick={quitterPersonne}>Continuer la promenade</button>}
            </div>
          </div>
        )}
      </Scene>
    </div>
  );
}
