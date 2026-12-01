/**
 * Transformation v2 · lot B : la journée du président, vérifiée dans le navigateur.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-journee.cjs
 * 1 la journée a une identité et trois moments · 2 on passe à l'après-midi puis au soir, la scène suit (lumière,
 * présents) · 3 le soir, tout le monde est rentré : on prend rendez-vous · 4 promesse sur un dossier, suivie dans la
 * journée · 5 « Terminer la journée » : le lendemain matin, le rendez-vous a lieu et entre au journal.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4197;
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
    const shot = async (name) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); return p.screenshot({ path: path.join(OUT, `journee-${W}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };
    const noHScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    const part = () => p.locator('[data-testid=day-strip]').getAttribute('data-part');

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-campus.json'));
    await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
    await p.reload();
    await p.waitForSelector('[data-testid=day-strip]', { timeout: 30000 });
    await p.waitForTimeout(300);
    await closeSheets();
    await p.$eval('[data-testid=tab-campus]', (b) => b.click());
    await p.waitForSelector('[data-testid=campus-scene]');

    // 1. La journée.
    const label = (await p.locator('[data-testid=day-strip] h2').textContent())?.trim();
    check(!!label && label.length > 3, `1. la journée a une identité : « ${label} »`);
    check(await p.locator('[data-testid=day-strip] [data-moment]').count() === 3, '1. trois moments : matin, après-midi, soir');
    check(await part() === 'am', '1. on commence le matin');
    check(await noHScroll(), '1. pas de défilement horizontal');
    await p.locator('[data-testid=day-strip]').scrollIntoViewIfNeeded();
    await shot('matin');
    const presentAm = await p.locator('.cs-person[data-person]').count();

    // 2. Après-midi, puis soir.
    await p.locator('[data-testid=next-moment]').click();
    await p.waitForTimeout(300);
    check(await part() === 'pm', '2. après-midi');
    check(/après-midi/i.test((await p.locator('[data-testid=campus-scene] h2').textContent()) ?? ''), '2. le campus suit le moment de la journée');
    await p.locator('[data-testid=next-moment]').click();
    await p.waitForTimeout(300);
    check(await part() === 'eve', '2. soir');
    const presentEve = await p.locator('.cs-person[data-person]').count();
    const homeMatch = /Jour de match/.test(label ?? '');
    check(homeMatch ? presentEve > 0 : presentEve < presentAm, `3. le soir, ${presentEve} responsable(s) au club contre ${presentAm} le matin`);
    check(/Terminer la journée/.test((await p.locator('[data-testid=next-moment]').textContent()) ?? ''), '2. le soir, on peut terminer la journée');
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await shot('soir');

    // 3. Un absent : on prend rendez-vous.
    const absent = await p.locator('[data-person-card][data-present="0"]').first().getAttribute('data-person-card');
    check(!!absent, `3. une personne absente dans la liste : ${absent}`);
    await p.locator(`[data-person-card=${absent}]`).click();
    await p.waitForSelector('[data-testid=conversation]');
    check(await p.locator('[data-testid=conversation] [data-choice=meet]').count() === 0, '3. on ne reçoit pas un absent');
    check(await p.locator('[data-testid=conversation] [data-choice=book]').count() === 1, '3. on peut lui proposer un rendez-vous');
    await p.locator('[data-testid=conversation] [data-choice=book]').click();
    await p.waitForTimeout(250);
    const booked = (await p.locator('[data-testid=command-outcome]').textContent()) ?? '';
    check(/Rendez-vous pris/.test(booked), `3. ${booked.replace(/\s+/g, ' ').slice(15, 90)}`);
    await shot('rendez-vous');
    await closeSheets();

    // 4. Promesse sur le dossier de l'entraîneur.
    await p.locator('[data-person-card=COACH]').click();
    await p.waitForSelector('[data-testid=conversation]');
    if (await p.locator('[data-testid=conversation] [data-choice=promise]').count()) {
      await p.locator('[data-testid=conversation] [data-choice=promise]').click();
      await p.waitForTimeout(250);
      check(/prend note/.test((await p.locator('[data-testid=command-outcome]').textContent()) ?? ''), '4. promesse faite à l’entraîneur');
      await closeSheets();
      check(/Promis à/.test((await p.locator('[data-testid=day-strip]').textContent()) ?? ''), '4. la promesse est suivie dans la journée');
    } else check(false, '4. l’entraîneur a un dossier ouvert : on peut lui promettre une décision');
    await closeSheets();

    // 5. Le lendemain matin, le rendez-vous a lieu.
    const d0 = (await p.locator('.topbar').textContent()) ?? '';
    await p.locator('[data-testid=next-moment]').click();
    await p.waitForTimeout(800);
    await closeSheets();
    check(await part() === 'am', '5. le lendemain commence le matin');
    check(((await p.locator('.topbar').textContent()) ?? '') !== d0, '5. la date a avancé');
    const jr = await p.locator('.rc-entry, .rc-journal li').filter({ hasText: /Rendez-vous avec/ }).count();
    check(jr >= 1, '5. le rendez-vous a eu lieu et figure au journal');
    await p.locator('[data-testid=day-strip]').scrollIntoViewIfNeeded();
    await shot('lendemain');
    check(errors.length === 0, `aucune erreur dans la page (${errors.length})`);
    if (errors.length) console.log(errors.join('\n'));
  } catch (e) {
    console.error(e); failed++;
  } finally {
    await browser.close();
    if (server) { try { process.kill(-server.pid); } catch {} }
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})();
