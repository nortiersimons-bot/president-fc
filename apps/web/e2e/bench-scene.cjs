/**
 * ADR scène : mesure de la scène SVG (DOM) contre le prototype Phaser, sur le même campus et la même partie.
 * Téléphone émulé (Pixel 7, écran tactile), processeur ralenti 4 fois. Usage : node apps/web/e2e/bench-scene.cjs
 */
const { chromium, devices } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');

const PORT = 4192;
const BASE = `http://localhost:${PORT}/president-fc/`;
const RUNS = Number(process.env.RUNS || 3);
const THROTTLE = Number(process.env.THROTTLE || 4);

async function waitForServer() {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('Serveur injoignable');
}
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

async function measure(browser, mode) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  // Octets de JavaScript par chargement : cache désactivé, chaque fichier compté une fois (taille du corps).
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  let js = new Map();
  p.on('response', async (r) => { if (/\.m?js(\?|$)/.test(r.url())) { try { js.set(r.url(), (await r.body()).length); } catch {} } });
  const jsTotal = () => [...js.values()].reduce((a, b) => a + b, 0);
  // Importer la partie une fois (sans ralentissement), puis mesurer des chargements à froid de la page.
  await p.goto(`${BASE}?ui=b`);
  await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
  await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-campus.json'));
  await p.waitForSelector('[data-testid=tab-campus]', { timeout: 30000 }); await p.$eval('[data-testid=tab-campus]', (b) => b.click()); await p.waitForSelector('[data-testid=campus-scene]', { timeout: 30000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  const res = { load: [], idleFps: [], panFps: [], longFrames: [], tap: [], heap: [], nodes: [] };
  for (let i = 0; i < RUNS; i++) {
    js = new Map();
    const t0 = Date.now();
    await p.goto(`${BASE}?ui=b${mode === 'phaser' ? '&scene=phaser' : ''}`);
    if (mode === 'phaser') await p.waitForSelector('[data-testid=phaser-host][data-ready]', { timeout: 60000 });
    else await p.waitForFunction(() => document.querySelectorAll('[data-building]').length === 6, null, { timeout: 60000 });
    res.load.push(Date.now() - t0);
    await p.waitForTimeout(300);
    res.jsBytes = jsTotal(); res.jsFiles = js.size;
    await p.locator('[data-testid=campus-scene]').scrollIntoViewIfNeeded();
    await p.waitForTimeout(500);
    // Images par seconde au repos, puis pendant un déplacement dans le campus.
    const frames = (ms) => p.evaluate((ms) => new Promise((ok) => { let n = 0, last = performance.now(), long = 0; const t = last; const f = (now) => { n++; if (now - last > 50) long++; last = now; if (now - t < ms) requestAnimationFrame(f); else ok({ fps: (n * 1000) / (now - t), long }); }; requestAnimationFrame(f); }), ms);
    res.idleFps.push((await frames(2000)).fps);
    let pan;
    if (mode === 'svg') {
      // Zoom ×2 puis glisser dans la scène, comme au doigt.
      await p.locator('.cs-zoom button[aria-label=Zoomer]').click();
      const box = await p.locator('.cs-stage').boundingBox();
      const fp = frames(2000);
      await p.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
      await p.mouse.down();
      for (let k = 0; k < 40; k++) await p.mouse.move(box.x + box.width * (0.7 - 0.4 * Math.abs(Math.sin(k / 6))), box.y + box.height / 2, { steps: 2 });
      await p.mouse.up();
      pan = await fp;
      await p.locator('.cs-zoom-all').click();
    } else {
      const box = await p.locator('[data-testid=phaser-host] canvas').boundingBox();
      const fp = frames(2000);
      await p.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
      await p.mouse.down();
      for (let k = 0; k < 40; k++) await p.mouse.move(box.x + box.width * (0.7 - 0.4 * Math.abs(Math.sin(k / 6))), box.y + box.height / 2, { steps: 2 });
      await p.mouse.up();
      pan = await fp;
    }
    res.panFps.push(pan.fps); res.longFrames.push(pan.long);
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    res.heap.push(m.JSHeapUsedSize / 1e6); res.nodes.push(m.Nodes);
    // Latence du toucher : d'une personne à sa conversation.
    if (mode === 'svg') {
      const t = Date.now(); await p.locator('.cs-person').first().click(); await p.waitForSelector('[data-testid=conversation]'); res.tap.push(Date.now() - t);
    } else {
      // Toucher le premier personnage : on lit sa position dans la scène Phaser via la carte de la personne la plus proche.
      const box = await p.locator('[data-testid=phaser-host] canvas').boundingBox();
      const t = Date.now();
      // Balayage léger pour trouver une personne (les dessins sont petits) : on clique tant qu'aucune fenêtre ne s'ouvre.
      let hit = false;
      for (let gx = 0.1; gx < 0.95 && !hit; gx += 0.05) for (let gy = 0.35; gy < 0.95 && !hit; gy += 0.06) {
        await p.mouse.click(box.x + box.width * gx, box.y + box.height * gy);
        hit = (await p.locator('[data-testid=conversation], [data-testid=scene-building]').count()) > 0;
      }
      res.tapFound = hit; res.tap.push(hit ? Date.now() - t : NaN);
    }
  }
  await ctx.close();
  return res;
}

(async () => {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitForServer();
    for (const mode of ['svg', 'phaser']) {
      const r = await measure(browser, mode);
      console.log(JSON.stringify({ mode, throttle: THROTTLE, runs: RUNS, loadMs: med(r.load), loads: r.load, jsKB: Math.round(r.jsBytes / 1024), jsFiles: r.jsFiles, idleFps: +med(r.idleFps).toFixed(1), panFps: +med(r.panFps).toFixed(1), longFrames: med(r.longFrames), heapMB: +med(r.heap).toFixed(1), domNodes: med(r.nodes), tapMs: med(r.tap) }));
    }
  } finally {
    await browser.close();
    try { process.kill(-server.pid); } catch {}
  }
})();
