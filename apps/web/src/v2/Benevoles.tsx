/** Bénévoles : postes du jour de match, profils, formations, défraiement, mise à l'honneur, appels. */
import { Visage } from './Visage.tsx';
import { useState, type ReactNode } from 'react';
import {
  anciennete, enPro, modeJourMatch, reglerJobistes, tarifJobiste, appelBenevoles, assurerVie, changerRole, defrayer, detail, former, honorer, postesDuMatch, PROFILS, nomProfil, remercierBenevoles, ROLES,
  type Partie, type Resultat, type Role,
} from '@president-fc/engine';
import { Card, Pli } from './ui.tsx';
import { euros, Jauge } from './ClubVie.tsx';

/** Dans un club professionnel, les bénévoles sont un appoint : leur liste est repliée. */
function Liste({ pro, n, children }: { pro: boolean; n: number; children: ReactNode }) {
  return pro ? <Pli title="Les bénévoles d’appoint" resume={`${n} fidèles qui aident encore`}>{children}</Pli> : <Card title={`Bénévoles · ${n}`}>{children}</Card>;
}

export function BenevolesVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const v = assurerVie(p);
  const act = (r: Resultat) => onChange(r.texte);
  const [roleAppel, setRoleAppel] = useState<Role>('buvette');
  const [ouvert, setOuvert] = useState<string | null>(null);
  return (
    <>
      <Card title="Postes du prochain match à domicile">
        <p className="v2-muted">{({
          'bénévoles': `Ce sont les bénévoles qui font tourner le club. En renfort, vous pouvez engager des jobistes (${tarifJobiste(p)} € par match chacun).`,
          'mixte': `À ce niveau, les bénévoles ne suffisent plus toujours : engagez des jobistes là où il manque du monde (${tarifJobiste(p)} € par match chacun).`,
          'salariés': `Des employés du club et des jobistes engagés pour le match (${tarifJobiste(p)} € chacun) comblent ce que les bénévoles ne couvrent pas.`,
          'prestataires': 'Le bar est tenu par un traiteur, qui reverse 25 % de son chiffre au club. Accueil et sécurité sont assurés par des stewards payés.',
        } as const)[modeJourMatch(p)]}</p>
        <ul className="v2-ca">
          {postesDuMatch(p).map((x) => (
            <li key={x.role}>
              <strong className={x.presents < x.besoin ? 'v2-neg' : ''}>{x.nom} : {x.presents} / {x.besoin}</strong>
              <small className="v2-muted">{x.benevoles} bénévole{x.benevoles > 1 ? 's' : ''}{x.renforts ? ` + ${x.renforts} ${x.renfortsAuto ? 'employés ou jobistes' : 'jobiste' + (x.renforts > 1 ? 's' : '')}` : ''}</small>
              {x.presents < x.besoin && <small className="v2-muted">{x.role === 'secrétariat' ? 'Des spectateurs entreront sans payer.' : x.role === 'délégué' ? 'Sans délégué, le club paie une amende.' : x.role === 'buvette' ? 'Le bar tournera au ralenti.' : 'Le terrain ne sera pas prêt.'}</small>}
              {!x.renfortsAuto && (x.role === 'buvette' || x.role === 'secrétariat') && (
                <label className="v2-jobistes">Jobistes par match{' '}
                  <select value={v.jobistes?.[x.role] ?? 0} onChange={(e) => onChange(reglerJobistes(p, x.role, Number(e.target.value)).texte)}>
                    {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Liste pro={enPro(p)} n={v.benevoles.length}>
        <p className="v2-muted">Les gros horaires usent, la trêve d’été recharge. Sous un certain seuil, certains arrêtent. Touchez un nom pour le détail.</p>
        <ul className="v2-ca">
          {v.benevoles.map((b) => {
            const d = detail(p, b);
            return (
              <li key={b.id}>
                <button className="v2-link v2-benom" aria-expanded={ouvert === b.id} onClick={() => setOuvert(ouvert === b.id ? null : b.id)}>
                  <Visage p={p} id={b.id} nom={b.nom} moral={b.motivation} taille={32} />{b.nom}{b.defraye ? ' · défrayé' : ''}
                </button>
                <small className="v2-muted">{nomProfil(d.profil, b.nom)} · {d.heures} h par semaine · savoir-faire {d.savoir}/5 · {Math.floor(anciennete(p, b)) >= 1 ? `${Math.floor(anciennete(p, b))} saison${Math.floor(anciennete(p, b)) > 1 ? 's' : ''} au club` : 'nouveau'}{b.origine ? ` · ${b.origine}` : ''}</small>
                <select aria-label={`Rôle de ${b.nom}`} value={b.role} onChange={(e) => { changerRole(p, b.id, e.target.value as Role); onChange(); }}>
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <Jauge value={b.motivation} label="Motivation" />
                {ouvert === b.id && (
                  <>
                    <small className="v2-muted">{PROFILS[d.profil].texte}</small>
                    <div className="v2-actions">
                      <button className="v2-ghost" onClick={() => act(former(p, b.id))}>Former ({euros(60)})</button>
                      <button className="v2-ghost" onClick={() => act(defrayer(p, b.id, !b.defraye))}>{b.defraye ? 'Ne plus défrayer' : 'Défrayer'}</button>
                      <button className="v2-ghost" onClick={() => act(honorer(p, b.id))}>Mettre à l’honneur</button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <div className="v2-actions">
          <select className="v2-ghost" value={roleAppel} onChange={(e) => setRoleAppel(e.target.value as Role)} aria-label="Rôle recherché">
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button className="v2-ghost" onClick={() => act(appelBenevoles(p, roleAppel))}>Lancer un appel</button>
          <button className="v2-ghost" onClick={() => act(remercierBenevoles(p))}>Souper des bénévoles ({euros(v.benevoles.length * 25)})</button>
        </div>
      </Liste>
    </>
  );
}
