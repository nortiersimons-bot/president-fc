/** La présidence hors du terrain : vie du président, lettre aux membres, cagnotte, jumelage, télé, maillot voté, société anonyme. */
import { useState } from 'react';
import {
  apportsPossibles, assurerPresidence, ecrireLettre, lancerCagnotte, lancerVoteMaillot, passerEnSA, peutPasserEnSA, prendreVacances, PROJETS_CAGNOTTE,
  proposerJumelage, reglerSoirees, repondreTele, type Partie, type ProjetCagnotte, type Resultat, type TonLettre,
} from '@president-fc/engine';
import { Card, Pli } from './ui.tsx';
import { euros } from './ClubVie.tsx';
import { MOTIFS_MAILLOT } from './ui.tsx';

/** « vous » : la vie du président ; « membres » : ce qu'il lance avec les membres et les supporters. */
export function PresidenceVue({ p, onChange, partie }: { p: Partie; onChange: (t?: string) => void; partie: 'vous' | 'membres' }) {
  const pr = assurerPresidence(p);
  const act = (r: Resultat) => onChange(r.texte);
  const [projet, setProjet] = useState<ProjetCagnotte>('vestiaires');
  const mois = p.date.slice(0, 7);
  const enCours = pr.cagnottes.filter((c) => !c.versee);
  const vm = pr.voteMaillot;
  return (
    <>
      {pr.tele && (
        <Card title="La télé régionale">
          <p>Elle veut tourner un reportage sur {pr.tele.sujet}.</p>
          <div className="v2-actions">
            <button className="v2-primary" onClick={() => act(repondreTele(p, true))}>Accepter</button>
            <button className="v2-ghost" onClick={() => act(repondreTele(p, false))}>Décliner</button>
          </div>
        </Card>
      )}
      {partie === 'vous' && (<>
      <Card title="Votre vie à côté du club">
        <p>Soirées au club par semaine : <strong>{pr.soirees}</strong> · à la maison : {pr.tension >= 65 ? 'ça chauffe' : pr.tension >= 40 ? 'on vous attend plus souvent' : 'tout va bien'}.</p>
        <p className="v2-muted">Plus vous êtes au club, plus les bénévoles et le vestiaire suivent. Mais vous avez un travail et une famille.</p>
        <div className="v2-seg" role="radiogroup" aria-label="Soirées au club">
          {[0, 1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={pr.soirees === n} className={pr.soirees === n ? 'on' : ''} onClick={() => act(reglerSoirees(p, n))}>{n}</button>)}
        </div>
        {pr.reposJusqua && pr.reposJusqua > p.date && <p className="v2-warn">Promis à la maison : une soirée au plus jusqu’au {pr.reposJusqua.split('-').reverse().join('/')}.</p>}
        <div className="v2-actions"><button className="v2-ghost" onClick={() => act(prendreVacances(p))}>Partir en vacances en famille</button></div>
      </Card>
      </>)}
      {partie === 'membres' && (<>
      <Card title="Lettre aux membres">
        {pr.lettres[mois] ? <p className="v2-muted">La lettre de ce mois est partie (ton {pr.lettres[mois]}).</p> : (
          <div className="v2-actions">
            {(['transparent', 'optimiste', 'exigeant'] as TonLettre[]).map((t) => <button key={t} className="v2-ghost" onClick={() => act(ecrireLettre(p, t))}>Ton {t}</button>)}
          </div>
        )}
      </Card>
      <Pli title="Cagnotte participative" resume={enCours.length ? `${enCours.length} en cours` : 'Financer un projet avec les supporters'}>
        {enCours.map((c) => <p key={c.projet}>{PROJETS_CAGNOTTE[c.projet].nom} : {euros(c.recolte)} sur {euros(PROJETS_CAGNOTTE[c.projet].objectif)} (jusqu’au {c.fin.split('-').reverse().join('/')}).</p>)}
        <div className="v2-actions">
          <select className="v2-ghost" value={projet} onChange={(e) => setProjet(e.target.value as ProjetCagnotte)} aria-label="Projet">
            {(Object.keys(PROJETS_CAGNOTTE) as ProjetCagnotte[]).map((k) => <option key={k} value={k}>{PROJETS_CAGNOTTE[k].nom}</option>)}
          </select>
          <button className="v2-ghost" onClick={() => act(lancerCagnotte(p, projet))}>Ouvrir la cagnotte</button>
        </div>
      </Pli>
      <Pli title="Jumelage" resume={pr.jumelage ? pr.jumelage.club : 'Un club ami à l’étranger'}>
        {pr.jumelage ? <p>Jumelé avec {pr.jumelage.club} ({pr.jumelage.pays}) depuis {pr.jumelage.depuis} : tournoi de jeunes chaque été.</p>
          : <><p className="v2-muted">Un club ami à l’étranger, un tournoi de jeunes en échange chaque été.</p><button className="v2-ghost" onClick={() => act(proposerJumelage(p))}>Chercher un club jumeau</button></>}
      </Pli>
      <Pli title="Maillot de la saison prochaine" resume={vm && vm.annee === p.pyramid.year ? 'Vote lancé' : 'Faire voter les supporters, de mars à mai'}>
        {vm && vm.annee === p.pyramid.year ? (
          <p>{vm.elu ? `Les supporters ont choisi : ${MOTIFS_MAILLOT[vm.elu]}.` : `Vote en cours : ${vm.options.map((o, i) => `${MOTIFS_MAILLOT[o]} (${vm.votes[i]})`).join(', ')}. Résultat le 1er juin.`}</p>
        ) : <><p className="v2-muted">De mars à mai, les supporters peuvent voter pour le maillot de la saison suivante.</p><button className="v2-ghost" onClick={() => act(lancerVoteMaillot(p))}>Lancer le vote</button></>}
      </Pli>
      </>)}
      {partie === 'vous' && (pr.joueursSaison.length > 0 || pr.clubAnnee.length > 0) && (
        <Pli title="Distinctions" resume={'Joueurs de la saison et club de l’année'}>
          <ul className="v2-list">
            {pr.joueursSaison.map((j) => <li key={j.annee}><span>Joueur de la saison {j.annee}-{String((j.annee + 1) % 100).padStart(2, '0')}</span><span>{j.nom}</span></li>)}
            {pr.clubAnnee.map((a) => <li key={`c${a}`}><span>Club de l’année</span><span>{a}-{String((a + 1) % 100).padStart(2, '0')}</span></li>)}
          </ul>
        </Pli>
      )}
      {partie === 'membres' && peutPasserEnSA(p) && (
        <Card title="Passer en société anonyme">
          <p>À ce niveau, l’ASBL devient trop petite : une société anonyme permet d’ouvrir le capital. Des investisseurs mettraient environ {euros(apportsPossibles(p))}.</p>
          <p className="v2-muted">Coût : 8 000 € de notaire et de réviseur. Certains bénévoles n’aimeront pas.</p>
          <button className="v2-ghost" onClick={() => act(passerEnSA(p))}>Transformer l’ASBL</button>
        </Card>
      )}
    </>
  );
}
