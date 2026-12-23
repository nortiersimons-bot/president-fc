/** Le kop : pousser la porte de leur local, répondre à ses meneurs, lire leur drap, fixer trois règles ; et donner un nom à la tribune. */
import { useEffect, useState } from 'react';
import {
  AUTRES_MOTS, banderolePrevue, candidatsTribune, confianceKop, coutLocal, deciderBanderole, demandeKop, enPro, kopDe, MENEURS, motsDemande, nommerTribune, nomMeneur, obstacleKop, obstacleTribune, ouvrirLocal, REGLES_LOCAL, reglerLocal, repondreKop, retirerNomTribune,
  type Meneur, type Partie, type RegleLocal, type ReponseKop, type Resultat,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, insecable } from '../ui.tsx';
import type { EtatDevoile, MondeDevoile } from './devoile.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { CoinKop, EtatRepaire, MondeRepaire } from './repaire.ts';
import { Scene } from './Relief.tsx';

const EUX: Meneur[] = ['capo', 'tambour', 'doyenne'], estRegle = (c: CoinKop | null): c is RegleLocal => c === 'cles' || c === 'frigo' || c === 'fumis';
const air = (x: number) => (x >= 75 ? 'Il vous garderait une place au premier rang.' : x >= 50 ? '« Ça va, président ? Un café ? »' : x >= 30 ? '« On vous regarde faire. »' : 'Bras croisés. Pas un mot.');
export function KopEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleKop(p) === null); if (ok) kopDe(p); const k = p.kop, d = demandeKop(p), [c, setC] = useState<CoinKop | null>(null), [dit, setDit] = useState(''), [autres, setAutres] = useState(false), [re, setRe] = useState(0); useEffect(() => { if (!ok) onFin(); }, []); if (!ok || !k) return null;
  const b = banderolePrevue(p), aller = (x: CoinKop | null) => { if (!x || x === c) return; setC(x); setDit(''); setAutres(false); }, faire = (r: Resultat, bien = 0) => { setDit(r.texte); if (bien) setRe((n) => (Math.abs(n) + 1) * bien); if (r.ok) onChange(); };
  const repondre = (r: ReponseKop) => { const m = d!.qui, avant = k.confiance[m], x = repondreKop(p, r); faire(x, x.ok ? (k.confiance[m] >= avant ? 1 : -1) : 0); }, m = c && !estRegle(c) && c !== 'drap' ? c : null, mots = m && d?.qui === m ? motsDemande(p, d.quoi) : null, ici = Math.round(confianceKop(p));
  const [gens] = useState(() => EUX.map((x) => { const n = nomMeneur(p, x), q = autrui(p, `kop:${x}:${n}`, n.split(' ')[0]!, 'supporter', { type: x === 'capo' ? 'veste' : 'pull', haut: x === 'capo' ? '#22282f' : x === 'tambour' ? couleurs(p)[0] : '#6b5a7a', bas: '#2c3440', echarpe: x !== 'tambour' }, x === 'doyenne' ? 68 : x === 'capo' ? 38 : 27); return x === 'doyenne' ? q : { ...q, traits: { ...q.traits, coiffure: x === 'capo' ? 'rase' as const : 'boucle' as const } }; }));
  const etat: EtatRepaire = { graine: graineDe(p.clubId), couleurs: couleurs(p), local: !!k.local, tambour: !!k.tambour, drap: b.sort === 'refusee' ? null : { texte: b.texte, contre: b.ton === 'contre' }, gens };
  const pas = <button className="v2-ghost clair" onClick={() => { setC(null); setDit(''); }}>Regarder ailleurs</button>;
  const corps = (
    <Cadre titre={m ? nomMeneur(p, m) : c === 'drap' ? 'Leur drap' : estRegle(c) ? REGLES_LOCAL[c].nom : k.local ? 'Le local du kop' : 'Au fond de la buvette'} sous={m ? MENEURS[m].role : `Confiance ${ici} %`} sortie="Sortir" fin="" bouton="" onFin={onFin}>
      <h3 role="status">{insecable(dit || (m ? (mots ? `« ${mots.dit} »` : m === 'doyenne' ? air(k.confiance[m]).replace(/^Il /, 'Elle ') : air(k.confiance[m])) : c === 'drap' ? (b.sort === 'refusee' ? 'Il n’y aura pas de drap dimanche.' : `« ${b.texte} »`) : estRegle(c) ? `${k.local![c] ? REGLES_LOCAL[c].oui : REGLES_LOCAL[c].non}.` : d ? `${nomMeneur(p, d.qui)} a quelque chose à vous dire.` : k.greve ? 'Ils ne chanteront pas au prochain match. Ça se voit déjà.' : 'La cafetière tousse. On vous fait une place.'))}</h3>
      {m ? <><p className="mots-note">{MENEURS[m].caractere}</p>{mots ? <div className="entree-choix">{(['oui', 'moitie', 'non'] as const).map((r) => <button key={r} onClick={() => repondre(r)}><strong>{insecable(mots[r])}</strong></button>)}</div> : pas}</>
        : c === 'drap' ? (b.sort ? <><p className="mots-note">{b.sort === 'refusee' ? 'Roulé dans un coin.' : 'Il pendra au kop au prochain match ici.'}</p>{pas}</> : autres ? <div className="entree-choix">{AUTRES_MOTS(p).map((t, i) => <button key={t} onClick={() => { const r = deciderBanderole(p, i); setAutres(false); faire(r); }}><strong>{t}</strong></button>)}</div> : <><p className="mots-note">Prête pour le prochain match ici. La peinture est encore fraîche.</p><div className="entree-choix">{b.ton !== 'pour' && <button onClick={() => { setDit(''); setAutres(true); }}><strong>Proposer d’autres mots</strong></button>}<button onClick={() => faire(deciderBanderole(p, 'refuser'))}><strong>Pas de drap ce jour-là</strong></button></div><button className="v2-primary" onClick={() => faire(deciderBanderole(p, 'laisser'))}>{b.ton === 'contre' ? 'Laisser dire' : 'Très bien'}</button></>)
          : estRegle(c) ? <><p className="mots-note">{insecable(REGLES_LOCAL[c].effet)}</p><button className="v2-primary" onClick={() => faire(reglerLocal(p, c))}>{k.local![c] ? REGLES_LOCAL[c].non : REGLES_LOCAL[c].oui}</button>{pas}</>
            : <><p className="mots-note">{k.local ? 'Touchez quelqu’un, leur drap, ou un objet devant vous.' : 'Touchez quelqu’un, ou le drap au mur.'}</p>{!k.local && <button className="v2-primary" onClick={() => faire(ouvrirLocal(p))}>{insecable(`Leur donner un local, ${euros(coutLocal(p))}`)}</button>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Chez les supporters">
      <Scene<MondeRepaire> famille="repaire" cle={JSON.stringify(etat)} creer={(u) => u.creerRepaire(etat)} regler={(w) => w.regler({ choisi: c, demande: d?.qui ?? null, humeurs: k.confiance, regles: k.local ?? null, reaction: re })} vif viser={(w, r) => aller(w.viser(r))} vue={(w) => w.vues.salle!} cleVue="salle" label="Trois meneurs derrière une table, un drap au mur" className="relief-plein" marge={marge(mots ? 330 : c === 'drap' && !b.sort ? 300 : 230)} repli={<><div className="live-places corps">{EUX.map((x) => <button key={x} aria-pressed={c === x} onClick={() => aller(x)}>{nomMeneur(p, x)}</button>)}<button aria-pressed={c === 'drap'} onClick={() => aller('drap')}>Leur drap</button>{k.local && (Object.keys(REGLES_LOCAL) as RegleLocal[]).map((x) => <button key={x} aria-pressed={c === x} onClick={() => aller(x)}>{REGLES_LOCAL[x].nom}</button>)}</div>{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le nom de la tribune ---------- */
export function TribuneEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => obstacleTribune(p) === null), [deja] = useState(() => p.kop?.tribune ?? null), [l] = useState(() => (deja ? [{ nom: deja.nom, note: deja.note }] : candidatsTribune(p))), [i, setI] = useState(0), [tire, setTire] = useState(0), [pret, setPret] = useState(false), [fin, setFin] = useState(''), [sur, setSur] = useState(false); useEffect(() => { if (!ok) onFin(); }, []); if (!ok) return null;
  const [etat] = useState<EtatDevoile>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), noms: l.map((x) => x.nom), heros: l.map((x) => { const q = autrui(p, `honneur:${x.nom}`, x.nom.split(' ')[0]!, 'supporter', { type: 'veste', haut: '#5b5f66', bas: '#2c3440', echarpe: true }, 71); return q; }), moi: moiDe(p), nu: !!deja })), tirer = () => { const n = Math.min(1, tire + .34); setTire(n); if (n >= 1) { const r = nommerTribune(p, i); setTimeout(() => { setFin(r.texte); onChange(); }, 1500); } };
  const corps = (
    <Cadre titre="Le nom de la tribune" sous={l[i]!.nom} sortie={tire ? undefined : deja ? 'Fermer' : 'Plus tard'} fin={fin} bouton={sur ? 'Redescendre' : 'Applaudir'} onFin={onFin}>
      {deja ? <><h3 role="status">{insecable(sur ? 'Le kop ne l’oubliera pas. Et ce nom ne reviendra pas tout seul.' : `${deja.note}. Le bois est ciré chaque été, personne ne sait par qui.`)}</h3>{sur ? <button className="v2-primary" onClick={() => { setFin(retirerNomTribune(p).texte); onChange(); }}>Dévisser quand même</button> : <button className="v2-ghost clair" onClick={() => setSur(true)}>Rendre ce nom à vendre</button>}</>
        : pret ? <><h3 role="status">{insecable(tire >= 1 ? '…' : tire ? 'Le drap résiste. Encore.' : `${l[i]!.nom} croit qu’on inaugure un robinet.`)}</h3><button className="v2-primary" disabled={tire >= 1} onClick={tirer}>Tirer la corde</button></>
          : <><h3 role="status">{insecable(`${l[i]!.note}.`)}</h3><p className="mots-note">Tant que ce nom y est, aucun sponsor ne l’aura.</p><div className={`entree-choix ${l.length > 1 ? 'deux' : ''}`}>{l.map((x, j) => <button key={x.nom} className={i === j ? 'on' : ''} aria-pressed={i === j} onClick={() => setI(j)}><strong>{x.nom}</strong></button>)}</div><button className="v2-primary" onClick={() => setPret(true)}>Peindre la plaque</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Donner un nom à la tribune">
      <Scene<MondeDevoile> famille="devoile" cle={JSON.stringify(etat)} creer={(u) => u.creerDevoile(etat)} regler={(m) => m.regler({ qui: i, tire: deja ? 0 : tire })} vif vue={(m) => m.vues.plaque!} cleVue="plaque" label="La plaque de la tribune, sous un drap" className="relief-plein" marge={marge(fin ? 200 : pret || deja ? 190 : 300)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** « Le kop » : sur la page des supporters. */
export function KopCarte({ p }: { p: Partie }) {
  const non = obstacleKop(p), k = p.kop, d = demandeKop(p), nt = obstacleTribune(p), b = non ? null : banderolePrevue(p);
  return (
    <Card title="Le kop">
      <ul className="v2-ecoles">
        <li><div><strong>{k?.local ? 'Leur local' : 'Les meneurs'}</strong><small>{insecable(non ?? (d ? `${nomMeneur(p, d.qui)} veut vous parler` : k?.greve ? 'Ils ne chanteront pas au prochain match' : k?.vu ? `Confiance ${Math.round(confianceKop(p))} %` : 'Un meneur, un tambour, une doyenne'))}</small></div><button className="v2-ghost" disabled={!!non} onClick={() => allerA({ quoi: 'kop' })}>{k?.local ? 'Pousser la porte' : 'Les voir'}</button></li>
        {b && k?.vu && <li><div><strong>Au prochain match ici</strong><small>{b.sort === 'refusee' ? 'Pas de drap, à votre demande' : `« ${b.texte} »`}</small></div></li>}
        <li><div><strong>Le nom de la tribune</strong><small>{insecable(k?.tribune ? k.tribune.nom : nt ?? (enPro(p) ? 'Un nom qui ne se vend pas' : 'Une légende, ou celui qui trace les lignes'))}</small></div><button className="v2-ghost" disabled={!!nt} onClick={() => allerA({ quoi: 'nomtribune' })}>{k?.tribune ? 'Voir' : 'Choisir'}</button></li>
      </ul>
    </Card>
  );
}
