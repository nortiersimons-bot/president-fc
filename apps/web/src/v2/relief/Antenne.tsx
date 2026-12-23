/** La webradio du club : écouter trois voix, en choisir une, répondre au commerçant qui veut parrainer. Et le huis clos : la commission a tranché. */
import { useEffect, useRef, useState } from 'react';
import {
  arreterRadio, candidatsRadio, choixHuisClos, coutHuisClos, coutRadio, ecarterRadio, essaiRadio, huisClosATrancher, lancerRadio, repondreSponsorRadio, selonClub, enPro, STYLES_RADIO, trancherHuisClos, voixRadio,
  type ChoixHuisClos, type Partie,
} from '@president-fc/engine';
import { autrui } from '../moi.ts';
import { euros } from '../ClubVie.tsx';
import { dire, taire } from '../voix.ts';
import { Visage } from '../Visage.tsx';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';
import type { MondeSoiree } from './soirees.ts';

type Props = { p: Partie; onChange: (t?: string) => void; onFin: () => void };
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [320, 0]);

export function RadioEcran({ p, onChange, onFin }: Props) {
  const [voix] = useState(() => { const l = candidatsRadio(p), v = voixRadio(p); return v ? l.map((x) => (x.style === v.style ? v : x)) : l; }), actuelle = voixRadio(p);
  const [i, setI] = useState<number | null>(() => (actuelle ? voix.findIndex((x) => x.style === actuelle.style) : null)), [mot, setMot] = useState<string | null>(null), [choisi, setChoisi] = useState(!!actuelle), bouton = useRef<HTMLButtonElement>(null), r = p.radio;
  const [etat] = useState(() => ({ couleurs: [...p.pyramid.clubs[p.clubId]!.colors] as [string, string], club: p.pyramid.clubs[p.clubId]!.short, pro: enPro(p), voix: voix.map((v) => autrui(p, v.id, v.nom, 'staff', { type: 'pull' })) }));
  useEffect(() => () => taire(), []);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [choisi, mot]);
  const v = i === null ? null : voix[i]!, cout = coutRadio(p);
  const essayer = (k: number) => { setI(k); setChoisi(false); setMot(null); dire(essaiRadio(voix[k]!), voix[k]!.style, true); };
  const prendre = () => { if (!v) return; const x = lancerRadio(p, v.id); if (x.ok) { setChoisi(true); setMot('Micro branché. Rendez-vous au prochain match !'); onChange(); } else setMot(x.texte); };
  const quitter = () => { if (!p.radio) { ecarterRadio(p); onChange(); } onFin(); };
  const offre = choisi && r?.offre;
  const corps = (
    <>
      <div className="relief-hud"><div><small>La webradio</small><strong>{r && choisi ? `${r.dernier || Math.round(r.auditeurs)} auditeurs` : 'Qui prend le micro ?'}</strong></div><button className="sortir" onClick={quitter}>{p.radio ? 'Sortir' : 'Plus tard'}</button></div>
      <div className="relief-panneau relief-parole" role="group" aria-label="La webradio du club">
        {!choisi && <div className="entree-choix radio-voix" role="radiogroup" aria-label="Les voix">{voix.map((x, k) => <button key={x.id} role="radio" aria-checked={i === k} className={i === k ? 'on' : ''} onClick={() => essayer(k)}><strong>{x.nom.split(' ')[0]}</strong><small>{STYLES_RADIO[x.style].nom}</small></button>)}</div>}
        {v ? <><div className="tete"><Visage p={p} id={v.id} nom={v.nom} genre="staff" taille={54} /><div><h3>{v.nom}</h3><p>{STYLES_RADIO[v.style].texte}</p></div></div><p className="dit" role="status">{offre ? `${offre.nom} propose ${euros(offre.montant)} par match pour entendre son nom à l’antenne.` : mot ?? (choisi ? r?.sponsor ? `Les commentaires sont offerts par ${r.sponsor.nom} : ${euros(r.sponsor.montant)} par match.` : 'Je suis prêt pour le prochain match. Écoutez-moi pendant le direct !' : essaiRadio(v))}</p></>
          : <p className="dit">Tout le monde ne peut pas venir au stade. Touchez quelqu’un pour l’entendre au micro.</p>}
        <div className="choix">
          {offre ? <><button ref={bouton} className="go" onClick={() => { setMot(repondreSponsorRadio(p, true).texte); onChange(); }}>Accepter</button><button onClick={() => { setMot(repondreSponsorRadio(p, false).texte); onChange(); }}>Garder l’antenne sans publicité</button></>
            : choisi ? <><button ref={bouton} className="go" onClick={onFin}>Retour au club</button><button onClick={() => { setChoisi(false); setMot(null); }}>Essayer une autre voix</button>{!mot && <button onClick={() => { arreterRadio(p); onChange('La webradio s’arrête.'); onFin(); }}>Arrêter la radio</button>}</>
              : v && <button className="go" onClick={prendre}><strong>{v.nom.split(' ')[0]} prend le micro</strong>{cout > 0 && <small>{euros(cout)} pour le micro et le casque</small>}</button>}
        </div>
      </div>
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="La webradio" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeSoiree> famille="antenne" cle={JSON.stringify(etat)} creer={(u) => u.creerAntenne(etat)} regler={(w) => w.jouer(i === null ? null : choisi ? 10 + i : i)} vue={(w) => w.vues[choisi ? 'reponse' : 'salle']!} cleVue={choisi ? 'reponse' : 'salle'} label="La cabine de la webradio" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={marge(330)}>{corps}</Scene>
    </div>
  );
}

const ORDRE: ChoixHuisClos[] = ['accepter', 'diffuser', 'appel'], ICONES: Record<ChoixHuisClos, string> = { accepter: 'alerte', diffuser: 'public', appel: 'lettre' };
export function HuisClosEcran({ p, onChange, onFin }: Props) {
  const [h] = useState(() => huisClosATrancher(p)), [r, setR] = useState<{ ok: boolean; texte: string; leve?: boolean } | null>(null), [base] = useState(() => etatClub(p)), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!h) onFin(); }, [h]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [r]);
  if (!h) return null;
  const c = choixHuisClos(p), fini = r?.ok, e = { ...base, match: true, entrainement: false, remplissage: r?.leve ? .8 : 0, meteo: r?.leve ? 'soleil' as const : 'nuages' as const, heure: r?.leve ? 15 : 17.6 };
  const corps = (
    <>
      <div className="relief-hud"><div><small>La commission a tranché</small><strong>{r?.leve ? 'Portes ouvertes' : h.matchs.length > 1 ? 'Deux matchs à huis clos' : 'Un match à huis clos'}</strong></div>{!fini && <button className="sortir" onClick={onFin}>Plus tard</button>}</div>
      <div className="relief-panneau relief-parole" role="group" aria-label="Le huis clos">
        <p className="dit" role="status">{r?.texte ?? `Après ${h.motif}, plus personne en tribune contre ${h.matchs.map((x) => p.pyramid.clubs[x.adversaire]!.short).join(', puis ')}. ${selonClub(p, 'Pas d’entrées, pas de buvette.', 'Pas de billetterie, pas de bars, des loges vides.')}`}</p>
        <div className="choix">{fini ? <button ref={bouton} className="go" onClick={onFin}>Fermer le dossier</button> : ORDRE.map((k) => <button key={k} className="avec-icone" onClick={() => { const x = trancherHuisClos(p, k); setR(x); if (x.ok) onChange(); }}><Icone n={ICONES[k]} /><span><strong>{c[k].nom}{coutHuisClos(p, k) ? ` (${euros(coutHuisClos(p, k))})` : ''}</strong><small>{c[k].detail}</small></span></button>)}</div>
      </div>
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="Le huis clos" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeClub> famille="club" cle={empreinte(base)} creer={(u) => u.creerClub(base)} regler={(w) => { w.regler(e); w.remplir(e.remplissage); }} vue={(w) => w.vues.pelouse!} cleVue={r?.leve ? 'ouvert' : 'pelouse'} label="Le stade vide" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={marge(360)}>{corps}</Scene>
    </div>
  );
}
