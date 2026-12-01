/**
 * Transformation v2 · lot F : le plan de licence. Partie de démonstration (propriétaire de Westerlo, 19/04/2027) :
 * une échéance de transfert a créé des dettes échues à cinq jours de la décision de la Commission des licences.
 * 1 le briefing du bureau le signale · 2 le bureau du DAF sépare trésorerie et fonds propres, avec montant et date ·
 * 3 les options disent ce qu'elles règlent et leurs conséquences des deux côtés · 4 la décision recommandée écarte le
 * refus · 5 la seconde analyse d'un réviseur.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-licence.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4206;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-transformation');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
let failed = 0, n = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

async function waitForServer() {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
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
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    const shot = async (name, loc) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); if (loc) await loc.scrollIntoViewIfNeeded(); return p.screenshot({ path: path.join(OUT, `licence-${W}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };
    const noHScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-licence.json'));
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await p.reload();
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await closeSheets();

    // 1. Le briefing du bureau.
    const brief = (await p.locator('[data-testid=office-briefing]').textContent()) ?? '';
    check(/Licence/.test(brief) && /24\/04/.test(brief), `1. le briefing du jour signale la licence : « ${(brief.match(/Licence[^.]*\./) ?? [''])[0].slice(0, 110)} »`);

    // 2. Bureau du DAF.
    const rail = p.locator('[data-place=finances]');
    if (await rail.isVisible()) await rail.click();
    else { await p.locator('[data-place=club]').click(); await p.locator('.p5-more-grid button', { hasText: 'Finances' }).click(); }
    const ld = p.locator('[data-testid=licence-desk]');
    await ld.waitFor({ timeout: 15000 });
    check(await ld.getAttribute('data-risk') === 'refus', '2. risque affiché : licence en danger');
    const verdict = (await p.locator('[data-testid=licence-verdict]').textContent()) ?? '';
    check(/\d.*€/.test(verdict) && /24\/04/.test(verdict), `2. montant et échéance : « ${verdict} »`);
    check(await p.locator('[data-testid=licence-cash]').count() === 1 && await p.locator('[data-testid=licence-equity]').count() === 1, '2. trésorerie et fonds propres dans deux colonnes distinctes');
    check(/Exigés au .*(au moins|positifs)/.test((await p.locator('[data-testid=licence-equity]').textContent()) ?? ''), '2. les fonds propres exigés à la clôture sont affichés');
    check(await noHScroll(), '2. pas de défilement horizontal');
    await shot('plan', p.locator('.ld-head'));

    // 3. Options.
    const opts = p.locator('[data-testid=licence-option]');
    const count = await opts.count();
    const ids = await opts.evaluateAll((els) => els.map((e) => e.getAttribute('data-option')));
    check(count >= 3, `3. options : ${ids.join(', ')}`);
    const pret = p.locator('[data-testid=licence-option][data-option=pret]');
    if (await pret.count()) check(/✗ Fonds propres/.test((await pret.textContent()) ?? ''), '3. le prêt d’actionnaire ne règle pas les fonds propres');
    const owner = (await p.locator('[data-testid=licence-owner]').textContent().catch(() => '')) ?? '';
    check(/Rien n’est pris sans votre décision/.test(owner), '3. la fortune du propriétaire est montrée à part, rien n’est pris d’office');
    const rec = p.locator('[data-testid=licence-option].rec');
    check(await rec.count() === 1, `3. une option recommandée par le DAF : ${await rec.getAttribute('data-option')}`);
    await shot('options', p.locator('.ld-opts'));

    // 4. Décider.
    await rec.locator('[data-testid=licence-apply]').click();
    await p.waitForTimeout(600);
    const after = await p.locator('[data-testid=licence-desk]').getAttribute('data-risk');
    check(after !== 'refus', `4. après la décision, la licence n’est plus menacée de refus (risque : ${after})`);

    // 5. Seconde analyse.
    const ask = p.locator('[data-testid=licence-second-ask]');
    if (await ask.count()) {
      await ask.click();
      await p.waitForTimeout(500);
      const second = p.locator('[data-testid=licence-second]');
      const err = (await p.locator('.error, [role=alert]').first().textContent().catch(() => '')) ?? '';
      check(await second.count() === 1 || /Agenda plein/.test(err), `5. seconde analyse : ${(await second.textContent().catch(() => err)) ?? ''}`.slice(0, 160));
    } else check(true, '5. plus de risque : pas de seconde analyse proposée');
    check(await noHScroll(), '5. pas de défilement horizontal');
    await shot('apres', p.locator('[data-testid=licence-daf]'));
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  } finally {
    await browser.close();
    if (server) try { process.kill(-server.pid); } catch {}
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
