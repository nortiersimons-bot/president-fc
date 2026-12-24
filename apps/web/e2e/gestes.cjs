/**
 * Les gestes du président, joués comme un joueur : tirer une bière, faire la ronde, dégager la neige, le kicker, le chien…
 * VITE_ROBOT=1 npx vite build --outDir dist-robot && node e2e/gestes.cjs (SEUL=pompe,ronde pour n'en jouer que quelques-uns).
 */
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const PORT = Number(process.env.PORT || 4336), BASE = `http://localhost:${PORT}/president-fc/`, W = Number(process.env.W || 390), H = Number(process.env.H || 844), OUT = process.env.OUT || path.join(os.tmpdir(), 'gestes');
let rates = 0; const check = (ok, l) => { console.log(`${ok ? '✓' : '✗'} ${l}`); if (!ok) rates++; };
const cliquer = (p, t) => p.getByRole('button', { name: t }).first().click(), dit = (p) => p.locator('.mots-bas h3').first().innerText(), ecran = (p) => p.locator('.relief-plein canvas').boundingBox();

const GESTES = {
  pompe: ['pompe', async (p, { shot }) => {
    await cliquer(p, 'Nouer le tablier'); const b = p.getByRole('button', { name: 'Tirer' });
    for (let k = 0; k < 9 && await b.count(); k++) { const r = await b.boundingBox(); await p.mouse.move(r.x + 40, r.y + 20); await p.mouse.down(); if (k === 2) await shot('coule'); await p.waitForFunction((x) => parseFloat(document.querySelector('.barre-tonte i')?.style.width || '0') >= x, 88, { polling: 'raf', timeout: 15000 }).catch(() => {}); await p.mouse.up(); if (k === 3) await shot('verre'); await p.waitForTimeout(1500); }
    await p.locator('.mots-haut', { hasText: 'La soirée' }).waitFor(); await shot('fin'); check(/[3-6] bien servi/.test(await p.locator('.mots-haut').innerText()), 'pompe : des verres bien servis'); for (let k = 0; k < 3; k++) { const n = p.getByRole('button', { name: /oreille|Essuyer/ }); if (await n.count()) await n.click(); } await cliquer(p, 'Rendre le tablier');
  }],
  ronde: ['ronde', async (p, { shot }) => {
    await cliquer(p, 'Allumer la lampe'); const c = await ecran(p); await p.mouse.move(100, 200); await p.mouse.down(); await p.mouse.move(120, 260, { steps: 6 }); await p.waitForTimeout(700); await shot('lampe'); await p.mouse.up();
    for (let y = .12; y < .74; y += .055) for (let x = .06; x < .98; x += .11) { if (await p.getByRole('button', { name: 'Tourner la clé' }).count()) break; await p.mouse.click(c.x + c.width * x, c.y + c.height * y); }
    await shot('regle'); await p.getByRole('button', { name: 'Tourner la clé' }).waitFor({ timeout: 45000 }); console.log('  ', await p.locator('.mots-haut').innerText(), '|', await dit(p)); check(/[3-4] sur 4/.test(await p.locator('.mots-haut').innerText()), 'ronde : ce qui cloche se touche'); await cliquer(p, 'Tourner la clé');
  }],
  carte: [null, async (p, { shot }) => {
    await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Stade', { exact: true }).first().click(); const c = p.locator('.v2-ecoles li', { hasText: 'La pompe à bière' }); await c.scrollIntoViewIfNeeded(); await shot('club'); check(await p.locator('.v2-ecoles li', { hasText: 'Le tournoi de kicker' }).count() === 1, 'carte : ce que font vos mains');
    await p.evaluate(() => { navigator.vibrate ??= () => true; }); await p.locator('nav button').filter({ hasText: 'Président' }).first().click(); await p.getByText('Réglages', { exact: false }).first().click(); const v = p.getByRole('radio', { name: 'Douces' }); await v.scrollIntoViewIfNeeded(); await v.click(); await shot('reglages'); check(await v.getAttribute('aria-checked') === 'true', 'vibrations : réglables');
  }],
  car: ['car', async (p, { shot }) => {
    await p.waitForTimeout(900); await shot('dedans'); const c = await ecran(p); await p.mouse.click(c.x + c.width * .7, c.y + c.height * .34); await p.waitForTimeout(900); console.log('  ', await dit(p)); check(!/Où vous asseyez/.test(await dit(p)), 'car : on touche quelqu’un, on s’assoit');
    while (await p.locator('.live-places.corps button').count()) { await p.locator('.live-places.corps button').first().click(); await p.waitForTimeout(250); } await p.waitForTimeout(900); await shot('assis'); await cliquer(p, 'Regarder par la vitre'); await p.waitForTimeout(900); await shot('fume'); await cliquer(p, 'On pousse');
    const r = await p.getByRole('button', { name: 'Pousser' }).boundingBox(); for (let k = 0; k < 9 && await p.getByRole('button', { name: 'Pousser' }).count(); k++) { const ok = await p.waitForFunction(() => { const x = parseFloat(document.querySelector('.barre-tonte i')?.style.width || '0'); return x > 80 && x < 96; }, null, { polling: 'raf', timeout: 5000 }).catch(() => 0); if (!ok) break; await p.mouse.click(r.x + 40, r.y + 20); if (k === 2) await shot('pousse'); await p.waitForTimeout(500); }
    await p.waitForTimeout(1300); await shot('part'); check(/tousse, puis part/.test(await dit(p)), 'car : poussé en mesure, il repart');
  }],
  pari: ['pari', async (p, { shot }) => { await p.waitForTimeout(600); await shot('appel'); await cliquer(p, /^L’écharpe/); await p.waitForTimeout(700); await shot('serment'); check(/crachez/.test(await dit(p)), 'pari : tenu'); }],
  pariperdu: ['pari', async (p, { shot }) => {
    await p.waitForTimeout(600); await shot('avant'); const c = await ecran(p); await p.mouse.click(c.x + c.width * .42, c.y + c.height * .4); await p.waitForTimeout(400); check(/Un tour/.test(await dit(p)), 'pari : l’écharpe se noue en touchant'); await cliquer(p, 'Un tour d’écharpe'); await cliquer(p, 'Un tour d’écharpe'); await cliquer(p, 'La photo'); await p.waitForTimeout(700); await shot('photo'); await cliquer(p, 'Ranger la photo');
    await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Stade', { exact: true }).first().click(); const l = p.locator('.v2-ecoles li', { hasText: 'Les paris' }); await l.scrollIntoViewIfNeeded(); await shot('club'); check(/Vous portez/.test(await l.innerText()), 'pari : l’écharpe se porte une semaine');
  }],
  parigagne: ['pari', async (p, { shot }) => { await p.waitForTimeout(600); await shot('avant'); for (let k = 0; k < 3; k++) { await cliquer(p, 'Servir le suivant'); await p.waitForTimeout(700); if (k === 1) await shot('sert'); } await cliquer(p, 'La photo'); check(/sert très bien/.test(await dit(p)), 'pari : encaissé'); }],
  police: ['police', async (p, { shot }) => {
    await cliquer(p, 'Refaire le plan'); await p.waitForTimeout(1800); await shot('arrivee'); const c = await ecran(p); for (const [x, y] of [[.2, .19], [.82, .2], [.2, .45], [.83, .45]]) await p.mouse.click(c.x + c.width * x, c.y + c.height * y); await p.waitForTimeout(500); await shot('place'); console.log('  ', await p.locator('.mots-haut').innerText()); check(!/^6 /m.test(await p.locator('.mots-haut b').innerText()), 'police : une équipe part où l’on touche');
    await cliquer(p, 'Et ensuite'); await p.waitForTimeout(1500); await shot('match'); await cliquer(p, 'Et ensuite'); await cliquer(p, 'Montrer au commissaire'); await p.waitForTimeout(700); await shot('juge'); check(/il y a qui/.test(await dit(p)), 'police : un trou dans le plan se voit');
  }],
  piquet: ['piquet', async (p, { shot }) => {
    await p.waitForTimeout(700); await shot('avant'); await cliquer(p, 'Apporter la soupe'); const c = await ecran(p); await p.waitForTimeout(500); await shot('faim'); const lu = async () => p.locator('.mots-haut b').innerText().catch(() => '');
    for (const t = Date.now(); Date.now() - t < 32000 && /bol/.test(await lu()); await p.waitForTimeout(120)) for (let y = .34; y < .52 && /bol/.test(await lu()); y += .06) for (let x = .08; x < .96; x += .1) await p.mouse.click(c.x + c.width * x, c.y + c.height * y).catch(() => {});
    await p.waitForTimeout(2600); await shot('passe'); console.log('  ', await dit(p)); check(/passe|barrière/.test(await dit(p)), 'rond-point : la soupe ouvre la barrière');
  }],
  sonne: [null, async (p, { shot }) => {
    await enDirect(p); await p.getByRole('button', { name: 'On joue contre qui ?' }).waitFor(); await p.waitForTimeout(1200); await shot('assis'); for (const q of ['On joue contre qui ?', 'Et le score ?', 'Suis la lampe.']) { await cliquer(p, q); await p.waitForTimeout(300); console.log('  ', await dit(p)); } await p.waitForTimeout(1500); await shot('lampe');
    await cliquer(p, /^Il sort/); await p.waitForTimeout(800); await shot('sort'); await cliquer(p, 'Reprendre le match'); await auBout(p); await p.waitForTimeout(800); await shot('apres'); check(await p.getByText(/repos/).count() > 0, 'sonné : il sort, le match continue, il se repose');
  }],
  cri: [null, async (p, { shot }) => {
    await enDirect(p); await p.getByRole('button', { name: /^Prévenir/ }).waitFor(); await p.waitForTimeout(1200); await shot('choix'); await cliquer(p, /^Prévenir/); await p.waitForTimeout(1700); const c = await ecran(p); let k = 0; for (; k < 40 && !(await p.getByRole('button', { name: /^Aller vers/ }).count()); k++) { if (k < 16) await p.screenshot({ path: `${OUT}/cri-t${k % 8}.png` }); if (k > 15) await p.mouse.click(c.x + c.width * (.12 + (k % 7) * .125), c.y + c.height * (.2 + (k % 5) * .055)); await p.waitForTimeout(260); }
    await p.waitForTimeout(1500); await shot('trouve'); console.log('  ', await dit(p)); await cliquer(p, /^Aller vers/); await p.waitForTimeout(1200); await cliquer(p, /vous qui décidez/); await p.waitForTimeout(900); await shot('joueur'); await cliquer(p, 'Reprendre le match'); await auBout(p); await p.waitForTimeout(800); await shot('apres'); check(await p.getByText(/insulte/).count() > 0, 'cri : arrêté, cherché, soutenu');
  }],
  arret: [null, async (p, { shot }) => {
    await enDirect(p); await p.getByRole('button', { name: 'Prendre le micro' }).waitFor(); await cliquer(p, 'Prendre le micro'); await p.waitForTimeout(3200); await shot('vole'); await p.getByRole('button', { name: 'Rentrer au club' }).waitFor({ timeout: 30000 }); await shot('arrete'); await cliquer(p, 'Rentrer au club'); await p.waitForTimeout(900); await shot('accueil');
    for (let k = 0; k < 6; k++) { if (await p.getByRole('button', { name: /La fin/ }).count()) break; await p.getByRole('button', { name: /^(continuer|jouer)/i }).first().click(); await p.waitForTimeout(900); } await p.evaluate(() => window.__jeu.aller({ quoi: 'reprise' })); await cliquer(p, 'Tout devant'); await p.waitForTimeout(900); await shot('vide'); await cliquer(p, 'Ouvrir la grille aux joueurs'); await p.getByRole('button', { name: /^(continuer|jouer)/i }).first().click(); await p.waitForSelector('.v2-live'); await p.waitForTimeout(1500); await shot('reprise'); const h = await p.locator('.v2-live-score .clock').last().innerText(); check(/^(79|8\d)/.test(h), `arrêté : la fin reprend à la même minute (${h})`);
  }],
  maman: ['maman', async (p, { shot }) => { await p.waitForTimeout(900); await shot('annonce'); await cliquer(p, /Ta place/); await cliquer(p, 'Les tout-petits'); await p.waitForTimeout(700); await shot('oui'); check(/casier/.test(await dit(p)), 'maman : sa place est gardée'); await cliquer(p, 'Lui tenir la porte'); await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByRole('radio', { name: 'Personnel' }).click();  check(await p.getByText(/Sa place est gardée/).count() > 0, 'maman : la carte le rappelle'); }],
  retourmaman: ['retourmaman', async (p, { shot }) => {
    await p.waitForTimeout(700); await cliquer(p, 'Monter sur le vélo'); const b = await p.getByRole('button', { name: 'Tenir pour pédaler' }).boundingBox(); await p.mouse.move(b.x + 60, b.y + 25); let bas = false, k = 0;
    for (const t = Date.now(); Date.now() - t < 40000; await p.waitForTimeout(90)) { const v = Number(await p.locator('.barre-tonte').getAttribute('aria-valuenow', { timeout: 300 }).catch(() => 0)); if (!v) break; const veut = v < 136; if (veut !== bas) { bas = veut; if (bas) await p.mouse.down(); else await p.mouse.up(); } if (++k === 60) await shot('court'); }
    if (bas) await p.mouse.up(); await p.waitForTimeout(600); await shot('fini'); console.log('  ', await dit(p)); check(/deux semaines/.test(await dit(p)), 'retour : la bonne allure se tient au doigt');
  }],
  parieur: ['parieur', async (p, { shot }) => { await p.waitForTimeout(900); const c = await ecran(p); for (let k = 0; k < 9; k++) { await p.waitForTimeout(500); if (k % 2 === 0) await p.screenshot({ path: `${OUT}/parieur-t${k / 2}.png` }); } await p.mouse.click(c.x + c.width * .5, c.y + c.height * .3); await p.waitForTimeout(700); await shot('touche'); check(/pas lui|n’a pas le droit/.test(await dit(p)), 'parieur : on touche un écran'); for (const [x, y] of [[.2, .3], [.75, .3], [.2, .5], [.5, .5], [.75, .5]]) { if (await p.getByRole('button', { name: /^Le dire/ }).count()) break; await p.mouse.click(c.x + c.width * x, c.y + c.height * y); await p.waitForTimeout(400); } await p.waitForTimeout(1300); await shot('su'); await cliquer(p, /^Le dire/); await p.waitForTimeout(400); console.log('  ', await dit(p)); }],
  invite: ['groupe', async (p, { shot }) => { await p.waitForTimeout(900); await shot('invite'); await cliquer(p, /^Entrer/); check(/non lus/.test(await dit(p)), 'groupe : on entre'); }],
  groupe: ['groupe', async (p, { shot }) => { for (let k = 0; k < 3 && await p.getByRole('button', { name: /^Ne rien dire/ }).count(); k++) { await p.waitForTimeout(900); await shot(`photo${k}`); await p.locator('.entree-choix button').nth(k === 2 ? 1 : 0).click(); await p.waitForTimeout(500); if (k === 1) await shot('repond'); console.log('  ', await dit(p)); await cliquer(p, /Photo suivante|Refermer/); } await p.waitForTimeout(500); await shot('fin'); check(await p.getByRole('button', { name: 'Ranger le téléphone' }).count() === 1, 'groupe : les photos se répondent'); }],
  papa: ['papa', async (p, { shot }) => { await p.waitForTimeout(900); await shot('sonne'); await cliquer(p, /^« File/); await p.waitForTimeout(700); await shot('file'); check(/chaussettes/.test(await dit(p)), 'papa : il file'); }],
  telephone: [null, async (p, { shot }) => { await enDirect(p); await p.getByRole('button', { name: /^Crier/ }).waitFor(); await p.waitForTimeout(900); await shot('sonne'); await cliquer(p, /^Crier/); await p.waitForTimeout(700); await shot('court'); await cliquer(p, 'Reprendre le match'); await auBout(p); await p.waitForTimeout(800); await shot('apres'); check(await p.getByText(/crampons/).count() > 0, 'téléphone : prévenu, il arrive à temps'); }],
  bebe: ['bebe', async (p, { shot }) => { await p.waitForTimeout(900); await shot('avant'); const c = await ecran(p); await p.mouse.click(c.x + c.width * .5, c.y + c.height * .4); await p.waitForTimeout(400); check(/pli/.test(await dit(p)), 'bébé : le maillot se déplie en touchant'); await cliquer(p, 'Déplier encore'); await cliquer(p, 'Déplier encore'); await p.waitForTimeout(1300); await shot('maillot'); check(/inscrit/.test(await dit(p)), 'bébé : inscrit'); }],
  jeune: ['jeune', async (p, { shot }) => { await p.waitForTimeout(800); await shot('avant'); await cliquer(p, /^Avec tout le monde/); await p.waitForTimeout(600); const c = await ecran(p); for (let k = 0; k < 5; k++) { await p.mouse.click(c.x + c.width * (.2 + k * .15), c.y + c.height * .4); await p.waitForTimeout(350); if (k === 2) await shot('pose'); } await p.waitForTimeout(6500); await shot('couchant'); console.log('  ', await dit(p)); check(/Tout est prêt/.test(await dit(p)), 'table : prête en touchant les places'); await p.getByRole('button', { name: /projecteurs/ }).waitFor({ timeout: 20000 }); await p.waitForTimeout(900); await shot('mange'); }],
  convoite: ['tractation', async (p, { shot }) => { await p.waitForTimeout(1200); await shot('avant'); for (let k = 0; k < 9 && await p.getByRole('button', { name: /^« Un peu plus/ }).count(); k++) { await cliquer(p, /^« Un peu plus/); await p.waitForTimeout(900); if (k < 3) await shot(`plus${k}`); } await p.waitForTimeout(900); await shot('parti'); check(/stylo/.test(await dit(p)), 'tractation : trop demander fait partir'); await cliquer(p, 'Débarrasser'); await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByRole('radio', { name: 'Personnel' }).click();  await p.waitForTimeout(500); await shot('staff'); check(await p.getByText(/fait la tête/).count() > 0, 'tractation : l’entraîneur fait la tête'); }],
  dopage: ['dopage', async (p, { shot }) => {
    await cliquer(p, 'Ouvrir les bouteilles'); const c = await ecran(p), X = [.24, .5, .76]; await p.mouse.click(c.x + c.width * .5, c.y + c.height * .38); await p.waitForTimeout(700); await shot('boit'); console.log('  ', await dit(p)); check(/boit/.test(await dit(p)), 'contrôle : on sert à boire en touchant'); await p.waitForTimeout(1500);
    for (let k = 0; k < 40 && !(await p.getByRole('button', { name: /^Tout dire/ }).count()); k++) { await p.mouse.click(c.x + c.width * X[k % 3], c.y + c.height * .38); await p.waitForTimeout(k % 3 === 2 ? 4200 : 120); if (k === 5) await shot('attend'); } await p.waitForTimeout(500); await shot('secret'); await cliquer(p, /^Tout dire/); check(/respire/.test(await dit(p)), 'contrôle : tout dire');
  }],
  neige: ['deblai', balayer], eau: ['deblai', balayer],
  kicker: ['kicker', async (p, { shot }) => {
    await cliquer(p, /^La lessive/); await cliquer(p, 'Cracher'); await p.waitForTimeout(1500); await shot('jeu'); await p.mouse.move(195, 420); await p.mouse.down(); const t0 = Date.now();
    while (Date.now() - t0 < 120000 && !(await p.getByRole('button', { name: /veste|suivant/ }).count())) { const s = Date.now() / 420; await p.mouse.move(195 + Math.sin(s) * 90, 420, { steps: 2 }); await p.waitForTimeout(40); }
    await p.mouse.up(); await shot('apres'); console.log('  ', await p.locator('.mots-haut').innerText()); check(await p.getByRole('button', { name: /veste|suivant/ }).count() > 0, `kicker : une partie se finit en ${Math.round((Date.now() - t0) / 1000)} s`);
  }],
  chien: ['chien', async (p, { shot }) => { await p.waitForTimeout(900); await cliquer(p, 'Boulette'); await shot('assis'); await cliquer(p, /Viens/); await p.waitForTimeout(700); await shot('adopte'); check(/Boulette/.test(await dit(p)), 'chien : il a son nom'); await cliquer(p, 'Lui lancer un ballon'); await p.waitForTimeout(2500); await shot('club'); }],
  fugue: ['chien', async (p, { shot }) => {
    await cliquer(p, 'Prendre les saucisses'); await p.waitForTimeout(1200); await shot('court'); for (let k = 0; k < 6 && !(await p.getByRole('button', { name: 'Saluer' }).count()); k++) { await p.mouse.click(195, 380); await p.waitForTimeout(5500); if (k === 0) await shot('saucisse'); }
    await p.getByRole('button', { name: 'Saluer' }).waitFor({ timeout: 45000 }); await shot('pris'); check(/dans vos bras/.test(await dit(p)), 'chien : attrapé avec une saucisse');
  }],
};
async function enDirect(p) { await p.getByRole('button', { name: /^continuer|jouer/i }).first().click(); await p.waitForSelector('.v2-live'); await p.waitForTimeout(600); for (let k = 0; k < 3; k++) { if (await p.locator('.relief-balade').count()) break; const b = p.getByRole('button', { name: /Aller au résultat|Reprendre le match/ }).first(); if (await b.count()) await b.click(); await p.waitForTimeout(700); } }
async function auBout(p) { for (let k = 0; k < 6; k++) { const b = p.getByRole('button', { name: /Aller au résultat|Reprendre le match|Voir la feuille de match/ }).first(); if (!(await b.count())) break; const fini = /feuille/.test(await b.innerText()); await b.click(); await p.waitForTimeout(700); if (fini) break; } }
async function balayer(p, { shot }) {
  await shot('avant'); await p.locator('.mots-bas .v2-primary').click(); const fini = () => p.locator('.mots-bas h3', { hasText: /hauteur|Le ballon|L’inspecteur/ }).count(); await p.waitForTimeout(300);
  for (let k = 0; k < 14 && !(await fini()); k++) for (let y = 110; y < 600 && !(await fini()); y += 38) { const s = (y / 38 + k) % 2 < 1; await p.mouse.move(195, y); await p.mouse.down(); await p.mouse.move(s ? 372 : 18, y, { steps: 9 }); await p.mouse.up(); if (k === 0 && y > 300 && y < 340) await shot('pousse'); }
  await shot('inspecteur'); await p.locator('.mots-bas .v2-primary').waitFor({ timeout: 50000 }); console.log('  ', await p.locator('.mots-haut').innerText(), '|', await dit(p)); check(/rebondit|roule/.test(await dit(p)), 'terrain : dégagé au doigt, le match se joue');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); execFileSync('node', ['--experimental-strip-types', '--no-warnings', path.join(__dirname, 'gestes-parties.ts'), OUT], { stdio: 'inherit' });
  const serveur = spawn('npx', ['vite', 'preview', '--outDir', 'dist-robot', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' }), nav = await chromium.launch(), seul = process.env.SEUL?.split(',');
  try {
    for (let i = 0; i < 60; i++) { if (await fetch(BASE).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 300)); }
    const file = Object.entries(GESTES).filter(([n]) => !seul || seul.includes(n)); await Promise.all([0, 1, 2].map(async () => { while (file.length) {
      const [nom, [quoi, f]] = file.shift(), p = await (await nav.newContext({ viewport: { width: W, height: H } })).newPage(), erreurs = []; p.setDefaultTimeout(25000); p.on('pageerror', (e) => erreurs.push(String(e.stack ?? e).slice(0, 300)));
      const shot = (n) => p.screenshot({ path: path.join(OUT, `${nom}-${n}.png`) });
      try {
        await p.goto(BASE); await p.locator('input[type=file]').setInputFiles(path.join(OUT, `${nom}.json`)); await p.waitForSelector('.v2-top'); if (quoi) { await p.evaluate((l) => window.__jeu.aller(l), typeof quoi === 'string' ? { quoi } : quoi); await p.waitForSelector('.relief-balade .relief-plein.pret'); } await p.waitForTimeout(500);
        await f(p, { shot }); check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nom} : rien ne déborde`); check(!erreurs.length, `${nom} : aucune erreur de page ${erreurs.slice(0, 2).join(' | ')}`);
      } catch (e) { check(false, `${nom} : ${String(e).slice(0, 260)} ${erreurs.slice(0, 2).join(' | ')}`); await shot('erreur').catch(() => {}); }
      await p.context().close();
    } }));
  } finally { await nav.close(); try { process.kill(-serveur.pid); } catch { /* déjà arrêté */ } }
  if (rates) process.exitCode = 1;
})();
