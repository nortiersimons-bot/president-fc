/**
 * Le stade vu du bureau du président : lancer ou abandonner un projet, et recevoir les étapes
 * (permis, recours, travaux, ouverture) dans la messagerie.
 */
import { cents, formatEuros } from './money.ts';
import { postMessage } from './inbox.ts';
import type { Career } from './career.ts';
import { abandonProject, launchProject, stadiumOf, type ProjectRequest } from './finance/stadium.ts';
import { audit } from './staff/president.ts';

export function launchStadium(c: Career, req: ProjectRequest): string {
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  const p = launchProject(c.world, club, f, req);
  const clubCost = p.costEuros - p.communeEuros;
  const ownFunds = clubCost - p.loanEuros;
  const monthly = Math.ceil(clubCost / p.worksMonths);
  audit(c, 'Président', 'Projet de stade lancé', `${p.label} : ${formatEuros(cents(p.costEuros * 100))}`);
  postMessage(c, {
    kind: 'info',
    title: `Stade : ${p.label}`,
    body:
      `${p.log[0]!.text} Financement : ${formatEuros(cents(ownFunds * 100))} de fonds propres` +
      (p.loanEuros ? `, ${formatEuros(cents(p.loanEuros * 100))} d’emprunt bancaire` : '') +
      (p.communeEuros ? `, ${formatEuros(cents(p.communeEuros * 100))} de la commune` : '') +
      `. Pendant ${p.worksMonths} mois de travaux, environ ${formatEuros(cents(monthly * 100))} sortiront de la caisse chaque mois.`,
  });
  return `Projet lancé : ${p.label}. Décision de permis attendue dans environ un an.`;
}

export function abandonStadium(c: Career, id: string): string {
  abandonProject(c.world, c.world.finance[c.clubId]!, id);
  audit(c, 'Président', 'Projet de stade abandonné', id);
  return 'Projet abandonné.';
}

/** Les étapes du jour des projets du club du président arrivent dans la messagerie. */
export function stadiumDailyForPresident(c: Career): void {
  const f = c.world.finance[c.clubId];
  if (!f?.stadium) return;
  const today = c.world.currentDate;
  for (const p of stadiumOf(f).projects) {
    for (const e of p.log) if (e.date === today && !e.text.startsWith('Projet lancé')) postMessage(c, { kind: 'info', title: `Stade : ${p.label}`, body: e.text });
  }
}

