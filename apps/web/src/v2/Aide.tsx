import { useState } from 'react';
import { affluenceDetail, type Partie } from '@president-fc/engine';
type Menu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';

/** Deux phrases par écran : à quoi il sert, et ce qui compte vraiment. */
const AIDE: Record<Menu, { titre: string; texte: string; points: [string, string][] }> = {
  accueil: {
    titre: 'Accueil',
    texte: 'Votre bureau : ce qui attend une décision, la semaine à venir et l’état du club. Touchez « Continuer » pour aller jusqu’au prochain rendez-vous, ou » pour avancer plus vite.',
    points: [
      ['Tout voir', 'Sous le stade : tout ce qui se passe au club aujourd’hui, même ce qui n’a pas de place sur le dessin.'],
      ['Y être', 'Dans « Cette semaine » : passer les jours jusqu’à un entraînement, une réunion ou un samedi avec les petits.'],
      ['La loupe', 'Tout ce qu’on peut faire au club, rangé par envie, et la recherche d’un nom ou d’un mot.'],
      ['À décider', 'Ce qui n’attend que vous. Si vous laissez traîner, la personne concernée finit par trancher seule, rarement comme vous l’auriez voulu.'],
      ['Prochain match', 'Touchez « Pourquoi ce chiffre ? » pour voir ce qui fait venir ou fuir le public.'],
      ['Rapport du lundi', 'Ce que vos responsables ont fait, dépensé et demandé pendant la semaine.'],
    ],
  },
  effectif: {
    titre: 'Effectif',
    texte: 'Vos joueurs, leur forme et leur moral. En gestion totale, vous faites aussi la composition et l’entraînement.',
    points: [
      ['Joueurs', 'Touchez un joueur pour sa fiche : niveau, âge, travail, envies.'],
      ['Recrutement', 'Chercher par poste, plusieurs postes à la fois. Une offre ouvre une discussion en plusieurs tours.'],
      ['Jeunes', 'L’école des jeunes : ceux qui sortent du lot peuvent monter en équipe première.'],
    ],
  },
  competition: {
    titre: 'Compétition',
    texte: 'Le classement de votre série, le calendrier, les coupes et la pyramide complète. Les courbes montrent votre place journée après journée.',
    points: [
      ['Série', 'Le champion monte si ses installations et ses comptes le permettent ; les derniers descendent.'],
      ['Coupes', 'Le mercredi. Un beau parcours rapporte du public et de l’argent.'],
      ['Europe', 'Les premiers de première division jouent la Ligue des champions, la Ligue Europa ou la Ligue Conférence. Les primes UEFA changent un budget.'],
    ],
  },
  club: {
    titre: 'Club',
    texte: 'Tout ce qui fait vivre le club hors du terrain, rangé en cinq familles. Les onglets apparaissent à mesure que le club grandit.',
    points: [
      ['Finances', 'La caisse, la buvette (souvent la première recette en provinciale) et les partenaires.'],
      ['Direction', 'Le comité qui vote et fixe l’objectif, et les responsables à qui vous déléguez.'],
      ['Personnel', 'Entraîneurs, staff sportif et bénévoles. Plusieurs recherches peuvent tourner en même temps.'],
      ['Stade', 'Installations et matériel : ils comptent pour la licence quand on monte.'],
      ['Public', 'Supporters et village : l’échevin, le cafetier, les anciens se souviennent de ce que vous faites.'],
    ],
  },
  president: {
    titre: 'Président',
    texte: 'Votre carrière, votre réputation, les réglages de la partie et les sauvegardes.',
    points: [
      ['Mode', '« Président seul » : l’entraîneur gère le terrain. « Gestion totale » : vous faites la compo, l’entraînement et les causeries.'],
      ['Sauvegardes', 'Cinq emplacements nommés, export en fichier pour garder une copie.'],
    ],
  },
};

export function AideBouton({ menu }: { menu: Menu }) {
  const [ouvert, setOuvert] = useState(false);
  const a = AIDE[menu];
  return (
    <>
      <button className="v2-aide" aria-label="Aide sur cet écran" title="Aide" onClick={() => setOuvert(true)}>?</button>
      {ouvert && (
        <div className="v2-modal" role="dialog" aria-modal="true" aria-label={`Aide : ${a.titre}`} onClick={() => setOuvert(false)}>
          <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{a.titre}</h2>
            <p>{a.texte}</p>
            <dl className="v2-aide-liste">
              {a.points.map(([t, d]) => (
                <div key={t}><dt>{t}</dt><dd>{d}</dd></div>
              ))}
            </dl>
            <button className="v2-primary" onClick={() => setOuvert(false)}>Compris</button>
          </div>
        </div>
      )}
    </>
  );
}

/** D'où vient l'affluence prévue : chaque facteur en plus ou en moins. */
export function PourquoiAffluence({ p, awayId }: { p: Partie; awayId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const d = affluenceDetail(p, awayId);
  const notables = d.facteurs.filter((f) => Math.abs(f.f - 1) >= 0.01);
  return (
    <div className="v2-pourquoi">
      <button className="v2-link" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        Public attendu : environ {d.total.toLocaleString('fr-BE')} · Pourquoi ce chiffre ?
      </button>
      {ouvert && (
        <ul>
          <li><span>Public habituel à ce niveau</span><b>{Math.round(d.base).toLocaleString('fr-BE')}</b></li>
          {notables.map((f) => {
            const pc = Math.round((f.f - 1) * 100);
            return <li key={f.nom}><span>{f.nom}</span><b className={pc >= 0 ? 'plus' : 'moins'}>{pc >= 0 ? '+' : '−'}{Math.abs(pc)} %</b></li>;
          })}
          {notables.length === 0 && <li><span>Rien de particulier cette fois.</span></li>}
          <li><span>Capacité du stade</span><b>{d.capacite.toLocaleString('fr-BE')} places</b></li>
          {d.demande > d.capacite && <li><span>Le stade sera plein : des gens resteront dehors.</span></li>}
        </ul>
      )}
    </div>
  );
}
