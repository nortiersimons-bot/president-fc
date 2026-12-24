/** Ce que l'on confie au président : la joueuse enceinte et son retour, celui qui parie, et le groupe de messages des joueurs. */
import { useEffect, useRef, useState } from 'react';
import {
  annonceMaman, bancDuSoir, coutPlace, fermerGroupe, finirRetour, invitationGroupe, messagesGroupe, parieurEnVue, prixGateau, repondreGroupe, repondreMaman, repondreMessage, retourMaman, ROLES_MAMAN, trancherParieur,
  type Grossesse, type MessageGroupe, type Partie, type ReponseMessage, type RoleMaman, type SuiteParieur, type TypeMessage,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import type { EtatAllure, MondeAllure } from './allure.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatFil, MondeFil } from './fil.ts';
import { Scene } from './Relief.tsx';
import type { EtatTelephones, MondeTelephones } from './telephones.ts';

const jourMois = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
const coequipier = (p: Partie, id: string) => autrui(p, id, p.players[id]?.firstName ?? 'Tom', 'player', { type: 'training', haut: p.pyramid.clubs[p.clubId]!.colors[0], bas: '#2b333a' });
const allure = (p: Partie, x: Grossesse, mode: EtatAllure['mode']): EtatAllure => { const c = p.pyramid.clubs[p.clubId]!.colors, prenom = x.nom.split(' ')[0]!, elle = autrui(p, `dame-${x.nom}`, prenom, 'staff', mode === 'course' ? { type: 'joueur', haut: c[0], bas: c[1] } : { type: 'training', haut: c[0], bas: '#2b333a' }, 27); return { graine: graineDe(x.nom), mode, couleurs: couleurs(p), elle, moi: moiDe(p) }; };

/* ---------- Une joueuse enceinte ---------- */
export function MamanEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => { const v = annonceMaman(p); return v ? { ...v } : null; }), [issue, setIssue] = useState<'oui' | 'non' | null>(null), [fin, setFin] = useState(''), [role, setRole] = useState(false); useEffect(() => { if (!x) onFin(); }, []); const [etat] = useState(() => (x ? allure(p, x, 'annonce') : null)); if (!x || !etat) return null; const prenom = x.nom.split(' ')[0]!;
  const dire = (r: RoleMaman | null) => { const y = repondreMaman(p, r); setFin(y.texte); if (y.ok) setIssue(r ? 'oui' : 'non'); vibrer(r ? 'bon' : 'rate'); onChange(); };
  const corps = (
    <Cadre titre={x.nom} sous="Équipe dames" sortie="Plus tard" fin={fin} bouton={issue === 'non' ? 'Rester sur le banc' : 'Lui tenir la porte'} onFin={onFin}>
      {role ? <><h3>D’ici là, où est-ce qu’on la voit ?</h3><div className="entree-choix trois">{(Object.keys(ROLES_MAMAN) as RoleMaman[]).map((k) => <button key={k} onClick={() => dire(k)}><strong>{ROLES_MAMAN[k].nom}</strong><small>{ROLES_MAMAN[k].note}</small></button>)}</div></>
        : <><h3>{insecable(`« Je ne jouerai plus cette saison. On sera deux. » ${prenom} regarde la pelouse. « Et après ? »`)}</h3><div className="entree-choix deux"><button onClick={() => { setRole(true); vibrer('toc'); }}><strong>« Ta place t’attend »</strong><small>{euros(coutPlace(p))}, et un rôle d’ici là</small></button><button onClick={() => dire(null)}><strong>« On verra bien »</strong><small>Rien n’est promis</small></button></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`${x.nom} attend un enfant`}>
      <Scene<MondeAllure> famille="allure" cle={JSON.stringify(etat)} creer={(u) => u.creerAllure(etat)} regler={(w) => w.regler({ vitesse: 0, pouls: 80, issue })} vif vue={(w) => w.vues.scene!} cleVue="scene" label="Un banc, une joueuse, vous" className="relief-plein" marge={marge(fin ? 190 : 240)} repli={corps}>{corps}</Scene>
    </div>
  );
}
const TEMPS = 24, BAS = 122, HAUT = 152;
export function RetourMamanEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => { const v = retourMaman(p); return v ? { ...v } : null; }), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [m, setM] = useState({ pouls: 104, v: .35, s: TEMPS }), [fin, setFin] = useState(''), appui = useRef(false), S = useRef({ pouls: 104, v: .35, bon: 0, t: 0 }); useEffect(() => { if (!x) onFin(); }, []); const [etat] = useState(() => (x ? allure(p, x, 'course') : null));
  const clore = (k: number) => { const r = finirRetour(p, k); setPh('fini'); setFin(r.texte); vibrer(k > .7 ? 'victoire' : 'toc'); onChange(); };
  useEffect(() => { if (ph !== 'jeu') return; let av = performance.now(); const h = setInterval(() => { const n = performance.now(), dt = Math.min(.25, (n - av) / 1000), q = S.current; av = n; q.t += dt; q.v = Math.max(.15, Math.min(1, q.v + (appui.current ? .42 : -.34) * dt)); const cote = 6 * Math.sin(q.t * .55); q.pouls += (86 + q.v * 96 + cote - q.pouls) * Math.min(1, dt * .9); if (q.t > 4 && q.pouls >= BAS && q.pouls <= HAUT) q.bon += dt; setM({ pouls: Math.round(q.pouls), v: q.v, s: Math.max(0, Math.ceil(TEMPS - q.t)) }); if (q.t >= TEMPS) { clearInterval(h); clore(q.bon / (TEMPS - 4)); } }, 60); return () => clearInterval(h); }, [ph]);
  if (!x || !etat) return null; const prenom = x.nom.split(' ')[0]!, tenir = (on: boolean) => () => { appui.current = on; if (on) vibrer('toc'); }, etatP = m.pouls > HAUT ? 'haut' : m.pouls < BAS ? 'bas' : 'bon';
  const corps = (
    <Cadre titre={`Le retour de ${prenom}`} sous={ph === 'jeu' ? `${m.pouls} battements · ${m.s} s` : 'Premier tour de piste'} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Rendre le vélo" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable(`${prenom} relace ses chaussures. Trois mois et demi sans courir. Vous avez un vélo, et elle suivra votre allure.`)}</h3><button className="v2-primary" onClick={() => { if (animationsReduites()) { clore(1); return; } setPh('jeu'); }}>Monter sur le vélo</button></>
        : <><h3 role="status">{etatP === 'haut' ? '« Attends… attends-moi ! »' : etatP === 'bas' ? '« Je me promène, là ? »' : 'Elle parle en courant. C’est la bonne allure.'}</h3><div className="barre-tonte" role="meter" aria-label="Les battements de son cœur" aria-valuemin={90} aria-valuemax={180} aria-valuenow={m.pouls} style={{ position: 'relative' }}><i style={{ width: `${Math.max(3, Math.min(100, (m.pouls - 90) / .9))}%`, background: etatP === 'bon' ? '#3f9a4a' : etatP === 'haut' ? '#d2452f' : '#7f95a3' }} /><b style={{ position: 'absolute', top: 0, bottom: 0, left: `${(BAS - 90) / .9}%`, width: `${(HAUT - BAS) / .9}%`, border: '2px solid #ffc72c', borderRadius: 6, boxSizing: 'border-box' }} /></div><button className="v2-primary patron-geste" onPointerDown={tenir(true)} onPointerUp={tenir(false)} onPointerLeave={tenir(false)} onPointerCancel={tenir(false)} onKeyDown={(k) => { if (k.key === ' ' || k.key === 'Enter') appui.current = true; }} onKeyUp={tenir(false)} onContextMenu={(k) => k.preventDefault()}>Tenir pour pédaler</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Le retour de ${x.nom}`}>
      <Scene<MondeAllure> famille="allure" cle={JSON.stringify(etat)} creer={(u) => u.creerAllure(etat)} regler={(w) => w.regler({ vitesse: ph === 'jeu' ? m.v : 0, pouls: ph === 'jeu' ? m.pouls : 104, issue: fin ? 'oui' : null })} vif vue={(w) => w.vues.scene!} cleVue="scene" label="Une joueuse court, un vélo l’accompagne" className="relief-plein" marge={marge(ph === 'jeu' ? 210 : 190)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Celui qui parie ---------- */
const COUPS = 3;
export function ParieurEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => { const v = parieurEnVue(p); return v ? { ...v } : null; }), [l] = useState(() => (x ? bancDuSoir(p) : [])), [faux, setFaux] = useState<number[]>([]), [trouve, setTrouve] = useState(false), [fin, setFin] = useState(''); useEffect(() => { if (!x) onFin(); }, []); const qui = x ? l.indexOf(x.id) : 0;
  const [etat] = useState<EtatTelephones>(() => ({ graine: graineDe(p.date), couleurs: couleurs(p), joueurs: l.map((id) => coequipier(p, id)), moi: moiDe(p), parieur: qui })); if (!x) return null; const j = p.players[x.id]!, perdu = faux.length >= COUPS;
  const toucher = (i: number | null) => { if (i === null || trouve || perdu || fin || faux.includes(i)) return; if (i === qui) { setTrouve(true); vibrer('contre'); } else { setFaux([...faux, i]); vibrer('rate'); } }, trancher = (s: SuiteParieur) => { const r = trancherParieur(p, s); setFin(r.texte); vibrer(s === 'federation' ? 'signature' : 'toc'); onChange(); };
  const corps = (
    <Cadre titre={trouve ? j.lastName : 'Dans le vestiaire'} sous={trouve ? 'Il a parié sur dimanche' : `${COUPS - faux.length} essai${COUPS - faux.length > 1 ? 's' : ''}`} sortie={trouve || faux.length ? undefined : 'Plus tard'} fin={fin} bouton="Éteindre la lumière" onFin={onFin}>
      {trouve ? <><h3>{insecable(`« Dix euros. Enfin… dix euros à chaque fois. » ${j.lastName} n’a pas le droit, et il le sait.`)}</h3><div className="entree-choix deux"><button onClick={() => trancher('federation')}><strong>Le dire, avec lui</strong><small>Quatre matchs, et c’est fini</small></button><button onClick={() => trancher('silence')}><strong>Qu’il arrête, et on se tait</strong><small>Tant que personne ne cherche</small></button></div></>
        : perdu ? <><h3>{insecable('Tous les téléphones ont disparu dans les sacs. L’un d’eux vibre encore.')}</h3><button className="v2-primary" onClick={() => trancher('tous')}>Le dire à tout le monde</button></>
          : <h3 role="status">{insecable(faux.length ? `${p.players[l[faux.at(-1)!]!]!.lastName} montre son écran, vexé. Ce n’est pas lui.` : 'Un joueur parie sur nos matchs. Sur les écrans, une grille jaune s’allume, puis s’éteint. Touchez-le.')}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Un joueur qui parie">
      <Scene<MondeTelephones> famille="telephones" cle={JSON.stringify(etat)} creer={(u) => u.creerTelephones(etat)} regler={(w) => w.regler({ faux: perdu ? [0, 1, 2, 3, 4, 5] : faux, trouve, seul: trouve })} vif viser={(w, r) => toucher(w.viser(r))} vue={(w) => w.vues[trouve ? 'lui' : 'banc']!} cleVue={trouve ? 'lui' : 'banc'} label="Six joueurs sur un banc, six écrans allumés" className="relief-plein" marge={marge(trouve ? 240 : 140)} repli={<>{!trouve && !perdu && <button className="v2-primary" onClick={() => toucher(qui)}>Demander au capitaine</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le groupe des joueurs ---------- */
const AGIR: Record<TypeMessage, [string, string]> = { blesse: ['Envoyer de l’aide', 'Le kiné, ou de la glace'], triste: ['L’appeler', 'Hors du groupe'], gateau: ['Un vrai gâteau', ''], sortie: ['« Au lit. »', 'Ils n’aiment pas ça'], blague: ['Qui a fait ça ?', 'D’un ton sec'] };
const VU: Record<TypeMessage, (n: string) => string> = { blesse: (n) => `${n} envoie sa cheville. Elle a la taille d’un melon.`, triste: (n) => `${n} a photographié ses chaussures sous la pluie. Sans un mot.`, gateau: (n) => `Tout le monde fête ${n}.`, sortie: (n) => `${n} s’est trompé de groupe, ou d’heure. Le match est tout proche.`, blague: () => 'Une vache. Avec votre tête. Et votre cravate.' };
export function GroupeEcran({ p, onChange, onFin }: Props) {
  const [invite] = useState(() => invitationGroupe(p)), [l] = useState<MessageGroupe[]>(() => messagesGroupe(p)), [i, setI] = useState(0), [rep, setRep] = useState<{ x: ReponseMessage; t: string } | null>(null), [fin, setFin] = useState(''), [dehors, setDehors] = useState(false), nom = p.confidences?.groupe?.nom ?? invite ?? ''; useEffect(() => { if (!invite && !l.length) onFin(); else vibrer('telephone'); }, []);
  const [etat] = useState<EtatFil>(() => ({ couleurs: couleurs(p), nom, gens: (p.squads[p.clubId] ?? []).slice(1, 5).map((id) => coequipier(p, id)), moi: moiDe(p) })); if (!invite && !l.length) return null;
  const m = l[i], j = m ? p.players[m.id] : undefined, repondre = (x: ReponseMessage) => { if (!m || rep) return; setRep({ x, t: repondreMessage(p, m, x) }); vibrer(x === 'rien' ? 'toc' : 'bon'); onChange(); }, suite = () => { if (i + 1 < l.length) { setI(i + 1); setRep(null); vibrer('telephone'); return; } const r = fermerGroupe(p); setDehors(r.dehors); setFin(r.texte); onChange(); };
  const corps = (
    <Cadre titre={nom} sous={invite && !l.length ? 'Une invitation' : `Photo ${Math.min(i + 1, l.length)} sur ${l.length}`} sortie={i || rep ? undefined : 'Plus tard'} fin={fin} bouton="Ranger le téléphone" onFin={onFin}>
      {!m ? <><h3>{insecable('Le capitaine vous ajoute au groupe des joueurs. C’est un honneur, et peut-être une erreur.')}</h3><div className="entree-choix deux"><button onClick={() => { setFin(repondreGroupe(p, true).texte); vibrer('bon'); onChange(); }}><strong>Entrer</strong><small>Vous saurez tout. Presque</small></button><button onClick={() => { setFin(repondreGroupe(p, false).texte); vibrer('toc'); onChange(); }}><strong>Les laisser entre eux</strong><small>Un vestiaire a ses secrets</small></button></div></>
        : rep ? <><h3 role="status">{insecable(rep.t)}</h3><button className="v2-primary" onClick={suite}>{i + 1 < l.length ? 'Photo suivante' : 'Refermer'}</button></>
          : <><h3>{insecable(VU[m.type](j?.lastName ?? 'Quelqu’un'))}</h3><div className="entree-choix trois"><button onClick={() => repondre('agir')}><strong>{AGIR[m.type][0]}</strong><small>{m.type === 'gateau' ? euros(prixGateau(p)) : AGIR[m.type][1]}</small></button><button onClick={() => repondre('rire')}><strong>{m.type === 'gateau' ? 'Une bougie' : 'Rire aux larmes'}</strong><small>Un petit visage jaune</small></button><button onClick={() => repondre('rien')}><strong>Ne rien dire</strong><small>Deux coches bleues</small></button></div></>}
    </Cadre>
  );
  const peau = m?.type === 'blague' ? moiDe(p).traits.peau : j ? coequipier(p, j.id).traits.peau : '#e2ab86';
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le groupe des joueurs">
      <Scene<MondeFil> famille="fil" cle={JSON.stringify(etat)} creer={(u) => u.creerFil(etat)} regler={(w) => w.regler({ type: fin ? null : m?.type ?? null, qui: j?.lastName ?? '', peau, reaction: rep?.x ?? null, dehors })} vif vue={(w) => w.vues.tel!} cleVue="tel" label="Votre téléphone, devant le vestiaire" className="relief-plein" marge={marge(fin || rep ? 190 : 240)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** Les lignes que la carte « La vie du groupe » reprend, sous celles des naissances et de l'entraîneur. */
export const confidencesVisibles = (p: Partie): boolean => { const e = p.confidences; return !!(e?.maman && (e.maman.choix === 'garde' || annonceMaman(p))) || !!e?.exemple || !!e?.temoin || !!e?.groupe || !!parieurEnVue(p); };
export function ConfidencesLignes({ p }: { p: Partie }) {
  const e = p.confidences, x = e?.maman, g = e?.groupe; if (!e) return null;
  return <>
    {x && (x.choix === 'garde' || annonceMaman(p)) && <li><div><strong>{x.nom}</strong><small>{insecable(!x.choix ? 'Attend un enfant, et votre réponse' : retourMaman(p) ? 'Prête pour son premier tour de piste' : x.revenue ? `Rejoue à partir du ${jourMois(x.revenue)}` : `Sa place est gardée. ${p.date < x.naissance ? `${ROLES_MAMAN[x.role!].nom} jusqu’à la naissance` : 'En congé'}, retour vers le ${jourMois(x.retour)}`)}</small></div>{annonceMaman(p) ? <button className="v2-ghost" onClick={() => allerA({ quoi: 'maman' })}>S’asseoir</button> : retourMaman(p) ? <button className="v2-ghost" onClick={() => allerA({ quoi: 'retourmaman' })}>Le vélo</button> : null}</li>}
    {e.exemple && <li><div><strong>Revenir après un enfant</strong><small>Depuis qu’on l’a fait ici, une ancienne reprend chaque automne</small></div></li>}
    {parieurEnVue(p) && <li><div><strong>Un joueur parie</strong><small>Reste à savoir qui</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'parieur' })}>Ouvrir l’œil</button></li>}
    {e.temoin && <li><div><strong>Plus aucun pari</strong><small>{insecable(`${e.temoin.nom} raconte son histoire aux jeunes chaque saison`)}</small></div></li>}
    {g && <li><div><strong>« {g.nom} »</strong><small>{insecable(g.dehors ? 'Le groupe est vide. Ils écrivent ailleurs' : g.gene > 60 ? 'Vous écrivez beaucoup. Ils se méfient' : 'Vous êtes dans le groupe des joueurs')}</small></div>{messagesGroupe(p).length > 0 && <button className="v2-ghost" onClick={() => allerA({ quoi: 'groupe' })}>Lire</button>}</li>}
  </>;
}
