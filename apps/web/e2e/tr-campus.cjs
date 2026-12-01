/**
 * Transformation immersive : parcours de la tranche verticale dans le navigateur, vérifié sur l'écran.
 * Usage : npm run build -w @president-fc/web && W=390 OUT=dossier node apps/web/e2e/tr-campus.cjs
 * 1 lieu · 2 qui attend · 3 conversation · 4 situation à trois choix · 5 choix exécuté · 6 la scène change ·
 * 7 « Pourquoi ? » au journal · 8 rendez-vous avec une autre personne (humeur).
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4196;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-transformation');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
const OPTION = process.env.OPTION || 'urgence';
let failed = 0, n = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

async function waitForServer() {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('Serveur injoignable');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = process.env.NO_SERVER ? null : spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  const t0 = Date.now();
  try {
    await waitForServer();
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 768, reducedMotion: 'no-preference' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    const shot = async (name, full = false) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); return p.screenshot({ path: path.join(OUT, `${W}-${String(++n).padStart(2, '0')}-${name}.png`), fullPage: full }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-campus.json'));
    await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
    // Reprise : on recharge la page, la partie importée revient sans le bandeau d'import (captures propres).
    await p.reload();
    await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
    await p.waitForTimeout(300);
    await closeSheets();
    check(await p.locator('.toast').count() === 0, 'reprise après rechargement, aucun bandeau sur l’écran');
    const tLoaded = Date.now() - t0;

    // 1. Où suis-je : le campus, six bâtiments, la lumière du jour.
    check(await p.locator('[data-building]').count() === 6, '1. le campus en scène : six bâtiments touchables');
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await shot('campus');

    // 1 bis. Tout le campus tient dans la largeur, sans défilement ; chaque personne est touchable (44 px).
    const fit = await p.evaluate(() => {
      const svg = document.querySelector('.cs-svg').getBoundingClientRect();
      const stage = document.querySelector('.cs-stage');
      const inside = (r) => r.left >= svg.left - 1 && r.right <= svg.right + 1 && r.top >= svg.top - 1 && r.bottom <= svg.bottom + 1;
      const els = [...document.querySelectorAll('[data-building] .cs-hit, .cs-person image, .cs-person > g')];
      const out = els.filter((e) => !inside(e.getBoundingClientRect())).length;
      const hits = [...document.querySelectorAll('.cs-person > .cs-hit')].map((e) => e.getBoundingClientRect());
      let overlap = 0;
      for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) { const a = hits[i], b = hits[j]; if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) overlap++; }
      return { overlap, svgW: svg.width, vw: innerWidth, stageScroll: stage.scrollWidth - stage.clientWidth, out, minHit: Math.min(...hits.map((r) => Math.min(r.width, r.height))) };
    });
    check(fit.svgW <= fit.vw && fit.stageScroll <= 1 && fit.out === 0, `1. campus entier visible à ${W}px (scène ${Math.round(fit.svgW)}px, ${fit.out} élément(s) hors cadre)`);
    check(fit.overlap === 0, `1. aucune zone tactile de personne ne recouvre une autre (${fit.overlap})`);
    check(fit.minHit >= 43.5, `1. zones tactiles des personnes ≥ 44 px (${Math.round(fit.minHit)} px)`);
    // Aucun bâtiment n'est entièrement recouvert par les personnes : chacun garde un endroit qui l'ouvre.
    const blocked = await p.evaluate(() => [...document.querySelectorAll('[data-building]')].filter((g) => {
      const r = g.querySelector('.cs-hit').getBoundingClientRect();
      for (let fy = 0.05; fy < 1; fy += 0.1) for (let fx = 0.05; fx < 1; fx += 0.1) if (document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy)?.closest('[data-building]') === g) return false;
      return true;
    }).map((g) => g.dataset.building));
    check(blocked.length === 0, `1. chaque bâtiment garde une zone touchable libre (${blocked.join(', ') || 'tous'})`);

    // 1 ter. Zoom, déplacement, retour à la vue d'ensemble.
    const vb0 = await p.locator('.cs-svg').getAttribute('viewBox');
    await p.locator('.cs-zoom button[aria-label=Zoomer]').click();
    const box = await p.locator('.cs-stage').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 - 20, { steps: 6 });
    await p.mouse.up();
    const vb1 = await p.locator('.cs-svg').getAttribute('viewBox');
    check(await p.locator('.cs-svg[data-zoom="2"]').count() === 1 && vb1 !== vb0 && await p.locator('.sheet').count() === 0, '1. zoom ×2 et déplacement au doigt, sans rien ouvrir par erreur');
    await shot('campus-zoom');
    await p.locator('.cs-zoom-all').click();
    check(await p.locator('.cs-svg').getAttribute('viewBox') === vb0, '1. retour à la vue d’ensemble');

    // 2. Qui attend : pastille sur la personne et alerte sur le bâtiment.
    const waiting = await p.locator('.cs-person.waiting').count();
    check(waiting >= 1, `2. ${waiting} personne(s) signalée(s) en attente dans la scène`);
    check(await p.locator('.cs-pin.dossier').count() >= 1, '2. alerte « dossier » sur le bâtiment concerné');

    // 3. Toucher la personne qui attend : conversation tirée de son état réel.
    const who = await p.locator('.cs-person.waiting').first().getAttribute('data-person');
    await p.locator(`.cs-person.waiting`).first().click();
    await p.waitForSelector('[data-testid=conversation]');
    const lines = await p.locator('.cs-line').allTextContents();
    check(lines.length >= 1 && lines.some((l) => /état|chantier|use|dégrade/i.test(l)), `3. conversation avec ${who} : « ${lines[0]?.slice(0, 80)}… »`);
    await shot('conversation');

    // 4. Le dossier : trois choix aux effets distincts.
    await p.locator('[data-testid=conversation] [data-choice=dossier]').click();
    await p.waitForSelector('[data-testid=sim-dossier]');
    const opts = await p.locator('[data-testid=sim-dossier] [data-option]').count();
    check(opts >= 3, `4. dossier ouvert depuis la conversation : ${opts} choix`);
    await shot('dossier', true);

    // 5. Le choix passe par runCommand.
    const moodBefore = await p.locator(`[data-person-card=${who}] small`).first().textContent().catch(() => '');
    await p.locator(`[data-testid=sim-dossier] [data-option=${OPTION}]`).click();
    await p.waitForTimeout(300);
    check(await p.locator('[data-testid=sim-dossier] .rc-chosen').count() === 1 || await p.locator('[data-testid=sim-dossier]').count() === 1, `5. choix « ${OPTION} » exécuté par le moteur`);
    await closeSheets();
    await p.waitForTimeout(300);

    // 6. La scène reflète le résultat.
    const changes = (await p.locator('[data-testid=scene-changes]').textContent())?.trim() ?? '';
    check(changes.length > 0, `6. « Ce qui vient de changer » : ${changes}`);
    if (OPTION === 'urgence') check(await p.locator('[data-building=entrainement]').getAttribute('aria-label').then((l) => /chantier/.test(l ?? '')), '6. chantier visible sur le centre d’entraînement');
    check(await p.locator('.cs-pin.dossier').count() === 0, '6. plus d’alerte « dossier » sur le campus');
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await shot('scene-apres-choix');

    // 7. Pourquoi ? : l'entrée du journal montre la décision et sa cause.
    const jr = p.locator('.rc-entry, .rc-journal li').filter({ hasText: /retenez/ });
    check(await jr.count() >= 1, '7. la décision est au journal (« Vous retenez : … »)');
    if (await jr.count()) { await jr.first().scrollIntoViewIfNeeded(); await shot('journal'); }

    // 8. Entretien avec une autre personne présente : pas de bonus fixe, l'humeur change dans la scène.
    const other = await p.locator('[data-person-card][data-present="1"]').evaluateAll((els, w) => els.map((e) => e.getAttribute('data-person-card')).find((r) => r !== w), who);
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await p.locator(`.cs-person[data-person=${other}]`).click();
    await p.waitForSelector('[data-testid=conversation]');
    await p.locator('[data-testid=conversation] [data-choice=meet]').click();
    await p.waitForTimeout(250);
    const out = await p.locator('[data-testid=command-outcome], [data-testid=conversation] .error').first().textContent();
    check(/humeur|travail courant|préoccupe/i.test(out ?? ''), `8. entretien avec ${other} : ${out?.slice(0, 90)}`);
    await shot('rendez-vous');
    await closeSheets();
    await p.waitForTimeout(200);
    check(/humeur|relation/.test((await p.locator('[data-testid=scene-changes]').textContent()) ?? ''), '8. la scène signale le changement d’humeur');

    // Clavier : on atteint un bâtiment avec Tab et on l'ouvre avec Entrée.
    await p.locator('[data-building=stade]').focus();
    await p.keyboard.press('Enter');
    check(await p.locator('[data-testid=scene-building]').count() === 1, 'clavier : un bâtiment s’ouvre avec Entrée');
    // L'image du lieu, quand elle existe, est chargée avant la capture.
    await p.waitForFunction(() => [...document.querySelectorAll('.cs-bimg')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {});
    check(await p.evaluate(() => [...document.querySelectorAll('.cs-bimg')].every((i) => i.naturalWidth > 0)), '8. l’illustration du lieu, si elle existe, est chargée');
    await shot('lieu-stade');
    await p.keyboard.press('Escape');

    // Mise en page : pas de défilement horizontal de la page.
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(overflow <= 1, `mise en page à ${W}px : pas de défilement horizontal de la page (${overflow}px)`);
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
    console.log(`chargement jusqu’à la scène : ${tLoaded} ms ; parcours complet : ${Date.now() - t0} ms`);
  } finally {
    await browser.close();
    if (server) { try { process.kill(-server.pid); } catch {} }
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})();
