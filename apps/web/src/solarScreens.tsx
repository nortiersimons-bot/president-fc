import { useState } from 'react';
import { DISCOUNT, GRID_PRICE_EUR_MWH, KWH_PER_PANEL, SOLAR_SOURCES, cents, formatEuros, proposedPanels, solarOf, yearlySavingEuros, type Career } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { InfoTip } from './ui.tsx';

const eur = (euros: number) => formatEuros(cents(Math.round(euros) * 100));

/** Panneaux solaires du stade : installation réelle, ou accord avec une coopérative d'énergie. */
export function SolarCard({ career, onSign }: { career: Career; onSign: (supporters: boolean) => void }) {
  const s = solarOf(career);
  const [supporters, setSupporters] = useState(true);
  const panels = s.status === 'none' ? proposedPanels(career) : s.panels;
  const mwh = Math.round((panels * KWH_PER_PANEL) / 1000);
  return (
    <section className="card" data-testid="solar">
      <h2>Panneaux solaires</h2>
      {s.real && <p className="small">Installation réelle : <strong>{s.panels} panneaux</strong>, {s.real}.</p>}
      {!s.real && s.status === 'running' && <p className="small"><strong>{s.panels} panneaux</strong> en service, environ {mwh} MWh par an. Économies depuis la mise en service : <strong>{eur(s.savedEuros)}</strong>.</p>}
      {s.status === 'works' && <p className="small">Chantier en cours : {s.panels} panneaux, mise en service vers le {shortDate(s.readyOn!)}.</p>}
      {s.status === 'none' && (
        <>
          <p className="small">Comme Antwerp ou le Lierse, une coopérative d’énergie peut couvrir vos toitures : <strong>{panels} panneaux</strong>, environ {mwh} MWh par an, sans investissement du club. Vous achetez l’électricité {Math.round(DISCOUNT * 100)} % sous le prix du réseau : environ <strong>{eur(yearlySavingEuros(panels))}</strong> d’économie par an.</p>
          <label className="toggle"><input type="checkbox" checked={supporters} onChange={(e) => setSupporters(e.target.checked)} /> Ouvrir la coopérative aux supporters (parts dès 250 €, comme au Lierse)</label>
          <button className="primary block" disabled={career.phase === 'ended'} onClick={() => onSign(supporters)}>Signer avec une coopérative</button>
        </>
      )}
      <p className="muted small">
        Prix du réseau retenu : {GRID_PRICE_EUR_MWH} €/MWh hors TVA ; {KWH_PER_PANEL} kWh par panneau et par an (rapport réel d’Ostende). Mise en service : médias +3, sponsors +2 ; supporters invités : officiels +3, abonnés +2.
        <InfoTip>Sources : {SOLAR_SOURCES}. Taille du projet (0,11 panneau par place, entre 300 et 2 000), remise de 20 %, 4 mois de travaux et effets sur l’image : règles du jeu. Les économies des installations réelles sont déjà dans les comptes publiés du club.</InfoTip>
      </p>
    </section>
  );
}
