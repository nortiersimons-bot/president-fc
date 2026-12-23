/** Les moments forts : la présentation d'une recrue, l'inauguration d'un bâtiment, la fête du titre ou de la montée. */
import { useEffect, useRef, useState } from 'react';
import { assurerMemoire, assurerVie, INSTALLATIONS, monEffectif, motsInstallation, numeroDe, portraitOf, type Installation, type Partie } from '@president-fc/engine';
import { animationsReduites, lireReglages } from '../reglages.ts';
import { POSTES } from '../ui.tsx';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub, graineDe } from './etat.ts';
import { moiDe } from '../moi.ts';
import { reliefPossible, Scene } from './Relief.tsx';
import type { MondeSalle } from './salles.ts';

export type Moment = { quoi: 'recrue'; id: string } | { quoi: 'inauguration'; ou: Installation } | { quoi: 'titre'; titre: string };
interface Photo { partie: string; date: string; an: number; joueurs: Set<string>; niveaux: Record<string, number>; trophees: number }

const photographier = (p: Partie): Photo => ({
  partie: `${p.seed}:${p.clubId}`, date: p.date, an: p.pyramid.year, joueurs: new Set(monEffectif(p).map((j) => j.id)),
  niveaux: Object.fromEntries(INSTALLATIONS.map((i) => [i, p.stade?.installations[i].niveau ?? -1])), trophees: assurerMemoire(p).trophees.length,
});
/** Ce qui vient de se passer entre deux photos du club. */
function comparer(a: Photo, b: Photo, p: Partie): Moment[] {
  if (a.partie !== b.partie) return [];
  const l: Moment[] = [];
  if (b.trophees > a.trophees) l.push({ quoi: 'titre', titre: assurerMemoire(p).trophees.at(-1)!.titre });
  for (const i of INSTALLATIONS) if (a.niveaux[i]! >= 0 && b.niveaux[i]! > a.niveaux[i]!) l.push({ quoi: 'inauguration', ou: i });
  // Une recrue du jour, signée par le président : pas les arrivées en nombre du changement de saison.
  const neufs = [...b.joueurs].filter((x) => !a.joueurs.has(x));
  if (a.date === b.date && a.an === b.an && neufs.length === 1) l.push({ quoi: 'recrue', id: neufs[0]! });
  return l;
}

/** Suit la partie et rend le moment à montrer. `vite` : on avance vite, seuls les titres arrêtent. */
export function useMoments(p: Partie | null, vite: boolean): [Moment | null, () => void] {
  const avant = useRef<Photo | null>(null), [file, setFile] = useState<Moment[]>([]);
  useEffect(() => {
    if (!p) { avant.current = null; return; }
    const n = photographier(p), a = avant.current; avant.current = n;
    if (a && a.partie !== n.partie) { if (file.length) setFile([]); return; }
    const l = a ? comparer(a, n, p).filter((m) => !vite || m.quoi === 'titre') : [];
    if (l.length && lireReglages().moments && reliefPossible()) setFile((f) => [...f, ...l]);
  });
  return [file[0] ?? null, () => setFile((f) => f.slice(1))];
}

const peauDe = (p: Partie, id: string) => { const t = portraitOf(`${p.seed}:${id}`, { kind: 'player' }); return { peau: t.skin, cheveux: t.hairColor }; };
export function MomentEcran({ p, m, onFin }: { p: Partie; m: Moment; onFin: () => void }) {
  const club = p.pyramid.clubs[p.clubId]!, couleurs = [...club.colors] as [string, string], [vue, setVue] = useState('large'), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); const t = setTimeout(() => setVue('salle'), animationsReduites() ? 0 : 900); return () => clearTimeout(t); }, []);
  let scene, sur: string, titre: string, texte: string;
  if (m.quoi === 'recrue') {
    const j = p.players[m.id]!, num = numeroDe(p, m.id);
    const etat = { moi: moiDe(p), graine: graineDe(m.id), couleurs, nom: j.lastName, numero: num, ...peauDe(p, m.id), sponsors: assurerVie(p).sponsors.map((s) => s.nom).slice(0, 4), photographes: p.pyramid.series[p.seriesId]!.level <= 2 ? 8 : p.pyramid.series[p.seriesId]!.level <= 5 ? 5 : 3 };
    sur = 'Nouveau joueur'; titre = `${j.firstName} ${j.lastName}`; texte = `${POSTES[j.position]}. Il pose avec vous et le maillot de ${club.short}.`;
    scene = <Scene<MondeSalle> famille="presse" cle={JSON.stringify(etat)} creer={(u) => u.creerPresse(etat)} vue={(x) => x.vues[vue]!} cleVue={vue} label="Présentation du joueur" className="relief-plein" repli={null} marge={() => [0, innerWidth < 900 ? 170 : 120]} />;
  } else if (m.quoi === 'inauguration') {
    const f = motsInstallation(p, m.ou), e = etatClub(p);
    sur = 'Inauguration'; titre = f.niveaux[p.stade!.installations[m.ou].niveau]!; texte = `Les travaux sont finis. ${f.effet}`;
    if (p.arene?.ouvert === p.date) { titre = p.arene.nom!; texte = `${p.arene.places.toLocaleString('fr-BE')}\u00a0places, et une odeur de peinture. Vous êtes chez vous.`; }
    scene = <Scene<MondeClub> famille="club" cle={empreinte(e)} creer={(u) => u.creerClub(e)} regler={(x) => x.regler(e)} vue={(x) => (vue === 'large' ? x.vues.club! : x.vues[m.ou === 'terrain' ? 'pelouse' : m.ou]!)} cleVue={vue} label={`Le bâtiment inauguré : ${titre}`} className="relief-plein" repli={null} marge={() => [0, 170]} />;
  } else {
    const etat = { graine: graineDe(p.clubId + m.titre), couleurs, bandeau: m.titre.startsWith('Champion') ? 'Champions !' : m.titre.startsWith('Montée') ? 'On monte !' : 'Vainqueurs !', joueurs: monEffectif(p).slice(0, 11).map((j) => peauDe(p, j.id)), public: .35 + (9 - p.pyramid.series[p.seriesId]!.level) * .08 };
    sur = m.titre.startsWith('Champion') ? 'Champions' : m.titre.startsWith('Montée') ? 'Montée' : 'Trophée'; titre = m.titre; texte = `Les supporters de ${club.short} descendent sur la pelouse avec l’équipe.`;
    scene = <Scene<MondeSalle> famille="fete" cle={JSON.stringify(etat)} creer={(u) => u.creerFete(etat)} vue={(x) => x.vues[vue]!} cleVue={vue} label="La fête sur la pelouse" className="relief-plein" repli={null} marge={() => [0, 150]} />;
  }
  return (
    <div className="relief-moment" role="dialog" aria-modal="true" aria-label="Moment fort" onKeyDown={(e) => { if (e.key === 'Escape') onFin(); }}>
      {scene}
      <div className="texte"><small>{sur}</small><h2>{titre}</h2><p>{texte}</p><button ref={bouton} className="v2-primary" onClick={onFin}>Retour au club</button></div>
    </div>
  );
}
