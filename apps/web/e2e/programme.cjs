/**
 * La prise en main : le programme du jour, les jours de semaine où l'on peut se rendre, et tout ce qui se fait au club,
 * retrouvé par la loupe. Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/programme.cjs
 */
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const PORT = 4325, BASE = `http://localhost:${PORT}/president-fc/`, W = Number(process.env.W || 390), H = Number(process.env.H || 844), OUT = process.env.OUT || path.join(os.tmpdir(), 'programme');
let failed = 0; const check = (ok, l) => { console.log(`${ok ? '✓' : '✗'} ${l}`); if (!ok) failed++; };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  execFileSync('node', ['--experimental-strip-types', '--no-warnings', path.join(__dirname, 'programme-parties.ts'), OUT], { stdio: 'inherit' });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  for (let i = 0; i < 60; i++) { if (await fetch(BASE).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 500)); }
  const ouvrir = async (nom, relief) => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: process.env.DARK ? 'dark' : 'light' });
    await ctx.addInitScript((r) => { if (!localStorage.getItem('pfc2-affichage')) localStorage.setItem('pfc2-affichage', JSON.stringify({ relief: r, moments: false, calme: true })); }, relief);
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); const erreurs = []; p.on('pageerror', (e) => erreurs.push(String(e)));
    await p.goto(BASE); await p.locator('input[type=file]').setInputFiles(path.join(OUT, `${nom}.json`)); await p.waitForSelector('.v2-top');
    return { p, erreurs, large: async (l) => check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nom} : ${l} sans défilement horizontal`), shot: (n) => p.screenshot({ path: path.join(OUT, `${nom}-${W}-${n}.png`) }) };
  };
  try {
    { // Un nouveau président : peu de choses à la fois, et tout se retrouve dans la liste.
      const { p, erreurs, large, shot } = await ouvrir('nouveau', 'auto');
      await p.waitForSelector('.relief-tete.pret'); await p.waitForTimeout(1500); await shot('accueil'); await large('accueil');
      const n = Number(await p.locator('.v2-programme .tout strong').innerText()); check(n >= 2 && n <= 7, `nouveau : ${n} choses au premier match, pas davantage`);
      await p.locator('.v2-programme .tout').click(); check(await p.locator('.v2-programme-liste li').count() === n, 'nouveau : la liste les montre toutes'); check(await p.locator('.v2-programme-liste .neuf').count() <= 2, 'nouveau : deux nouveautés au plus'); await large('programme'); await shot('programme');
      check(erreurs.length === 0, `nouveau : aucune erreur ${erreurs.slice(0, 2)}`); await p.context().close();
    }
    { // Un jour de semaine : on s'y rend, et l'activité est là.
      const { p, large, shot } = await ouvrir('village', 'non');
      const avant = await p.locator('.v2-top-id small').innerText(), b = p.locator('.v2-semaine li > button').first(); await b.scrollIntoViewIfNeeded(); await shot('semaine'); await large('semaine');
      await b.click(); await p.waitForTimeout(400); check(await p.locator('.v2-top-id small').innerText() !== avant, 'village : « Y être » mène au jour choisi'); check(await p.locator('.v2-programme').count() === 1, 'village : le programme existe aussi sans le relief'); await shot('sur-place'); await p.context().close();
    }
    await Promise.all(['village', 'national', 'pro'].map(async (nom) => {
      const { p, erreurs, large, shot } = await ouvrir(nom, 'non'), loupe = () => p.getByRole('button', { name: 'Chercher un nom ou un mot' }).click(), plis = () => p.evaluate(() => { for (const d of document.querySelectorAll('.loupe-envie')) d.open = true; });
      await loupe(); await shot('annuaire'); await plis(); await large('annuaire'); const noms = await p.locator('.loupe-envie li strong').allInnerTexts(); check(noms.length >= 25, `${nom} : ${noms.length} activités dans l’annuaire`);
      const rates = [];
      for (let i = 0; i < noms.length; i++) {
        if (i) { await loupe(); await plis(); }
        const l = p.locator('.loupe-envie li button').nth(i), sansCible = /stades voisins/.test(noms[i]); await l.click();
        if (/^Numéros/.test(noms[i])) { if (!(await p.locator('[role=dialog]').waitFor({ timeout: 4000 }).then(() => true, () => false))) rates.push(noms[i]); await p.locator('[role=dialog] button').filter({ hasText: /Sortir|Fermer|Retour|Plus tard/ }).first().click(); continue; }
        if (!sansCible && !(await p.locator('.v2-trouve').waitFor({ timeout: 2500 }).then(() => true, () => false))) rates.push(noms[i]);
      }
      check(rates.length === 0, `${nom} : chaque activité mène au bon endroit ${rates.join(', ')}`);
      for (const [mot, attendu] of nom !== 'village' ? [] : [['bingo', /quiz et bingo/], ['padel', /padel/], ['filles', /école des filles/], ['musée', /musée/], ['kop', /kop/]]) { await loupe(); await p.getByLabel('Un nom, un club, un mot').fill(mot); check(attendu.test(await p.locator('.loupe li strong').first().innerText()), `« ${mot} » se trouve à la loupe`); await p.keyboard.press('Escape'); }
      check(erreurs.length === 0, `${nom} : aucune erreur ${erreurs.slice(0, 2)}`); await p.context().close();
    }));
  } catch (e) { check(false, String(e).slice(0, 400)); }
  await browser.close(); try { process.kill(-server.pid); } catch { /* déjà fini */ }
  console.log(failed ? `${failed} échec(s)` : 'Tout est bon'); process.exit(failed ? 1 : 0);
})();
