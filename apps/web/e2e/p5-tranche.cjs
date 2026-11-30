/**
 * Phase 5 : partie suivie de la tranche verticale (11 étapes du cahier), dans le navigateur, nouvelle interface.
 * Usage : npm run build -w @president-fc/web && OUT=dossier node apps/web/e2e/p5-tranche.cjs
 * Chaque étape est vérifiée sur l'écran (pas sur le moteur) et capturée.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4184;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-tranche');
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

    // 1. Charger une partie (Belgique, propriétaire, mercato d'été).
    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-mercato-dossier.json'));
    await p.waitForSelector('.p5-nav', { timeout: 30000 });
    await p.waitForTimeout(500);
    await closeSheets();
    check(await p.locator('.p5-nav').count() === 1, '1. partie chargée dans la nouvelle interface');

    // 2. Centre de commandement.
    check(await p.locator('.p5-cc .p5-signals, .p5-signals').count() > 0 && await p.locator('.p5-desk').count() > 0, '2. centre de commandement : signaux, bureau, plan du club');
    await shot('centre-de-commandement');

    // 3. Événements : ce qui attend une décision.
    const rows = await p.locator('.p5-dossiers li').count();
    check(rows > 0, `3. événements sur le bureau (${rows})`);

    // 4. Dossier de recrutement avec plusieurs candidats et la recommandation du staff.
    await p.locator('.p5-desk button:has-text("Recruter")').first().click();
    await p.waitForSelector('[data-testid=recruit-dossier]');
    const cands = await p.locator('[data-testid=rd-cand]').count();
    check(cands >= 2, `4. dossier de recrutement : ${cands} candidats comparés`);
    check(await p.locator('.rd-tag.ds').count() === 1 && await p.locator('.rd-voice').count() >= 1, '4. recommandation du DS et avis de l’entraîneur');
    await shot('dossier');
    const deep = p.locator('[data-testid=rd-cand] button:has-text("Rapport approfondi")');
    if (await deep.count()) { await deep.first().click(); await p.waitForTimeout(300); }
    check(await p.locator('.rd-facts small:has-text("rapport approfondi")').count() >= 1, '4. rapport approfondi : marge d’erreur réduite');

    // 5. Arbitrage : on préfère un autre candidat que le choix du DS, et on négocie.
    const notDs = p.locator('[data-testid=rd-cand]:not(.ds)').first();
    const target = (await notDs.count()) ? notDs : p.locator('[data-testid=rd-cand]').first();
    const who = (await target.locator('header div > b').textContent())?.trim();
    await target.locator('button.primary').click();
    await p.waitForTimeout(400);
    check(await p.locator('.rd-nego').count() === 1, `5. arbitrage tranché (${who}) : table de négociation ouverte`);
    await shot('arbitrage-negociation');

    // 6. Négociation : on part des montants proposés par défaut, puis on se rapproche du maximum par paliers
    // (NEGO=low reste aux montants par défaut, NEGO=max va tout de suite au maximum). L'issue peut être
    // un accord, un refus ou un retrait : on vérifie seulement que la table aboutit.
    const NEGO = process.env.NEGO || 'steps';
    for (let round = 0; round < 8; round++) {
      const send = p.locator('.rd-nego button.primary');
      if (!(await send.count())) break;
      const share = NEGO === 'max' ? 1 : NEGO === 'low' ? 0 : Math.min(1, round / 4);
      if (share > 0) for (const s of await p.locator('.rd-nego input[type=range]').all()) {
        await s.evaluate((el, k) => {
          const min = Number(el.getAttribute('min') ?? 0), max = Number(el.getAttribute('max') ?? 0), cur = Number(el.value);
          const v = String(Math.round(cur + (max - cur) * k));
          const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, v);
          el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
          return min;
        }, share);
      }
      await send.first().click();
      await p.waitForTimeout(400);
    }
    const toast = (await p.locator('.toast').allTextContents()).join(' ');
    check(/signe|accord|refus/i.test(toast) || await p.locator('.rd-nego').count() === 0, `6. négociation menée jusqu’au bout (${toast.slice(0, 80) || 'table close'})`);
    await shot('negociation-fin');
    await closeSheets();

    // 7-8. Jour de match : affiche, direct, rapport des conséquences.
    let poster = false;
    for (let i = 0; i < 40 && !poster; i++) {
      if (process.env.DEBUG) console.log('  boucle match', i, await date(), await p.locator('.sheet').first().getAttribute('aria-label').catch(() => ''));
      if (await unblock()) continue;
      await closeSheets('[data-testid=matchday]');
      if (await p.locator('[data-testid=md-poster]').count()) { poster = true; break; }
      if (await unblock()) continue;
      await p.click('.p5-nav button[data-place="bureau"]').catch(() => {});
      const btn = p.locator('.p5-advance button.primary');
      if (await btn.count()) await btn.click().catch(() => {});
      await p.waitForTimeout(600);
      poster = (await p.locator('[data-testid=md-poster]').count()) > 0;
    }
    check(poster, '7. jour de match : affiche avec enjeux');
    if (poster) {
      await shot('match-affiche');
      await p.click('[data-testid=md-kickoff]');
      await p.waitForTimeout(8000);
      check(await p.locator('.md-feed li').count() > 1 && await p.locator('.md-pressure').count() === 1, '7. direct accéléré : fil des événements et courbe de pression');
      await shot('match-direct');
      await p.click('[data-testid=md-skip]');
      await p.waitForSelector('[data-testid=md-report]');
      const cons = await p.locator('.md-con').count();
      check(cons >= 3, `8. conséquences chiffrées (${cons}) et réactions de l’entourage (${await p.locator('.md-voices li').count()})`);
      await shot('match-rapport');
      await closeSheets();
    }

    // 9-10. Semaines simulées jusqu'à la réunion de direction, tenue et tranchée.
    const d0 = await date();
    let meeting = false;
    for (let i = 0; i < 80 && !meeting; i++) {
      if (process.env.DEBUG) console.log('  boucle semaines', i, await date(), await p.locator('.sheet').first().getAttribute('aria-label').catch(() => ''));
      if (process.env.DEBUG && i === 5) await p.screenshot({ path: path.join(OUT, 'debug-semaines.png'), fullPage: true });
      if (await unblock()) continue;
      await closeSheets();
      await p.click('.p5-nav button[data-place="bureau"]').catch(() => {});
      if (await p.locator('.p5-desk button:has-text("Réunion de direction")').count()) { meeting = true; break; }
      if (await unblock()) continue;
      const week = p.locator('.p5-advance button:has-text("Semaine")');
      if (await week.count()) await week.click().catch(() => {});
      await p.waitForTimeout(500);
    }
    const d1 = await date();
    check(d0 !== d1, `10. semaines simulées : du ${d0} au ${d1}`);
    check(meeting, '9. réunion de direction convoquée');
    if (meeting) {
      await p.locator('.p5-desk button:has-text("Réunion de direction")').first().click();
      await p.waitForSelector('[data-testid=boardroom]');
      await shot('reunion');
      if (await p.locator('[data-testid=br-hold]').count()) await p.click('[data-testid=br-hold]');
      await p.waitForTimeout(300);
      for (let i = 0; i < 4; i++) {
        const opt = p.locator('[data-testid=br-item] .br-opts > button');
        if (!(await opt.count())) break;
        await opt.first().click(); await p.waitForTimeout(300);
      }
      check(await p.locator('.br-decision').count() >= 1, `9. réunion tenue, ${await p.locator('.br-decision').count()} décision(s) prise(s)`);
      await shot('reunion-decisions');
      await closeSheets();
    }

    // 11. Sauvegarde et reprise : rechargement, même date, mêmes personnages.
    const before = await date();
    await p.waitForTimeout(1500);
    await p.reload();
    await p.waitForSelector('.p5-nav', { timeout: 30000 });
    await p.waitForTimeout(500);
    const after = await date();
    check(before === after, `11. sauvegarde et reprise : ${after}`);
    await closeSheets();
    await shot('reprise');
    check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` : ${errors.slice(0, 2).join(' | ')}` : ''}`);
    await ctx.close();
  } finally {
    await browser.close();
    try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); }
  }
  console.log(failed ? `✗ ${failed} vérification(s) en échec` : '✓ tranche verticale parcourue');
  process.exit(failed ? 1 : 0);
})();
