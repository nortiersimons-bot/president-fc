/**
 * Captures de référence (phase 4) : chaque écran majeur, dans des sauvegardes de démonstration
 * reproductibles (demo-saves.ts), à plusieurs largeurs. Mesure aussi, pour l'audit :
 * débordement horizontal, hauteur de page, cibles tactiles < 44 px, textes < 12 px, nombre de cartes.
 * Usage : npm run build -w @president-fc/web && OUT=dossier LABEL=avant node apps/web/e2e/captures.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4181;
const URL = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures');
const LABEL = process.env.LABEL || 'avant';
const DEMO = path.join(__dirname, 'demo');
const ALL = [[320, 720], [360, 760], [390, 844], [412, 915], [430, 932], [768, 1024], [834, 1194], [1024, 768], [1280, 800], [1440, 900], [800, 360]];
const SIZES = process.env.SIZES ? process.env.SIZES.split(',').map((s) => s.split('x').map(Number)) : ALL;
const metrics = [];
const THEME = process.env.THEME || ''; // '' = automatique (sombre en headless), 'light' ou 'dark'

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(URL)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Serveur injoignable');
}

async function measure(p) {
  return p.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const targets = [...document.querySelectorAll('button, a, input, select, [role=button], summary')].filter(vis);
    // Une case ou un curseur dans un <label> se touche par tout le label : on mesure le label.
    const box = (el) => ((el.tagName === 'INPUT' && el.closest('label')) || el).getBoundingClientRect();
    const small = targets.filter((el) => { const r = box(el); return r.height < 44 || r.width < 44; }).length;
    let tiny = 0;
    let tinyContent = 0; // hors pastilles décoratives et textes de graphiques SVG
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement;
      if (!el || seen.has(el) || !walker.currentNode.textContent.trim() || !vis(el)) continue;
      seen.add(el);
      if (parseFloat(getComputedStyle(el).fontSize) < 12) { tiny++; if (!el.closest('[aria-hidden=true], svg, .badge-club')) tinyContent++; }
    }
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      height: document.documentElement.scrollHeight,
      targets: targets.length, smallTargets: small, textEls: seen.size, tinyText: tiny, tinyContent,
      cards: document.querySelectorAll('.card').length,
      smallList: targets.filter((el) => { const r = box(el); return r.height < 44 || r.width < 44; }).map((el) => { const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()}.${el.className}|${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}|${Math.round(r.width)}x${Math.round(r.height)}`; }),
      // Règle du projet : aucune source ni référence documentaire à l'écran.
      sources: (document.body.textContent.match(/(Sources? ?:|\([A-Z][^()]{1,40}, \d{2}\/\d{2}\/\d{4}\)|https?:\/\/|www\.|\b\w+\.(?:com|be|org)\b)/g) || []).slice(0, 5),
    };
  });
}

async function shot(p, name, ctx) {
  await p.waitForTimeout(350);
  const m = await measure(p);
  const file = `${name}__${ctx.save}__${ctx.w}x${ctx.h}${THEME ? '__' + THEME : ''}.png`;
  const overlay = (await p.locator('.sheet').count()) > 0; // une fenêtre fixe se capture à l'écran, pas en pleine page
  await p.screenshot({ path: path.join(OUT, file), fullPage: !overlay });
  metrics.push({ screen: name, save: ctx.save, width: ctx.w, height: ctx.h, file, ...m });
}

async function closeOverlays(p) {
  for (let i = 0; i < 6; i++) {
    const sur = p.locator('[data-testid=surprise] .choice').first();
    if (await sur.count()) { await sur.click(); await p.waitForTimeout(200); continue; }
    const close = p.locator('.sheet-close, [data-testid=monthly] button').first();
    if (await close.count()) { await close.click(); await p.waitForTimeout(200); continue; }
    break;
  }
}

/** Ouvre un écran ; renvoie faux s'il n'existe pas dans cette partie. Les sélecteurs suivent l'interface en place. */
const SCREENS = {
  accueil: async (p) => { await p.click('.tabbar >> text=Accueil'); return true; },
  messages: async (p) => { await p.click('.tabbar >> text=Messages'); return true; },
  calendrier: async (p) => { await p.click('.tabbar >> text=Calendrier'); const b = p.locator('[data-testid=calendar-views] >> text=Matchs'); if (await b.count()) await b.click(); return true; },
  agenda: async (p) => { await p.click('.tabbar >> text=Calendrier'); const b = p.locator('[data-testid=calendar-views] >> text=Mon agenda'); if (!(await b.count())) return false; await b.click(); return true; },
  classements: async (p) => { await p.click('.tabbar >> text=Classements'); return true; },
  club: async (p) => { await p.click('.tabbar >> text=Club'); return true; },
};
const CLUB = { Effectif: 'squad', Mercato: 'mercato', Finances: 'finances', Stade: 'stadium', 'Image et presse': 'image', 'Mon patrimoine': 'wealth', Propriété: 'owner', Territoire: 'territory', Staff: 'staff', Mandats: 'mandates', Historique: 'audit' };

/** Ouvre une section du club : ancienne grille de tuiles (captures « avant ») ou familles + sous-onglets (phase 4). */
async function openClub(p, label) {
  await p.click('.tabbar >> text=Club');
  await p.waitForTimeout(150);
  const t = p.locator(`.tiles-nav >> text="${label}"`).first();
  if (await t.count()) { await t.click(); return true; }
  const id = CLUB[label];
  const fam = p.locator(`.club-families [data-fam-ids~="${id}"]`).first();
  if (!(await fam.count())) return false;
  await fam.click();
  const sub = p.locator(`.subtabs [data-tab="${id}"]`).first();
  if (await sub.count()) await sub.click();
  return true;
}

async function captureSave(browser, save, sizes, full) {
  for (const [w, h] of sizes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    if (THEME) await p.addInitScript((t) => localStorage.setItem('pfc-theme', t), THEME);
    p.on('dialog', (d) => d.accept());
    await p.goto(URL);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(DEMO, `${save}.json`));
    await p.waitForSelector('.tabbar', { timeout: 30000 });
    await p.waitForTimeout(400);
    const c = { save, w, h };
    // Dossier en attente : la fiche s'ouvre parfois d'elle-même ; on la capture puis on la ferme.
    if (await p.locator('.sheet').count()) { await shot(p, 'fenetre-ouverte-au-chargement', c); await closeOverlays(p); }
    for (const [name, go] of Object.entries(SCREENS)) { if (await go(p)) await shot(p, name, c); }
    if (full) {
      for (const label of Object.keys(CLUB)) if (await openClub(p, label)) await shot(p, `club-${label.toLowerCase().replace(/ /g, '-')}`, c);
      // Fiche joueur.
      if (await openClub(p, 'Effectif')) {
        const row = p.locator('tr.tap').first();
        if (await row.count()) { await row.click(); await shot(p, 'fiche-joueur', c); await closeOverlays(p); }
      }
      // Rapport de match.
      await p.click('.tabbar >> text=Calendrier');
      const played = p.locator('button.fixture:has(.score), button.fixture').first();
      if (await played.count()) { await played.click(); await shot(p, 'rapport-de-match', c); await closeOverlays(p); }
      // Menu des sauvegardes.
      await p.click('button[aria-label=Menu]');
      await shot(p, 'menu-sauvegardes', c);
    }
    await ctx.close();
  }
}

async function captureNewGame(browser, sizes) {
  for (const [w, h] of sizes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    if (THEME) await p.addInitScript((t) => localStorage.setItem('pfc-theme', t), THEME);
    await p.goto(URL);
    await p.waitForSelector('[data-testid=country-pick]');
    const c = { save: 'aucune', w, h };
    await shot(p, 'nouvelle-partie', c);
    const wiz = await p.locator('[data-testid=wizard-steps]').count();
    if (wiz) { await p.click('[data-testid=wizard-steps] button:has-text("Scénario")'); await shot(p, 'nouvelle-partie-role', c); await p.click('[data-testid=wizard-steps] button:has-text("Club")'); }
    await p.click('text=Standard de Liège').catch(() => {});
    await shot(p, 'nouvelle-partie-club-choisi', c);
    if (wiz) { await p.click('[data-testid=wizard-steps] button:has-text("Démarrage")'); await shot(p, 'nouvelle-partie-demarrage', c); }
    await ctx.close();
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitForServer();
    if (process.env.ONLY) await captureSave(browser, process.env.ONLY, SIZES, true);
    else await runAll(browser);
  } finally {
    await browser.close();
    server.kill();
  }
  fs.writeFileSync(path.join(OUT, `mesures-${LABEL}.json`), JSON.stringify(metrics, null, 1));
  console.log(`${metrics.length} captures dans ${OUT}`);
})();

async function runAll(browser) {
    await captureNewGame(browser, SIZES);
    await captureSave(browser, 'bel-proprietaire', SIZES, true);
    await captureSave(browser, 'bel-president-dossier', SIZES.filter(([w]) => [360, 412, 1280].includes(w)), true);
    for (const s of ['arg', 'fra', 'jpn', 'mex', 'mar', 'nzl']) await captureSave(browser, `${s}-proprietaire`, SIZES.filter(([w]) => [360, 1280].includes(w)), s === 'arg');
}
