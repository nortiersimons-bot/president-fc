/** Aménager le club : plaine de jeux, terrasse, fresque, couleurs des tribunes, et le stand quand le village est en fête. */
import { useState, type ReactNode } from 'react';
import {
  addDays, ajouterTerrasse, assurerPlaces, feteDuJour, FRESQUES, installerJeux, peindreFresque, peindreTribunes, prixBarbecue, prixFresque, prixJeux, prixParasols, prixTable, prixTribunes, prochaineFete, SIEGES, STANDS, standTenu,
  demenager, NOMS_SITE, PLACES_SITE, planDuSite, prixDeplacer, type ElementSite, TABLES_MAX, tenirStand, TOITS, TRIBUNES_DEPART, type CouleurToit, type MotifSieges, type Partie, type Resultat, type StandFete, type ThemeFresque, type Tribunes,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { dateCourte } from '../ui.tsx';
import type { Endroit, MondeClub } from './club.ts';
import { empreinte, etatClub, type EtatClub } from './etat.ts';
import { Icone, Scene, type Repere } from './Relief.tsx';

type Lieu = 'plan' | 'jeux' | 'terrasse' | 'fresque' | 'tribunes' | 'fete';
const NOMS: Record<Lieu, [string, string]> = { plan: ['Le plan du site', 'chantier'], jeux: ['Plaine de jeux', 'coeur'], terrasse: ['Terrasse', 'biere'], fresque: ['Fresque', 'carte'], tribunes: ['Tribunes', 'public'], fete: ['La fête', 'chant'] };
const OU: Record<Lieu, Endroit> = { plan: 'parking', jeux: 'jeux', terrasse: 'terrasse', fresque: 'fresque', tribunes: 'tribune', fete: 'fete' };
/** Ce que le président est en train d'essayer, avant de payer. */
export interface Essai { theme?: ThemeFresque; tribunes?: Tribunes; plan?: { quoi: ElementSite; vers: string } }

function lieux(p: Partie): Lieu[] {
  return [...(feteDuJour(p) ? ['fete' as const] : []), 'plan', 'jeux', 'terrasse', 'fresque', ...(assurerPlaces(p).assises ? ['tribunes' as const] : [])];
}

/** Les choix et les prix d'un aménagement ; le même panneau sert avec ou sans image en relief. */
export function ChoixDecor({ p, lieu, essai, setEssai, mot, onChange, onFermer }: { /** Ce qui vient de se passer, dit dans le panneau. */ mot?: string | undefined; p: Partie; lieu: Lieu; essai: Essai; setEssai: (e: Essai) => void; onChange: (t?: string) => void; onFermer?: () => void }) {
  const d = p.decor, agir = (r: Resultat) => { if (r.ok) setEssai({}); onChange(r.texte); };
  const cadre = (titre: string, texte: string, corps: ReactNode) => (
    <div className="relief-panneau" role="group" aria-label={titre}>
      <div className="tete"><div><h3>{titre}</h3><p role="status" className={mot ? 'neuf' : ''}>{mot ?? texte}</p></div>{onFermer && <button className="x" aria-label="Fermer" onClick={onFermer}>✕</button>}</div>
      {corps}
    </div>
  );
  const choix = <T extends string>(nom: string, options: Record<T, string>, actuel: T, mettre: (x: T) => void) => (
    <div className="boutons serre" role="group" aria-label={nom}>{(Object.keys(options) as T[]).map((x) => <button key={x} className={actuel === x ? 'choisi' : ''} aria-pressed={actuel === x} onClick={() => mettre(x)}>{options[x]}</button>)}</div>
  );
  if (lieu === 'plan') {
    const plan = planDuSite(p), tr = p.site?.travaux, x = essai.plan, quoi = x?.quoi ?? 'buvette', vers = x?.vers ?? plan[quoi], places = PLACES_SITE[quoi] as Record<string, { nom: string; effet: string }>, prix = prixDeplacer(p, quoi), change = vers !== plan[quoi];
    return cadre('Le plan du site', tr ? `${NOMS_SITE[tr.quoi]} déménage jusqu’au ${dateCourte(tr.fin)}` : places[vers]!.effet,
      !tr && <>
        <div className="boutons serre" role="group" aria-label="Quoi">{(Object.keys(NOMS_SITE) as ElementSite[]).map((k) => <button key={k} className={quoi === k ? 'choisi' : ''} aria-pressed={quoi === k} onClick={() => setEssai({ plan: { quoi: k, vers: plan[k] } })}>{NOMS_SITE[k]}</button>)}</div>
        {choix('Où', Object.fromEntries(Object.entries(places).map(([k, y]) => [k, y.nom])), vers, (v) => setEssai({ plan: { quoi, vers: v } }))}
        {change && <div className="boutons"><button className="go" onClick={() => agir(demenager(p, quoi, vers as never))}>Déménager · {euros(prix.cout)}, {prix.jours} jours</button></div>}
      </>);
  }
  if (lieu === 'jeux') return cadre('Plaine de jeux', d?.jeux ? 'Les familles restent plus longtemps, et les enfants ne veulent plus rentrer.' : 'Les familles restent plus longtemps : boissons et snacks partent mieux.',
    !d?.jeux && <div className="boutons"><button className="go" onClick={() => agir(installerJeux(p))}>Installer · {euros(prixJeux(p))}</button></div>);
  if (lieu === 'terrasse') {
    const t = d?.terrasse;
    return cadre('Terrasse', t ? `${t.tables} table${t.tables > 1 ? 's' : ''} sur ${TABLES_MAX}. Elle remplit la caisse quand il fait beau.` : 'Elle remplit la caisse quand il fait beau, et ne sert à rien sous la pluie.',
      <div className="boutons">
        {(t?.tables ?? 0) < TABLES_MAX && <button className={t?.tables ? '' : 'go'} onClick={() => agir(ajouterTerrasse(p, 'table'))}>Une table · {euros(prixTable(p))}</button>}
        {!!t?.tables && !t.parasols && <button onClick={() => agir(ajouterTerrasse(p, 'parasols'))}>Parasols · {euros(prixParasols(p))}</button>}
        {!t?.barbecue && <button onClick={() => agir(ajouterTerrasse(p, 'barbecue'))}>Barbecue · {euros(prixBarbecue(p))}</button>}
      </div>);
  }
  if (lieu === 'fresque') {
    const f = d?.fresque, theme = essai.theme ?? f?.theme ?? 'ecusson', libre = f ? addDays(f.date, 330) : null, attend = !!libre && libre > p.date;
    return cadre('Fresque des supporters', attend ? `La peinture est fraîche. On pourra la refaire dès le ${dateCourte(libre)}` : 'Ils offrent leur week-end, vous payez la peinture.',
      !attend && <>
        {choix('Thème', Object.fromEntries(Object.entries(FRESQUES).map(([k, x]) => [k, x.nom])) as Record<ThemeFresque, string>, theme, (x) => setEssai({ theme: x }))}
        {theme !== f?.theme && <div className="boutons"><button className="go" onClick={() => agir(peindreFresque(p, theme))}>Laisser peindre · {euros(prixFresque(p))}</button></div>}
      </>);
  }
  if (lieu === 'tribunes') {
    const base = d?.tribunes ?? TRIBUNES_DEPART, t = essai.tribunes ?? base, mettre = (x: Partial<Tribunes>) => setEssai({ tribunes: { ...t, ...x } }), c = prixTribunes(p, t);
    return cadre('Couleurs des tribunes', c ? 'Voici ce que cela donnerait.' : 'Touchez un choix pour le voir en place.',
      <>
        {choix<MotifSieges>('Sièges', SIEGES, t.sieges, (x) => mettre({ sieges: x }))}
        <div className="boutons serre" role="group" aria-label="Toit">{(Object.keys(TOITS) as CouleurToit[]).map((x) => <button key={x} className={t.toit === x ? 'choisi' : ''} aria-pressed={t.toit === x} onClick={() => mettre({ toit: x })}>{x === 'gris' ? 'Toit gris' : x === 'club' ? 'Toit du club' : 'Autre couleur'}</button>)}</div>
        <div className="boutons serre">
          <button className={t.murs ? 'choisi' : ''} aria-pressed={t.murs} onClick={() => mettre({ murs: !t.murs })}>Murs peints</button>
          <button className={t.nom ? 'choisi' : ''} aria-pressed={t.nom} onClick={() => mettre({ nom: !t.nom })}>Nom dans les sièges</button>
        </div>
        {c > 0 && <div className="boutons"><button onClick={() => setEssai({})}>Annuler</button><button className="go" onClick={() => agir(peindreTribunes(p, t))}>Peindre · {euros(c)}</button></div>}
      </>);
  }
  const f = feteDuJour(p); if (!f) return null;
  const tenu = standTenu(p, f);
  return cadre(f.nom, tenu ? `Votre club y est : ${STANDS[tenu].nom.toLowerCase()}.` : `Le club peut tenir un stand, un seul, jusqu’au ${dateCourte(f.a)}`,
    !tenu && <div className="choix">{(Object.keys(STANDS) as StandFete[]).map((x) => <button key={x} onClick={() => agir(tenirStand(p, x))}><strong>{STANDS[x].nom}</strong><small>{STANDS[x].effet}</small></button>)}</div>);
}

const apercu = (p: Partie, e: EtatClub, lieu: Lieu | null, essai: Essai): EtatClub => {
  if (lieu === 'plan' && essai.plan && essai.plan.vers !== e.plan[essai.plan.quoi]) return { ...e, demenage: null, plan: { ...e.plan, [essai.plan.quoi]: essai.plan.vers } };
  if (lieu === 'jeux' && !e.decor.jeux) return { ...e, decor: { ...e.decor, jeux: true } };
  if (lieu === 'terrasse' && !e.decor.terrasse) return { ...e, decor: { ...e.decor, terrasse: { tables: 4, parasols: true, barbecue: true } } };
  if (lieu === 'fresque' && (essai.theme || !e.decor.fresque)) return { ...e, decor: { ...e.decor, fresque: essai.theme ?? 'ecusson' } };
  if (lieu === 'tribunes' && essai.tribunes && prixTribunes(p, essai.tribunes)) return { ...e, decor: { ...e.decor, tribunes: essai.tribunes } };
  return e;
};

export function DecorRelief({ p, onChange, repli, bascule, regler }: { p: Partie; onChange: (t?: string) => void; repli: ReactNode; bascule: ReactNode; regler: (e: EtatClub) => (m: MondeClub) => void }) {
  const [lieu, setLieu] = useState<Lieu | null>(null), [essai, setEssai] = useState<Essai>({}), [mot, setMot] = useState<string>();
  const l = lieux(p), sel = lieu && l.includes(lieu) ? lieu : null, e = etatClub(p), vu = apercu(p, e, sel, essai), essaie = vu !== e;
  const choisir = (x: Lieu | null) => { setLieu(x); setEssai({}); setMot(undefined); }, f = prochaineFete(p);
  return (
    <Scene<MondeClub>
      famille={essaie ? 'apercu' : 'club'} cle={empreinte(vu)} creer={(u) => u.creerClub(vu)} regler={essaie ? (m) => m.regler(vu) : regler(e)}
      vue={(m) => m.vues[sel === 'tribunes' ? 'tribune' : sel ?? 'batir']!} cleVue={sel ?? 'batir'} label="Le décor du club" className="relief-cadre" repli={repli}
      marge={() => (sel && innerWidth < 900 ? [0, sel === 'tribunes' ? 270 : sel === 'plan' ? 240 : 200] : sel ? [260, 0] : [0, 0])}
      reperes={l.map((x): Repere<MondeClub> => ({ id: x, on: sel === x, ...(x === 'fete' && !standTenu(p, feteDuJour(p)!) ? { ton: 'or' as const } : {}), at: (m) => (sel ? null : m.at[OU[x]]), label: `${NOMS[x][0]} : choisir`, contenu: <><span className="r"><Icone n={NOMS[x][1]} /></span>{x === 'fete' ? feteDuJour(p)!.nom : NOMS[x][0]}</>, onClick: () => choisir(sel === x ? null : x) }))}
    >
      {bascule}
      {essaie && <div className="relief-essaie">Aperçu, rien n’est encore payé</div>}
      {sel ? <ChoixDecor p={p} lieu={sel} essai={essai} setEssai={(x) => { setEssai(x); setMot(undefined); }} mot={mot} onChange={(t) => { setMot(t); onChange(); }} onFermer={() => choisir(null)} />
        : !feteDuJour(p) && <div className="relief-annonce"><Icone n="chant" />{f.nom} : le {dateCourte(f.de)}</div>}
    </Scene>
  );
}

/** Sans image en relief : les mêmes choix, l'un sous l'autre. */
export function DecorListe({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const [quoi, setQuoi] = useState<Lieu | null>(null), [essai, setEssai] = useState<Essai>({});
  return <div className="decor-liste">{lieux(p).map((x) => <ChoixDecor key={x} p={p} lieu={x} essai={quoi === x ? essai : {}} setEssai={(e) => { setQuoi(x); setEssai(e); }} onChange={onChange} />)}</div>;
}
