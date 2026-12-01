/**
 * Transformation v2 · lot C : le bureau présidentiel (écran d'arrivée) et la salle du conseil, vérifiés dans le navigateur.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-bureau.cjs
 * 1 on arrive dans le bureau illustré, sans défilement horizontal · 2 la pile a la hauteur des décisions en attente ·
 * 3 le visiteur à la porte est reçu (conversation) · 4 briefing du jour · 5 la fenêtre mène au campus, l'onglet ramène au
 * bureau · 6 réunion convoquée : la porte mène à la salle du conseil, chacun à la table avec son avis, désaccords
 * signalés, trancher un sujet.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4198;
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
    const shot = async (name) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); return p.screenshot({ path: path.join(OUT, `bureau-${W}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };
    const noHScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    const load = async (file, fresh = false) => {
      if (fresh) {
        // Repartir d'un navigateur vierge : la reprise ouvrirait sinon la partie précédente.
        await p.evaluate(async () => {
          localStorage.clear();
          const dbs = (await indexedDB.databases?.()) ?? [];
          await Promise.all(dbs.map((d) => new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = r; })));
        });
      }
      await p.goto(`${BASE}?ui=b`);
      await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
      await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', file));
      await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
      await p.reload();
      await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
      await p.waitForTimeout(300);
      await closeSheets();
      await p.waitForFunction(() => { const i = document.querySelector('.of-bg'); return !i || (i.complete && i.naturalWidth > 0); }, null, { timeout: 15000 }).catch(() => {});
    };

    // 1. Arrivée dans le bureau.
    await load('bel-campus.json');
    const art = await p.locator('[data-testid=office-stage]').getAttribute('data-art');
    check(/^bureau-/.test(art ?? ''), `1. le bureau illustré (${art})`);
    check(W > 600 ? /paysage/.test(art) : /portrait/.test(art), '1. format adapté à l’écran');
    check(await p.locator('[data-testid=campus-scene]').count() === 0, '1. on arrive dans le bureau, pas sur le campus');
    check(await noHScroll(), '1. pas de défilement horizontal');
    const box = await p.locator('[data-testid=office-stage]').boundingBox();
    check(!!box && box.width <= W && box.x >= 0, `1. la scène tient dans la largeur (${Math.round(box?.width ?? 0)} px)`);
    await p.locator('[data-testid=office-scene]').scrollIntoViewIfNeeded();
    await shot('arrivee');

    // 2. La pile de dossiers.
    const tag = (await p.locator('[data-testid=office-desk]').textContent()) ?? '';
    const count = Number((tag.match(/(\d+) décision/) ?? [])[1] ?? 0);
    const level = await p.locator('[data-testid=office-pile]').getAttribute('data-level').catch(() => null);
    const expect = count <= 0 ? null : count <= 2 ? '1' : count <= 5 ? '2' : '3';
    check(count > 0 && level === expect, `2. pile de hauteur ${level} pour ${count} décision(s)`);
    for (const id of ['office-desk', 'office-window']) {
      const b = await p.locator(`[data-testid=${id}]`).boundingBox();
      check(!!b && b.width >= 44 && b.height >= 44, `2. cible ${id} d’au moins 44 px (${Math.round(b?.width ?? 0)}×${Math.round(b?.height ?? 0)})`);
    }

    // 3. Le visiteur.
    const hasVisitor = await p.locator('[data-testid=office-visitor]').count();
    check(hasVisitor === 1, '3. quelqu’un attend à la porte (dossier du centre d’entraînement)');
    if (hasVisitor) {
      const card = (await p.locator('[data-testid=office-visit-card]').textContent()) ?? '';
      check(/Attend votre réponse/.test(card), `3. la carte dit ce qui l’amène : « ${card.slice(0, 90)}… »`);
      await p.locator('[data-testid=office-visitor]').click();
      await p.waitForSelector('[data-testid=conversation]');
      check(true, '3. toucher le visiteur ouvre la conversation');
      await shot('visiteur');
      await closeSheets();
    }

    // 4. Briefing du jour.
    const lines = p.locator('[data-testid=office-briefing] li');
    check(await lines.count() >= 1, `4. briefing du jour : ${await lines.count()} ligne(s)`);
    check(/Aujourd’hui/.test((await lines.first().textContent()) ?? ''), '4. il commence par la journée');

    // 5. Fenêtre → campus, onglet → bureau.
    await p.locator('[data-testid=office-window]').click();
    await p.waitForSelector('[data-testid=campus-scene]');
    check(await p.locator('[data-testid=office-scene]').count() === 0, '5. la fenêtre mène au campus');
    await p.locator('[data-testid=tab-bureau]').click();
    await p.waitForSelector('[data-testid=office-scene]');
    check(true, '5. l’onglet ramène au bureau');

    // 6. Réunion de direction convoquée : salle du conseil.
    await load('bel-reunion.json', true);
    const visitorText = (await p.locator('[data-testid=office-visit-card]').textContent().catch(() => '')) ?? '';
    if (/réunion de direction/i.test(visitorText)) {
      check(true, '6. le directeur général vient annoncer la réunion');
      await p.locator('[data-testid=office-visit-card] button.primary').click();
    } else await p.locator('[data-testid=office-boardroom-link]').click();
    await p.waitForSelector('[data-testid=boardroom]');
    const hold = p.locator('[data-testid=br-hold]');
    if (await hold.count()) { await hold.click(); await p.waitForTimeout(200); }
    const seats = p.locator('[data-testid=br-seat]');
    const nSeats = await seats.count();
    check(nSeats >= 3, `6. ${nSeats} personnes autour de la table`);
    const stances = await seats.evaluateAll((els) => els.map((e) => e.getAttribute('data-stance')).filter(Boolean));
    check(stances.length >= 1, `6. avis affichés pour le sujet : ${[...new Set(stances)].join(', ')}`);
    const topics = await p.locator('[data-testid=br-topic]').count();
    check(topics >= 1, `6. ${topics} sujet(s) à l’ordre du jour`);
    check(await noHScroll(), '6. pas de défilement horizontal');
    await p.locator('[data-testid=br-room]').scrollIntoViewIfNeeded();
    await shot('conseil');
    // Trancher le premier sujet : la décision est inscrite.
    const opt = p.locator('[data-testid=br-item]').first().locator('.br-opts button').first();
    if (await opt.count()) {
      await opt.click();
      await p.waitForTimeout(250);
      check(await p.locator('[data-testid=br-item]').first().locator('.br-decision').count() === 1, '6. le sujet est tranché, la décision est inscrite');
      check(/Décidé/.test((await p.locator('.br-table-t').textContent()) ?? '') || (await p.locator('[data-testid=br-topic].done').count()) >= 1, '6. la table montre le sujet tranché');
    }
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  } finally {
    await browser.close();
    if (server) try { process.kill(-server.pid); } catch {}
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
