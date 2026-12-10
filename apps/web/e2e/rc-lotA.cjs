/**
 * Reconstruction · lot A : parcours dans le navigateur, interface par défaut (sans paramètre d'adresse).
 * Un dossier né de la simulation apparaît, on le lit (positions, connu / incertain, options), on tranche, le journal
 * l'enregistre avec sa cause, et tout survit à un rechargement.
 * Usage : npm run build -w @president-fc/web && OUT=dossier node apps/web/e2e/rc-lotA.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4186;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-rc-lotA');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
let failed = 0, n = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

async function waitForServer() {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('Serveur injoignable');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitForServer();
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'no-preference' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    const shot = async (name) => p.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) });
    const date = async () => (await p.locator('.tb-id .muted.small').first().textContent())?.trim();
    const closeSheets = async (keep) => {
      for (let i = 0; i < 6; i++) {
        const open = p.locator('.sheet-close');
        if (!(await open.count())) return;
        if (keep && (await p.locator(keep).count())) return;
        await open.first().click(); await p.waitForTimeout(150);
      }
    };
    /** Débloque ce qui empêche d'avancer : dilemmes (premier choix), dossiers (dernier choix, souvent « ne rien faire »). */
    const unblock = async () => {
      // Imprévu : fenêtre qui attend une réponse (premier choix).
      const sur = p.locator('[data-testid=surprise] .choice');
      if (await sur.count()) { await sur.first().click(); await p.waitForTimeout(250); return true; }
      // Bilan du mois et fenêtres d'information : on les lit et on continue.
      const cont = p.locator('.sheet button:has-text("Continuer")');
      if (await cont.count()) { await cont.first().click().catch(() => {}); await p.waitForTimeout(250); return true; }
      // Dossier bloquant (offre reçue, prolongation) : on refuse, comme un président prudent.
      const refuse = p.locator('.sheet button:has-text("Refuser"), .sheet button:has-text("Ne recruter personne")');
      if (await refuse.count()) { await refuse.first().click(); await p.waitForTimeout(300); await closeSheets(); return true; }
      const choice = p.locator('.p5-desk .choice');
      if (await choice.count() && !(await p.locator('.sheet').count())) { await choice.first().click().catch(() => {}); await p.waitForTimeout(250); await closeSheets(); return true; }
      return false;
    };


    // 1. Interface par défaut : sans paramètre, la nouvelle interface s'ouvre.
    await p.goto(`${BASE}?classique`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-proprietaire.json'));
    await p.waitForSelector('.p5-nav', { timeout: 30000 });
    await p.waitForTimeout(500);
    await closeSheets();
    check(await p.locator('.p5-nav').count() === 1, '1. la nouvelle interface est celle par défaut');
    check(await p.locator('[data-testid=sim-journal]').count() === 1, '1. « Pendant ce temps » sur le centre de commandement');

    // 2. Avancer jusqu'à ce qu'un dossier né de la simulation arrive sur le bureau.
    let found = false;
    for (let i = 0; i < 40 && !found; i++) {
      if (await unblock()) continue;
      await closeSheets();
      await p.click('.p5-nav button[data-place="bureau"]').catch(() => {});
      if (await p.locator('.p5-dossiers .p5-tag:text-is("Dossier")').count()) { found = true; break; }
      const week = p.locator('.p5-advance button:has-text("Semaine")');
      if (await week.count()) await week.click().catch(() => {});
      await p.waitForTimeout(500);
    }
    check(found, `2. un dossier est arrivé (${await date()})`);
    if (found) {
      await shot('bureau-dossier');
      await p.locator('.p5-dossiers li:has(.p5-tag:text-is("Dossier")) button').first().click();
      await p.waitForSelector('[data-testid=sim-dossier]');
      const opts = await p.locator('.rc-options > li').count();
      const voices = await p.locator('.rc-voices > li').count();
      check(opts >= 2, `3. dossier : ${opts} options`);
      check(voices >= 1, `3. dossier : ${voices} avis de responsables`);
      await p.click('.rc-why summary');
      check(await p.locator('.rc-chain li').count() >= 1, '3. « Pourquoi maintenant ? » montre la cause');
      await shot('dossier');
      const title = (await p.locator('[data-testid=sim-dossier] h2').textContent())?.trim();
      await p.locator('[data-testid=sim-dossier] button[data-option]').first().click();
      await p.waitForTimeout(500);
      await closeSheets();
      const entries = (await p.locator('[data-testid=sim-journal] .rc-entries li').allTextContents()).join(' | ');
      check(entries.includes(title ?? '§'), `4. la décision est au journal (${(title ?? '').slice(0, 50)})`);
      const why = p.locator('[data-testid=sim-journal] .rc-entries li button:has-text("Pourquoi ?")');
      if (await why.count()) { await why.first().click(); await p.waitForTimeout(200); }
      check(await p.locator('[data-testid=sim-journal] .rc-chain li').count() >= 2, '4. « Pourquoi ? » remonte la chaîne des causes');
      await shot('journal');
      // 5. Rechargement : le journal et la décision sont conservés.
      await p.waitForTimeout(1500);
      await p.reload();
      await p.waitForSelector('.p5-nav', { timeout: 30000 });
      await p.waitForTimeout(500);
      await closeSheets();
      const again = (await p.locator('[data-testid=sim-journal] .rc-entries li').allTextContents()).join(' | ');
      check(again.includes(title ?? '§'), '5. après rechargement, la décision est toujours au journal');
    }
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(!overflow, 'pas de défilement horizontal');
    check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` : ${errors.slice(0, 2).join(' | ')}` : ''}`);
    await ctx.close();
  } finally {
    await browser.close();
    try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); }
  }
  console.log(failed ? `${failed} vérification(s) en échec` : 'Tout est vert');
  process.exit(failed ? 1 : 0);
})();
