/** Fiche de l'adversaire et carte des distances des clubs de la province. */
import { useState } from 'react';
import { carteProvince, ficheAdversaire, LEVEL_LABELS, type Partie } from '@president-fc/engine';
import { RegionRelief } from './relief/Ecrans.tsx';
import { Card } from './ui.tsx';

export function FicheAdversaireVue({ p, advId }: { p: Partie; advId: string }) {
  const f = ficheAdversaire(p, advId);
  if (!f) return null;
  return (
    <details className="v2-fiche-adv">
      <summary>Fiche de l’adversaire</summary>
      <p><strong>{f.nom}</strong> : {f.rang === 1 ? '1er' : `${f.rang}e`} sur {f.taille}, {f.points} pts · {f.buts} but{f.buts > 1 ? 's' : ''} marqué{f.buts > 1 ? 's' : ''}, {f.encaisses} encaissé{f.encaisses > 1 ? 's' : ''}.</p>
      <p className="v2-muted">Forme : {f.forme.length ? f.forme.join(' ') : 'pas encore joué'} · chez lui {f.domicile} · en déplacement {f.exterieur}{f.dernierDuel ? ` · dernier duel : ${f.dernierDuel}` : ''}.</p>
      <p>{f.auteur} : « {f.mot} »</p>
    </details>
  );
}

export function CarteVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  return <RegionRelief p={p} onChange={onChange} repli={<CarteDessin p={p} />} />;
}

function CarteDessin({ p }: { p: Partie }) {
  const tous = carteProvince(p);
  const clubs = tous.filter((c): c is typeof c & { km: number } => c.km !== null);
  const [sel, setSel] = useState<string | null>(null);
  // Beaucoup de petits clubs n'ont pas de position connue : une liste vaut mieux qu'une fausse carte.
  if (!clubs.length) {
    const voisins = tous.filter((c) => c.serie || c.rival >= 60);
    return (
      <Card title="Les clubs autour de vous">
        <p className="v2-muted">Les clubs de votre série et vos rivaux.</p>
        <ul className="v2-list">{voisins.map((c) => <li key={c.id}><span>{c.nom}</span><span>{c.rival >= 60 ? 'Rival' : LEVEL_LABELS[c.niveau]}</span></li>)}</ul>
      </Card>
    );
  }
  const max = Math.max(20, ...clubs.map((c) => c.km));
  const R = 140;
  const choisi = clubs.find((c) => c.id === sel);
  return (
    <Card title="Carte des clubs de la province">
      <p className="v2-muted">Votre club au centre ; chaque point est un club, à sa distance. Les clubs de votre série sont pleins, les rivaux en couleur.</p>
      <svg viewBox="-160 -160 320 320" className="v2-carte" role="img" aria-label="Carte des distances">
        {[0.25, 0.5, 0.75, 1].map((k) => <circle key={k} r={R * k} className="anneau" />)}
        {[0.25, 0.5, 0.75, 1].map((k) => <text key={`t${k}`} x={3} y={-R * k + 10} className="km">{Math.round(max * k)} km</text>)}
        {clubs.map((c) => {
          const d = (c.km / max) * R;
          const x = Math.cos(c.angle) * d, y = -Math.sin(c.angle) * d;
          const cls = `pt${c.serie ? ' serie' : ''}${c.rival >= 60 ? ' rival' : ''}${sel === c.id ? ' sel' : ''}`;
          return <circle key={c.id} cx={x} cy={y} r={c.serie ? 5 : 3.5} className={cls} onClick={() => setSel(c.id)}><title>{c.nom}</title></circle>;
        })}
        <circle r={7} className="moi" />
      </svg>
      {choisi && <p><strong>{choisi.nom}</strong> · {LEVEL_LABELS[choisi.niveau]} · {choisi.km} km{choisi.rival >= 60 ? ' · rival' : ''}{choisi.serie ? ' · dans votre série' : ''}</p>}
      <ul className="v2-list">
        {clubs.filter((c) => c.serie || c.rival >= 60).slice(0, 12).map((c) => <li key={c.id}><span>{c.nom}{c.rival >= 60 ? ' (rival)' : ''}</span><span>{c.km} km</span></li>)}
      </ul>
    </Card>
  );
}
