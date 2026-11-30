/**
 * Planches de l'art bible : rend les dessins du campus et des personnages dans tous leurs états, en HTML puis en PNG.
 * Usage : node --experimental-strip-types apps/web/scripts/planches.ts
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CAMPUS_VIEWBOX, LOTS, buildingSvg, campusGround, figureSvg, iso, skyOf, svgDoc, type BuildingArt, type Mood } from '../src/scene/art.ts';
import type { BuildingId, DayLight } from '@president-fc/engine';

const OUT = new URL('../../../docs/transformation/planches/', import.meta.url).pathname;
const colors: [string, string] = ['#1f4fa0', '#ffffff'];
const IDS: BuildingId[] = ['stade', 'entrainement', 'academie', 'bureaux', 'medical', 'boutique'];
const order = (b: BuildingId) => LOTS[b].x + LOTS[b].y;

function campus(light: DayLight, states: Partial<Record<BuildingId, Partial<BuildingArt>>> = {}): string {
  const arts = IDS.map((id) => ({ id, level: 3, state: 80, works: null, ...states[id] }) as BuildingArt).sort((a, b) => order(a.id) - order(b.id));
  const [s1, s2] = skyOf(light);
  const gid = `sky-${light}-${Object.keys(states).join("")}`;
  const sky = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs><rect x="${CAMPUS_VIEWBOX.x}" y="${CAMPUS_VIEWBOX.y}" width="${CAMPUS_VIEWBOX.w}" height="${CAMPUS_VIEWBOX.h}" fill="url(#${gid})"/>`;
  return svgDoc(sky + campusGround(light) + arts.map((a) => buildingSvg(a, colors, light)).join(''), CAMPUS_VIEWBOX);
}

function single(id: BuildingId, a: Partial<BuildingArt>, light: DayLight = 'journee'): string {
  const L = LOTS[id];
  const c = [iso(L.x, L.y), iso(L.x + L.w, L.y), iso(L.x, L.y + L.d), iso(L.x + L.w, L.y + L.d)];
  const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
  const vb = { x: Math.min(...xs) - 14, y: Math.min(...ys) - 70, w: Math.max(...xs) - Math.min(...xs) + 28, h: Math.max(...ys) - Math.min(...ys) + 84 };
  return svgDoc(buildingSvg({ id, level: 3, state: 85, works: null, ...a }, colors, light), vb);
}

const card = (title: string, svg: string, w = 260) => `<figure style="margin:0;width:${w}px"><div style="background:#e9eef1;border-radius:8px;padding:6px">${svg}</div><figcaption>${title}</figcaption></figure>`;
const page = (title: string, body: string) => `<!doctype html><meta charset="utf-8"><title>${title}</title><style>body{font:13px system-ui;margin:16px;background:#fafafa;color:#222}h1{font-size:18px}h2{font-size:15px;margin:18px 0 8px}.row{display:flex;flex-wrap:wrap;gap:12px}figcaption{margin-top:4px;color:#555}svg{display:block;width:100%;height:auto}</style><h1>${title}</h1>${body}`;

// Planche 1 : campus aux trois lumières, et un campus fatigué avec chantier.
const p1 = page('Planche 1 · Campus', `<div class="row">${card('Matin (lundi des briefings)', campus('matin'), 420)}${card('Journée', campus('journee'), 420)}${card('Soir de match', campus('soir'), 420)}${card('Campus fatigué : centre usé (30), académie en chantier (40 %)', campus('journee', { entrainement: { state: 30 }, academie: { state: 50, works: { progress: 0.4, kind: 'renovation' } }, stade: { state: 55 } }), 420)}</div>`);

// Planche 2 : chaque bâtiment, niveaux 1/3/5, usure, chantier.
let rows = '';
for (const id of IDS) {
  rows += `<h2>${id}</h2><div class="row">`;
  for (const lv of [1, 3, 5]) rows += card(`niveau ${lv}`, single(id, { level: lv }), 200);
  rows += card('usé (25/100)', single(id, { state: 25 }), 200);
  rows += card('chantier 10 %', single(id, { works: { progress: 0.1, kind: 'renovation' } }), 200);
  rows += card('chantier 80 %', single(id, { works: { progress: 0.8, kind: 'renovation' } }), 200);
  rows += card('soir', single(id, {}, 'soir'), 200);
  rows += '</div>';
}
const p2 = page('Planche 2 · Bâtiments et états', rows);

// Planche 3 : personnages, rôles et humeurs.
const moods: Mood[] = ['content', 'neutre', 'inquiet', 'contrarie'];
const roles = ['COACH', 'DS', 'DAF', 'DG', 'SCOUT', 'COM', 'player', 'supporter'] as const;
let figs = '';
for (const r of roles) {
  figs += `<h2>${r}</h2><div class="row">`;
  for (const m of moods) figs += card(m, svgDoc(figureSvg(`${r}-1`, r === 'player' ? 19 : 47, r, m, colors), { x: 0, y: 0, w: 32, h: 72 }), 96);
  for (const s of ['a', 'b', 'c']) figs += card(`visage ${s}`, svgDoc(figureSvg(`${r}-${s}`, r === 'player' ? 22 : 58, r, 'neutre', colors), { x: 0, y: 0, w: 32, h: 72 }), 96);
  figs += '</div>';
}
const p3 = page('Planche 3 · Personnages et humeurs', figs);

const files = { 'planche-1-campus': p1, 'planche-2-batiments': p2, 'planche-3-personnages': p3 };
for (const [n, html] of Object.entries(files)) writeFileSync(`${OUT}${n}.html`, html);

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 });
for (const n of Object.keys(files)) {
  await pg.goto(`file://${OUT}${n}.html`);
  await pg.screenshot({ path: `${OUT}${n}.png`, fullPage: true });
}
await browser.close();
console.log('ok', Object.keys(files));
