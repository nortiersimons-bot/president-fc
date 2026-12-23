/** Le vestiaire du président : les numéros, le brassard, la charte et les murs ; le conseil de discipline ; le souper du vendredi. */
import { vibrer } from '../vibration.ts';
import { useEffect, useRef, useState } from 'react';
import {
  amenagerVestiaire, assurerVestiaire, assurerVie, amendeConseil, candidatsCapitaine, capitaineElu, conflitEnCours, conseilEnCours, convives, decorVestiaire, donnerNumero, ecouterConvive, ecrireAuMur, enPro, hommageAuNumero, HISTOIRES_MAX, imposerCapitaine, interroger, juger, MENUS, monEffectif, motCharte, motFaute, NUMEROS_ROIS, numerosDe, portraitOf,
  PHRASES_MUR, prixRepas, prixVestiaire, REGLES, REGLES_MAX, retirerNumero, servirRepas, signerCharte, trancherConflit, votePossible, voterCapitaine, type Conseil, type Menu, type ObjetVestiaire, type Partie, type Regle, type Resultat, type Sanction, type Vote,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable, POSTES } from '../ui.tsx';
import { CLE_VESTIAIRE, joueursAssis, vestiaireDe } from './Ecrans.tsx';
import { graineDe } from './etat.ts';
import type { MondeVestiaire } from './lieux.ts';
import { Icone, Scene } from './Relief.tsx';
import type { EtatTable, MondeTable } from './table.ts';
import type { EtatTablee, MondeTablee } from './tablee.ts';

interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];

/* ---------- Dans le vestiaire ---------- */
type Onglet = 'numeros' | 'capitaine' | 'charte' | 'murs';
const ONGLETS: [Onglet, string, Parameters<typeof Icone>[0]['n']][] = [['numeros', 'Numéros', 'maillot'], ['capitaine', 'Brassard', 'pied'], ['charte', 'Charte', 'carnet'], ['murs', 'Les murs', 'chantier']];
const OBJETS: [ObjetVestiaire, string, string][] = [['bois', 'Casiers en bois', 'Un par joueur'], ['lumineux', 'Casiers éclairés', 'Comme chez les pros'], ['couleurs', 'Bas de mur peint', 'Aux couleurs du club'], ['rayures', 'Mur rayé', 'Du sol au plafond'], ['massage', 'Table de massage', 'Des jambes reposées'], ['sono', 'Grosse enceinte', 'De la musique avant le match']];
export function CabineEcran({ p, onChange, onFin, onglet }: Props & { onglet?: Onglet }) {
  // Les places ne bougent pas pendant la visite.
  const [l] = useState(() => joueursAssis(p)), [o, setO] = useState<Onglet>(onglet ?? 'numeros'), [sel, setSel] = useState(-1), [mot, setMot] = useState(''), [, redraw] = useState(0), [vote, setVote] = useState<Vote | null>(null), [lus, setLus] = useState(0), [regles, setRegles] = useState<Regle[]>([]), [phrase, setPhrase] = useState(decorVestiaire(p).phrase), bande = useRef<HTMLDivElement>(null);
  const nums = numerosDe(p), d = decorVestiaire(p), conflit = conflitEnCours(p), hommage = hommageAuNumero(p), v = assurerVestiaire(p), nom = (id: string) => p.players[id]!.lastName, rang = (id: string) => l.findIndex((x) => x.id === id), choisi = l[sel], [cands] = useState(() => candidatsCapitaine(p)), ch = p.cabine?.charte;
  const faire = (r: Resultat) => { setMot(r.texte); onChange(); redraw((x) => x + 1); return r.ok; }, aller = (x: Onglet) => { setO(x); setSel(-1); setMot(''); };
  const compte = vote ? vote.voix.slice(0, lus) : [], voix = (id: string) => compte.filter((x) => x.pour === id).length, depouille = !!vote && lus >= vote.voix.length;
  useEffect(() => { if (!vote || depouille) return; const t = setTimeout(() => setLus((n) => (animationsReduites() ? vote.voix.length : n + 1)), lus ? 420 : 900); return () => clearTimeout(t); }, [vote, lus]);
  useEffect(() => { const b = bande.current?.querySelector<HTMLElement>('[aria-pressed=true]'); if (b && bande.current) bande.current.scrollLeft = b.offsetLeft - bande.current.clientWidth / 2 + 24; }, [sel, o]);
  const liens: [number, number, 1 | -1][] = o === 'numeros' && conflit ? [[rang(conflit.a), rang(conflit.b), -1]] : o === 'capitaine' && vote ? compte.filter((x) => x.de !== x.pour).map((x) => [rang(x.de), rang(x.pour), 1]) : [];
  const parNum = new Map(Object.entries(nums).map(([id, n]) => [n, id])), cap = v.capitaine && p.players[v.capitaine] ? v.capitaine : null, phase = o === 'capitaine' && !vote && votePossible(p);
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{ONGLETS.find((x) => x[0] === o)![1]}</strong><b>{euros(assurerVie(p).caisse)}</b></div><button onClick={onFin}>Sortir</button></div>
      <div className="mots-bas entree cabine">
        {mot && <p className="panne-mot" role="status">{insecable(mot)}</p>}
        {o === 'numeros' && (hommage ? (
          <><h3>{hommage.nom} a rendu son maillot.</h3><p>Le {hommage.num} pourrait rester accroché ici, pour toujours.</p><div className="entree-choix horaire"><button onClick={() => faire(retirerNumero(p, true))}><strong>Retirer le {hommage.num}</strong><small>Plus personne ne le portera</small></button><button onClick={() => faire(retirerNumero(p, false))}><strong>Le donner</strong><small>Un numéro doit vivre</small></button></div></>
        ) : conflit ? (
          <><h3>Deux joueurs, un seul {conflit.num}.</h3><p>{nom(conflit.a)} le porte. {nom(conflit.b)} le veut, et tout le monde les regarde.</p><div className="entree-choix trois"><button onClick={() => faire(trancherConflit(p, 'a'))}><strong>{nom(conflit.a)}</strong><small>Il le garde</small></button><button onClick={() => faire(trancherConflit(p, 'b'))}><strong>{nom(conflit.b)}</strong><small>Il le prend</small></button><button onClick={() => faire(trancherConflit(p, 'aucun'))}><strong>Personne</strong><small>Cette saison</small></button></div></>
        ) : choisi ? (
          <><h3>{choisi.j.firstName} {choisi.nom}, le {nums[choisi.id]}</h3><div className="num-bande" ref={bande} role="group" aria-label="Choisir son numéro">{Array.from({ length: 99 }, (_, i) => i + 1).map((n) => { const de = parNum.get(n), r = p.cabine?.retires.find((x) => x.num === n); return <button key={n} aria-pressed={nums[choisi.id] === n} disabled={!!r} className={NUMEROS_ROIS.includes(n) ? 'roi' : ''} aria-label={`Le ${n}${r ? `, retiré` : de ? `, porté par ${nom(de)}` : ', libre'}`} onClick={() => faire(donnerNumero(p, choisi.id, n))}><b>{n}</b><small>{r ? 'retiré' : de ? nom(de) : 'libre'}</small></button>; })}</div></>
        ) : <p>Touchez un joueur pour changer son numéro.</p>)}
        {o === 'capitaine' && (vote ? (
          <><h3 role="status">{depouille ? `${nom(vote.elu)} est élu.` : `Bulletin ${Math.max(1, lus)} sur ${vote.voix.length}`}</h3><div className="urne">{cands.map((id) => <div key={id} className={depouille && id === vote.elu ? 'elu' : ''}><span>{nom(id)}</span><i><b style={{ width: `${(voix(id) / vote.voix.length) * 100}%` }} /></i><strong>{voix(id)}</strong></div>)}</div>{!depouille && <button className="passer" onClick={() => setLus(vote.voix.length)}>Tout dépouiller</button>}</>
        ) : phase ? (choisi ? <><h3>{choisi.j.firstName} {choisi.nom}</h3><p>{cands.includes(choisi.id) ? 'Les autres l’écoutent déjà.' : 'Les autres ne s’y attendent pas.'}</p><button className="v2-primary" onClick={() => { if (faire(imposerCapitaine(p, choisi.id))) setSel(rang(choisi.id)); }}>Lui donner le brassard</button></>
          : <><h3>Qui portera le brassard cette saison ?</h3><button className="v2-primary" onClick={() => { const x = voterCapitaine(p); if (x) { setMot(''); setLus(0); setVote(x); onChange(); } }}>Les laisser voter</button><p>Ou touchez un joueur pour le désigner vous-même.</p></>)
          : cap && <><h3>{p.players[cap]!.firstName} {nom(cap)}</h3><p>{capitaineElu(p) ? 'Choisi par les siens. Quand il parle, on se tait.' : 'Il porte le brassard parce que vous l’avez voulu.'}</p></>)}
        {o === 'charte' && (ch ? <><h3>{motCharte(ch.tenue)}</h3><div className="urne"><div><span>Respectée</span><i><b style={{ width: `${ch.tenue}%` }} /></i><strong>{Math.round(ch.tenue)} %</strong></div></div><ul className="charte-regles">{ch.regles.map((x) => <li key={x}>{REGLES[x].titre}</li>)}</ul></>
          : <><h3>{cap ? `${nom(cap)} tient le stylo.` : 'Le stylo passe de main en main.'} Choisissez {REGLES_MAX} règles.</h3><div className="charte-choix">{(Object.keys(REGLES) as Regle[]).map((x) => { const on = regles.includes(x); return <button key={x} aria-pressed={on} disabled={!on && regles.length >= REGLES_MAX} onClick={() => setRegles(on ? regles.filter((y) => y !== x) : [...regles, x])}><strong>{REGLES[x].titre}</strong><small>{REGLES[x].effet}</small></button>; })}</div><button className="v2-primary" disabled={!regles.length} onClick={() => { vibrer('signature'); faire(signerCharte(p, regles)); }}>Signer la charte</button></>)}
        {o === 'murs' && <><div className="entree-choix horaire murs">{OBJETS.map(([x, t, s]) => { const mis = d.casiers === x || d.mur === x || (x === 'massage' && !!d.massage) || (x === 'sono' && !!d.sono); return <button key={x} disabled={mis} onClick={() => faire(amenagerVestiaire(p, x))}><strong>{t}</strong><small>{mis ? 'En place' : `${s}, ${euros(prixVestiaire(p, x))}`}</small></button>; })}</div>
          <form className="mur-phrase" onSubmit={(ev) => { ev.preventDefault(); faire(ecrireAuMur(p, phrase)); }}><input aria-label="La phrase au mur" list="phrases-mur" maxLength={28} value={phrase} placeholder="Une phrase au mur" onChange={(ev) => setPhrase(ev.target.value)} /><datalist id="phrases-mur">{PHRASES_MUR.map((x) => <option key={x} value={x} />)}</datalist><button type="submit" disabled={phrase.trim() === d.phrase}>Écrire</button></form></>}
        <div className="live-places" role="tablist" aria-label="Au vestiaire">{ONGLETS.map(([x, t, i]) => <button key={x} role="tab" aria-selected={o === x} className={o === x ? 'on' : ''} onClick={() => aller(x)}><Icone n={i} />{t}</button>)}</div>
      </div>
    </>
  );
  const pins = o === 'numeros' && !conflit && !hommage ? l.map((x, i) => ({ i, t: String(nums[x.id]) })) : o === 'numeros' && conflit ? [conflit.a, conflit.b].map((id) => ({ i: rang(id), t: nom(id) })) : o === 'capitaine' && vote ? cands.map((id) => ({ i: rang(id), t: `${voix(id)}` })) : phase ? l.map((x, i) => ({ i, t: cands.includes(x.id) ? '★' : String(nums[x.id]) })) : o === 'capitaine' && cap ? [{ i: rang(cap), t: '★' }] : [];
  const zoom = sel >= 0 && (o === 'numeros' || phase), hauteur = o === 'charte' && !ch ? 470 : o === 'murs' ? 370 : 250;
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Dans le vestiaire">
      <Scene<MondeVestiaire> famille="vestiaire" cle={CLE_VESTIAIRE(p, l)} creer={vestiaireDe(p, l)} regler={(m) => { m.numeroter(l.map((x) => nums[x.id]!)); m.choisir(o === 'capitaine' && vote && depouille ? rang(vote.elu) : sel); m.lier(liens.filter(([a, b]) => a >= 0 && b >= 0)); }} vif vue={(m) => (zoom ? m.vueDe(sel) : o === 'murs' ? m.vues.murs! : m.vues.equipe!)} cleVue={zoom ? String(sel) : o === 'murs' ? 'murs' : 'equipe'} label="Le vestiaire" className="relief-plein" marge={marge(hauteur)} repli={corps}
        reperes={pins.filter((x) => x.i >= 0).map(({ i, t }) => ({ id: l[i]!.id, ton: 'moral' as const, on: sel === i, at: (m: MondeVestiaire) => (zoom && sel !== i ? null : m.at[i] ?? null), label: `${l[i]!.j.firstName} ${l[i]!.nom}`, contenu: <span style={{ '--c': o === 'capitaine' ? '#ffc72c' : '#f7f3e8' } as React.CSSProperties}>{t}</span>, onClick: () => { if (vote || conflit && o === 'numeros') return; setMot(''); setSel(sel === i ? -1 : i); } }))}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le conseil de discipline ---------- */
const PEINES: [Sanction, string, (p: Partie) => string][] = [['classer', 'Laisser passer', () => 'On n’en parle plus'], ['avertir', 'Avertir', () => 'C’est écrit'], ['amende', 'Une amende', (p) => euros(amendeConseil(p))], ['ecarter', 'L’écarter', () => 'Un match en tribune']];
export function ConseilEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => { const c = conseilEnCours(p); if (!c) return null; const club = p.pyramid.clubs[p.clubId]!, cap = assurerVestiaire(p).capitaine, chef = cap && cap !== c.id && p.players[cap] ? cap : monEffectif(p).filter((x) => x.id !== c.id).sort((a, b) => (a.birthDate < b.birthDate ? -1 : 1))[0]!.id, tr = (id: string, h: string) => autrui(p, id, p.players[id]!.lastName, 'player', { type: 'training', haut: h }); const etat: EtatTable = { graine: graineDe(p.clubId) + 9, couleurs: deux(club.colors), autres: deux(club.colors), chic: enPro(p), moi: moiDe(p), rival: tr(chef, club.colors[0]), joueur: tr(c.id, '#4a5560') }; return { c: { ...c } as Conseil, chef, etat, faute: motFaute(p, c) }; });
  const [dit, setDit] = useState<{ de: 'joueur' | 'capitaine'; t: string } | null>(() => { const c = conseilEnCours(p); return c?.question ? { de: c.question, t: interroger(p, c.question) } : null; }), [fin, setFin] = useState<{ t: string; juste: boolean } | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!init) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]);
  if (!init) return null;
  const j = p.players[init.c.id]!, chef = p.players[init.chef]!, demander = (q: 'joueur' | 'capitaine') => { setDit({ de: q, t: interroger(p, q) }); onChange(); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>{POSTES[j.position]}</b></div>{!fin && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        <h3 role="status">{insecable(fin ? fin.t : init.faute)}</h3>
        {fin ? <button ref={bouton} className="v2-primary" onClick={onFin}>Lever la séance</button> : (
          <>
            {dit ? <p className="panne-mot" role="status"><b>{dit.de === 'joueur' ? j.lastName : chef.lastName}</b> {insecable(dit.t)}</p> : <><p>Le temps d’une seule question.</p><div className="entree-choix horaire"><button onClick={() => demander('joueur')}><strong>L’écouter</strong><small>Et le regarder dans les yeux</small></button><button onClick={() => demander('capitaine')}><strong>Demander à {chef.lastName}</strong><small>{capitaineElu(p) ? 'Le capitaine qu’ils ont élu' : 'Il connaît le vestiaire'}</small></button></div></>}
            {(p.cabine?.fautes[init.c.id] ?? 0) > 0 && <p>Ce n’est pas sa première convocation cette saison.</p>}
            <div className="entree-choix horaire">{PEINES.map(([x, t, s]) => <button key={x} onClick={() => { const r = juger(p, x); setFin({ t: r.texte, juste: r.juste }); onChange(); }}><strong>{t}</strong><small>{s(p)}</small></button>)}</div>
          </>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Conseil de discipline, ${j.lastName}`}>
      <Scene<MondeTable> famille="table" cle={JSON.stringify(init.etat)} creer={(u) => u.creerTable(init.etat)} regler={(m) => m.regler({ moi: '', lui: '', penche: fin ? (fin.juste ? 1 : -2) : dit?.de === 'joueur' ? 1.4 : 0, parle: dit?.de === 'capitaine' ? 'lui' : 'joueur', sorti: false, ...(fin ? { fin: 'perdu' as const } : {}) })} vif vue={(m) => m.vues[fin || dit?.de === 'joueur' ? 'fin' : 'table']!} cleVue={fin || dit?.de === 'joueur' ? 'fin' : 'table'} label="Le joueur, le capitaine et vous" className="relief-plein" marge={marge(fin ? 200 : 390)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le souper du vendredi ---------- */
const ROLES = { capitaine: 'le capitaine', ancien: 'l’ancien', jeune: 'le petit nouveau' } as const;
export function RepasEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => { const l = convives(p), club = p.pyramid.clubs[p.clubId]!, tous = [...l.map((x) => x.id), ...monEffectif(p).map((j) => j.id).filter((id) => !l.some((x) => x.id === id))].slice(0, 12); const etat: EtatTablee = { graine: graineDe(p.clubId + p.date), couleurs: deux(club.colors), club: club.short, chic: enPro(p), phrase: decorVestiaire(p).phrase, moi: moiDe(p), gens: tous.map((id) => traitsDe(portraitOf(`${p.seed}:${id}`, { kind: 'player' }))) }; return { l, etat }; });
  const [menu, setMenu] = useState<Menu | null>(null), [mot, setMot] = useState(''), [vus, setVus] = useState<number[]>([]), [i, setI] = useState(-1), fini = vus.length >= HISTOIRES_MAX, c = init.l[i], nom = (k: number) => p.players[init.l[k]!.id]!;
  const servir = (m: Menu) => { const r = servirRepas(p, m); setMot(r.texte); if (r.ok) { setMenu(m); onChange(); } }, ecouter = (k: number) => { if (i === k) { setI(-1); return; } if (!vus.includes(k)) { if (fini || !menu) return; ecouterConvive(p, init.l[k]!); setVus([...vus, k]); onChange(); } setI(k); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>Vendredi soir</strong><b>{euros(assurerVie(p).caisse)}</b></div>{!menu && <button onClick={onFin}>Pas ce soir</button>}</div>
      <div className="mots-bas entree table">
        {!menu ? <><h3>Ils ont faim. Qu’est-ce qu’on mange ?</h3>{mot && <p className="panne-mot" role="status">{mot}</p>}<div className="entree-choix trois">{(Object.keys(MENUS) as Menu[]).map((m) => <button key={m} onClick={() => servir(m)}><strong>{MENUS[m].nom}</strong><small>{euros(prixRepas(p, m))}</small></button>)}</div></>
          : c ? <><h3>{nom(i).firstName} {nom(i).lastName}, {ROLES[c.role]}</h3><p className="panne-mot" role="status">{insecable(c.histoire)}</p><button className="clair" onClick={() => setI(-1)}>Retourner à la table</button></>
            : <><h3 role="status">{fini ? 'Les chaises raclent, quelqu’un éteint la radio.' : insecable(mot)}</h3><p>{fini ? 'On se dit à demain, plus longtemps que d’habitude.' : 'Asseyez-vous à côté de quelqu’un. La soirée laisse le temps d’en écouter deux.'}</p><button className="v2-primary" onClick={onFin}>{fini ? 'Faire la vaisselle' : 'Rentrer'}</button></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le souper du vendredi">
      <Scene<MondeTablee> famille="tablee" cle={JSON.stringify(init.etat)} creer={(u) => u.creerTablee(init.etat)} regler={(m) => m.regler({ menu, parle: i })} vif vue={(m) => m.vues[i >= 0 ? String(i) : 'table']!} cleVue={i >= 0 ? String(i) : 'table'} label="L’équipe à table" className="relief-plein" marge={marge(i >= 0 ? 260 : 210)} repli={corps}
        reperes={menu && i < 0 ? init.l.map((x, k) => ({ id: x.id, ...(vus.includes(k) ? {} : { ton: 'or' as const }), at: (m: MondeTablee) => (fini && !vus.includes(k) ? null : m.at[k] ?? null), label: `S’asseoir à côté de ${nom(k).lastName}`, contenu: <span className="r"><Icone n={vus.includes(k) ? 'coeur' : 'chant'} /></span>, onClick: () => ecouter(k) })) : []}>{corps}</Scene>
    </div>
  );
}
