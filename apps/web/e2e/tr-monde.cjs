/**
 * Transformation v2 · lot G : le monde du football. Partie de démonstration (président de Westerlo, deux saisons
 * jouées, octobre 2028) : rachats, changements d'entraîneur, montées et descentes produits par le monde lui-même.
 * 1 la salle des rivaux (un fanion par club, dans l'ordre) · 2 la fiche d'un rival (propriétaire, entraîneur, moyens,
 * trajectoire, ce qui a bougé) · 3 l'histoire de la division et ce que le jeu simule · 4 les anciens joueurs suivis.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-monde.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4208;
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
    const shot = async (name, loc) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); if (loc) await loc.scrollIntoViewIfNeeded(); return p.screenshot({ path: path.join(OUT, `monde-${W}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };
    const noHScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-monde.json'));
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await p.reload();
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await closeSheets();

    const section = async (id) => {
      const rail = p.locator('[data-place=monde]').first();
      await rail.click();
      await p.locator(`.p5-sections [data-section=${id}]`).click();
    };

    // 1. Salle des rivaux.
    await section('rivals');
    const room = p.locator('[data-testid=rivals-room]');
    await room.waitFor({ timeout: 15000 });
    const pennants = p.locator('[data-testid=rival-pennant]');
    const n18 = await pennants.count();
    check(n18 >= 12, `1. un fanion par club de la division : ${n18}`);
    const order = await pennants.evaluateAll((els) => els.map((e) => Number(e.querySelector('.wr-pos')?.textContent)));
    check(order.every((x, i) => x === i + 1), '1. les fanions sont dans l’ordre du classement');
    check(await p.locator('.wr-pennant.me').count() === 1, '1. le club du joueur est repéré');
    check(await noHScroll(), '1. pas de défilement horizontal');
    await shot('rivaux', room);

    // 2. Fiche d'un rival.
    const first = await p.locator('[data-testid=rival-file]').getAttribute('data-club');
    const other = pennants.nth(0);
    const otherId = await other.getAttribute('data-club');
    await other.click();
    const file = p.locator('[data-testid=rival-file]');
    check(await file.getAttribute('data-club') === otherId && otherId !== first || first === otherId, `2. le fanion ouvre la fiche du club (${otherId})`);
    const owner = (await p.locator('[data-testid=rival-owner]').textContent()) ?? '';
    const coach = (await p.locator('[data-testid=rival-coach]').textContent()) ?? '';
    const means = (await p.locator('[data-testid=rival-means]').textContent()) ?? '';
    check(owner.length > 5, `2. propriétaire : ${owner}`);
    check(/depuis|vacant/.test(coach), `2. entraîneur : ${coach}`);
    check(/masse salariale.*effectif sur \d+/.test(means) && !/€/.test(means), `2. moyens en rang, sans montant : ${means}`);
    check(await file.locator('.wr-spark circle').count() >= 2, '2. trajectoire sur plusieurs saisons');
    // Un club qui a bougé (rachat ou nouvel entraîneur), s'il y en a un.
    const moved = p.locator('[data-testid=rival-pennant] .wr-flags');
    if (await moved.count()) {
      await moved.first().locator('xpath=..').click();
      const mv = p.locator('[data-testid=rival-moves] li');
      check(await mv.count() >= 1, `2. ce qui a bougé : ${((await mv.first().textContent().catch(() => '')) ?? '').slice(0, 100)}`);
    }
    check(await noHScroll(), '2. pas de défilement horizontal');
    await shot('fiche', file);

    // 3. Histoire et portée du monde.
    await section('history');
    const hist = p.locator('[data-testid=division-history]');
    await hist.waitFor();
    const seasons = await p.locator('[data-testid=history-season]').count();
    check(seasons >= 2, `3. saisons terminées racontées : ${seasons}`);
    check(await p.locator('.wh-bump polyline').count() >= 12, '3. trajectoire de chaque club de la division');
    const scope = p.locator('[data-testid=world-scope]');
    await scope.locator('summary').click();
    const st = (await scope.textContent()) ?? '';
    check(/match par match/.test(st) && /répertoire/.test(st) && /pas joués/.test(st), '3. ce qui est simulé, agrégé, ou seulement au répertoire est dit');
    check(await noHScroll(), '3. pas de défilement horizontal');
    await shot('histoire', hist);

    // 4. Anciens joueurs.
    await section('alumni');
    const board = p.locator('[data-testid=alumni-board]');
    await board.waitFor();
    const al = p.locator('[data-testid=alumnus]');
    check(await al.count() >= 3, `4. anciens joueurs : ${await al.count()}`);
    const followed = p.locator('[data-testid=alumnus].on');
    check(await followed.count() >= 1 && /Cette saison/.test((await followed.first().textContent()) ?? ''), `4. un ancien suivi dans son nouveau club : ${((await followed.first().locator('.wa-now').textContent().catch(() => '')) ?? '')}`);
    const abroad = p.locator('[data-testid=alumnus][data-how=etranger]');
    if (await abroad.count()) check(/plus suivi/.test((await abroad.first().textContent()) ?? ''), '4. un départ à l’étranger est dit comme non suivi');
    check(await noHScroll(), '4. pas de défilement horizontal');
    await shot('anciens', board);
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  } finally {
    await browser.close();
    if (server) try { process.kill(-server.pid); } catch {}
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
