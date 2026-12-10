/** Menu Club : caisse, buvette et entrées, joueurs, bénévoles, sponsors, commune, comité, événements. */
import { useState } from 'react';
import {
  appelBenevoles, assurerVie, changerRole, demanderSubside, demarcherSponsor, ECHELLE, EVENEMENTS, inviterEchevin, niveau,
  organiserEvenement, reglerPrix, remercierBenevoles, repondreSponsor, ROLES, RECETTES, totalBilan,
  type Categorie, type Evenement, type Partie, type Resultat, type Role,
} from '@president-fc/engine';
import { Card } from './ui.tsx';
import { StadeVue } from './Stade.tsx';
import { StaffVue } from './Staff.tsx';
import { ComiteVue } from './Comite.tsx';
import { BuvetteVue } from './Buvette.tsx';
import { SupportersVue } from './Supporters.tsx';

export const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;

type Onglet = 'caisse' | 'comite' | 'buvette' | 'supporters' | 'stade' | 'staff' | 'benevoles' | 'partenaires';

export function ClubVie({ p, onChange }: { p: Partie; onChange: (texte?: string) => void }) {
  const [onglet, setOnglet] = useState<Onglet>('caisse');
  const [roleAppel, setRoleAppel] = useState<Role>('buvette');
  const v = assurerVie(p);
  const act = (r: Resultat) => onChange(r.texte);
  return (
    <div className="v2-stack">
      <div className="v2-seg" role="tablist">
        {([['caisse', 'Caisse'], ['comite', 'Comité'], ['buvette', 'Buvette'], ['supporters', 'Supporters'], ['stade', 'Stade'], ['staff', 'Staff'], ['benevoles', 'Bénévoles'], ['partenaires', 'Partenaires']] as const).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={onglet === id} className={onglet === id ? 'on' : ''} onClick={() => setOnglet(id)}>{l}</button>
        ))}
      </div>
      {onglet === 'caisse' && <Caisse p={p} />}
      {onglet === 'comite' && <ComiteVue p={p} onChange={onChange} />}
      {onglet === 'buvette' && <Buvette p={p} onChange={onChange} />}
      {onglet === 'supporters' && <SupportersVue p={p} onChange={onChange} />}
      {onglet === 'stade' && <StadeVue p={p} onChange={onChange} />}
      {onglet === 'staff' && <StaffVue p={p} onChange={onChange} />}
      {onglet === 'benevoles' && (
        <Card title={`Bénévoles · ${v.benevoles.length}`}>
          <p className="v2-muted">Sans eux, pas de buvette ni de terrain tracé. Leur motivation baisse avec le travail ; un souper la remonte.</p>
          <ul className="v2-ben">
            {v.benevoles.map((b) => (
              <li key={b.id}>
                <span className="nm">{b.nom}</span>
                <select aria-label={`Rôle de ${b.nom}`} value={b.role} onChange={(e) => { changerRole(p, b.id, e.target.value as Role); onChange(); }}>
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <Jauge value={b.motivation} label="Motivation" />
              </li>
            ))}
          </ul>
          <div className="v2-actions">
            <select className="v2-ghost" value={roleAppel} onChange={(e) => setRoleAppel(e.target.value as Role)} aria-label="Rôle recherché">
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <button className="v2-ghost" onClick={() => act(appelBenevoles(p, roleAppel))}>Lancer un appel</button>
            <button className="v2-ghost" onClick={() => act(remercierBenevoles(p))}>Souper des bénévoles ({euros(v.benevoles.length * 25)})</button>
          </div>
        </Card>
      )}
      {onglet === 'partenaires' && (
        <>
          <Card title={`Sponsors · ${euros(v.sponsors.reduce((a, s) => a + s.montant, 0))} par saison`}>
            {v.offre && (
              <div className="v2-offre">
                <p><strong>{v.offre.nom}</strong> propose {euros(v.offre.montant)} pour la saison.</p>
                <div className="v2-actions">
                  <button className="v2-ghost" onClick={() => act(repondreSponsor(p, false))}>Refuser</button>
                  <button className="v2-primary" onClick={() => act(repondreSponsor(p, true))}>Accepter</button>
                </div>
              </div>
            )}
            <ul className="v2-list">
              {v.sponsors.map((s) => <li key={s.id}><span>{s.nom}</span><strong>{euros(s.montant)}</strong></li>)}
            </ul>
            <button className="v2-ghost" onClick={() => act(demarcherSponsor(p))}>Faire le tour des commerçants</button>
          </Card>
          <Card title="Commune">
            <Jauge value={v.commune.relation} label="Relation avec l’échevin des sports" large />
            <div className="v2-actions">
              <button className="v2-ghost" onClick={() => act(inviterEchevin(p))}>Inviter l’échevin au match</button>
              <button className="v2-ghost" disabled={v.commune.subsideDemande === p.pyramid.year} onClick={() => act(demanderSubside(p))}>
                {v.commune.subsideDemande === p.pyramid.year ? 'Subside déjà demandé' : 'Demander un subside'}
              </button>
            </div>
          </Card>
          <Card title="Événements">
            <div className="v2-events-grid">
              {(Object.keys(EVENEMENTS) as Evenement[]).map((k) => {
                const ev = EVENEMENTS[k];
                return (
                  <button key={k} className="v2-choice-btn" onClick={() => act(organiserEvenement(p, k))}>
                    <strong>{ev.nom}</strong>
                    <small>{ev.texte}</small>
                    <small>Frais {euros(ev.cout)} · {ev.benevoles} bénévoles</small>
                  </button>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

export function Jauge({ value, label, large }: { value: number; label: string; large?: boolean }) {
  const v = Math.round(value);
  const ton = v >= 60 ? 'ok' : v >= 30 ? 'warn' : 'bad';
  return (
    <span className={`v2-jauge ${large ? 'large' : ''}`} role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      {large && <small>{label}</small>}
      <span className="bar"><i className={ton} style={{ width: `${v}%` }} /></span>
      {large && <small>{v} / 100</small>}
    </span>
  );
}

const LIBELLES: Record<Categorie, string> = {
  buvette: 'Ventes de la buvette', 'entrées': 'Entrées', cotisations: 'Cotisations', sponsors: 'Sponsors', subsides: 'Subsides', 'événements': 'Événements',
  'défraiements': 'Primes des joueurs', arbitrage: 'Arbitrage', 'frais fixes': 'Loyer, énergie, assurances', 'bénévoles': 'Bénévoles', jeunes: 'École des jeunes (frais et stages)', staff: 'Staff (défraiements)', locations: 'Location du terrain', travaux: 'Travaux et entretien', transferts: 'Transferts', comité: 'Apports du comité', matériel: 'Matériel', abonnements: 'Cartes de saison', boutique: 'Boutique', supporters: 'Supporters (car, animations)', 'achats buvette': 'Achats de la buvette (boissons, nourriture)',
};

function Caisse({ p }: { p: Partie }) {
  const v = assurerVie(p);
  const lignes = (Object.entries(v.bilan) as [Categorie, number][]).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...lignes.map(([, x]) => Math.abs(x)));
  const total = totalBilan(v);
  return (
    <>
      <section className={`v2-caisse ${!p.bacASable && v.caisse < 0 ? 'neg' : ''}`}>
        <small>Caisse du club</small>
        <strong>{p.bacASable ? 'Illimitée' : euros(v.caisse)}</strong>
        <small>Saison en cours : {total >= 0 ? '+' : ''}{euros(total)}</small>
      </section>
      <Card title="Bilan de la saison">
        {lignes.length === 0 ? <p className="v2-muted">Rien encore cette saison.</p> : (
          <ul className="v2-bilan">
            {lignes.map(([k, x]) => (
              <li key={k}>
                <span>{LIBELLES[k]}</span>
                <span className="bar"><i className={RECETTES.includes(k) ? 'ok' : 'bad'} style={{ width: `${(Math.abs(x) / max) * 100}%` }} /></span>
                <strong className={x < 0 ? 'neg' : ''}>{x >= 0 ? '+' : ''}{euros(x)}</strong>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {v.bilans.length > 0 && (
        <Card title="Saisons passées">
          <ul className="v2-list">
            {v.bilans.map((b) => <li key={b.annee}><span>{b.annee}-{String(b.annee + 1).slice(2)}</span><strong className={b.total < 0 ? 'neg' : ''}>{b.total >= 0 ? '+' : ''}{euros(b.total)}</strong></li>)}
          </ul>
        </Card>
      )}
    </>
  );
}

export function Pas({ label, aide, valeur, unite, pas, onSet }: { label: string; aide: string; valeur: number; unite: string; pas: number; onSet: (x: number) => void }) {
  return (
    <div className="v2-stepper">
      <span><strong>{label}</strong><small>{aide}</small></span>
      <div>
        <button aria-label={`Baisser ${label}`} onClick={() => onSet(valeur - pas)}>−</button>
        <output>{valeur.toLocaleString('fr-BE')} {unite}</output>
        <button aria-label={`Augmenter ${label}`} onClick={() => onSet(valeur + pas)}>+</button>
      </div>
    </div>
  );
}

function Buvette({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  const set = (champ: 'prixBiere' | 'prixEntree' | 'cotisation' | 'defraiement') => (x: number) => { reglerPrix(p, champ, x); onChange(); };
  return (
    <>
      <BuvetteVue p={p} onChange={onChange} />
      <Card title="Entrées">
        <Pas label="Prix d’entrée" aide={`Habituel : ${e.entree} €. Plus cher, moins de monde.`} valeur={v.prixEntree} unite="€" pas={1} onSet={set('prixEntree')} />
        {v.derniereAffluence > 0 && <p className="v2-muted">Dernier match à domicile : {v.derniereAffluence} spectateurs.</p>}
      </Card>
      <Card title="Joueurs">
        <Pas label="Prime par point" aide={niveau(p) >= 3 ? `Par joueur aligné, à chaque point gagné. Règle du football amateur : ${euros(e.defraiementMax)} par point et ${euros(4500)} par saison au plus. Mieux payés, ils manquent moins pour le travail.` : 'Par joueur aligné, à chaque point gagné.'} valeur={v.defraiement} unite="€" pas={niveau(p) >= 3 ? 5 : 100} onSet={set('defraiement')} />
        {niveau(p) >= 6 && <Pas label="Cotisation annuelle" aide="Payée par chaque joueur en début de saison." valeur={v.cotisation} unite="€" pas={10} onSet={set('cotisation')} />}
      </Card>
    </>
  );
}
