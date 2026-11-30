/** Capture côte à côte de la scène SVG et du prototype Phaser (ADR scène). */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');
const PORT = 4188, BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-transformation');
(async () => {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto(`${BASE}?ui=b`);
  await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
  await p.setInputFiles('input[type=file][accept*=json]', path.join(__dirname, 'demo', 'bel-campus.json'));
  await p.waitForSelector('[data-testid=campus-scene]');
  for (const mode of ['svg', 'phaser']) {
    await p.goto(`${BASE}?ui=b${mode === 'phaser' ? '&scene=phaser' : ''}`);
    if (mode === 'phaser') await p.waitForSelector('[data-ready]', { timeout: 30000 }); else await p.waitForSelector('[data-building]');
    await p.waitForTimeout(800);
    await p.locator('[data-testid=campus-scene]').screenshot({ path: path.join(OUT, `adr-${mode}.png`) });
  }
  await b.close(); process.kill(-server.pid);
})();
