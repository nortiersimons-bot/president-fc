/**
 * Transformation v2 · lot H : sauvegardes et premiers pas, vérifiés dans le navigateur (interface par lieux).
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-sauvegardes.cjs
 * 1 nouvelle partie : la carte « Premiers pas » est là, à 0 sur 5 · 2 avancer d'un moment coche « Faire avancer la
 * journée » (le moteur l'a enregistré, pas un clic d'écran) · 3 fermer et rouvrir le navigateur : la partie et la
 * carte reprennent à l'identique · 4 export puis import dans un navigateur vierge : même date, même progression ·
 * 5 « Masquer » : la carte disparaît et ne revient pas après rechargement · 6 anciennes sauvegardes (0.39, 0.42 et
 * une partie récente) : elles s'ouvrent dans le bureau, sans erreur, et sans premiers pas inventés.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 4211;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-transformation');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
let failed = 0, n = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

async function waitForServer() {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('Serveur injoignable');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = process.env.NO_SERVER ? null : spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const errors = [];
  const dirs = [];
  const open = async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-sav-'));
    dirs.push(dir);
    return openAt(dir);
  };
  const openAt = async (dir) => {
    const ctx = await chromium.launchPersistentContext(dir, { viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 768, acceptDownloads: true });
    const p = ctx.pages()[0] || (await ctx.newPage());
    p.setDefaultTimeout(10000);
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    return { ctx, p, dir };
  };
  const closeSheets = async (p) => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click().catch(() => {}); await p.waitForTimeout(150); } };
  const shot = async (p, name) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); return p.screenshot({ path: path.join(OUT, `sauvegardes-${W}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
  const dateOf = (p) => p.locator('.topbar .tb-id .small').textContent();
  const card = (p) => p.locator('[data-testid=first-steps]');
  const doneOf = async (p, id) => (await p.locator(`[data-testid=first-steps] li[data-step=${id}]`).getAttribute('class'))?.includes('done');
  const counter = async (p) => (await p.locator('[data-testid=first-steps] .p5-h small').textContent())?.trim();
  const home = async (p) => { const b = p.locator('.p5-nav [data-place=bureau]'); if (await b.isVisible().catch(() => false)) { await b.click(); await p.waitForTimeout(200); } const s = p.locator('.p5-sections [data-section=home]'); if (await s.count()) { await s.click(); await p.waitForTimeout(200); } };
  try {
    await waitForServer();

    // 1. Nouvelle partie.
    let { ctx, p, dir } = await open();
    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('[data-testid=wizard-steps]', { timeout: 30000 });
    await p.click('[data-testid=wizard-steps] button:has-text("Scénario")');
    await p.waitForTimeout(150);
    await p.click('[data-testid=wizard-steps] button:has-text("Club")');
    await p.waitForTimeout(150);
    await p.click('text=Standard de Liège');
    await p.click('text=Continuer avec Standard de Liège');
    await p.click('text=/(Présider|Reprendre) Standard de Liège/');
    await p.waitForSelector('[data-testid=day-strip]', { timeout: 60000 });
    await p.waitForTimeout(400);
    await closeSheets(p);
    await home(p);
    check(await card(p).count() === 1, '1. nouvelle partie : la carte « Premiers pas » est sur le bureau');
    check(await counter(p) === '0/5', `1. rien n'est coché d'avance (${await counter(p)})`);
    check(await p.locator('[data-testid=first-steps] li').count() === 5, '1. cinq gestes');
    check(await p.locator('[data-testid=first-steps] button:has-text("Y aller")').count() === 5, '1. chaque geste dit où aller');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '1. pas de défilement horizontal');
    await card(p).scrollIntoViewIfNeeded();
    await shot(p, 'premiers-pas');

    // 2. Avancer d'un moment.
    await p.locator('[data-testid=next-moment]').click();
    await p.waitForSelector('.busy', { state: 'detached', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(400);
    await closeSheets(p);
    await home(p);
    check(await doneOf(p, 'journee'), '2. « Faire avancer la journée » coché après le passage à l’après-midi');
    check(await counter(p) === '1/5', `2. progression ${await counter(p)}`);
    // « Y aller » mène au bon endroit.
    await p.locator('[data-testid=first-steps] li[data-step=agenda] button').click();
    await p.waitForTimeout(300);
    check(await p.locator('.p5-sections [data-section=agenda].on, .p5-sections [data-section=agenda][aria-current]').count() > 0 || await p.locator('[data-testid=agenda-week], .ag-week, .agenda').count() > 0, '2. « Y aller » ouvre l’agenda');
    await home(p);
    const date1 = await dateOf(p);

    // 3. Fermer et rouvrir le navigateur.
    await ctx.close();
    ({ ctx, p } = await openAt(dir));
    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('[data-testid=day-strip]', { timeout: 30000 });
    await p.waitForTimeout(300);
    await closeSheets(p);
    await home(p);
    check(await dateOf(p) === date1, `3. reprise après fermeture : même date (${date1})`);
    check(await p.locator('[data-testid=day-strip]').getAttribute('data-part') === 'pm', '3. reprise au même moment de la journée (après-midi)');
    check(await counter(p) === '1/5', '3. les premiers pas reprennent où ils en étaient');

    // 4. Export, puis import dans un navigateur vierge.
    await p.click('button[aria-label=Menu]');
    await p.waitForTimeout(400);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Exporter (fichier)')]);
    const exported = path.join(dir, 'export.json.gz');
    await dl.saveAs(exported);
    check(dl.suggestedFilename().endsWith('.json.gz'), `4. export ${dl.suggestedFilename()}`);
    await closeSheets(p);
    const o2 = await open();
    await o2.p.goto(`${BASE}?ui=b`);
    await o2.p.waitForSelector('[data-testid=wizard-steps], input[type=file][accept*=json]', { state: 'attached', timeout: 30000 });
    await o2.p.setInputFiles('input[type=file][accept*=json]', exported);
    await o2.p.waitForSelector('[data-testid=day-strip]', { timeout: 30000 });
    await o2.p.waitForTimeout(400);
    await closeSheets(o2.p);
    await home(o2.p);
    check(await dateOf(o2.p) === date1, `4. import dans un navigateur vierge : même date (${await dateOf(o2.p)})`);
    check(await counter(o2.p) === '1/5', '4. import : même progression des premiers pas');
    await o2.ctx.close();

    // 5. Masquer.
    await p.locator('[data-testid=first-steps] button:has-text("Masquer")').click();
    await p.waitForTimeout(400);
    check(await card(p).count() === 0, '5. « Masquer » retire la carte');
    await p.reload();
    await p.waitForSelector('[data-testid=day-strip]', { timeout: 30000 });
    await p.waitForTimeout(300);
    await closeSheets(p);
    await home(p);
    check(await card(p).count() === 0, '5. elle ne revient pas après rechargement');
    await ctx.close();

    // 6. Anciennes sauvegardes.
    for (const [file, label] of [['v039-president.json', '0.39'], ['bel-proprietaire.json', '0.42'], ['bel-monde.json', 'lot G']]) {
      const o = await open();
      const before = errors.length;
      await o.p.goto(`${BASE}?ui=b`);
      await o.p.waitForSelector('input[type=file][accept*=json]', { state: 'attached', timeout: 30000 });
      await o.p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', file));
      await o.p.waitForSelector('[data-testid=day-strip], .p5-cc', { timeout: 30000 });
      await o.p.reload();
      await o.p.waitForSelector('[data-testid=day-strip], .p5-cc', { timeout: 30000 });
      await o.p.waitForTimeout(400);
      await closeSheets(o.p);
      await home(o.p);
      const v = JSON.parse(fs.readFileSync(path.join(__dirname, 'demo', file), 'utf8')).engineVersion ?? '?';
      check(await o.p.locator('.p5-cc').count() === 1, `6. sauvegarde ${label} (${v}) : le bureau s’ouvre`);
      check(await card(o.p).count() === 0, `6. sauvegarde ${label} : pas de premiers pas inventés`);
      check(await o.p.locator('.error').count() === 0, `6. sauvegarde ${label} : aucun message d’erreur`);
      // Elle continue à vivre : un moment de plus.
      await o.p.locator('[data-testid=next-moment]').click().catch(() => {});
      await o.p.waitForSelector('.busy', { state: 'detached', timeout: 60000 }).catch(() => {});
      await o.p.waitForTimeout(300);
      check(errors.length === before, `6. sauvegarde ${label} : on peut continuer à jouer sans erreur`);
      if (label === '0.39') await shot(o.p, 'ancienne-039');
      await o.ctx.close();
    }
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors.slice(0, 3).join(' | ')}` : ''}`);
  } catch (e) {
    check(false, `exception : ${e.message}`);
  } finally {
    if (server) { try { process.kill(-server.pid); } catch {} }
    for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  }
  console.log(failed ? `${failed} échec(s)` : 'Tout est vert');
  process.exit(failed ? 1 : 0);
})();
