/**
 * Transformation v2 · lot A : chaîne des illustrations générées, vérifiée dans le navigateur.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-images.cjs
 *
 * Une illustration factice (gabarit) est servie à la place de public/art/ par interception réseau :
 * 1 sans manifeste ou avec une entrée incomplète, le campus garde son dessin SVG ;
 * 2 avec une entrée complète, l'image s'affiche et la scène s'appuie sur sa géométrie (bâtiments touchables,
 *   personnes à leur poste, zones de 44 px sans chevauchement, tout dans le cadre) ;
 * 3 le format portrait est choisi sur téléphone, le paysage sur grand écran.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4191;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-transformation');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
let failed = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

async function waitForServer() {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('Serveur injoignable');
}

/** Gabarit : six blocs et un terrain, aux positions déclarées dans le manifeste. */
const B = {
  stade: [[80, 120], [420, 120], [420, 330], [80, 330]],
  entrainement: [[480, 90], [900, 90], [900, 280], [480, 280]],
  bureaux: [[60, 400], [240, 400], [240, 540], [60, 540]],
  academie: [[300, 400], [520, 400], [520, 540], [300, 540]],
  medical: [[580, 380], [720, 380], [720, 500], [580, 500]],
  boutique: [[780, 380], [920, 380], [920, 500], [780, 500]],
};
const centre = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
function fixtureSvg(w, h, tint) {
  const blocks = Object.entries(B).map(([k, pts]) => `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${tint}" stroke="#333" stroke-width="3"/><text x="${centre(pts)[0]}" y="${centre(pts)[1]}" font-size="22" text-anchor="middle" font-family="sans-serif">${k}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#cfe3c4"/>${blocks}</svg>`;
}
function entry(src, complete = true) {
  const e = {
    src, w: 1000, h: 600, personHeight: 56,
    zones: B,
    tops: Object.fromEntries(Object.entries(B).map(([k, pts]) => [k, [centre(pts)[0], pts[0][1] + 10]])),
    posts: Object.fromEntries(Object.entries(B).map(([k, pts]) => [k, [centre(pts)[0], pts[2][1] + 24]])),
    pitch: [600, 260],
  };
  if (!complete) delete e.posts.boutique;
  return e;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = process.env.NO_SERVER ? null : spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitForServer();
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 768, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    let manifest = null; // null : 404, comme quand aucune image n'a encore été livrée
    let imageHits = [];
    await p.route('**/art/manifest.json', (r) => (manifest ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(manifest) }) : r.fulfill({ status: 404, body: '' })));
    await p.route('**/art/gabarit-*.svg', (r) => { imageHits.push(r.request().url()); r.fulfill({ contentType: 'image/svg+xml', body: fixtureSvg(1000, 600, r.request().url().includes('portrait') ? '#e9d8a6' : '#a6c8e9') }); });
    const load = async () => {
      await p.reload();
      await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
      await p.waitForTimeout(500);
      for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) break; await x.first().click(); await p.waitForTimeout(150); }
    };

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-campus.json'));
    await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });

    // 1. Aucune image livrée : dessin SVG.
    await load();
    check(await p.locator('.cs-svg').getAttribute('data-art-mode') === 'svg', '1. sans manifeste, le campus garde son dessin SVG');
    manifest = { version: 1, images: { 'campus-journee-portrait': entry('gabarit-portrait.svg', false), 'campus-journee-paysage': entry('gabarit-paysage.svg', false) } };
    await load();
    check(await p.locator('.cs-svg').getAttribute('data-art-mode') === 'svg', '1. entrée incomplète (un poste manque) : dessin SVG conservé');

    // 2. Entrée complète : l'image et sa géométrie.
    manifest = { version: 1, images: { 'campus-journee-portrait': entry('gabarit-portrait.svg'), 'campus-journee-paysage': entry('gabarit-paysage.svg') } };
    imageHits = [];
    await load();
    check(await p.locator('.cs-svg').getAttribute('data-art-mode') === 'image', '2. entrée complète : l’illustration remplace le dessin');
    const key = await p.locator('.cs-svg image[data-art]').getAttribute('data-art');
    const want = W <= 600 ? 'campus-journee-portrait' : 'campus-journee-paysage';
    check(key === want, `3. format choisi pour ${W}px : ${key}`);
    check(imageHits.length > 0, `2. image demandée au serveur (${imageHits.length})`);
    check(await p.locator('[data-building]').count() === 6, '2. six bâtiments touchables sur l’illustration');
    const fit = await p.evaluate(() => {
      const svg = document.querySelector('.cs-svg').getBoundingClientRect();
      const inside = (r) => r.left >= svg.left - 1 && r.right <= svg.right + 1 && r.top >= svg.top - 1 && r.bottom <= svg.bottom + 1;
      const hits = [...document.querySelectorAll('.cs-person > .cs-hit')].map((e) => e.getBoundingClientRect());
      let overlap = 0;
      for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) { const a = hits[i], b = hits[j]; if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) overlap++; }
      const els = [...document.querySelectorAll('[data-building] .cs-hit, .cs-person > g')];
      return { n: hits.length, overlap, out: els.filter((e) => !inside(e.getBoundingClientRect())).length, minHit: Math.min(...hits.map((r) => Math.min(r.width, r.height))), svgW: svg.width, vw: innerWidth };
    });
    check(fit.n >= 4 && fit.overlap === 0, `2. ${fit.n} personnes à leur poste, aucune zone ne se recouvre (${fit.overlap})`);
    check(fit.minHit >= 43.5, `2. zones tactiles ≥ 44 px (${Math.round(fit.minHit)} px)`);
    check(fit.out === 0 && fit.svgW <= fit.vw, `2. tout tient dans le cadre (${fit.out} hors cadre)`);
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(OUT, `${W}-images-gabarit.png`) });
    // Chaque bâtiment garde un endroit touchable qui n'est pas couvert par une personne.
    const free = await p.evaluate(() => {
      const out = {};
      for (const g of document.querySelectorAll('[data-building]')) {
        const r = g.querySelector('.cs-hit').getBoundingClientRect();
        out[g.dataset.building] = null;
        for (let fy = 0.05; fy < 1 && !out[g.dataset.building]; fy += 0.1) for (let fx = 0.05; fx < 1; fx += 0.1) {
          const x = r.left + r.width * fx, y = r.top + r.height * fy;
          if (document.elementFromPoint(x, y)?.closest('[data-building]') === g) { out[g.dataset.building] = [x, y]; break; }
        }
      }
      return out;
    });
    const blocked = Object.entries(free).filter(([, v]) => !v).map(([k]) => k);
    check(blocked.length === 0, `2. chaque bâtiment a une zone touchable libre (${blocked.join(', ') || 'tous'})`);
    if (free.academie) await p.mouse.click(free.academie[0], free.academie[1]);
    check(await p.locator('[data-testid=scene-building]').isVisible(), '2. toucher un bloc de l’illustration ouvre la fiche du lieu');
    check(errors.length === 0, `aucune erreur dans la page (${errors.length})`);
    if (errors.length) console.log(errors.join('\n'));
  } catch (e) {
    console.error(e); failed++;
  } finally {
    await browser.close();
    if (server) { try { process.kill(-server.pid); } catch {} }
  }
  console.log(failed ? `${failed} vérification(s) en échec` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})();
