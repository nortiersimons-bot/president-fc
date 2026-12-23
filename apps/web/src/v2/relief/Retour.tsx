/** « Où en étiez-vous ? » : après quelques jours sans jouer, trois images du club avant de reprendre. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { decisionsOuvertes, estDerby, prochainRendezVous, projetsEnCours, motsInstallation, promessesEnCours, seriesTable, type Partie } from '@president-fc/engine';
import { Crest, dateCourte, identiteDe, joursEntre } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub } from './etat.ts';
import { Scene } from './Relief.tsx';

interface Image { vue: string; sur: string; titre: string; dessin?: ReactNode; texte: string }
const ecusson = (p: Partie, id: string) => { const c = p.pyramid.clubs[id]!; return <Crest colors={c.colors} name={c.short} size={62} motif={identiteDe(p, id).motif} />; };

function images(p: Partie): Image[] {
  const nous = p.pyramid.clubs[p.clubId]!, m = p.matchs.at(-1), t = seriesTable(p.pyramid, p.seriesId), place = t.findIndex((x) => x.clubId === p.clubId) + 1, n = prochainRendezVous(p), d = decisionsOuvertes(p), l: Image[] = [];
  const rang = place > 0 && t.some((x) => x.played > 0) ? `${place === 1 ? 'En tête' : `${place}e sur ${t.length}`} en ${p.pyramid.series[p.seriesId]!.name}.` : 'La saison n’a pas encore commencé.';
  // 1. Le terrain : ce qui s'y est passé en dernier.
  if (m) {
    const diff = (m.homeId === p.clubId ? 1 : -1) * (m.result.homeGoals - m.result.awayGoals);
    l.push({ vue: 'pelouse', sur: `Le ${dateCourte(m.date)}`, titre: diff > 0 ? 'Vous aviez gagné' : diff < 0 ? 'Vous aviez perdu' : 'Un partage', dessin: <div className="score">{ecusson(p, m.homeId)}<b>{m.result.homeGoals} – {m.result.awayGoals}</b>{ecusson(p, m.awayId)}</div>, texte: rang });
  } else l.push({ vue: 'pelouse', sur: `Le ${dateCourte(p.date)}`, titre: nous.short, dessin: <div className="score">{ecusson(p, p.clubId)}</div>, texte: rang });
  // 2. Le club : qui attend, ou ce qui se construit.
  const gens = [...new Map(d.map((x) => [x.qui.id, x.qui])).values()].slice(0, 4), projet = projetsEnCours(p)[0], promesse = promessesEnCours(p)[0];
  if (gens.length) l.push({ vue: 'vestiaires', sur: 'Au club', titre: gens.length > 1 ? 'On vous attend' : `${gens[0]!.nom} vous attend`, dessin: <div className="gens">{gens.map((g) => <Visage key={g.id} p={p} id={g.id} nom={g.nom} genre={g.genre} taille={62} />)}</div>, texte: d.length > 1 ? `${d.length} réponses à donner, dont « ${d[0]!.titre} ».` : `« ${d[0]!.titre} »` });
  else if (projet) l.push({ vue: projet.installation === 'terrain' ? 'pelouse' : projet.installation, sur: 'Au club', titre: 'Les travaux avancent', texte: projet.etape === 'dossier' ? `${motsInstallation(p, projet.installation).nom} : le dossier est à la commune.` : `${motsInstallation(p, projet.installation).nom} : fini dans ${joursEntre(p.date, projet.fin)} jours.` });
  else l.push({ vue: 'buvette', sur: 'Au club', titre: promesse ? 'Vous aviez promis' : 'Tout est calme', texte: promesse ? `« ${promesse.texte} »` : 'Personne ne vous cherche. Profitez-en.' });
  // 3. La suite.
  if (n) { const adv = n.homeId === p.clubId ? n.awayId : n.homeId, j = joursEntre(p.date, n.date); l.push({ vue: n.homeId === p.clubId ? 'tribune' : 'village', sur: j === 0 ? 'Aujourd’hui' : j === 1 ? 'Demain' : `Dans ${j} jours`, titre: estDerby(p, adv) ? `Le derby contre ${p.pyramid.clubs[adv]!.short}` : `Contre ${p.pyramid.clubs[adv]!.short}`, dessin: <div className="score">{ecusson(p, n.homeId)}<b>–</b>{ecusson(p, n.awayId)}</div>, texte: n.homeId === p.clubId ? 'À la maison, devant les vôtres.' : 'En déplacement.' }); }
  else l.push({ vue: 'club', sur: 'Et maintenant', titre: 'L’intersaison', texte: 'Le calendrier arrive. C’est le moment de préparer la suite.' });
  return l;
}

export function RetrouvaillesEcran({ p, onFin }: { p: Partie; onFin: () => void }) {
  const [l] = useState(() => images(p)), [i, setI] = useState(0), bouton = useRef<HTMLButtonElement>(null), e = etatClub(p), x = l[i]!, dernier = i === l.length - 1;
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="relief-moment retour" role="dialog" aria-modal="true" aria-label="Où en étiez-vous ?" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeClub> famille="club" cle={empreinte(e)} creer={(u) => u.creerClub(e)} regler={(m) => { m.regler(e); if (!m.match.actif) m.remplir(x.vue === 'tribune' ? .6 : 0); }} vue={(m) => m.vues[x.vue] ?? m.vues.club!} cleVue={x.vue} label="Votre club" className="relief-plein" repli={null} marge={() => [0, innerWidth < 900 ? 300 : 220]} />
      <div className="haut"><strong>Où en étiez-vous ?</strong>{!dernier && <button onClick={onFin}>Passer</button>}</div>
      <div className="texte" aria-live="polite"><small>{x.sur}</small><h2>{x.titre}</h2>{x.dessin}<p>{x.texte}</p>
        <div className="points" aria-hidden="true">{l.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <button ref={bouton} className="v2-primary" onClick={() => (dernier ? onFin() : setI(i + 1))}>{dernier ? 'Reprendre' : 'Suivant'}</button>
      </div>
    </div>
  );
}
