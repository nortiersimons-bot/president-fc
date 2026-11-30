/**
 * Reprise 0.67 · lot 4 : campus (bâtiments, études, chantiers, effets), tribunes par secteur, tenues datées, gazette.
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { simOf } from '../src/sim/core.ts';
import { playDemo } from '../src/sim/demo.ts';
import { academyQuality } from '../src/academy.ts';
import { agendaOf, weeklySlots } from '../src/agenda.ts';
import { buildingOf, campusDaily, campusDetector, campusOf, fundBuilding, studyBuilding, visitWorks, type BuildingId } from '../src/campus.ts';
import { chooseNextKit, currentKits, kitsDaily, kitsOf, traditionPattern } from '../src/kits.ts';
import { gazetteOf } from '../src/gazette.ts';
import { stadiumSectors } from '../src/stadiumLife.ts';

const NOW = '2026-11-29T00:00:00Z';
const make = (club = 'genk', seed = 'lot4'): Career => newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Test', now: NOW });
const tick = (c: Career) => { campusOf(c).lastMonth = '0000-00'; campusDaily(c); };
const ledger = (c: Career) => c.world.ledger[c.clubId] ?? [];
/** Étude puis chantier, achevé d'un coup. */
function build(c: Career, id: BuildingId) {
  agendaOf(c).used = 0;
  studyBuilding(c, id, 'extension');
  fundBuilding(c, id, 'extension');
  const w = buildingOf(c, id).works!;
  w.risk = 0;
  w.end = c.world.currentDate;
  tick(c);
}

describe('campus du club', () => {
  it('six bâtiments, niveau de départ tiré du club réel, déterministe', () => {
    const big = campusOf(make('club-brugge'));
    const small = campusOf(make('dender'));
    expect(big.buildings.map((b) => b.id)).toEqual(['stade', 'entrainement', 'academie', 'medical', 'bureaux', 'boutique']);
    for (const b of big.buildings) { expect(b.level).toBe(b.baseLevel); expect(b.level).toBeGreaterThanOrEqual(1); expect(b.level).toBeLessThanOrEqual(5); }
    const sum = (s: typeof big) => s.buildings.reduce((x, b) => x + b.level, 0);
    expect(sum(big)).toBeGreaterThan(sum(small));
    expect(JSON.stringify(campusOf(make('club-brugge')).buildings)).toBe(JSON.stringify(big.buildings));
  });

  it("étude (rendez-vous, coût au grand livre, devis), puis chantier payé chaque mois, puis niveau gagné et surcoût de fonctionnement", () => {
    const c = make('dender');
    const b = buildingOf(c, 'academie');
    const q0 = academyQuality(c.world, c.world.clubs[c.clubId]!).quality;
    expect(() => fundBuilding(c, 'academie', 'extension')).toThrow(/étude/);
    const n0 = ledger(c).length;
    studyBuilding(c, 'academie', 'extension');
    expect(ledger(c).slice(n0).some((t) => t.category === 'operations' && t.cash < 0)).toBe(true);
    const study = b.studies.extension!;
    expect(study.cost).toBeGreaterThan(0);
    fundBuilding(c, 'academie', 'extension');
    expect(b.works!.cost).toBe(study.cost);
    b.works!.risk = 0;
    tick(c);
    expect(ledger(c).some((t) => t.category === 'investment' && t.label.includes('Académie'))).toBe(true);
    b.works!.end = c.world.currentDate;
    tick(c);
    expect(b.works).toBeUndefined();
    expect(b.level).toBe(b.baseLevel + 1);
    expect(b.state).toBe(100);
    expect(academyQuality(c.world, c.world.clubs[c.clubId]!).quality).toBeGreaterThan(q0);
    tick(c);
    expect(ledger(c).some((t) => t.label.startsWith('Fonctionnement des niveaux ajoutés : Académie'))).toBe(true);
    expect(simOf(c).journal.some((e) => e.kind === 'campus-fin')).toBe(true);
  });

  it('un chantier peut prendre du retard (surcoût) ; la visite du président réduit ce risque', () => {
    const c = make();
    buildingOf(c, 'medical').state = 50;
    studyBuilding(c, 'medical', 'renovation');
    fundBuilding(c, 'medical', 'renovation');
    const w = buildingOf(c, 'medical').works!;
    w.risk = 1;
    w.end = '2099-01-01';
    const cost = w.cost;
    tick(c);
    expect(w.delays).toBe(1);
    expect(w.cost).toBeGreaterThan(cost);
    // Visite : le risque du mois tombe à 4 %.
    let delays = 0;
    for (let i = 0; i < 10; i++) { delete w.lastVisit; agendaOf(c).used = 0; visitWorks(c, 'medical'); const d0 = w.delays; tick(c); delays += w.delays - d0; }
    expect(delays).toBeLessThanOrEqual(3);
    buildingOf(c, 'bureaux').state = 90;
    expect(() => studyBuilding(c, 'bureaux', 'renovation')).toThrow(/bon état/);
    expect(() => visitWorks(c, 'medical')).toThrow(/déjà/);
  });

  it('effets : bureaux agrandis = un rendez-vous de plus ; boutique = ventes ; stade usé = affluence ; centre usé = moral', () => {
    const c = make();
    const s0 = weeklySlots(c);
    build(c, 'bureaux');
    expect(weeklySlots(c)).toBe(s0 + 1);
    build(c, 'boutique');
    expect(c.world.finance[c.clubId]!.campusExtras).toBeGreaterThan(1);
    buildingOf(c, 'stade').state = 20;
    tick(c);
    expect(c.world.finance[c.clubId]!.campusAttendance).toBeLessThan(1);
    const club = c.world.clubs[c.clubId]!;
    const p = c.world.players[club.playerIds[0]!]!;
    p.morale = 60;
    buildingOf(c, 'entrainement').state = 20;
    tick(c);
    expect(p.morale).toBeLessThan(60);
  });

  it('centre médical agrandi : les blessés guérissent plus vite', () => {
    const run = (upgrade: boolean) => {
      const c = make('genk', 'lot4-med');
      if (upgrade) { const m = buildingOf(c, 'medical'); m.level = Math.min(5, m.baseLevel + 2); }
      const ids = c.world.clubs[c.clubId]!.playerIds.slice(0, 8);
      for (const id of ids) c.world.players[id]!.injuryDays = 60;
      for (let d = 0; d < 20; d++) campusDaily(c);
      return ids.reduce((s, id) => s + c.world.players[id]!.injuryDays, 0);
    };
    expect(run(true)).toBeLessThan(run(false));
  });

  it("un bâtiment usé devient un dossier porté par son responsable, et l'étude produit un devis", () => {
    const c = make();
    campusOf(c);
    buildingOf(c, 'entrainement').state = 25;
    const [d] = campusDetector.detect(c);
    expect(d).toBeDefined();
    expect(d!.title).toMatch(/Centre d’entraînement/);
    const fx = campusDetector.apply(c, { ...d!, id: 1 } as never, d!.options[0]!, 0.5);
    expect(fx.length).toBeGreaterThan(0);
    expect(buildingOf(c, 'entrainement').studies.renovation).toBeDefined();
  });
});

describe('tribunes, tenues, gazette', () => {
  it('les tribunes se partagent la capacité et le public du dernier match', () => {
    const c = make('antwerp');
    playDemo(c, 40);
    const s = stadiumSectors(c);
    const cap = c.world.clubs[c.clubId]!.stadiumCapacity;
    expect(s.reduce((x, y) => x + y.capacity, 0)).toBe(cap);
    const last = c.season.fixtures.filter((f) => f.homeId === c.clubId && f.result && f.attendance !== undefined).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (last) expect(s.reduce((x, y) => x + y.present, 0)).toBe(last.attendance);
    for (const x of s) expect(x.present).toBeLessThanOrEqual(x.capacity);
  });

  it('une collection par saison, aux couleurs du club, avec équipementier et sponsor ; le choix du président compte', () => {
    const c = make('genk');
    const k = currentKits(c);
    const colors = c.world.clubs[c.clubId]!.colors;
    expect(k.kits.map((x) => x.slot)).toEqual(['domicile', 'exterieur', 'troisieme']);
    expect(k.kits[0]!.body).toBe(colors[0]);
    expect(k.kits[0]!.pattern).toBe(traditionPattern(c));
    c.world.currentDate = `${c.world.currentDate.slice(0, 4)}-03-10`;
    chooseNextKit(c, 'audace');
    c.season.year += 1;
    kitsDaily(c);
    const st = kitsOf(c);
    expect(st.seasons.length).toBe(2);
    expect(st.seasons[1]!.style).toBe('audace');
    expect(st.seasons[1]!.kits[0]!.pattern).not.toBe(traditionPattern(c));
    expect(c.world.finance[c.clubId]!.kitExtras).toBeCloseTo(1.04);
    expect(simOf(c).journal.some((e) => e.kind === 'maillots')).toBe(true);
    c.world.currentDate = `${c.world.currentDate.slice(0, 4)}-09-10`;
    expect(() => chooseNextKit(c, 'tradition')).toThrow();
  });

  it('la gazette paraît le lundi ; chaque article renvoie au journal, chaque rumeur a une source', () => {
    const c = make('cercle-brugge', 'lot4-gaz');
    playDemo(c, 60);
    const g = gazetteOf(c);
    expect(g.issues.length).toBeGreaterThanOrEqual(4);
    const ids = new Set(simOf(c).journal.map((e) => e.id));
    for (const i of g.issues) {
      expect(new Date(`${i.date}T00:00:00Z`).getUTCDay()).toBe(1);
      for (const a of [i.cover, ...i.articles].filter(Boolean)) expect(ids.has(a!.journalId)).toBe(true);
      for (const r of i.rumours) { expect(ids.has(r.journalId)).toBe(true); expect(r.source.length).toBeGreaterThan(3); }
    }
    expect(g.issues.some((i) => i.results.length > 0)).toBe(true);
    expect(g.issues.map((i) => i.number)).toEqual(g.issues.map((_, k) => k + 1));
  });
});
