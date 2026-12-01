/**
 * Transformation immersive : deuxième situation de la tranche verticale, née du moteur sans rien poser à la main.
 * Un jeune de Genk joue peu alors que son niveau approche celui du titulaire. Il attend au centre d'entraînement.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-jeune.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4189;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-transformation');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
const OPTION = process.env.OPTION || 'role';
let failed = 0, n = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 768 });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    const shot = async (name, full = false) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); return p.screenshot({ path: path.join(OUT, `jeune-${W}-${String(++n).padStart(2, '0')}-${name}.png`), fullPage: full }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-jeune.json'));
    await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
    // Reprise : on recharge la page, la partie importée revient sans le bandeau d'import (captures propres).
    await p.reload();
    await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
    await p.waitForTimeout(300);
    await closeSheets();
    check(await p.locator('.toast').count() === 0, 'reprise après rechargement, aucun bandeau sur l’écran');

    const pl = p.locator('.cs-person[data-player]');
    check(await pl.count() >= 1, `1. un joueur attend au centre d’entraînement (${await pl.first().getAttribute('aria-label')})`);
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await shot('campus');

    await pl.first().click();
    await p.waitForSelector('[data-testid=player-conversation]');
    const line = await p.locator('[data-testid=player-conversation] .cs-line').first().textContent();
    check(/joue à peine/.test(line ?? ''), `2. il parle : ${line?.slice(0, 90)}…`);
    await shot('joueur');

    // Écouter l'entraîneur avant de trancher.
    await p.locator('[data-testid=player-conversation] [data-choice=person]').click();
    await p.waitForSelector('[data-testid=conversation]');
    const coach = await p.locator('[data-testid=conversation] .cs-line').allTextContents();
    check(coach.some((l) => /minutes|joue|jeune|fiables|niveau/i.test(l)), `3. l’entraîneur donne sa position : ${coach.at(-1)?.slice(0, 90)}…`);
    await shot('entraineur');

    await p.locator('[data-testid=conversation] [data-choice=dossier]').click();
    await p.waitForSelector('[data-testid=sim-dossier]');
    const opts = await p.locator('[data-testid=sim-dossier] [data-option]').count();
    check(opts >= 3, `4. dossier : ${opts} choix`);
    await shot('dossier', true);
    await p.locator(`[data-testid=sim-dossier] [data-option=${OPTION}]`).click();
    await p.waitForTimeout(300);
    await closeSheets();
    await p.waitForTimeout(300);
    const changes = (await p.locator('[data-testid=scene-changes]').textContent())?.trim() ?? '';
    check(/n’attend plus/.test(changes), `5. la scène change : ${changes}`);
    check(await p.locator('.cs-person[data-player]').count() === 0 || OPTION === 'statu', '5. le joueur a eu sa réponse et repart');
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await shot('apres');
    const jr = p.locator('.rc-entry, .rc-journal li').filter({ hasText: /retenez/ });
    check(await jr.count() >= 1, '6. la décision est au journal');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  } finally {
    await browser.close();
    try { process.kill(-server.pid); } catch {}
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})();
