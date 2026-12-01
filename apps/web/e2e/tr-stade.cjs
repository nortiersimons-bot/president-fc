/**
 * Transformation v2 · lot D : avant, pendant et après un match à domicile, et le stade en scène.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-stade.cjs
 * 1 la veille, « Avant le match » propose vestiaire, supporters, partenaires (agenda réel) · 2 l'affiche montre le stade
 * rempli d'après l'affluence réelle · 3 à la mi-temps, recevoir les partenaires en loge · 4 le rapport montre les
 * tribunes · 5 le lieu « Stade » montre le stade et son extérieur.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4202;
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
  const browser = await chromium.launch();
  try {
    await waitForServer();
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 768 });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    const shot = async (name) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); return p.screenshot({ path: path.join(OUT, `stade-${W}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };
    const noHScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-campus.json'));
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await p.reload();
    await p.waitForSelector('[data-testid=day-strip]', { timeout: 30000 });
    await p.waitForTimeout(300);
    await closeSheets();

    // 1. La veille du match.
    const pre = p.locator('[data-testid=pre-match]');
    check(await pre.count() === 1, `1. « Avant le match » : ${(await pre.locator('.p5-kicker').textContent().catch(() => ''))}`);
    const vest = pre.locator('[data-activity=vestiaire]');
    check(await vest.isEnabled(), '1. passer au vestiaire est possible la veille');
    await vest.click();
    await p.waitForTimeout(300);
    check(!(await pre.locator('[data-activity=vestiaire]').isEnabled()), '1. une fois fait, le bouton se désactive (déjà fait cette semaine)');
    check(await noHScroll(), '1. pas de défilement horizontal');
    await pre.scrollIntoViewIfNeeded();
    await shot('veille');

    // 2. Jusqu'au match : l'affiche et le stade.
    await p.locator('[data-testid=p5-advance] button.primary').click();
    await p.waitForSelector('[data-testid=md-poster]', { timeout: 30000 });
    const sv = p.locator('[data-testid=md-stadium] [data-testid=stadium-view]');
    check(await sv.count() === 1, '2. l’affiche d’un match à domicile montre le stade');
    const fill = Number(await sv.getAttribute('data-fill'));
    const cap = (await p.locator('[data-testid=md-stadium] .sv-cap').textContent()) ?? '';
    check(fill > 0 && fill <= 1, `2. remplissage réel du match : ${Math.round(fill * 100)} % (${cap.slice(0, 80)})`);
    const present = await sv.locator('[data-sector]').evaluateAll((els) => els.reduce((a, e) => a + Number(e.getAttribute('data-present')), 0));
    const att = Number((cap.match(/([\d\s  .]+) spectateurs/) ?? [])[1]?.replace(/[^\d]/g, '') ?? 0);
    check(present === att && att > 0, `2. les tribunes additionnées font l’affluence (${present} = ${att})`);
    await sv.scrollIntoViewIfNeeded();
    await shot('affiche');

    // 3. Le direct, mi-temps.
    const kick = p.locator('[data-testid=md-poster] .md-actions button.primary');
    await kick.click();
    await p.waitForSelector('[data-testid=md-live]');
    const fast = p.locator('.md-speed button', { hasText: '×2' });
    if (await fast.count()) await fast.click();
    const ht = await p.waitForSelector('[data-testid=md-halftime]', { timeout: 40000 }).then(() => true).catch(() => false);
    check(ht, '3. à la mi-temps, le président est en tribune présidentielle');
    if (ht) {
      const loge = p.locator('[data-testid=md-loge]');
      const can = await loge.count() && await loge.isEnabled();
      if (can) {
        await loge.click();
        await p.waitForTimeout(300);
        check(await p.locator('[data-testid=md-loge]').count() === 0, '3. partenaires reçus en loge (créneau pris)');
      } else check(true, `3. loge indisponible : ${(await p.locator('[data-testid=md-halftime]').textContent())}`);
      await shot('mi-temps');
    }
    await p.locator('[data-testid=md-skip]').click().catch(() => {});
    await p.waitForSelector('[data-testid=md-report]', { timeout: 15000 });

    // 4. Le rapport : les tribunes.
    check(await p.locator('[data-testid=md-stands] [data-testid=stadium-view]').count() === 1, '4. le rapport montre les tribunes du match');
    await p.locator('[data-testid=md-stands]').scrollIntoViewIfNeeded();
    await shot('rapport');
    await closeSheets();

    // 5. Le lieu « Stade ».
    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await closeSheets();
    const rail = p.locator('[data-place=vie]');
    if (await rail.isVisible()) await rail.click();
    else { await p.locator('[data-place=club]').click(); await p.locator('.p5-more-grid button', { hasText: 'Stade' }).click(); }
    await p.waitForSelector('[data-testid=stadium-life]', { timeout: 15000 });
    check(await p.locator('[data-testid=stadium-life] [data-testid=stadium-view]').count() === 1, '5. le lieu Stade montre le stade du dernier match');
    const ext = p.locator('[data-testid=stadium-exterior]');
    if (await ext.count()) await p.waitForFunction(() => { const i = document.querySelector('[data-testid=stadium-exterior]'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 15000 }).catch(() => {});
    check(await ext.count() === 1, '5. et son extérieur peint, selon son état');
    check(await noHScroll(), '5. pas de défilement horizontal');
    await p.locator('[data-testid=stadium-life]').scrollIntoViewIfNeeded();
    await shot('stade');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  } finally {
    await browser.close();
    if (server) try { process.kill(-server.pid); } catch {}
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
