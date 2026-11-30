/**
 * Phase 5 : captures de la nouvelle interface (directions A et B) sur les sauvegardes de démonstration.
 * Usage : npm run build -w @president-fc/web && OUT=dossier UI=a,b SIZES=360x760,1280x800 THEMES=dark,light \
 *         SCREENS=accueil node apps/web/e2e/p5-captures.cjs
 * Vérifie aussi l'absence de défilement horizontal et d'erreurs dans la console.
 * UI=classic capture les mêmes écrans dans l'interface actuelle (comparaison avant / après).
 * À la fin, la liste des captures (écran, sauvegarde, interface, taille, thème) est écrite dans OUT/captures.csv.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4183;
const BASE = `http://127.0.0.1:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-p5');
const DEMO = path.join(__dirname, 'demo');
const UIS = (process.env.UI || 'a,b').split(',');
const SAVES = (process.env.SAVES || 'bel-proprietaire').split(',');
const THEMES = (process.env.THEMES || 'dark').split(',');
const SIZES = (process.env.SIZES || '360x760,1280x800').split(',').map((s) => s.split('x').map(Number));
const ONLY = process.env.SCREENS ? process.env.SCREENS.split(',') : null;
let problems = 0;
const serverLog = [];

/** Écrans : lieu, puis section éventuelle. */
const SCREENS = {
  accueil: [],
  messages: ['bureau', 'inbox'],
  agenda: ['bureau', 'agenda'],
  effectif: ['sport', 'squad'],
  staff: ['sport', 'staff'],
  mercato: ['mercato'],
  classements: ['monde', 'standings'],
  calendrier: ['monde', 'calendar'],
  finances: ['finances'],
  stade: ['vie', 'stadium'],
  gouvernance: ['propriete', 'owner'],
};

/** Mêmes écrans dans l'interface actuelle (« avant ») : onglet de la barre, puis famille du Club. */
const CLASSIC = {
  accueil: ['Accueil'],
  messages: ['Messages'],
  agenda: ['Calendrier', null, 'Mon agenda'],
  effectif: ['Club', 'squad'],
  staff: ['Club', 'staff'],
  mercato: ['Club', 'mercato'],
  classements: ['Classements'],
  calendrier: ['Calendrier'],
  finances: ['Club', 'finances'],
  stade: ['Club', 'stadium'],
  gouvernance: ['Club', 'owner'],
};

async function goClassic(p, [tab, fam, sub]) {
  for (let i = 0; i < 4 && (await p.locator('.sheet-close').count()); i++) { await p.locator('.sheet-close').first().click(); await p.waitForTimeout(100); }
  await p.click(`.tabbar >> text=${tab}`);
  if (fam) {
    const f = p.locator(`.club-families [data-fam-ids~="${fam}"]`);
    if (!(await f.count())) return false;
    await f.first().click();
    const st = p.locator(`.subtabs [data-tab="${fam}"]`);
    if (await st.count()) await st.click();
  }
  if (sub) await p.click(`[role=tab]:has-text("${sub}")`);
  await p.waitForTimeout(250);
  return true;
}

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(BASE)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Serveur injoignable. Journal du serveur :\n${serverLog.join('')}`);
}

async function go(p, [place, section]) {
  if (!place) return;
  const btn = p.locator(`.p5-nav button[data-place="${place}"]:visible`);
  if (await btn.count()) await btn.first().click();
  else { await p.click('.p5-nav button[data-place="club"]'); await p.click(`.p5-more-grid button:has-text("${{ finances: 'Finances', vie: 'Stade', propriete: 'Propriété' }[place]}")`); }
  if (section) { const s = p.locator(`.p5-sections button[data-section="${section}"]`); if (await s.count()) await s.click(); }
  await p.waitForTimeout(200);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: path.join(__dirname, '..'), detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (d) => serverLog.push(String(d)));
  server.stderr.on('data', (d) => serverLog.push(String(d)));
  const browser = await chromium.launch();
  try {
    await waitForServer();
    for (const save of SAVES) for (const ui of UIS) for (const theme of THEMES) for (const [w, h] of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await p.addInitScript((t) => localStorage.setItem('pfc-theme', t), theme);
      p.on('dialog', (d) => d.accept());
      await p.goto(`${BASE}?ui=${ui}`);
      await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
      await p.setInputFiles('input[type=file][accept*=json]', path.join(DEMO, `${save}.json`));
      await p.waitForSelector(ui === 'classic' ? '.tabbar' : '.p5-nav', { timeout: 30000 });
      await p.waitForTimeout(400);
      for (let i = 0; i < 4 && (await p.locator('.sheet-close').count()); i++) { await p.locator('.sheet-close').first().click(); await p.waitForTimeout(150); }
      for (const [name, route] of Object.entries(SCREENS)) {
        if (ONLY && !ONLY.includes(name)) continue;
        if (ui === 'classic') { if (!CLASSIC[name] || !(await goClassic(p, CLASSIC[name]))) continue; } // « avant » : mêmes écrans dans l'interface actuelle
        else await go(p, route);
        const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
        if (over) { problems++; console.log(`✗ débordement : ${name} ${ui} ${w}x${h}`); }
        await p.screenshot({ path: path.join(OUT, `${name}__${save}__${ui}__${w}x${h}__${theme}.png`), fullPage: true });
      }
      if (ui === 'classic') { await ctx.close(); continue; }
      if (ONLY && ONLY.includes('reunion')) {
        await p.click('.p5-nav button[data-place="bureau"]');
        const row = p.locator('.p5-desk button:has-text("Réunion de direction")');
        if (await row.count()) {
          await row.first().click();
          await p.waitForSelector('[data-testid=boardroom]');
          const shotR = async (n) => {
            const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
            if (over) { problems++; console.log(`✗ débordement : ${n} ${ui} ${w}x${h}`); }
            await p.screenshot({ path: path.join(OUT, `${n}__${save}__${ui}__${w}x${h}__${theme}.png`) });
          };
          await shotR('reunion');
          await p.click('[data-testid=br-hold]');
          await p.waitForTimeout(300);
          await shotR('reunion-ouverte');
          await p.locator('[data-testid=br-item] .br-opts > button').first().click();
          await p.waitForTimeout(300);
          await p.locator('[data-testid=boardroom]').evaluate((el) => el.closest('.sheet').scrollTo(0, 99999));
          await shotR('reunion-decision');
        } else { problems++; console.log(`✗ réunion introuvable (${ui} ${w}x${h})`); }
      }
      if (ONLY && ONLY.includes('vente')) {
        // Dossier de vente : offre reçue, ouverte depuis le bureau, puis entretien avec le joueur.
        await p.click('.p5-nav button[data-place="bureau"]');
        const row = p.locator('.p5-desk button:has-text("offre"), .p5-desk [role=button]:has-text("offre")');
        if (await row.count()) {
          await row.first().click();
          await p.waitForSelector('[data-testid=sale-dossier]');
          const shotV = async (n) => {
            const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
            if (over) { problems++; console.log(`✗ débordement : ${n} ${ui} ${w}x${h}`); }
            await p.screenshot({ path: path.join(OUT, `${n}__${save}__${ui}__${w}x${h}__${theme}.png`) });
          };
          await shotV('vente');
          await p.locator('[data-testid=sale-dossier]').evaluate((el) => el.closest('.sheet').scrollTo(0, 99999));
          await shotV('vente-voix');
          if (await p.locator('[data-testid=sd-meet]').count()) { await p.click('[data-testid=sd-meet]'); await p.waitForTimeout(300); }
          await p.locator('[data-testid=sale-dossier]').evaluate((el) => el.closest('.sheet').scrollTo(0, 99999));
          await shotV('vente-entretien');
        } else { problems++; console.log(`✗ dossier de vente introuvable (${ui} ${w}x${h})`); }
      }
      if (ONLY && ONLY.includes('dossier')) {
        // Dossier de recrutement : ouvert depuis le bureau, puis rapport approfondi et négociation.
        await p.click('.p5-nav button[data-place="bureau"]');
        const row = p.locator('.p5-desk button:has-text("Recruter"), .p5-desk [role=button]:has-text("Recruter")');
        if (await row.count()) {
          await row.first().click();
          await p.waitForSelector('[data-testid=recruit-dossier]');
          const shotD = async (n) => {
            const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
            if (over) { problems++; console.log(`✗ débordement : ${n} ${ui} ${w}x${h}`); }
            await p.screenshot({ path: path.join(OUT, `${n}__${save}__${ui}__${w}x${h}__${theme}.png`) });
          };
          await shotD('dossier');
          await p.locator('[data-testid=recruit-dossier]').evaluate((el) => el.closest('.sheet').scrollTo(0, 500));
          await shotD('dossier-candidats');
          const deep = p.locator('[data-testid=rd-cand] button:has-text("Rapport approfondi")');
          if (await deep.count()) { await deep.first().click(); await p.waitForTimeout(300); }
          await p.locator('[data-testid=rd-cand] button.primary').first().click();
          await p.waitForTimeout(400);
          await p.locator('[data-testid=recruit-dossier]').evaluate((el) => el.closest('.sheet').scrollTo(0, 99999));
          await shotD('dossier-negociation');
        } else { problems++; console.log(`✗ dossier introuvable (${ui} ${w}x${h})`); }
      }
      if (!ONLY || ONLY.includes('match')) {
        // Jour de match : avance jusqu'au prochain match, affiche, direct, rapport.
        await p.click('.p5-nav button[data-place="bureau"]');
        await p.click('.p5-advance button.primary');
        for (let i = 0; i < 40 && !(await p.locator('[data-testid=md-poster]').count()); i++) {
          if (await p.locator('.sheet-close').count() && !(await p.locator('[data-testid=matchday]').count())) await p.locator('.sheet-close').first().click();
          else if (await p.locator('.p5-advance button.primary').count()) await p.locator('.p5-advance button.primary').click().catch(() => {});
          await p.waitForTimeout(400);
        }
        const shot = async (n) => {
          const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
          if (over) { problems++; console.log(`✗ débordement : ${n} ${ui} ${w}x${h}`); }
          await p.screenshot({ path: path.join(OUT, `${n}__${save}__${ui}__${w}x${h}__${theme}.png`) });
        };
        if (await p.locator('[data-testid=md-poster]').count()) {
          await shot('match-affiche');
          await p.click('[data-testid=md-kickoff]');
          await p.waitForTimeout(12000);
          await shot('match-direct');
          await p.click('[data-testid=md-skip]');
          await p.waitForSelector('[data-testid=md-report]');
          await shot('match-rapport');
          await p.locator('[data-testid=md-report]').evaluate((el) => el.closest('.sheet').scrollTo(0, 99999));
          await shot('match-rapport-bas');
        } else { problems++; console.log(`✗ affiche du match introuvable (${ui} ${w}x${h})`); }
      }
      if (errors.length) { problems++; console.log(`✗ erreurs console (${save} ${ui} ${w}x${h}) : ${errors.slice(0, 3).join(' | ')}`); }
      await ctx.close();
    }
    const files = fs.readdirSync(OUT).filter((f) => f.endsWith('.png')).sort();
    fs.writeFileSync(path.join(OUT, 'captures.csv'), ['ecran;sauvegarde;interface;taille;theme', ...files.map((f) => f.replace(/\.png$/, '').split('__').join(';'))].join('\n') + '\n');
  } finally {
    await browser.close();
    try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); }
  }
  console.log(`${problems === 0 ? '✓' : '✗'} captures dans ${OUT} (${problems} problème(s))`);
  process.exit(problems ? 1 : 0);
})();
