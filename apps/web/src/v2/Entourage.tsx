/** Ceux qui entourent le président : son carnet d'adresses, ses promesses à la craie, le club de son enfance. */
import { useMemo, useState } from 'react';
import { appelerContact, choisirEnfance, contacts, promessesPossibles, promettreEnPublic, type createPyramid, type Partie, type Promesse, type TypePromesse } from '@president-fc/engine';
import { Crest, dateCourte, joursEntre } from './ui.tsx';
import { Visage } from './Visage.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };
type Pyramide = ReturnType<typeof createPyramid>;

/** Comme on l'écrit sur une ardoise : court. */
export const PROMIS: Record<TypePromesse, string> = { podium: 'Top 3', derby: 'Le derby', chantier: 'Les travaux', prix: 'L’entrée', comptes: 'Sans dette' };
const quand = (p: Partie, x: Promesse) => { const j = joursEntre(p.date, x.terme); return j <= 0 ? 'aujourd’hui' : j <= 45 ? `encore ${j} j` : `avant le ${dateCourte(x.terme)}`; };

/* ---------- Le tableau des promesses ---------- */
export function TableauPromesses({ p, onChange }: Props) {
  const [craie, setCraie] = useState(false);
  const faites = (p.entourage?.promesses ?? []).filter((x) => x.annee === p.pyramid.year), encours = faites.filter((x) => x.tenue === undefined).length, possibles = encours < 3 ? promessesPossibles(p) : [];
  if (!faites.length && !possibles.length) return null;
  return (
    <section className="tableau" aria-label="Vos promesses">
      <h2>Promis par le président</h2>
      {faites.length ? <ul>{faites.map((x) => (
        <li key={x.type} className={x.tenue === undefined ? '' : x.tenue ? 'tenue' : 'ratee'}><span>{x.texte}</span><small>{x.tenue === undefined ? quand(p, x) : x.tenue ? 'tenue' : 'pas tenue'}</small></li>
      ))}</ul> : !craie && <p>Le tableau est vide. La craie attend.</p>}
      {craie && <div className="craies">{possibles.map((x) => <button key={x.type} onClick={() => { const r = promettreEnPublic(p, x.type); setCraie(false); onChange(r.texte); }}><strong>{x.texte}</strong><small>{quand(p, x)}</small></button>)}</div>}
      {possibles.length > 0 && <button className="craie" aria-expanded={craie} onClick={() => setCraie(!craie)}>{craie ? 'Reposer la craie' : 'Promettre quelque chose'}</button>}
    </section>
  );
}

/* ---------- Le carnet d'adresses ---------- */
export function Carnet({ p, onChange }: Props) {
  const l = contacts(p), [mot, setMot] = useState<{ id: string; texte: string; ok: boolean } | null>(null);
  if (!l.length) return <p>Des pages blanches. Parlez aux gens, ils y entreront.</p>;
  return (
    <ul className="carnet">
      {l.map((c) => {
        const bloque = c.statut !== 'libre';
        return (
          <li key={c.id}>
            <Visage p={p} id={c.visage} nom={c.nom} genre={c.genre} taille={48} />
            <div className="qui"><strong>{c.nom}</strong><small>{c.role}</small><span className="lien" role="img" aria-label={`Rapports : ${Math.round(c.lien)} sur 100`}><i style={{ width: `${Math.round(c.lien)}%` }} className={c.lien < 35 ? 'b' : c.lien < 60 ? 'm' : ''} /></span></div>
            <button className="v2-ghost" disabled={bloque} onClick={() => { const r = appelerContact(p, c.id); setMot({ id: c.id, texte: r.texte, ok: r.ok }); onChange(); }}>
              {c.statut === 'doit' ? 'Vous lui devez un service' : c.statut === 'repos' ? `Pas avant le ${dateCourte(c.des!)}` : c.statut === 'froid' ? 'Ne décroche plus' : c.aide}
            </button>
            {mot?.id === c.id && <p role="status">{mot.texte}{mot.ok ? ' Un jour, il faudra rendre ce service.' : ''}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Le club de l'enfance ---------- */
const sansAccent = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function ChoixEnfance({ pyramid, choisi, onChoisir }: { pyramid: Pyramide; choisi: string | null; onChoisir: (id: string | null) => void }) {
  const [mot, setMot] = useState(''), c = choisi ? pyramid.clubs[choisi] : undefined;
  const trouves = useMemo(() => { const m = sansAccent(mot.trim()); return m.length < 2 ? [] : Object.values(pyramid.clubs).filter((x) => !x.reserveOf && !x.u23 && sansAccent(`${x.name} ${x.short}`).includes(m)).sort((a, b) => Number(sansAccent(b.name).startsWith(m)) - Number(sansAccent(a.name).startsWith(m)) || b.strength - a.strength).slice(0, 6); }, [mot, pyramid]);
  if (c) return <div className="enfance-choisi"><Crest colors={c.colors} name={c.short} size={34} /><strong>{c.name}</strong><button type="button" className="v2-ghost" aria-label="Choisir un autre club" onClick={() => onChoisir(null)}>✕</button></div>;
  return (
    <div className="enfance">
      <div className="champ"><input type="text" value={mot} onChange={(e) => setMot(e.target.value)} placeholder="Là où vous avez appris à jouer" aria-label="Le club de votre enfance" />{mot && <button type="button" aria-label="Effacer" onClick={() => setMot('')}>✕</button>}</div>
      {trouves.length > 0 && <ul>{trouves.map((x) => <li key={x.id}><button type="button" onClick={() => { onChoisir(x.id); setMot(''); }}><Crest colors={x.colors} name={x.short} size={28} /><span>{x.name}</span></button></li>)}</ul>}
      {mot.trim().length >= 2 && !trouves.length && <p className="v2-muted">Aucun club de ce nom.</p>}
    </div>
  );
}
/** Dans la partie : on le dit une seule fois, puis on suit ce club de loin. */
export function EnfanceVue({ p, onChange }: Props) {
  const [choisi, setChoisi] = useState<string | null>(null), f = p.president.enfance, c = f && p.pyramid.clubs[f.club];
  if (c) return <p className="enfance-choisi"><Crest colors={c.colors} name={c.short} size={34} /><span><small>Le club de votre enfance</small><strong>{c.name}</strong></span></p>;
  return (
    <details className="moi-ouvrir"><summary>Dire où vous avez grandi</summary>
      <ChoixEnfance pyramid={p.pyramid} choisi={choisi} onChoisir={setChoisi} />
      <button className="v2-primary" disabled={!choisi} onClick={() => { if (choisi) onChange(choisirEnfance(p, choisi).texte); }}>C’est là que j’ai commencé</button>
    </details>
  );
}
