/**
 * Transformation v2 · lot E : les lieux habités. Centre d'entraînement (séance, infirmerie, joueur qui attend),
 * académie (tableau des jeunes), local des supporters (bâches qui renvoient aux fiches, rencontre), salle de presse
 * (répondre ou convoquer la presse).
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/tr-lieux.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4204;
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
    const shot = async (name, loc) => { await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); if (loc) await loc.scrollIntoViewIfNeeded(); return p.screenshot({ path: path.join(OUT, `lieux-${W}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
    const closeSheets = async () => { for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) return; await x.first().click(); await p.waitForTimeout(150); } };
    const noHScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    const goPlace = async (place, label) => {
      const rail = p.locator(`[data-place=${place}]`);
      if (await rail.isVisible()) await rail.click();
      else { await p.locator('[data-place=club]').click(); await p.locator('.p5-more-grid button', { hasText: label }).click(); }
    };

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', process.env.DEMO || 'bel-campus.json'));
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await p.reload();
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 30000 });
    await closeSheets();

    // 1. Centre d'entraînement.
    await p.locator('[data-place=sport]').click();
    const tg = p.locator('[data-testid=training-ground]');
    await tg.waitFor({ timeout: 15000 });
    const session = await tg.getAttribute('data-session');
    const onPitch = await tg.locator('.tg-pl').count();
    const inj = await p.locator('[data-testid=training-infirmary] li').count();
    const sus = await p.locator('[data-testid=training-suspended] li').count();
    const squad = await p.evaluate(() => document.querySelectorAll('[data-testid=training-ground] .tg-pl').length);
    check(session === 'off' ? onPitch === 0 : onPitch > 0, `1. séance ${session === 'on' ? 'en cours' : 'absente'} : ${onPitch} joueurs sur la pelouse, ${inj} blessés, ${sus} suspendus`);
    const note = (await tg.locator('.tg-note').textContent()) ?? '';
    const groupe = Number((note.match(/(\d+) joueurs/) ?? [])[1] ?? -1);
    check(session === 'off' || groupe === squad, `1. chaque joueur disponible est à l’exercice (${groupe} = ${squad})`);
    check(await noHScroll(), '1. pas de défilement horizontal');
    await shot('entrainement', tg);
    const waiting = p.locator('[data-testid=training-waiting] button');
    if (await waiting.count()) {
      await waiting.first().click();
      check(await p.locator('[data-testid=player-conversation]').count() === 1, '1. le joueur qui attend vient parler au président');
      await shot('joueur-attend');
      await closeSheets();
    } else check(true, '1. aucun joueur n’attend de réponse aujourd’hui');
    if (onPitch) {
      const tok = tg.locator('.tg-pl:not(.wait)').first();
      await tok.click();
      check(await p.locator('[data-testid=player-sheet]').count() === 1, '1. toucher un joueur ouvre sa fiche');
      await closeSheets();
    }

    // 2. Académie.
    const ab = p.locator('[data-testid=academy-board]');
    check(await ab.count() === 1, `2. tableau de l’académie : ${await p.locator('[data-testid=academy-note]').count()} fiche(s) de jeunes`);
    const notes = await p.locator('[data-testid=academy-note]').count();
    if (notes) {
      const txt = (await p.locator('[data-testid=academy-note]').first().textContent()) ?? '';
      check(!/potentiel/i.test(txt), '2. aucun potentiel affiché (le président ne le connaît pas)');
    }
    check(await noHScroll(), '2. pas de défilement horizontal');
    await shot('academie', ab);

    // 3. Local des supporters.
    await goPlace('vie', 'Stade');
    await p.locator('[data-section=image]').click();
    const sl = p.locator('[data-testid=supporters-local]');
    await sl.waitFor({ timeout: 15000 });
    const banners = await p.locator('[data-testid=supporters-banner]').count();
    const cards = await p.locator('[data-testid=org-card]').count();
    check(banners > 0 && banners === cards, `3. une bâche par organisation (${banners} = ${cards})`);
    await shot('local', sl);
    const fed = p.locator('[data-testid=supporters-banner][data-kind=federation]');
    const before = (await fed.locator('.sl-voice').textContent()) ?? '';
    await p.locator('[data-testid=org-card][data-kind=federation] [data-testid=org-meet]').click();
    await p.waitForTimeout(400);
    const after = (await p.locator('[data-testid=supporters-banner][data-kind=federation] .sl-voice').textContent()) ?? '';
    check(after !== before, `3. après la rencontre, la fédération retient le geste : « ${after.slice(0, 90)} »`);
    await p.locator('[data-testid=supporters-banner][data-kind=ultras] .sl-banner').click();
    await p.waitForTimeout(600);
    const inView = await p.locator('[data-testid=org-card][data-kind=ultras]').evaluate((el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
    check(inView, '3. toucher une bâche mène à la fiche de l’organisation');
    check(await noHScroll(), '3. pas de défilement horizontal');

    // 4. Salle de presse.
    await p.locator('[data-section=press]').click();
    const pr = p.locator('[data-testid=press-room]');
    await pr.scrollIntoViewIfNeeded();
    const pending = Number(await pr.getAttribute('data-pending'));
    if (pending > 0) {
      await shot('presse-question', pr);
      await pr.locator('[data-testid=press-answer]').first().click();
      await p.waitForTimeout(400);
      check(Number(await p.locator('[data-testid=press-room]').getAttribute('data-pending')) === pending - 1, '4. répondre à la question du média la retire du pupitre');
    } else {
      const clips = await pr.locator('.pr-clip').count();
      const topic = pr.locator('.pr-topics button:not([disabled])').first();
      if (await topic.count()) {
        await topic.click();
        await pr.locator('[data-testid=press-free]').click();
        await p.waitForTimeout(400);
        const clips2 = await p.locator('[data-testid=press-room] .pr-clip').count();
        const freeTxt = (await p.locator('[data-testid=press-room] .pr-free p').textContent()) ?? '';
        check(clips2 === Math.min(6, clips + 1), `4. interview donnée : coupure ajoutée (${clips} → ${clips2})`);
        check(/prochaine interview utile/.test(freeTxt), '4. la presse ne revient pas avant trois semaines');
      } else check(true, '4. interview libre pas encore possible');
    }
    check(await noHScroll(), '4. pas de défilement horizontal');
    await shot('presse', pr);
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  } finally {
    await browser.close();
    if (server) try { process.kill(-server.pid); } catch {}
  }
  console.log(failed ? `${failed} échec(s)` : 'tout est vert');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
