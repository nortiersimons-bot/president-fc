/** Buvette complète : carte et prix, stock, brasseur, bière du club, cuisine, soirée du vendredi. */
import { allerA } from './nav.ts';
import { CourbeMatchs } from './Courbe.tsx';
import { useState } from 'react';
import {
  acheterFriteuse, assurerBuvette, assurerVie, BRASSEURS, commander, coutAchat, creerCuvee, grandNettoyage, PRODUITS, prixRef,
  previsionBuvette, reglerPrix, reglerPrixProduit, reglerVendredi, responsableDe, signerBrasseur,
  type IdBrasseur, type Partie, type Produit, type Resultat,
} from '@president-fc/engine';
import { Card, dateCourte, Pli } from './ui.tsx';
import { BuvetteRelief } from './relief/Salles.tsx';
import { reliefPossible } from './relief/Relief.tsx';
import { euros, Jauge, Pas } from './ClubVie.tsx';

const prixFr = (x: number) => x.toFixed(2).replace('.', ',');

export function BuvetteVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const b = assurerBuvette(p);
  const v = assurerVie(p);
  const prev = previsionBuvette(p);
  const act = (r: Resultat) => onChange(r.texte);
  const [nom, setNom] = useState('');
  const produits = (Object.keys(PRODUITS) as Produit[]).filter((x) => (x !== 'snack' || b.friteuse) && (x !== 'cuvee' || b.cuvee));
  const d = b.derniere, relief = reliefPossible(), Bloc = relief ? Pli : Card;
  return (
    <>
      {relief && <BuvetteRelief p={p} onChange={onChange} />}
      <Bloc title="Au comptoir">
        {d ? (
          <p>
            {d.quoi[0]!.toUpperCase() + d.quoi.slice(1)} ({dateCourte(d.date)}) : {d.visiteurs} personnes, <strong>{euros(d.recette)}</strong> de ventes.
            {d.ruptures.length > 0 && <span className="v2-neg"> Rupture : {d.ruptures.map((x) => PRODUITS[x].nom.toLowerCase()).join(', ')}.</span>}
          </p>
        ) : <p className="v2-muted">La buvette n’a pas encore ouvert cette saison.</p>}
        <p className="v2-muted">{responsableDe(p, 'buvette') ? 'Chaque lundi, le responsable commande selon le monde attendu dans la semaine.' : 'Sans responsable, les commandes sont à votre charge.'} {prev.visiteurs > 0 ? `Cette semaine : ${prev.motif}.` : ''}</p>
        <CourbeMatchs p={p} quoi="buvette" />
      </Bloc>
      <Bloc title="Carte et stock">
        <ul className="v2-carte">
          {produits.map((x) => {
            const prix = x === 'pils' ? v.prixBiere : b.prix[x];
            const lot = PRODUITS[x].lot;
            return (
              <li key={x}>
                <div className="hd">
                  <strong>{x === 'cuvee' && b.cuvee ? b.cuvee.nom : PRODUITS[x].nom}</strong>
                  <small className="v2-muted">achat {prixFr(coutAchat(p, x))} € · habituel {prixFr(prixRef(p, x))} €</small>
                </div>
                <Pas label="Prix" aide="" valeur={prix} unite="€" pas={0.1}
                  onSet={(n) => { if (x === 'pils') reglerPrix(p, 'prixBiere', n); else reglerPrixProduit(p, x, n); onChange(); }} />
                <p className="v2-small">En stock : <strong>{Math.floor(b.stock[x])}</strong> {PRODUITS[x].unite} · prévu cette semaine : <strong>{Math.ceil(prev.besoin[x] ?? 0)}</strong></p>
                <button className="v2-ghost" onClick={() => act(commander(p, x, lot * 2))}>Commander {lot * 2} {PRODUITS[x].unite}</button>
              </li>
            );
          })}
        </ul>
      </Bloc>
      <Bloc title="Brasseur">
        {b.brasseur ? (
          <p>Contrat avec la <strong>{BRASSEURS[b.brasseur.id].nom.toLowerCase()}</strong> jusqu’en {b.brasseur.jusqua}. {BRASSEURS[b.brasseur.id].texte}</p>
        ) : (
          <>
            <p>Pas de contrat : la pils s’achète au prix fort. Trois brasseurs sont intéressés.</p>
            <div className="v2-choix">
              {(Object.keys(BRASSEURS) as IdBrasseur[]).map((id) => (
                <button key={id} className="v2-ghost" onClick={() => act(signerBrasseur(p, id))}>
                  <strong>{BRASSEURS[id].nom}</strong><small>{BRASSEURS[id].texte}</small>
                </button>
              ))}
            </div>
          </>
        )}
      </Bloc>
      <Bloc title="Bière du club">
        {b.cuvee ? <p><strong>{b.cuvee.nom}</strong> est au comptoir depuis le {dateCourte(b.cuvee.depuis)}</p> : (
          <>
            <p className="v2-muted">Une petite brasserie crée la recette et l’étiquette aux couleurs du club. Elle se vend plus cher qu’une spéciale.</p>
            <input className="v2-input" value={nom} placeholder={`Cuvée ${p.pyramid.clubs[p.clubId]!.short}`} maxLength={40} onChange={(e) => setNom(e.target.value)} aria-label="Nom de la bière" />
            <button className="v2-ghost" onClick={() => act(creerCuvee(p, nom))}>Lancer la bière du club ({euros(b.brasseur?.id === 'artisan' ? 1250 : 2500)})</button>
          </>
        )}
      </Bloc>
      <Bloc title="Cuisine et hygiène">
        <Jauge value={b.hygiene} label="Hygiène" large />
        {b.controle && <p className="v2-muted">{dateCourte(b.controle.date)} · {b.controle.texte}</p>}
        <div className="v2-actions">
          {!b.friteuse && <button className="v2-ghost" onClick={() => act(acheterFriteuse(p))}>Installer une friteuse</button>}
          <button className="v2-ghost" onClick={() => act(grandNettoyage(p))}>Grand nettoyage</button>
          <button className="v2-ghost" onClick={() => allerA({ quoi: 'gobelets' })}>{p.gobelets ? 'Les gobelets' : 'Des gobelets que l’on rend'}</button>
        </div>
      </Bloc>
      <Bloc title="Soirée du vendredi">
        <p className="v2-muted">Ouvrir le vendredi soir (kicker, quiz, matchs à la télé) : il faut deux bénévoles de la buvette motivés.</p>
        <div className="v2-seg" role="radiogroup" aria-label="Soirée du vendredi">
          <button role="radio" aria-checked={b.vendredi} className={b.vendredi ? 'on' : ''} onClick={() => { reglerVendredi(p, true); onChange(); }}>Ouvert</button>
          <button role="radio" aria-checked={!b.vendredi} className={!b.vendredi ? 'on' : ''} onClick={() => { reglerVendredi(p, false); onChange(); }}>Fermé</button>
        </div>
      </Bloc>
    </>
  );
}
