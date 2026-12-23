/**
 * Un robot joue tous les mini-jeux, un par un : il ouvre chaque lieu, touche à tout, va jusqu'au bout, et vérifie qu'on en
 * sort, que rien ne casse et que le club a changé. Construire d'abord avec VITE_ROBOT=1 dans dist-robot :
 * VITE_ROBOT=1 npx vite build --outDir dist-robot && PARTIES=<dossier de jour-de-match-parties.ts> node e2e/mini-jeux.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const PORT = Number(process.env.PORT || 4331), BASE = `http://localhost:${PORT}/president-fc/`, W = Number(process.env.W || 390), H = Number(process.env.H || 844);
const DIR = process.env.PARTIES || '/tmp/jdm', OUT = process.env.OUT || '/tmp/mini', N = Number(process.env.PAGES || 4), COUPS = Number(process.env.COUPS || 40);
const SORTIE = /^(Rentrer|Partir|Quitter|Fermer$|Retour|Sortir|Plus tard|Pas maintenant|Laisser|Revenir|Une autre fois|Passer|Réfléchir|×|✕)/;
const seul = process.env.SEUL?.split(','), parts = process.env.LIEUX?.split(',');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const serveur = spawn('npx', ['vite', 'preview', '--outDir', 'dist-robot', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const nav = await chromium.launch(), res = [], vus = new Set();
  try {
    for (let i = 0; i < 60; i++) { if (await fetch(BASE).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 300)); }
    const ouvrir = async (nom) => {
      const p = await (await nav.newContext({ viewport: { width: W, height: H }, reducedMotion: process.env.CALME ? 'reduce' : 'no-preference' })).newPage(); p.setDefaultTimeout(20000); p.erreurs = [];
      p.on('pageerror', (e) => p.erreurs.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|404/.test(m.text())) p.erreurs.push(m.text().slice(0, 200)); });
      await p.goto(BASE); await p.locator('input[type=file]').setInputFiles(path.join(DIR, `${nom}.json`)); await p.waitForSelector('.v2-top'); return p;
    };
    // Ce que chaque partie propose aujourd'hui.
    const noms = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((n) => !seul || seul.includes(n)), taches = [];
    const lister = async (nom) => {
      const p = await ouvrir(nom);
      const l = await p.evaluate(() => { const j = window.__jeu, vu = [], g = () => {}; const e = j.etat(j.p); return j.activites(j.p, { match: false, ...e }, { go: g, decor: g, photo: g, seance: g, decisions: g }).map((a, i) => ({ i, id: a.id, clic: !!a.onClick })); });
      for (const a of l) if (a.clic) taches.push({ nom, id: a.id }); await p.context().close();
    };
    const pool = async (l, f) => { const q = [...l]; await Promise.all(Array.from({ length: N }, async () => { while (q.length) await f(q.shift()); })); };
    if (!parts) await pool(noms, (n) => lister(n).catch((e) => console.log('LISTE', n, String(e).slice(0, 200))));
    else for (const x of parts) { const [nom, quoi, arg] = x.split(':'); taches.push({ nom, id: quoi, lieu: { quoi, ...(arg ? { id: arg, cle: arg } : {}) } }); }
    // Une activité proposée par plusieurs parties n'est jouée que dans la première.
    const uniques = parts ? taches : taches.filter((t) => { if (vus.has(t.id)) return false; vus.add(t.id); return true; });
    console.log(`${uniques.length} activités : ${uniques.map((t) => t.id).join(' ')}`);
    // Les jeux qui se jouent au doigt : balayer le décor de haut en bas, puis toucher quelques points.
    const geste = async (p) => {
      const c = await p.evaluate(() => { const c = [...document.querySelectorAll('[role=dialog] canvas, canvas')].at(-1); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left, Math.max(0, r.top), r.width, Math.min(innerHeight, r.height)]; }); if (!c) return;
      const [x, y, w, h] = c; await p.mouse.move(x + w * 0.15, y + h * 0.3); await p.mouse.down(); for (let k = 0; k < 8; k++) await p.mouse.move(x + w * (k % 2 ? 0.15 : 0.85), y + h * (0.3 + k * 0.05), { steps: 4 }); await p.mouse.up();
      for (let k = 0; k < 3; k++) await p.mouse.click(x + w * (0.2 + Math.random() * 0.6), y + h * (0.25 + Math.random() * 0.4));
    };
    const texte = (p) => p.evaluate(() => ([...document.querySelectorAll('[role=dialog]')].at(-1) ?? document.body).innerText.slice(0, 3000));
    const grille = async (p, stop) => { for (let y = 0.15; y < 0.7; y += 0.09) for (let x = 0.12; x < 0.95; x += 0.13) { await p.mouse.click(W * x, H * y); await p.waitForTimeout(60); if (await stop()) { for (let k = 0; k < 9; k++) await p.mouse.click(W * x, H * y); return; } } };
    const jouer = async (t) => {
      const p = await ouvrir(t.nom).catch((e) => { console.log('✗', t.id, t.nom, String(e).slice(0, 120)); return null; }); if (!p) return; const journal = [], r = { ...t, journal }; res.push(r);
      try {
        const etat = () => p.evaluate(() => { const j = window.__jeu; return { lieu: j.vestiaire ? 'mots' : j.lieu ? j.lieu.quoi : null, etat: JSON.stringify(j.p) }; });
        const a0 = await etat();
        if (t.lieu) await p.evaluate((l) => window.__jeu.aller(l), t.lieu);
        else await p.evaluate((id) => { const j = window.__jeu, g = () => {}; j.activites(j.p, { match: false, ...j.etat(j.p) }, { go: g, decor: g, photo: g, seance: g, decisions: g }).find((a) => a.id === id).onClick(); }, t.id);
        await p.waitForTimeout(900); r.lieu = (await etat()).lieu; if (!r.lieu) { r.bilan = 'pas un lieu'; return; }
        const compte = new Map(), textes = new Set(); let vide = 0, fini = false, n = 0, grilles = 0;
        await p.screenshot({ path: path.join(OUT, `${t.id}-0.png`) });
        for (; n < COUPS && !fini; n++) {
          const boutons = await p.evaluate(() => {
            const racine = [...document.querySelectorAll('[role=dialog]')].at(-1) ?? document.body, vus = []; let i = 0;
            for (const b of racine.querySelectorAll('button, input[type=range], select')) { const r = b.getBoundingClientRect(); if (b.disabled || r.width < 2 || r.height < 2 || getComputedStyle(b).visibility === 'hidden') continue; b.dataset.robot = String(i++); vus.push({ t: (b.innerText || b.getAttribute('aria-label') || b.type || '').trim().replace(/\s+/g, ' ').slice(0, 60), g: b.tagName, petit: b.tagName === 'BUTTON' && Math.min(r.width, r.height) < 24, hors: r.right > innerWidth + 1 || r.left < -1, sortie: r.top < 75 && r.left > innerWidth * 0.5 }); }
            return { vus, texte: racine.innerText.slice(0, 3000), large: document.documentElement.scrollWidth > innerWidth + 1, dialogue: racine !== document.body };
          });
          if (/undefined|NaN|\[object|Infinity/.test(boutons.texte)) textes.add(`texte cassé : ${boutons.texte.match(/.{0,40}(undefined|NaN|\[object|Infinity).{0,40}/)?.[0]}`);
          if (boutons.large) textes.add('déborde en largeur');
          const l = boutons.vus.map((b, i) => ({ ...b, i })).filter((b) => b.g !== 'SELECT');
          if (!l.length) { if (++vide > 40) { textes.add('BLOQUÉ : aucun bouton pendant 20 s'); break; } await geste(p); if ((await etat()).lieu !== r.lieu) fini = true; await p.waitForTimeout(300); n--; continue; }
          if (n % 5 === 4 && !fini) await geste(p);
          vide = 0;
          const cle = (b) => b.t.replace(/\d+/g, '#'), note = (b) => (compte.get(cle(b)) ?? 0) * 10 + (b.sortie || SORTIE.test(b.t) ? 1000 : 0) + Math.random() * 3;
          let b = l.sort((x, y) => note(x) - note(y))[0]; if (n >= COUPS - 6) b = l.find((x) => x.sortie || SORTIE.test(x.t)) ?? b;
          // Il ne reste que la sortie : certains décors se touchent directement. On essaie d'abord une grille de points.
          if ((b.sortie || SORTIE.test(b.t)) && n < COUPS - 6 && grilles < 3) { const g0 = (await etat()).etat, t0 = boutons.texte; grilles++; await grille(p, async () => (await etat()).etat !== g0 || (await texte(p)) !== t0); if ((await etat()).lieu !== r.lieu) fini = true; n--; if ((await texte(p)) === t0) grilles = 3; continue; }
          compte.set(cle(b), (compte.get(cle(b)) ?? 0) + 1); journal.push(b.t || b.g);
          await p.evaluate(({ i, rng }) => { const e = document.querySelector(`[data-robot="${i}"]`); if (!e) return; if (e.type === 'range') { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(e, String(Number(e.min || 0) + rng * (Number(e.max || 100) - Number(e.min || 0)))); e.dispatchEvent(new Event('input', { bubbles: true })); } else e.click(); }, { i: b.i, rng: Math.random() });
          await p.waitForTimeout(450); const e = await etat(); if (e.lieu !== r.lieu) { fini = true; if (e.lieu) journal.push(`→ ${e.lieu}`); }
          else if (n % 6 === 5) await p.screenshot({ path: path.join(OUT, `${t.id}-${n + 1}.png`) });
        }
        const a1 = await etat(); r.change = a1.etat !== a0.etat; r.coups = n; if (!fini) textes.add('jamais sorti'); if (!r.change) textes.add('club inchangé');
        if (textes.size) await p.screenshot({ path: path.join(OUT, `${t.id}-fin.png`) });
        r.pb = [...textes, ...p.erreurs]; 
      } catch (e) { r.pb = [`ÉCHEC ${String(e).slice(0, 200)}`, ...p.erreurs]; }
      finally { console.log(`${r.bilan ? '·' : r.pb?.length ? '✗' : '✓'} ${t.id} (${t.nom}${r.lieu ? ` → ${r.lieu}` : ''}) ${r.bilan ?? `${r.coups} coups`} ${(r.pb ?? []).join(' | ')}`); await p.context().close().catch(() => {}); }
    };
    await pool(uniques, jouer);
    fs.writeFileSync(path.join(OUT, 'journal.json'), JSON.stringify(res, null, 1));
    console.log(`Lieux joués : ${[...new Set(res.map((r) => r.lieu).filter(Boolean))].sort().join(' ')}`);
    if (res.some((r) => r.pb?.length)) process.exitCode = 1;
  } finally { await nav.close(); try { process.kill(-serveur.pid); } catch { /* déjà arrêté */ } }
})();
