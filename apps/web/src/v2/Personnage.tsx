/** Composer son personnage : on le voit en entier, on change son visage et sa tenue du bout du doigt. */
import { EnfanceVue } from './Entourage.tsx';
import { useState } from 'react';
import { BARBES, changerLook, CHEVEUX, choisirPasse, COIFFURES, lookPresident, PASSES, portraitDuLook, SKINS, TENUES, type Look, type Partie, type PassePresident } from '@president-fc/engine';
import { habitDuLook, traitsDe } from './moi.ts';
import { Avatar } from '../p5/Avatar.tsx';
import { Scene } from './relief/Relief.tsx';
import type { MondeSalle } from './relief/salles.ts';

const PEAUX = ['Très claire', 'Claire', 'Mate', 'Brune', 'Foncée', 'Très foncée'], TEINTES = ['Noirs', 'Bruns', 'Châtains', 'Châtain clair', 'Blonds', 'Gris', 'Blancs'];

export function EditeurLook({ look, onLook, couleurs }: { look: Look; onLook: (l: Look) => void; couleurs: readonly [string, string] }) {
  const [vue, setVue] = useState<'corps' | 'visage'>('corps'), [onglet, setOnglet] = useState<'visage' | 'cheveux' | 'tenue'>('visage');
  const t = portraitDuLook(look), etat = { traits: traitsDe(t), habit: habitDuLook(look, couleurs), couleurs: [...couleurs] as [string, string] };
  const mettre = (x: Partial<Look>) => onLook({ ...look, ...x });
  const aller = (o: typeof onglet) => { setOnglet(o); setVue(o === 'tenue' ? 'corps' : 'visage'); };
  const choix = <K extends string>(nom: string, l: Record<K, string>, v: K, f: (k: K) => void) => (
    <div className="moi-choix" role="radiogroup" aria-label={nom}>{(Object.keys(l) as K[]).map((k) => <button key={k} type="button" role="radio" aria-checked={v === k} className={v === k ? 'on' : ''} onClick={() => f(k)}>{l[k]}</button>)}</div>
  );
  const pastilles = (nom: string, l: readonly string[], noms: string[], v: number, f: (i: number) => void) => (
    <div className="moi-couleurs" role="radiogroup" aria-label={nom}>{l.map((c, i) => <button key={c} type="button" role="radio" aria-checked={v === i} aria-label={noms[i] ?? `${nom} ${i + 1}`} className={v === i ? 'on' : ''} style={{ background: c }} onClick={() => f(i)} />)}</div>
  );
  return (
    <div className="moi">
      <Scene<MondeSalle>
        famille="personne" cle={JSON.stringify(etat)} creer={(u) => u.creerPersonne(etat)} vue={(m) => m.vues[vue]!} cleVue={vue} label="Votre personnage" className="moi-scene"
        repli={<div className="moi-plat"><Avatar kind="staff" portrait={t} colors={[...couleurs]} label="Votre visage" size={132} /></div>}
      />
      <div className="v2-seg" role="tablist" aria-label="Que changer ?">
        {([['visage', 'Visage'], ['cheveux', 'Cheveux'], ['tenue', 'Tenue']] as const).map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={onglet === k} className={onglet === k ? 'on' : ''} onClick={() => aller(k)}>{n}</button>)}
      </div>
      {onglet === 'visage' && <>{pastilles('Peau', SKINS, PEAUX, look.peau, (peau) => mettre({ peau }))}{choix('Barbe', BARBES, look.barbe, (barbe) => mettre({ barbe }))}{choix('Lunettes', { non: 'Sans lunettes', oui: 'Avec lunettes' }, look.lunettes ? 'oui' : 'non', (v) => mettre({ lunettes: v === 'oui' }))}</>}
      {onglet === 'cheveux' && <>{pastilles('Couleur des cheveux', CHEVEUX, TEINTES, look.cheveux, (cheveux) => mettre({ cheveux }))}{choix('Coupe', COIFFURES, look.coiffure, (coiffure) => mettre({ coiffure }))}</>}
      {onglet === 'tenue' && <>{choix('Tenue', TENUES, look.tenue, (tenue) => mettre({ tenue }))}{choix('Écharpe', { non: 'Sans écharpe', oui: 'Écharpe du club' }, look.echarpe ? 'oui' : 'non', (v) => mettre({ echarpe: v === 'oui' }))}</>}
    </div>
  );
}

export function ChoixPasse({ passe, onPasse }: { passe: PassePresident | null; onPasse: (x: PassePresident) => void }) {
  return (
    <div className="moi-passe" role="radiogroup" aria-label="Votre passé">
      {(Object.keys(PASSES) as PassePresident[]).map((k) => (
        <button key={k} type="button" role="radio" aria-checked={passe === k} className={passe === k ? 'on' : ''} onClick={() => onPasse(k)}>
          <strong>{PASSES[k].nom}</strong><small className="plus">{PASSES[k].atout}</small><small className="moins">{PASSES[k].faiblesse}</small>
        </button>
      ))}
    </div>
  );
}

/** Dans la partie : changer d'allure quand on veut, dire son passé une seule fois. */
export function VousVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const [ouvert, setOuvert] = useState(false), [passe, setPasse] = useState<PassePresident | null>(null), x = p.president.passe ? PASSES[p.president.passe] : null;
  return (
    <>
      {x ? <p className="moi-carte"><strong>{x.nom}</strong><span className="plus">{x.atout}</span><span className="moins">{x.faiblesse}</span></p> : (
        <details className="moi-ouvrir"><summary>Dire ce que vous faisiez avant</summary>
          <ChoixPasse passe={passe} onPasse={setPasse} />
          <button className="v2-primary" disabled={!passe} onClick={() => { if (passe) onChange(choisirPasse(p, passe).texte); }}>C’est mon histoire</button>
        </details>
      )}
      <EnfanceVue p={p} onChange={onChange} />
      <button className="v2-ghost" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{ouvert ? 'Terminé' : 'Changer votre allure'}</button>
      {ouvert && <EditeurLook look={lookPresident(p)} onLook={(l) => { changerLook(p, l); onChange(); }} couleurs={p.pyramid.clubs[p.clubId]!.colors} />}
    </>
  );
}
