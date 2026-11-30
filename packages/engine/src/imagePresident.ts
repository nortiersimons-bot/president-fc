/**
 * Image du club du président : création, point mensuel, effets de fin de saison et alertes.
 */
import type { Career } from './career.ts';
import { titleWinners, type SeasonSummary } from './competition/season.ts';
import { defaultTicketPrices } from './finance/economy.ts';
import { divisionLevel } from './finance/setup.ts';
import { applyImage, imageMonthly, newImage, type ClubImage } from './finance/image.ts';
import { postMessage } from './inbox.ts';

export function imageOf(c: Career): ClubImage {
  const f = c.world.finance[c.clubId]!;
  return (f.image ??= newImage());
}

export function imageDaily(c: Career, league: { position: number; expected: number; played: number } | undefined): void {
  const today = c.world.currentDate;
  if (today.slice(8) !== '01' || c.phase !== 'season') return;
  const img = imageOf(c);
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  const ref = defaultTicketPrices(divisionLevel(c.world, club), club.reputation).matchday;
  const before = img.groups.ultras;
  imageMonthly(img, today, {
    position: league?.position ?? 0,
    expected: league?.expected ?? 0,
    played: league?.played ?? 0,
    priceRatio: ref > 0 ? f.prices.matchday / ref : 1,
    inEurope: !!c.season.europe?.runs.some((r) => r.clubId === c.clubId && !r.out) || !!c.season.continental?.runs.some((r) => r.clubId === c.clubId && !r.out) || !!c.season.continental2?.runs.some((r) => r.clubId === c.clubId && !r.out),
  });
  if (before >= 25 && img.groups.ultras < 25) {
    postMessage(c, { kind: 'info', title: 'Les ultras sont en colère', body: `Humeur des groupes ultras : ${Math.round(img.groups.ultras)}/100. Le directeur général craint des banderoles hostiles et des incidents au prochain match à domicile.` });
  }
}

/** Effets de la saison écoulée : titre, coupe, montée, descente. */
export function imageSeasonEnd(c: Career, summary: SeasonSummary): void {
  const img = imageOf(c);
  const date = c.world.currentDate;
  const id = c.clubId;
  if (titleWinners(summary).includes(id)) applyImage(img, date, 'Titre de champion', { public: 10, media: 10, sponsors: 6, ultras: 12, official: 12, subscribers: 10 });
  if (summary.cupWinnerId === id) applyImage(img, date, 'Victoire en Coupe de Belgique', { public: 6, media: 6, sponsors: 3, ultras: 8, official: 8, subscribers: 6 });
  if (summary.promoted.some((m) => m.clubId === id)) applyImage(img, date, 'Montée', { public: 10, media: 8, sponsors: 6, ultras: 10, official: 10, subscribers: 8 });
  if (summary.relegated.some((m) => m.clubId === id)) applyImage(img, date, 'Descente', { public: -15, media: -12, sponsors: -10, ultras: -18, official: -15, subscribers: -12 });
}
