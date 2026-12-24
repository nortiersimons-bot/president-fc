/** Recrutement : prospection, essais, propositions, départs annoncés, joueurs à libérer. */
import { NegoCarte } from './Nego.tsx';
import { useState } from 'react';
import {
  faiblesseVue, sponsorsQuiEmbauchent, prixVisite, ZONES, encherePossible, inviterAmical, leverOption, optionsOuvertes, prochainAmical, prixOption, soirPossible, arreterSuivi, coutDetection, detectionPossible, faireSuivre, nomRecruteur, precision, rapport, suiviDe, suivisEnCours, suivisMax, videoPrete, liensDe, negociation, ouvrirNegoJoueur, ecarterJoueur, finPiste, ageDe, assurerMercato, assurerVie, estPro, interet, salaireDemande, sousCouleurs, convaincre, fenetreOuverte, indemnite, inviterEssai, liberer, monEffectif,
  LEVEL_LABELS, niveauEstime, playerAbility, prospecter, proposer, ROLES_JOUEUR, tempsDeJeu,
  assurerMarche, chancesPartenariat, chancesPret, contributionPartenaire, deadlineDuJour, emprunter, estEmprunte, finirDeadline, heureSuivante,
  observer, partenairesPossibles, preter, repondreOffreAmateur, romprePartenariat, signerPartenariat,
  type Partie, type Position, type Resultat, type RoleJoueur, selonClub,
} from '@president-fc/engine';
import { Card, dateCourte, Ecarter, FinDeListe, Pli, POSTES, POSTES_COURTS, Stars } from './ui.tsx';
import { allerA as allerAuLieu, demanderOnglet, type Lieu } from './nav.ts';
import { euros } from './ClubVie.tsx';
import { Arguments, VentesCarte } from './Ventes.tsx';

/** On revient toujours au recrutement, pas à la liste des joueurs. */
const allerA = (l: Lieu) => { demanderOnglet('recrutement'); allerAuLieu(l); };

const RECHERCHE: (Position | '')[] = ['', 'GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

export function Recrutement({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const m = assurerMercato(p);
  const v = assurerVie(p);
  const [poste, setPoste] = useState<Position | ''>('');
  const [roles, setRoles] = useState<Record<string, RoleJoueur>>({});
  const [aLiberer, setALiberer] = useState('');
  const act = (r: Resultat) => onChange(r.texte);
  const effectif = monEffectif(p);
  const moy = effectif.reduce((a, j) => a + playerAbility(j), 0) / Math.max(1, effectif.length);
  const ouvert = fenetreOuverte(p);
  const pro = estPro(p);
  const finFenetre = !pro ? '31 août' : p.date.slice(5) < '03-01' ? '3 février' : '6 septembre';
  const mk = assurerMarche(p);
  const dl = deadlineDuJour(p);
  const amical = prochainAmical(p), bilan = p.affaires?.bilan;
  const [aPreter, setAPreter] = useState('');
  const offre = mk.offre;
  const cibleOffre = offre ? p.players[offre.playerId] : undefined;
  const pros = partenairesPossibles(p);
  return (
    <>
      {dl && (
        <Card title="Dernier jour du mercato">
          <p className="v2-muted">Tout doit être encodé avant minuit. Les joueurs qui se présentent aujourd’hui repartent à minuit s’ils n’ont pas signé.</p>
          <ul className="v2-deadline">
            {dl.heures.slice(0, dl.heure).map((h, i) => <li key={i} className={h.candidat ? 'fort' : ''}><b>{h.h}</b> {h.texte}</li>)}
          </ul>
          {!dl.fini ? (
            <div className="v2-actions">
              {soirPossible(p) && <button className="v2-primary" onClick={() => allerA({ quoi: 'soir' })}>Vivre la soirée au bureau</button>}
              {!dl.soir && <button className="v2-ghost" onClick={() => act(heureSuivante(p))}>Heure suivante ({dl.heures[dl.heure]?.h ?? 'minuit'})</button>}
              {!dl.soir && <button className="v2-ghost" onClick={() => act(finirDeadline(p))}>Aller jusqu’à minuit</button>}
            </div>
          ) : <p className="v2-muted">Minuit est passé : la période des transferts est close.</p>}
        </Card>
      )}
      {offre && cibleOffre && (
        <Card title={`Offre pour ${cibleOffre.firstName} ${cibleOffre.lastName}`}>
          <p>{offre.club} veut le faire signer : {euros(offre.montant)}, ou {euros(Math.round(offre.montant * 0.6 / 500) * 500)} avec {offre.pct} % sur sa prochaine vente. Réponse avant le {offre.jusqua.split('-').reverse().join('/')}.</p>
          <div className="v2-actions">
            <button className="v2-primary" onClick={() => act(repondreOffreAmateur(p, 'montant'))}>Accepter {euros(offre.montant)}</button>
            <button className="v2-ghost" onClick={() => act(repondreOffreAmateur(p, 'clause'))}>Moins, avec {offre.pct} % à la revente</button>
            <button className="v2-ghost" onClick={() => act(repondreOffreAmateur(p, 'refuser'))}>Refuser</button>
          </div>
        </Card>
      )}
      <Card title="Période des transferts">
        <p className={ouvert ? '' : 'v2-muted'}>
          {ouvert
            ? `Ouverte jusqu’au ${finFenetre} : vous pouvez faire venir des joueurs d’autres clubs.`
            : pro ? 'Fermée : seuls les joueurs sans club peuvent signer. Elle rouvre en janvier et à la mi-juin.' : 'Fermée : seuls les joueurs sans club peuvent signer. Les démissions se déclarent en avril, les transferts rouvrent en juin.'}
        </p>
        <p className="v2-muted">Effectif : {effectif.length} joueurs{!pro && <> · prime par point du club : {euros(v.defraiement)} (réglable dans Club › {selonClub(p, 'Buvette', 'Billets et bars')})</>}.</p>
        <div className="v2-actions">
          <select className="v2-ghost" value={poste} onChange={(e) => setPoste(e.target.value as Position | '')} aria-label="Poste recherché">
            {RECHERCHE.map((x) => <option key={x} value={x}>{x ? POSTES[x] : 'Tous les postes'}</option>)}
          </select>
          {bilan && <button className="v2-ghost" onClick={() => allerA({ quoi: 'recrues' })}>Vos recrues, {bilan.annee}-{bilan.annee + 1}</button>}
          {detectionPossible(p) && <button className="v2-ghost" onClick={() => allerA({ quoi: 'detection' })}>Journée de détection, {euros(coutDetection(p))}</button>}
          <button className="v2-primary" onClick={() => act(prospecter(p, poste || undefined))}>{selonClub(p, 'Faire le tour des terrains', 'Envoyer les recruteurs')}</button>
        </div>
      </Card>
      {m.departs.length > 0 && (
        <Card title={`Départs annoncés · ${m.departs.length}`}>
          <ul className="v2-cands">
            {m.departs.map((d) => {
              const j = p.players[d.playerId];
              if (!j) return null;
              return (
                <li key={d.playerId}>
                  <div className="hd"><strong>{j.firstName} {j.lastName}</strong><small>{POSTES[j.position]} · motif : {d.raison}</small></div>
                  {liensDe(p, d.playerId).amis.length > 0 && !d.convaincu && <p className="v2-muted">Ses amis au club : {liensDe(p, d.playerId).amis.slice(0, 2).map((x) => p.players[x]!.lastName).join(' et ')}.</p>}
                  <p className="v2-muted">{d.convaincu ? 'Il reste finalement.' : d.tente ? 'Il partira le 1er juillet.' : `Temps de jeu cette saison : ${Math.round(tempsDeJeu(p, d.playerId) * 100)} %.`}</p>
                  {!d.convaincu && !d.tente && <div className="v2-actions"><button className="v2-ghost" onClick={() => act(convaincre(p, d.playerId))}>Le convaincre de rester</button></div>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <VentesCarte p={p} onChange={onChange} />
      <Card title={`Joueurs repérés · ${m.candidats.length}`}>
        {m.candidats.length > 0 && <p className="v2-muted">{nomRecruteur(p)} peut suivre {suivisMax(p)} joueurs à la fois ({suivisEnCours(p)} en ce moment). Chaque semaine, le portrait se précise.</p>}
        {m.candidats.length === 0 && <p className="v2-muted">Personne pour l’instant. {selonClub(p, 'Faites le tour des terrains.', 'Envoyez vos recruteurs.')}</p>}
        <ul className="v2-cands">
          {m.candidats.map((c) => {
            const j = p.players[c.playerId];
            if (!j) return null;
            const role = roles[c.playerId] ?? 'titulaire';
            const ind = indemnite(p, c.playerId);
            const attente = sousCouleurs(p, c);
            return (
              <li key={c.playerId} className={c.refus ? 'off' : ''}>
                <div className="hd">
                  <span className="pos" title={POSTES[j.position]}>{POSTES_COURTS[j.position]}</span>
                  <strong>{j.firstName} {j.lastName}</strong>
                  <small>{ageDe(j, p.date)} ans</small>
                  <Ecarter nom={`${j.firstName} ${j.lastName}`} onClick={() => act(ecarterJoueur(p, c.playerId))} />
                </div>
                <p className="v2-muted">
                  {c.origine ? `${p.pyramid.clubs[c.origine]!.name} · ${LEVEL_LABELS[c.niveauOrigine]}` : mk.etrangers[c.playerId] ? `Frontalier (${mk.etrangers[c.playerId]})` : 'Sans club'} · {c.distanceKm} km · {pro ? `demande ${euros(salaireDemande(p, j))} par mois` : `attend ${euros(c.attente)} par point`}
                </p>
                <div className="v2-cand-row">
                  <Stars value={3 + (niveauEstime(p, c) - moy) * 0.9} />
                  <small>{c.observe ? 'vu jouer sur place' : c.essai != null ? 'vu à l’essai' : suiviDe(p, c.playerId)?.passages ? `à ${precision(p, c.playerId) < 0.9 ? 'peu de chose' : 'une étoile'} près` : 'simple estimation'}</small>
                  {ind > 0 && <small>{c.origine ? 'indemnité' : 'prime pour signer'} {euros(ind)}</small>}
                </div>
                {c.recale && !c.refus && <p className="v2-muted">Recalé par le centre de {c.recale}. Le talent est là, la confiance est partie.</p>}
                {c.amical && !c.refus && <p className="v2-muted">Il jouera l’amical du {dateCourte(c.amical)} avec vous.</p>}
                {faiblesseVue(p, c.playerId) && !c.refus && <p className="v2-warn">{ZONES[faiblesseVue(p, c.playerId)!].nom} est fragile.{c.rabais ? ' Le prix a baissé.' : ''}</p>}
                {c.mecontent && !c.refus && <p className="v2-muted">On dit qu’il ne se plaît plus dans son club.</p>}
                {(suiviDe(p, c.playerId)?.passages ?? 0) > 0 && <div className="v2-suivi" role="group" aria-label={`Rapport sur ${j.lastName}`}>{rapport(p, c.playerId).filter((x) => x.texte && x.rubrique !== 'niveau').map((x) => <div key={x.rubrique}><b>{x.titre}</b><span>{x.texte}{x.douteux && <i> À confirmer.</i>}</span></div>)}<div><b>Matchs vus</b><span>{suiviDe(p, c.playerId)!.passages} sur 5</span></div></div>}
                {!c.refus && <p className="v2-muted">{attente ?? `Pour une place de ${role} : ${interet(p, c.playerId, role)}.`}</p>}
                {c.convoite && !c.refus && <p className="v2-warn">Aussi suivi par {p.pyramid.clubs[c.convoite]?.name ?? 'un autre club'} : décidez vite.</p>}
                {!c.refus && encherePossible(p, c.playerId) && <button className="v2-primary vente-table" onClick={() => allerA({ quoi: 'enchere', id: c.playerId })}>S’asseoir à la même table</button>}
                {!c.refus && !attente && <Arguments p={p} c={c} onChange={onChange} ouvert={ouvert} />}
                {c.refus ? <p className="v2-muted">A décliné votre proposition.</p> : (
                  <div className="v2-actions">
                    {suiviDe(p, c.playerId) ? <button className="v2-ghost" onClick={() => { const s = suiviDe(p, c.playerId)!; arreterSuivi(p, c.playerId); onChange(s.fini ? 'Rapport rangé.' : 'On ne le suit plus.'); }}>{suiviDe(p, c.playerId)!.fini ? 'Ranger le rapport' : 'Ne plus le suivre'}</button> : <button className="v2-ghost" disabled={suivisEnCours(p) >= suivisMax(p)} onClick={() => act(faireSuivre(p, c.playerId))}>Le faire suivre</button>}
                    {videoPrete(p, c.playerId) && <button className="v2-ghost" onClick={() => allerA({ quoi: 'extrait', id: c.playerId })}>Voir trois actions</button>}
                    {!attente && <button className="v2-ghost" onClick={() => allerA({ quoi: 'medical', id: c.playerId })}>{p.clinique?.visites[c.playerId] ? 'Retour au cabinet' : `Visite médicale, ${euros(prixVisite(p))}`}</button>}
                    {!attente && (c.emploi ? <span className="v2-muted">Embauché chez {c.emploi.nom}</span> : sponsorsQuiEmbauchent(p).length > 0 && <button className="v2-ghost" onClick={() => allerA({ quoi: 'emploi', id: c.playerId })}>Lui trouver un travail</button>)}
                    {!c.observe && <button className="v2-ghost" onClick={() => act(observer(p, c.playerId))}>Aller le voir jouer</button>}
                    {c.essai == null && <button className="v2-ghost" onClick={() => act(inviterEssai(p, c.playerId))}>Inviter à l’essai</button>}
                    {amical && !c.amical && !c.vuAmical && <button className="v2-ghost" onClick={() => act(inviterAmical(p, c.playerId))}>À l’essai dans l’amical</button>}
                    {c.origine && ouvert && <button className="v2-ghost" onClick={() => act(emprunter(p, c.playerId))}>Demander un prêt ({chancesPret(p, c.playerId)} %)</button>}
                    {c.origine && ouvert && <button className="v2-ghost" onClick={() => act(emprunter(p, c.playerId, true))}>Prêt avec option, {euros(prixOption(p, c.playerId))}</button>}
                    <select className="v2-ghost" value={role} aria-label={`Rôle proposé à ${j.firstName} ${j.lastName}`} onChange={(e) => setRoles({ ...roles, [c.playerId]: e.target.value as RoleJoueur })}>
                      {ROLES_JOUEUR.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                    {!negociation(p, `joueur:${c.playerId}`) && !attente && <button className="v2-ghost" onClick={() => act(ouvrirNegoJoueur(p, c.playerId, role))}>Proposer</button>}
                  </div>
                )}
                {!c.refus && <FinDeListe date={finPiste(p, c)} texte={c.suivi || c.essai != null ? 'Attend votre décision jusqu’au' : undefined} />}
                {!c.refus && <NegoCarte p={p} cle={`joueur:${c.playerId}`} onChange={onChange} aide={pro ? 'Salaire, durée et prime comptent ensemble. Trop bas, il se vexe ; trop d’allers-retours, il s’en va.' : 'Il discute d’une prime à la signature. Trop bas, il se vexe ; trop d’allers-retours, il s’en va.'} />}
              </li>
            );
          })}
        </ul>
      </Card>
      <Card title="Prêts">
        {mk.empruntes.length > 0 && <p>Prêtés chez nous jusqu’au 30 juin : {mk.empruntes.map((x) => { const j = p.players[x.playerId]; return `${j ? `${j.firstName} ${j.lastName}` : '?'} (${p.pyramid.clubs[x.club]?.short ?? '?'})`; }).join(', ')}.</p>}
        {optionsOuvertes(p).map((id) => { const j = p.players[id]!, x = mk.empruntes.find((y) => y.playerId === id)!; return <div key={id} className="v2-actions"><button className="v2-primary" onClick={() => act(leverOption(p, id))}>Garder {j.firstName} {j.lastName}, {euros(x.option!)}</button></div>; })}
        <p className="v2-muted">Prêter pour la saison un joueur qui ne joue pas : il reviendra le 1er juillet, plus aguerri s’il y joue. Seulement pendant la période des transferts.</p>
        <div className="v2-actions">
          <select className="v2-ghost" value={aPreter} onChange={(e) => setAPreter(e.target.value)} aria-label="Joueur à prêter">
            <option value="">Choisir un joueur</option>
            {effectif.filter((j) => !estEmprunte(p, j.id)).map((j) => <option key={j.id} value={j.id}>{j.firstName} {j.lastName} ({POSTES_COURTS[j.position]}, {Math.round(tempsDeJeu(p, j.id) * 100)} % du temps de jeu)</option>)}
          </select>
          <button className="v2-ghost" disabled={!aPreter || !ouvert} onClick={() => { act(preter(p, aPreter)); setAPreter(''); }}>Prêter</button>
        </div>
      </Card>
      {pros.length > 0 && (
        <Pli title="Club pro partenaire" resume={mk.partenaire ? p.pyramid.clubs[mk.partenaire.clubId]?.short : 'aucun'}>
          {mk.partenaire ? (
            <>
              <p>Convention avec <strong>{p.pyramid.clubs[mk.partenaire.clubId]?.name}</strong> : {euros(contributionPartenaire(p))} par saison, un ou deux jeunes prêtés chaque été, et une priorité sur nos meilleurs espoirs (avec un pourcentage sur leur future vente).</p>
              <div className="v2-actions"><button className="v2-ghost" onClick={() => act(romprePartenariat(p))}>Mettre fin à la convention</button></div>
            </>
          ) : <p className="v2-muted">Une convention avec un club pro : une contribution chaque saison, des jeunes prêtés, mais il se sert en premier dans notre école.</p>}
          <ul className="v2-cands">
            {pros.filter((id) => id !== mk.partenaire?.clubId).map((id) => (
              <li key={id}>
                <div className="hd"><strong>{p.pyramid.clubs[id]?.name}</strong><small>{chancesPartenariat(p, id)} % d’accord</small></div>
                <div className="v2-actions"><button className="v2-ghost" onClick={() => act(signerPartenariat(p, id))}>Proposer une convention</button></div>
              </li>
            ))}
          </ul>
        </Pli>
      )}
      {mk.clauses.length > 0 && (
        <Card title="Clauses de revente">
          <ul className="v2-list">{mk.clauses.map((c, i) => <li key={i}>{c.nom} ({c.club}) : {c.pct} % sur sa prochaine vente, jusqu’en {c.jusqua}.</li>)}</ul>
        </Card>
      )}
      <Card title="Libérer un joueur">
        <p className="v2-muted">Impossible en juillet et en août. Le vestiaire n’aime pas voir partir un équipier.</p>
        <div className="v2-actions">
          <select className="v2-ghost" value={aLiberer} onChange={(e) => setALiberer(e.target.value)} aria-label="Joueur à libérer">
            <option value="">Choisir un joueur</option>
            {effectif.map((j) => <option key={j.id} value={j.id}>{j.firstName} {j.lastName} ({POSTES_COURTS[j.position]})</option>)}
          </select>
          <button className="v2-ghost" disabled={!aLiberer} onClick={() => { act(liberer(p, aLiberer)); setALiberer(''); }}>Libérer</button>
        </div>
      </Card>
    </>
  );
}
