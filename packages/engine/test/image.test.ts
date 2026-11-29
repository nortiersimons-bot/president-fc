import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { attendanceFactor, imageMonthly, newImage, sponsorFactor } from '../src/finance/image.ts';
import { commercialDaily } from '../src/staff/commercial.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { setInvolvement } from '../src/involvement.ts';

const NOW = '2026-11-29T00:00:00Z';

describe('Image du club', () => {
  it('part d’un point neutre et suit les résultats', () => {
    const good = newImage();
    const bad = newImage();
    for (let m = 1; m <= 6; m++) {
      imageMonthly(good, `2026-${String(m + 6).padStart(2, '0')}-01`, { position: 1, expected: 6, played: 10, priceRatio: 1, inEurope: true });
      imageMonthly(bad, `2026-${String(m + 6).padStart(2, '0')}-01`, { position: 16, expected: 6, played: 10, priceRatio: 1.6, inEurope: false });
    }
    expect(good.public).toBeGreaterThan(60);
    expect(bad.public).toBeLessThan(60);
    expect(bad.groups.subscribers).toBeLessThan(bad.groups.official);
    expect(attendanceFactor(good)).toBeGreaterThan(1);
    expect(sponsorFactor(bad)).toBeLessThan(1);
    expect(attendanceFactor(undefined)).toBe(1);
  });

  it('vendre le nom d’un stade historique fâche les supporters', () => {
    const c = newCareer({ world: createCareerWorld('image-naming'), clubId: 'standard', presidentName: 'Test', now: NOW });
    setInvolvement(c, 'quotidien');
    const img = c.world.finance.standard!.image!;
    expect(img.public).toBe(60);
    // Une offre de nom de stade finit toujours par arriver un 1er mars : on la force ici.
    let p;
    for (let y = 2027; y < 2040 && !p; y++) {
      c.world.currentDate = `${y}-03-01`;
      c.cooldowns = {};
      commercialDaily(c);
      p = pendingProposals(c).find((x) => x.kind === 'sponsor-offer' && x.data.kind === 'naming');
    }
    expect(p).toBeTruthy();
    expect(p!.reserved).toBe(true);
    decide(c, p!.id, { action: 'option', optionId: p!.options[0]!.id });
    expect(img.groups.ultras).toBe(35);
    expect(img.events[0]!.reason).toBe('Vente du nom du stade');
  });
});
