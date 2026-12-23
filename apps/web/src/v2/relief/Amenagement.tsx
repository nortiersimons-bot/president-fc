/** Le site façonné par le président : la salle de la buvette, la tonte et les lignes, le samedi de chantier. */
import { useEffect, useRef, useState } from 'react';
import {
  aDeja, bureauDe, chantierDuSamedi, ENDROITS_SALLE, habituesSalle, meublerSalle, MEUBLES_SALLE, motsInstallation, passerChantier, passerTonte, PRIX_SAUCISSES, prixMeuble, salleDe, tonteAFaire,
  type EndroitSalle, type MeubleSalle,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { moiDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable } from '../ui.tsx';
import type { EtatChantier, MondeChantier } from './chantier.ts';
import type { MondeClub } from './club.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { empreinte, etatClub, graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';
import { etatBuvette } from './Salles.tsx';
import type { MondeSalle } from './salles.ts';

/* ---------- La salle ---------- */
const SPOTS = Object.keys(ENDROITS_SALLE) as EndroitSalle[], ICONES: Record<EndroitSalle, string> = { mur: 'cadre', fond: 'cadre', coin: 'meuble', milieu: 'meuble' }, NOMS_SPOTS: Record<EndroitSalle, string> = { mur: 'Le mur', fond: 'Le fond', coin: 'Le coin', milieu: 'Le milieu' };
export function SalleEcran({ p, onChange, onFin }: Props) {
  const [ou, setOu] = useState<EndroitSalle | null>(null), [vu, setVu] = useState<MeubleSalle | null>(null), [mot, setMot] = useState(''), salle = salleDe(p), base = etatBuvette(p);
  const essai = { ...salle }; if (ou && vu) { for (const k of SPOTS) if (essai[k] === vu) delete essai[k]; essai[ou] = vu; }
  const etat = { ...base, clients: Math.min(base.clients, 5), salle: essai }, h = habituesSalle(p), liste = ou ? (Object.keys(MEUBLES_SALLE) as MeubleSalle[]).filter((m) => MEUBLES_SALLE[m].mural === ENDROITS_SALLE[ou].mural) : [], prix = vu ? prixMeuble(p, vu) : 0;
  const choisir = (k: EndroitSalle | null) => { setOu(k); setVu(null); setMot(''); }, poser = () => { const r = meublerSalle(p, ou!, vu); setMot(r.texte); if (r.ok) setVu(null); onChange(); }, retirer = () => { setMot(meublerSalle(p, ou!, null).texte); onChange(); };
  const corps = (
    <Cadre titre="Aménager la salle" sous={ou ? NOMS_SPOTS[ou] : `${Object.keys(salle).length} sur 4`} sortie={ou ? undefined : 'Sortir'} fin="" bouton="" onFin={onFin}>
      {!ou ? <><h3>{insecable('Touchez un endroit. Les habitués regardent déjà.')}</h3><p className="mots-note">{insecable(`${h.map((x) => x.nom).join(', ').replace(/, ([^,]*)$/, ' et $1')} ont chacun leur avis. Une salle qui leur plaît se vide plus tard.`)}</p><div className="entree-choix horaire">{SPOTS.map((k) => <button key={k} onClick={() => choisir(k)}><strong>{NOMS_SPOTS[k]}</strong><small>{salle[k] ? MEUBLES_SALLE[salle[k]!].nom : 'Libre'}</small></button>)}</div></>
        : <><h3 role="status">{insecable(mot || (vu ? 'Voici ce que cela donnerait.' : ENDROITS_SALLE[ou].nom))}</h3><div className={`entree-choix ${liste.length === 3 ? 'trois' : 'trois meubles'}`}>{liste.map((m) => <button key={m} className={(vu ?? salle[ou]) === m ? 'on' : ''} aria-pressed={(vu ?? salle[ou]) === m} onClick={() => { setMot(''); setVu(salle[ou] === m ? null : m); }}><strong>{MEUBLES_SALLE[m].nom}</strong><small>{salle[ou] === m ? 'En place' : prixMeuble(p, m) ? insecable(euros(prixMeuble(p, m))) : 'Déjà à vous'}</small></button>)}</div>
          {vu ? <button className="v2-primary" onClick={poser}>{prix ? insecable(`Installer pour ${euros(prix)}`) : 'Installer ici'}</button> : salle[ou] && <button className="v2-ghost clair" onClick={retirer}>À la réserve</button>}<button className="v2-ghost clair" onClick={() => choisir(null)}>Voir toute la salle</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Aménager la salle de la buvette">
      <Scene<MondeSalle> famille="buvette" cle={JSON.stringify(etat)} creer={(u) => u.creerBuvette(etat)} vue={(m) => m.vues[ou ? `s-${ou}` : 'salle']!} cleVue={ou ?? 'salle'} label="La salle de la buvette"
        reperes={ou ? [] : SPOTS.map((k) => ({ id: k, ton: salle[k] ? undefined : 'or' as const, at: (m: MondeSalle) => m.at[`s-${k}`] ?? null, label: `${ENDROITS_SALLE[k].nom} : ${salle[k] ? MEUBLES_SALLE[salle[k]!].nom : 'libre'}`, contenu: <span className="r"><Icone n={ICONES[k]} /></span>, onClick: () => choisir(k) })).map(({ ton, ...x }) => (ton ? { ...x, ton } : x))}
        className="relief-plein" marge={marge(ou ? 330 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La tonte, puis les lignes ---------- */
export function TonteEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => tonteAFaire(p)), [ph, setPh] = useState<'pret' | 'tonte' | 'lignes' | 'fini'>('pret'), [part, setPart] = useState(0), [ligne, setLigne] = useState(0), [fin, setFin] = useState(''), monde = useRef<MondeClub | null>(null), faite = useRef(0), pas = useRef(ph); pas.current = ph;
  useEffect(() => { if (!ok) onFin(); return () => monde.current?.jardin.regler(null); }, []);
  const rendre = (e: number[]) => { setFin(passerTonte(p, faite.current, e).texte); setPh('fini'); onChange(); }, versLignes = () => { faite.current = monde.current?.jardin.part() ?? 1; setPh('lignes'); };
  useEffect(() => {
    if (ph !== 'tonte' && ph !== 'lignes') return;
    const t = setInterval(() => { const j = monde.current?.jardin; if (!j) return; if (ph === 'tonte') { setPart(j.part()); if (j.part() > .985) versLignes(); } else { const l = j.ligne(); setLigne(l.i); if (l.i >= 3) { clearInterval(t); rendre(j.ecarts()); } } }, 200);
    return () => clearInterval(t);
  }, [ph]);
  if (!ok) return null; const robot = aDeja(p, 'robot'), etat = etatClub(p), pc = Math.round(part * 100), LIGNES = ['La première touche', 'La médiane', 'La seconde touche'];
  const lancer = () => { if (animationsReduites()) { faite.current = 1; rendre([]); } else if (robot) { faite.current = 1; setPh('lignes'); } else setPh('tonte'); };
  const corps = (
    <Cadre titre={ph === 'lignes' ? 'La traceuse' : 'La tondeuse'} sous={ph === 'tonte' ? `${pc} %` : ph === 'lignes' ? `${Math.min(3, ligne + 1)} sur 3` : 'Avant le match'} sortie={ph === 'pret' ? 'Plus tard' : undefined} fin={fin} bouton="Rendre les clés" onFin={onFin}>
      {ph === 'pret' ? <><h3>{insecable(robot ? 'Le robot a tondu cette nuit. Les lignes, il ne sait pas faire.' : 'Le bénévole du terrain vous tend les clés. Il a l’air de regretter.')}</h3><p className="mots-note">{robot ? '' : 'Glissez le doigt sur l’herbe : la tondeuse suit. '}L’arbitre remarque des lignes droites, et des lignes tordues. Vos lignes à la chaux resteront là deux semaines.</p><button className="v2-primary" onClick={lancer}>{robot ? 'Prendre la traceuse' : 'Démarrer le moteur'}</button></>
        : ph === 'tonte' ? <><h3>{part < .06 ? 'Glissez le doigt sur l’herbe.' : part < .6 ? 'De belles bandes, d’un but à l’autre.' : 'Il reste les coins. Il reste toujours les coins.'}</h3><div className="barre-tonte" role="progressbar" aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pc}%` }} /></div><button className="v2-ghost clair" disabled={part < .25} onClick={versLignes}>Ça ira, passons aux lignes</button></>
          : <><h3>{LIGNES[Math.min(2, ligne)]}</h3><p className="mots-note">Suivez la corde jusqu’au drapeau. Si le doigt tremble, la chaux tremble aussi.</p><button className="v2-ghost clair" onClick={() => rendre([])}>Laisser le bénévole tracer</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Tondre et tracer le terrain">
      <Scene<MondeClub> famille="club" cle={empreinte(etat)} creer={(u) => u.creerClub(etat)} vif
        regler={(m) => { monde.current = m; m.regler(etat); m.jardin.regler(ph === 'tonte' || ph === 'lignes' ? ph : null); }}
        glisser={(m, x, z, d) => { if (pas.current === 'tonte' || pas.current === 'lignes') m.jardin.aller(x, z, d); }}
        reperes={ph === 'lignes' ? [{ id: 'but', ton: 'or', at: (m) => m.jardin.repere(), label: 'Le bout de la ligne', contenu: <span className="r"><Icone n="drapeau" /></span> }] : []}
        vue={(m) => m.vues.tonte!} cleVue="tonte" label="Le terrain vu d’en haut" className="relief-plein" marge={marge(fin ? 180 : 210)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le samedi de chantier ---------- */
const TOTAL = 10;
export function ChantierEcran({ p, onChange, onFin }: Props) {
  const [pr] = useState(() => chantierDuSamedi(p)), [ph, setPh] = useState<'pret' | 'pose' | 'fini'>('pret'), [poses, setPoses] = useState<number[]>([]), [fin, setFin] = useState(''), monde = useRef<MondeChantier | null>(null); useEffect(() => { if (!pr) onFin(); }, []);
  if (!pr) return null; const etat: EtatChantier = { graine: graineDe(p.clubId), couleurs: couleurs(p), panneau: motsInstallation(p, pr.installation).niveaux[pr.niveauVise]!, moi: moiDe(p) };
  const finir = (l: number[]) => { const r = passerChantier(p, l.filter((x) => Math.abs(x) < .35).length / TOTAL); setPh('fini'); setFin(`${r.texte}${r.jours > 0 ? ` ${r.jours} jours de gagnés.` : ''}`); onChange(); };
  const poser = () => { if (poses.length >= TOTAL) return; const l = [...poses, monde.current?.ecart() ?? 0]; setPoses(l); if (l.length === TOTAL) setTimeout(() => finir(l), 700); }, lancer = () => { if (animationsReduites()) finir(Array.from({ length: TOTAL }, (_, i) => (i % 4 ? 0 : .5))); else setPh('pose'); }, dernier = poses.at(-1);
  const corps = (
    <Cadre titre="Samedi de chantier" sous={ph === 'pret' ? insecable(euros(PRIX_SAUCISSES))! : `${poses.length} sur ${TOTAL}`} sortie={ph === 'pret' ? 'Pas ce samedi' : undefined} fin={fin} bouton="Rentrer se laver" onFin={onFin}>
      {ph === 'pret' ? <><h3>{insecable('Cinq bénévoles, un mur, et quelqu’un qui dit « à gauche » sans arrêt. Les saucisses sont pour vous.')}</h3><button className="v2-primary" onClick={lancer}>Prendre une truelle</button></>
        : <><h3 role="status">{dernier === undefined ? 'Posez la brique quand elle est à sa place.' : Math.abs(dernier) < .15 ? 'Au millimètre.' : Math.abs(dernier) < .35 ? 'Ça passe.' : 'Celle-là, on la mettra derrière une armoire.'}</h3><button className="v2-primary patron-geste" disabled={poses.length >= TOTAL} onClick={poser}>Poser</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le samedi de chantier">
      <Scene<MondeChantier> famille="chantier" cle={JSON.stringify(etat)} creer={(u) => u.creerChantier(etat)} regler={(m) => { monde.current = m; m.regler({ poses, phase: ph }); }} vif vue={(m) => m.vues.mur!} cleVue="mur" label="Le mur des bénévoles" className="relief-plein" marge={marge(fin ? 200 : 210)} repli={corps}>{corps}</Scene>
    </div>
  );
}
