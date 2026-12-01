/**
 * Transformation v2 · lot H : mesures de finition sur une partie réelle (bel-monde.json, deux saisons jouées).
 * Pour chaque lieu et chaque espace : nombre de panneaux, hauteur de page en écrans, violations d'accessibilité
 * (axe-core, règles WCAG 2.1 A et AA), éléments sans nom accessible. Puis performances : chargement d'une
 * sauvegarde et passage d'un moment de la journée, avec un processeur ralenti quatre fois (téléphone modeste simulé).
 * Usage : npm run build -w @president-fc/web && W=390 OUT=… node apps/web/e2e/audit-h.cjs
 * Écrit OUT/audit-<W>.json.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4210;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'audit-out');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
const SAVE = process.env.SAVE || 'bel-monde.json';
const THROTTLE = Number(process.env.THROTTLE || 4);
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const SECTIONS = {
  bureau: ['home', 'inbox', 'agenda'], sport: ['squad', 'staff', 'mandates'], mercato: [], monde: ['standings', 'rivals', 'calendar', 'alumni', 'history'],
  finances: [], vie: ['stadium', 'campus', 'image', 'press', 'gazette', 'territory'], propriete: ['owner', 'audit'],
};

async function waitForServer() {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('Serveur injoignable');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  const report = { width: W, height: H, save: SAVE, throttle: THROTTLE, sections: [], perf: {}, errors: [] };
  try {
    await waitForServer();
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 768, colorScheme: process.env.DARK ? 'dark' : 'light', reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => report.errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    const cdp = await ctx.newCDPSession(p);

    await p.goto(`${BASE}?ui=b`);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', SAVE));
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 60000 });

    // Performances : rechargement (reprise de la partie sauvegardée) puis un moment de la journée, processeur ralenti.
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    let t = Date.now();
    await p.reload();
    await p.waitForSelector('[data-testid=office-scene]', { timeout: 120000 });
    report.perf.resumeMs = Date.now() - t;
    const nav = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n ? { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), transfer: n.transferSize } : null; });
    report.perf.navigation = nav;
    for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) break; await x.first().click(); await p.waitForTimeout(100); }
    const next = p.locator('[data-testid=next-moment]');
    if (await next.count()) {
      const label = await next.textContent();
      t = Date.now();
      await next.click();
      await p.waitForFunction((l) => document.querySelector('[data-testid=next-moment]')?.textContent !== l, label, { timeout: 60000 }).catch(() => {});
      report.perf.nextMomentMs = Date.now() - t;
    }
    const heap = await cdp.send('Runtime.getHeapUsage').catch(() => null);
    if (heap) report.perf.heapMB = Math.round(heap.usedSize / 1e6);
    report.perf.domNodes = await p.evaluate(() => document.getElementsByTagName('*').length);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    for (let i = 0; i < 6; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) break; await x.first().click(); await p.waitForTimeout(100); }

    const goPlace = async (place) => {
      const rail = p.locator(`.p5-nav [data-place=${place}]`).first();
      if (await rail.isVisible()) { await rail.click(); return; }
      await p.locator('[data-place=club]').click();
      const labels = { finances: 'Finances', vie: 'Stade', propriete: 'Propriété' };
      await p.locator('.p5-more-grid button', { hasText: labels[place] }).click();
    };
    for (const [place, secs] of Object.entries(SECTIONS)) {
      for (const sec of secs.length ? secs : [null]) {
        try {
          await goPlace(place);
          if (sec) { const b = p.locator(`.p5-sections [data-section=${sec}]`); if (await b.count()) await b.click(); else if (sec !== secs[0]) continue; }
          await p.waitForTimeout(400);
          for (let i = 0; i < 4; i++) { const x = p.locator('.sheet-close'); if (!(await x.count())) break; await x.first().click(); await p.waitForTimeout(100); }
          const m = await p.evaluate(() => {
            const main = document.querySelector('main') ?? document.body;
            const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
            const panels = [...main.querySelectorAll('.card, section')].filter((el) => vis(el) && !el.parentElement?.closest('.card, section')).length;
            const unnamed = [...document.querySelectorAll('button, a[href], input, select, textarea, [role=button]')].filter((el) => vis(el) && !(el.getAttribute('aria-label') || el.textContent?.trim() || el.getAttribute('title') || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label'))).length;
            const smallEls = [...document.querySelectorAll('button, a[href], [role=button], input[type=checkbox], select')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 24 || r.width < 24); });
            return { panels, screens: Math.round((document.documentElement.scrollHeight / innerHeight) * 10) / 10, hScroll: document.documentElement.scrollWidth > innerWidth + 1, unnamed, smallTargets: smallEls.length, smallSample: smallEls.slice(0, 3).map((el) => `${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)} ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} « ${(el.textContent ?? '').trim().slice(0, 20)} »`) };
          });
          await p.addScriptTag({ content: AXE }).catch(() => {});
          const axe = await p.evaluate(async () => {
            const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
            return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') ?? '', why: (v.nodes[0]?.any?.[0]?.message ?? '').slice(0, 160), html: (v.nodes[0]?.html ?? '').slice(0, 160) }));
          });
          report.sections.push({ place, section: sec ?? place, ...m, axe });
          console.log(`${place}/${sec ?? '-'} : ${m.panels} panneaux, ${m.screens} écrans${m.hScroll ? ', DÉFILEMENT HORIZONTAL' : ''}, ${m.unnamed} sans nom, ${m.smallTargets} cibles < 24 px, axe ${axe.map((v) => `${v.id}×${v.nodes}`).join(' ') || 'rien'}`);
        } catch (e) { console.log(`${place}/${sec} : erreur ${String(e).slice(0, 120)}`); }
      }
    }
    // Clavier : les premiers arrêts de tabulation ont-ils un focus visible ?
    await goPlace('bureau');
    await p.keyboard.press('Tab');
    let visibleFocus = 0, stops = 0;
    for (let i = 0; i < 25; i++) {
      const ok = await p.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return null; const s = getComputedStyle(el); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' || (s.borderStyle !== 'none' && !/rgba\(0, 0, 0, 0\)|transparent/.test(s.borderColor) && parseFloat(s.borderWidth) >= 2); });
      if (ok !== null) { stops++; if (ok) visibleFocus++; else (report.noFocus ??= []).push(await p.evaluate(() => { const el = document.activeElement; return `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} « ${(el.textContent ?? '').trim().slice(0, 24)} »`; })); }
      await p.keyboard.press('Tab');
    }
    report.keyboard = { stops, visibleFocus };
    console.log(`clavier : ${visibleFocus}/${stops} arrêts avec un focus visible`);
    console.log(`perf (processeur ÷${THROTTLE}) : reprise ${report.perf.resumeMs} ms, moment suivant ${report.perf.nextMomentMs} ms, mémoire JS ${report.perf.heapMB} Mo, ${report.perf.domNodes} nœuds`);
  } finally {
    await browser.close();
    try { process.kill(-server.pid); } catch {}
  }
  fs.writeFileSync(path.join(OUT, `audit-${W}${H !== 844 && W < 768 ? `x${H}` : ""}${process.env.DARK ? "-sombre" : ""}.json`), JSON.stringify(report, null, 1));
  console.log(report.errors.length ? `erreurs JS : ${report.errors[0]}` : 'aucune erreur JavaScript');
  // Garde-fou (lot H) : l'audit échoue s'il trouve un défaut d'accessibilité. La performance est mesurée, pas notée.
  const bad = report.sections.filter((s) => s.axe?.length || s.unnamed || s.smallTargets || s.hScroll).map((s) => `${s.place}/${s.section ?? '-'}`);
  if (report.keyboard && report.keyboard.visibleFocus < report.keyboard.stops) bad.push('focus clavier');
  if (report.errors.length) bad.push('erreurs JavaScript');
  console.log(bad.length ? `${bad.length} défaut(s) : ${bad.join(', ')}` : 'Tout est vert');
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
