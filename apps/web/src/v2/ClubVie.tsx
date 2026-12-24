/** Menu Club : caisse, buvette et entrées, joueurs, bénévoles, sponsors, commune, comité, événements. */
import { PlateauCarte } from './relief/Plateau.tsx';
import { TresorCarte } from './relief/Tresor.tsx';
import { AgapesCarte } from './relief/Agapes.tsx';
import { NegoCarte } from './Nego.tsx';
import { useEffect, useState } from 'react';
import {
  assurerActionnaire, aidesFrance, salairesEffectif, assurerVie, negociation, ouvrirNegoSubside, modeJourMatch, REDEVANCE_TRAITEUR, ECHELLE, EVENEMENTS, enPro, ficheEvenement, selonClub, inviterEchevin, niveau,
  organiserEvenement, reglerPrix, saisonsAuClub, resultatSaison, DUREES_PRET, emprunterPourInvestir, interetsPret, mensualitePret, montantsPret, refusPret, impotEstime, aisance, appelAuxMembres, emprunterArgent, etalerDettes, interditDeRecruter, montantEmprunt, preteur, prochaineSanction,
  type Categorie, type Evenement, type Partie, type Resultat,
} from '@president-fc/engine';
import { Card, dateLongue, Pli } from './ui.tsx';
import { MaterielVue } from './Materiel.tsx';
import { ProVue } from './Pro.tsx';
import { ResponsablesVue } from './Responsables.tsx';
import { CourbeCaisse, CourbeMatchs } from './Courbe.tsx';
import { VillageVue } from './Village.tsx';
import { prendreOnglet, suivreOnglet } from './nav.ts';
import { StadeVue } from './Stade.tsx';
import { StaffVue } from './Staff.tsx';
import { AcquisVue } from './Acquis.tsx';
import { ComiteVue } from './Comite.tsx';
import { BuvetteVue } from './Buvette.tsx';
import { SupportersVue } from './Supporters.tsx';
import { SponsorsVue } from './Sponsors.tsx';
import { BenevolesVue } from './Benevoles.tsx';
import { ProgressionVue } from './Progression.tsx';

import { FederationVue } from './Federation.tsx';
import { SectionsVue } from './Sections.tsx';
import { CommuneVue } from './Commune.tsx';
import { InstallesCarte } from './relief/Installes.tsx';
import { AvantMatchCarte } from './relief/AvantMatch.tsx';
import { MainsCarte } from './relief/Mains.tsx';
import { HorizonCarte } from './relief/Horizon.tsx';
import { SiegeCarte } from './relief/Siege.tsx';
import { VoisinageCarte } from './relief/Voisinage.tsx';
import { CapCarte } from './relief/Cap.tsx';
import { LundiCarte } from './relief/Lundi.tsx';
import { SouvenirsCarte } from './relief/Souvenirs.tsx';
import { MemoireClub } from './Memoire.tsx';
import { CarteVue } from './Carte.tsx';
/** Pour une petite case : « 622,5 M€ » dès cent millions. */
export const eurosCourts = (n: number) => (Math.abs(n) >= 100_000_000 ? `${(n / 1_000_000).toLocaleString('fr-BE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M€` : euros(n));
export const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;

type Onglet = 'caisse' | 'comite' | 'acquis' | 'buvette' | 'supporters' | 'stade' | 'staff' | 'benevoles' | 'materiel' | 'partenaires' | 'pro' | 'responsables' | 'progression' | 'sportif' | 'village' | 'federation' | 'sections' | 'commune' | 'carte' | 'histoire';

/** Cinq familles ; un module qui n'existe pas encore au niveau du club n'est pas affiché (voir Progression). */
const FAMILLES: { id: string; nom: string; onglets: [Onglet, string][] }[] = [
  { id: 'finances', nom: 'Finances', onglets: [['caisse', 'Caisse'], ['buvette', 'Buvette'], ['partenaires', 'Sponsors'], ['pro', 'Pro']] },
  { id: 'direction', nom: 'Direction', onglets: [['comite', 'Comité'], ['acquis', 'Nos projets'], ['responsables', 'Responsables'], ['federation', 'Fédération'], ['sections', 'Sections'], ['progression', 'Progression']] },
  { id: 'equipe', nom: 'Personnel', onglets: [['staff', 'Entraîneurs'], ['sportif', 'Staff sportif'], ['benevoles', 'Bénévoles']] },
  { id: 'stade', nom: 'Stade', onglets: [['stade', 'Installations'], ['materiel', 'Matériel'], ['commune', 'Commune']] },
  { id: 'public', nom: 'Public', onglets: [['supporters', 'Supporters'], ['village', 'Le village'], ['carte', 'La région'], ['histoire', 'Histoire']] },
];
/** Dans un club professionnel, certains onglets changent de nom. */
const NOMS_PRO: Partial<Record<Onglet, string>> = { buvette: 'Billets et bars', benevoles: 'Jour de match', village: 'La ville', comite: 'Conseil', commune: 'Ville' };
const TOUS: Onglet[] = FAMILLES.flatMap((f) => f.onglets.map(([o]) => o));

export function ClubVie({ p, onChange }: { p: Partie; onChange: (texte?: string) => void }) {
  const [onglet, setOnglet] = useState<Onglet>(() => prendreOnglet<Onglet>('caisse', TOUS)); useEffect(() => suivreOnglet(onglet), [onglet]);
  const v = assurerVie(p);
  const act = (r: Resultat) => onChange(r.texte);
  const visible = (o: Onglet) => (o !== 'materiel' || !enPro(p)) && (o !== 'pro' || niveau(p) <= 3 || !!assurerActionnaire(p)) && (o !== 'sportif' || niveau(p) <= 7);
  const evenements = (Object.keys(EVENEMENTS) as Evenement[]).filter((k) => ficheEvenement(p, k));
  const horsSaison = (k: Evenement) => !!ficheEvenement(p, k)!.mois && !ficheEvenement(p, k)!.mois!.includes(Number(p.date.slice(5, 7)));
  const carteEvenement = (k: Evenement) => {
    const ev = ficheEvenement(p, k)!;
    return (
      <button key={k} className="v2-choice-btn" disabled={horsSaison(k)} onClick={() => act(organiserEvenement(p, k))}>
        <strong>{ev.nom}</strong>
        <small>{ev.texte}</small>
        <small>Frais {euros(ev.cout)}{ev.benevoles ? ` · ${ev.benevoles} bénévoles` : ''}{ev.quand ? ` · ${horsSaison(k) ? 'seulement' : 'possible'} ${ev.quand}` : ''}</small>
      </button>
    );
  };
  const famille = FAMILLES.find((f) => f.onglets.some(([o]) => o === onglet))!;
  const sous = famille.onglets.filter(([o]) => visible(o)).map(([o, n]) => [o, (enPro(p) && NOMS_PRO[o]) || n] as const);
  return (
    <div className="v2-stack">
      <div className="v2-familles" role="radiogroup" aria-label="Familles">
        {FAMILLES.map((f) => (
          <button key={f.id} role="radio" aria-checked={f === famille} className={f === famille ? 'on' : ''} onClick={() => setOnglet(f.onglets[0]![0])}>{f.nom}</button>
        ))}
      </div>
      {sous.length > 1 && (
        <div className="v2-seg" role="tablist" aria-label={famille.nom}>
          {sous.map(([id, l]) => (
            <button key={id} role="tab" aria-selected={onglet === id} className={onglet === id ? 'on' : ''} onClick={() => setOnglet(id)}>{id === 'pro' && niveau(p) > 3 ? 'Capital' : l}</button>
          ))}
        </div>
      )}
      {onglet === 'progression' && <ProgressionVue p={p} />}
      {onglet === 'federation' && <FederationVue p={p} onChange={onChange} />}
      {onglet === 'sections' && <SectionsVue p={p} onChange={onChange} />}
      {onglet === 'commune' && <CommuneVue p={p} onChange={onChange} />}
      {onglet === 'carte' && <CarteVue p={p} onChange={onChange} />}
      {onglet === 'histoire' && <><LundiCarte p={p} /><SouvenirsCarte p={p} /><ParcoursClub p={p} /><MemoireClub p={p} /></>}
      {onglet === 'caisse' && <><Caisse p={p} onChange={onChange} /><TresorCarte p={p} /></>}
      {onglet === 'comite' && <><CapCarte p={p} /><SiegeCarte p={p} /><ComiteVue p={p} onChange={onChange} /></>}
      {onglet === 'acquis' && <AcquisVue p={p} onChange={onChange} />}
      {onglet === 'buvette' && <Buvette p={p} onChange={onChange} />}
      {onglet === 'supporters' && <SupportersVue p={p} onChange={onChange} />}
      {onglet === 'stade' && <><AvantMatchCarte p={p} /><MainsCarte p={p} /><InstallesCarte p={p} /><PlateauCarte p={p} /><StadeVue p={p} onChange={onChange} /></>}
      {onglet === 'staff' && <StaffVue p={p} onChange={onChange} />}
      {onglet === 'benevoles' && <BenevolesVue p={p} onChange={onChange} />}
      {onglet === 'materiel' && <MaterielVue p={p} onChange={onChange} />}
      {onglet === 'pro' && <ProVue p={p} onChange={onChange} />}
      {onglet === 'responsables' && <ResponsablesVue p={p} onChange={onChange} />}
      {onglet === 'village' && <><HorizonCarte p={p} /><VoisinageCarte p={p} /><VillageVue p={p} onChange={onChange} /></>}
      {onglet === 'sportif' && <ResponsablesVue p={p} onChange={onChange} famille="sportif" />}
      {onglet === 'partenaires' && (
        <>
          <SponsorsVue p={p} onChange={onChange} />
          <Card title="Commune">
            <Jauge value={v.commune.relation} label="Relation avec l’échevin des sports" large />
            <div className="v2-actions">
              <button className="v2-ghost" onClick={() => act(inviterEchevin(p))}>Inviter l’échevin au match</button>
              {!negociation(p, `commune:${p.pyramid.year}`) && (
                <button className="v2-ghost" disabled={v.commune.subsideDemande === p.pyramid.year} onClick={() => act(ouvrirNegoSubside(p))}>
                  {v.commune.subsideDemande === p.pyramid.year ? 'Subside déjà discuté cette saison' : 'Demander un subside'}
                </button>
              )}
            </div>
            <NegoCarte p={p} cle={`commune:${p.pyramid.year}`} onChange={onChange} aide="Demandez plus que ce qu’il propose : la commune a souvent un peu de marge, surtout si la relation est bonne." />
          </Card>
          <AgapesCarte p={p} />
          <Card title="Événements">
            <div className="v2-events-grid">
              {evenements.filter((k) => !horsSaison(k)).map(carteEvenement)}
            </div>
            <details>
              <summary>Plus tard dans l’année</summary>
              <div className="v2-events-grid">{evenements.filter(horsSaison).map(carteEvenement)}</div>
            </details>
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

export const LIBELLES: Record<Categorie, string> = {
  buvette: 'Ventes de la buvette', 'entrées': 'Entrées', cotisations: 'Cotisations', sponsors: 'Sponsors', subsides: 'Subsides', 'événements': 'Événements',
  'défraiements': 'Primes des joueurs', arbitrage: 'Arbitrage', 'frais fixes': 'Loyer, énergie, assurances', 'bénévoles': 'Bénévoles', jeunes: 'École des jeunes (frais et stages)', staff: 'Staff (défraiements)', locations: 'Location du terrain', travaux: 'Travaux et entretien', transferts: 'Transferts', comité: 'Apports du comité', matériel: 'Matériel', salaires: 'Salaires des joueurs', 'droits TV': 'Droits TV', agents: 'Commissions d’agents', personnel: 'Responsables du club', abonnements: 'Cartes de saison', boutique: 'Boutique', supporters: 'Supporters (car, animations)', 'achats buvette': 'Achats de la buvette (boissons, nourriture)', europe: 'Primes UEFA (coupes d’Europe)', hospitalité: 'Sièges business et loges', emprunts: 'Prêts reçus et remboursés', 'train de vie': 'Dépenses d’un club riche', 'impôts': 'Impôt sur les bénéfices',
};

const LIBELLES_PRO: Partial<Record<Categorie, string>> = { buvette: 'Bars et traiteur', cotisations: 'Cotisations des jeunes', jeunes: 'Centre de formation', staff: 'Staff sportif', 'bénévoles': 'Équipes d’appoint', supporters: 'Supporters (cars, animations)' };

/** Quand la caisse est dans le rouge : ce qui menace, et ce que le président peut faire tout de suite. */
function Rouge({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const v = assurerVie(p);
  const d = p.dettes;
  if (p.bacASable) return null;
  const rouge = v.caisse < 0;
  const s = prochaineSanction(p);
  const act = (r: { texte: string }) => onChange(r.texte);
  if (!rouge) {
    return <Emprunt p={p} onChange={onChange} />;
  }
  const an = p.pyramid.year;
  return (
    <Card title="Sortir du rouge">
      {interditDeRecruter(p) && <p className="v2-warn">Le club ne peut plus recruter tant que ses dettes ne sont pas payées.</p>}
      {s && <p>Prochaine étape si rien ne change : {s.texte}{s.dans > 0 ? `, dans ${s.dans} jour${s.dans > 1 ? 's' : ''}` : ''}.</p>}
      {!s && <p>La dette reste limitée : pas de sanction en vue, mais des intérêts s’ajoutent chaque mois.</p>}
      <div className="v2-events-grid">
        <button className="v2-choice-btn" disabled={!!d?.emprunt || d?.saisonEmprunt === an} onClick={() => act(emprunterArgent(p))}>
          <strong>Emprunter {euros(montantEmprunt(p))}</strong>
          <small>{d?.emprunt ? `Prêt en cours : encore ${euros(d.emprunt.reste)} à rembourser` : d?.saisonEmprunt === an ? 'Déjà fait cette saison' : `Auprès de ${preteur(p) === 'le brasseur' ? 'votre brasseur' : 'la banque'}, à rembourser en un an avec 8 % d’intérêts`}</small>
        </button>
        <button className="v2-choice-btn" disabled={d?.saisonAppel === an} onClick={() => act(appelAuxMembres(p))}>
          <strong>Organiser une soirée de soutien</strong>
          <small>{d?.saisonAppel === an ? 'Déjà fait cette saison' : selonClub(p, 'Les membres donnent', 'Les supporters et les partenaires donnent') + ' plus quand les supporters sont contents'}</small>
        </button>
        <button className="v2-choice-btn" disabled={d?.saisonPlan === an} onClick={() => act(etalerDettes(p))}>
          <strong>Étaler les dettes</strong>
          <small>{d?.planJusqua && d.planJusqua > p.date ? `Répit accordé jusqu’au ${dateLongue(d.planJusqua)}` : d?.saisonPlan === an ? 'Déjà fait cette saison' : 'Quatre mois de répit et 15 % de frais fixes en moins, mais le vestiaire râle'}</small>
        </button>
      </div>
    </Card>
  );
}

/** Emprunter quand tout va bien : un projet, trois montants, un à cinq ans. */
function Emprunt({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const montants = montantsPret(p), [annees, setAnnees] = useState(3), [montant, setMontant] = useState(montants[1]!);
  const m = montants.includes(montant) ? montant : montants[1]!, e = p.dettes?.emprunt;
  if (e) return <p className="v2-muted">Prêt en cours : encore {euros(e.reste)} à rembourser, {euros(e.mensualite)} par mois.</p>;
  const refus = refusPret(p, m, annees);
  return (
    <Pli title="Emprunter pour investir" resume={`De ${euros(montants[0]!)} à ${euros(montants[2]!)}, sur un à cinq ans`}>
      <p className="v2-muted">Pour des travaux ou un projet qu’on ne peut pas payer d’un coup. Plus c’est long, plus les intérêts montent. Un seul prêt à la fois.</p>
      <div className="v2-seg" role="radiogroup" aria-label="Montant du prêt">
        {montants.map((x) => <button key={x} role="radio" aria-checked={m === x} className={m === x ? 'on' : ''} onClick={() => setMontant(x)}>{euros(x)}</button>)}
      </div>
      <div className="v2-seg" role="radiogroup" aria-label="Durée du prêt">
        {DUREES_PRET.map((a) => <button key={a} role="radio" aria-checked={annees === a} className={annees === a ? 'on' : ''} onClick={() => setAnnees(a)}>{a} an{a > 1 ? 's' : ''}</button>)}
      </div>
      <p><strong>{euros(mensualitePret(m, annees))} par mois</strong> pendant {annees} an{annees > 1 ? 's' : ''}, dont {euros(m * interetsPret(annees))} d’intérêts en tout.</p>
      {refus && <p className="v2-warn">{refus}</p>}
      <button className="v2-primary" disabled={!!refus} onClick={() => onChange(emprunterPourInvestir(p, m, annees).texte)}>Emprunter {euros(m)}</button>
    </Pli>
  );
}

function Caisse({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const v = assurerVie(p);
  const lignes = (Object.entries(v.bilan) as [Categorie, number][]).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...lignes.map(([, x]) => Math.abs(x)));
  const total = resultatSaison(v), prets = v.bilan.emprunts ?? 0;
  return (
    <>
      <section className={`v2-caisse ${!p.bacASable && v.caisse < 0 ? 'neg' : ''}`}>
        <small>Caisse du club</small>
        <strong>{p.bacASable ? 'Illimitée' : euros(v.caisse)}</strong>
        <small>Saison en cours : {total >= 0 ? '+' : ''}{euros(total)}{prets ? ' (hors prêts)' : ''}</small>
      </section>
      <Rouge p={p} onChange={onChange} />
      {aisance(p) > 0 && <p className="v2-muted">Le club est riche et cela se sait : les dépenses augmentent avec la caisse. Mieux vaut investir l’argent que le laisser dormir.</p>}
      {p.fisc?.du && <p className="v2-warn">Impôt sur les bénéfices de la saison passée : {euros(p.fisc.du.montant)} à payer le 15 octobre.</p>}
      {p.date.slice(5) < '07-01' && impotEstime(p) > 0 && <p className="v2-muted">Si la saison s’arrêtait aujourd’hui, le club paierait {euros(impotEstime(p))} d’impôt. Ce que vous investissez dans le club n’est pas taxé.</p>}
      <Card title="Bilan de la saison">
        {lignes.length === 0 ? <p className="v2-muted">Rien encore cette saison.</p> : (
          <ul className="v2-bilan">
            {lignes.map(([k, x]) => (
              <li key={k}>
                <span>{(enPro(p) && LIBELLES_PRO[k]) || LIBELLES[k]}</span>
                <span className="bar"><i className={x >= 0 ? 'ok' : 'bad'} style={{ width: `${(Math.abs(x) / max) * 100}%` }} /></span>
                <strong className={x < 0 ? 'neg' : ''}>{x >= 0 ? '+' : ''}{euros(x)}</strong>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Pli title="En courbes" resume="La caisse et l’affluence au fil des semaines"><CourbeCaisse p={p} /><CourbeMatchs p={p} quoi="affluence" /></Pli>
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

/** Les saisons du club sous votre présidence. */
function ParcoursClub({ p }: { p: Partie }) {
  return (
    <Card title="Parcours du club sous votre présidence">
      {saisonsAuClub(p).length === 0 ? <p className="v2-muted">Première saison en cours.</p> : (
        <ul className="v2-hist">
          {saisonsAuClub(p).map((h) => (
            <li key={h.annee} className={h.issue === 'montée' ? 'up' : h.issue === 'descente' ? 'down' : ''}>
              <span>{h.annee}-{String(h.annee + 1).slice(2)}</span>
              <span>{h.seriesName}</span>
              <span>{h.position}e · {h.points} pts</span>
              <strong>{h.issue === 'montée' ? 'Montée' : h.issue === 'descente' ? 'Descente' : 'Maintien'}</strong>
            </li>
          ))}
        </ul>
      )}
    </Card>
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
      {modeJourMatch(p) === 'prestataires' ? (
        <Card title="Catering et hospitalités">
          <p>Les bars du stade sont confiés à un traiteur. Il gère le personnel, les stocks et l’hygiène, et reverse {Math.round(REDEVANCE_TRAITEUR * 100)} % de son chiffre au club.</p>
          {p.buvette?.derniere && <p className="v2-muted">Dernier match : {euros(p.buvette.derniere.recette)} de redevance pour {p.buvette.derniere.visiteurs.toLocaleString('fr-BE')} spectateurs.</p>}
        </Card>
      ) : <BuvetteVue p={p} onChange={onChange} />}
      <Card title="Entrées">
        <Pas label="Prix d’entrée" aide={`Habituel : ${e.entree} €. Plus cher, moins de monde.`} valeur={v.prixEntree} unite="€" pas={1} onSet={set('prixEntree')} />
        {v.derniereAffluence > 0 && <p className="v2-muted">Dernier match à domicile : {v.derniereAffluence.toLocaleString('fr-BE')} spectateurs.</p>}
      </Card>
      <Card title="Joueurs">
        <Pas label="Prime par point" aide={niveau(p) >= 3 ? `Par joueur aligné, à chaque point gagné. Règle du football amateur : ${euros(e.defraiementMax)} par point et ${euros(4500)} par saison au plus.${niveau(p) === 3 && salairesEffectif(p) > 0 ? '' : ' Mieux payés, ils manquent moins pour le travail.'}` : 'Par joueur aligné, à chaque point gagné.'} valeur={v.defraiement} unite="€" pas={niveau(p) >= 3 ? 5 : 100} onSet={set('defraiement')} />
        {salairesEffectif(p) > 0 && <p className="v2-muted">Salaires de l’effectif : {euros(salairesEffectif(p))} ce mois-ci pour {p.squads[p.clubId]!.length} joueurs. Moins de joueurs ou moins de sponsors, et la note baisse. Aides de la fédération et des collectivités : {euros(aidesFrance(p) / 12)} par mois.</p>}
        {niveau(p) >= 6 && <Pas label="Cotisation annuelle" aide="Payée par chaque joueur en début de saison." valeur={v.cotisation} unite="€" pas={10} onSet={set('cotisation')} />}
      </Card>
    </>
  );
}
