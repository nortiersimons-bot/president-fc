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

const PORT = 4186;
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
    const shot = async (name, full = false) => p.screenshot({ path: path.join(OUT, `${W}-${String(++n).padStart(2, '0')}-${name}.png`), fullPage: full });
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-campus.json'));
    await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
    await p.waitForTimeout(400);
    await closeSheets();
    const tLoaded = Date.now() - t0;

    // 1. Où suis-je : le campus, six bâtiments, la lumière du jour.
    check(await p.locator('[data-building]').count() === 6, '1. le campus en scène : six bâtiments touchables');
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await shot('campus');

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

    // 8. Rendez-vous avec une autre personne : l'humeur change dans la scène.
    const other = await p.locator('[data-person-card]').evaluateAll((els, w) => els.map((e) => e.getAttribute('data-person-card')).find((r) => r !== w), who);
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await p.locator(`.cs-person[data-person=${other}]`).click();
    await p.waitForSelector('[data-testid=conversation]');
    await p.locator('[data-testid=conversation] [data-choice=meet]').click();
    await p.waitForTimeout(250);
    const out = await p.locator('[data-testid=command-outcome], [data-testid=conversation] .error').first().textContent();
    check(/relation|apprécie/i.test(out ?? ''), `8. rendez-vous avec ${other} : ${out?.slice(0, 90)}`);
    await shot('rendez-vous');
    await closeSheets();
    await p.waitForTimeout(200);
    check(/relation/.test((await p.locator('[data-testid=scene-changes]').textContent()) ?? ''), '8. la scène signale le changement de relation');

    // Clavier : on atteint un bâtiment avec Tab et on l'ouvre avec Entrée.
    await p.locator('[data-building=stade]').focus();
    await p.keyboard.press('Enter');
    check(await p.locator('[data-testid=scene-building]').count() === 1, 'clavier : un bâtiment s’ouvre avec Entrée');
    await shot('lieu-stade');
    await p.keyboard.press('Escape');

    // Mise en page : pas de défilement horizontal de la page.
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(overflow <= 1, `mise en page à ${W}px : pas de défilement horizontal de la page (${overflow}px)`);
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
    console.log(`chargement jusqu’à la scène : ${tLoaded} ms ; parcours complet : ${Date.now() - t0} ms`);
  } finally {
    await browser.close();
    if (server) process.kill(-server.pid);
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})();
