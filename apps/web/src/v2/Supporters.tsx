/** Supporters : fidèles et humeur, cartes de saison, club de supporters, boutique. */
import { joueursDuCru, rueAVisiter, voixRadio } from '@president-fc/engine';
import { allerA } from './nav.ts';
import { SecuriteVue } from './Quotidien.tsx';
import { useState } from 'react';
import {
  ARTICLES, gerantBoutique, lotArticle, niveau, selonClub, assurerSupporters, commanderArticle, fonderClubSupporters, financerTifo, organiserCar, prixAbonnementRef, reglerAbonnement,
  reglerPrixArticle, rencontrerSupporters, tauxAbonnement, type Article, type Partie, type Resultat,
} from '@president-fc/engine';
import { Card, dateCourte, Pli } from './ui.tsx';
import { DehorsCarte } from './relief/Dehors.tsx';
import { KopCarte } from './relief/Kop.tsx';
import { GarderobeCarte } from './relief/Garderobe.tsx';
import { BoutiqueRelief } from './relief/Salles.tsx';
import { reliefPossible } from './relief/Relief.tsx';
import { euros, Jauge, Pas } from './ClubVie.tsx';

export function SupportersVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const s = assurerSupporters(p);
  const relief = reliefPossible(), Bloc = relief ? Pli : Card;
  const act = (r: Resultat) => onChange(r.texte);
  const [nom, setNom] = useState('');
  const campagneEnCours = !!s.campagne && s.campagne.annee === p.pyramid.year && s.campagne.vendus > 0;
  const mois = Number(p.date.slice(5, 7));
  return (
    <>
      {relief && <BoutiqueRelief p={p} onChange={onChange} />}
      <DehorsCarte p={p} />
      <KopCarte p={p} />
      <GarderobeCarte p={p} />
      <SecuriteVue p={p} onChange={onChange} />
      <Card title={`Fidèles · ${s.noyau.toLocaleString('fr-BE')}`}>
        <Jauge value={s.humeur} label="Humeur des supporters" large />
        <p className="v2-muted">Les victoires, des prix raisonnables et un peu d’attention font venir du monde. Le noyau grandit d’une saison à l’autre si l’humeur est bonne.</p>
        <button className="v2-ghost" onClick={() => act(rencontrerSupporters(p))}>Rencontrer les supporters</button>
      </Card>
      {joueursDuCru(p).length > 0 && (
        <Card title="Les enfants du coin">
          <p>{joueursDuCru(p).slice(0, 4).map((id) => p.players[id]!.lastName).join(', ')} : on les a vus grandir. Les gens leur pardonnent un mauvais match.</p>
          <button className="v2-ghost" disabled={!rueAVisiter(p)} onClick={() => allerA({ quoi: 'rue' })}>{rueAVisiter(p) ? 'Passer dans leur rue' : 'Vous y êtes passé il y a peu'}</button>
        </Card>
      )}
      <Card title={`Cartes de saison · ${s.abonnes.toLocaleString('fr-BE')} abonnés`}>
        {campagneEnCours ? (
          <p>Campagne en cours : {s.campagne!.vendus} cartes vendues à {euros(s.prixAbonnement)}.</p>
        ) : (
          <>
            <Pas label="Prix de la carte" aide={`Habituel : ${euros(prixAbonnementRef(p))} pour tous les matchs à domicile. Environ ${Math.round(tauxAbonnement(p) * 100)} % des fidèles l’achèteraient.`}
              valeur={s.prixAbonnement} unite="€" pas={5} onSet={(x) => act(reglerAbonnement(p, x))} />
            <p className="v2-muted">{mois === 7 || mois === 8 ? 'Les ventes commencent lundi.' : 'La campagne a lieu en juillet et en août.'} Les abonnés paient d’avance et entrent sans payer.</p>
          </>
        )}
      </Card>
      <Card title={selonClub(p, 'Club de supporters', 'Clubs de supporters')}>
        {s.clubSupporters ? (
          <>
            <p><strong>{s.clubSupporters.nom}</strong> · {s.clubSupporters.membres.toLocaleString('fr-BE')} membres · responsable {s.clubSupporters.responsable} (depuis le {dateCourte(s.clubSupporters.depuis)})</p>
            <div className="v2-actions">
              <button className="v2-ghost" disabled={s.prevus?.car !== undefined} onClick={() => act(organiserCar(p))}>{s.prevus?.car !== undefined ? 'Car réservé pour le prochain déplacement' : selonClub(p, 'Payer la moitié du car', 'Payer la moitié des cars')}</button>
              <button className="v2-ghost" disabled={s.prevus?.tifo !== undefined} onClick={() => act(financerTifo(p))}>{s.prevus?.tifo !== undefined ? 'Animation prête pour le prochain match à domicile' : 'Financer une animation'}</button>
            </div>
          </>
        ) : (
          <>
            <p className="v2-muted">Organisés, les fidèles suivent l’équipe en déplacement et mettent l’ambiance. Il faut au moins 30 fidèles de bonne humeur.</p>
            <input className="v2-input" value={nom} maxLength={40} placeholder={`Les Fidèles de ${p.pyramid.clubs[p.clubId]!.short}`} onChange={(e) => setNom(e.target.value)} aria-label="Nom du club de supporters" />
            <button className="v2-ghost" onClick={() => act(fonderClubSupporters(p, nom))}>Fonder le club de supporters</button>
          </>
        )}
      </Card>
      <Card title="La webradio du club">
        <p>{p.radio && voixRadio(p) ? <><strong>{voixRadio(p)!.nom}</strong> commente les matchs · {p.radio.dernier || Math.round(p.radio.auditeurs)} auditeurs{p.radio.sponsor ? ` · offert par ${p.radio.sponsor.nom}` : ''}</> : 'Personne ne commente les matchs en ligne pour l’instant.'}</p>
        <div className="v2-actions"><button className="v2-ghost" onClick={() => allerA({ quoi: 'radio' })}>{p.radio ? 'Passer à la cabine' : 'Trouver une voix'}</button></div>
      </Card>
      <Bloc title={`Boutique · ${euros(s.boutique.ventesSaison)} cette saison`}>
        <p className="v2-muted">{gerantBoutique(p) ? `${gerantBoutique(p)} recommande ce qui se vend${niveau(p) <= 3 ? ', selon ce que vous lui déléguez' : ''}. Vous gardez la main sur les prix et les commandes.` : niveau(p) <= 3 ? 'Sans responsable des supporters, c’est à vous de recommander.' : 'C’est vous qui commandez. Un club de supporters tiendrait le stand et recommanderait ce qui se vend.'}</p>
        <ul className="v2-carte">
          {(Object.keys(ARTICLES) as Article[]).map((a) => (
            <li key={a}>
              <div className="hd">
                <strong>{ARTICLES[a].nom}</strong>
                <small className="v2-muted">en stock : {s.boutique.stock[a].toLocaleString('fr-BE')} · achat {euros(ARTICLES[a].cout)} pièce</small>
              </div>
              <Pas label="Prix" aide="" valeur={s.boutique.prix[a]} unite="€" pas={1} onSet={(x) => { reglerPrixArticle(p, a, x); onChange(); }} />
              <button className="v2-ghost" onClick={() => act(commanderArticle(p, a))}>Commander {lotArticle(p, a).toLocaleString('fr-BE')}</button>
            </li>
          ))}
        </ul>
      </Bloc>
    </>
  );
}
