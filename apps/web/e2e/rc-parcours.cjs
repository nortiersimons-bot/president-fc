/**
 * Reconstruction · lot G : parcours complet sur téléphone (390 × 844 par défaut), interface par défaut.
 * Nouvelle partie depuis zéro, chaque lieu et chaque espace visités, un dossier tranché, plusieurs semaines jouées,
 * rechargement. Critère « aucun écran mort » : sur chaque écran, du contenu, la navigation toujours accessible,
 * pas de défilement horizontal, aucune erreur JavaScript ; toute fenêtre ouverte se ferme.
 * Usage : npm run build -w @president-fc/web && OUT=dossier node apps/web/e2e/rc-parcours.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 4187;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-rc-parcours');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
let failed = 0, n = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

const PLACES = [
  ['bureau', ['home', 'inbox', 'agenda']],
  ['sport', ['squad', 'staff', 'mandates']],
  ['mercato', ['mercato']],
  ['monde', ['standings', 'calendar']],
  ['finances', ['finances']],
  ['vie', ['stadium', 'campus', 'image', 'press', 'gazette', 'territory']],
  ['propriete', ['owner', 'wealth', 'audit']],
];
const MOBILE_MAIN = ['bureau', 'sport', 'mercato', 'monde'];

async function waitForServer() {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('Serveur injoignable');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-parcours-'));
  let ctx;
  try {
    await waitForServer();
    ctx = await chromium.launchPersistentContext(dir, { viewport: { width: W, height: H }, isMobile: true, hasTouch: true });
    const p = ctx.pages()[0] || (await ctx.newPage());
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    const shot = async (name) => p.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) });
    const overflowFree = () => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    const closeSheets = async () => {
      for (let i = 0; i < 8; i++) {
        const sur = p.locator('[data-testid=surprise] .choice');
        if (await sur.count()) { await sur.first().click().catch(() => {}); await p.waitForTimeout(200); continue; }
        const cont = p.locator('.sheet button:has-text("Continuer")');
        if (await cont.count()) { await cont.first().click().catch(() => {}); await p.waitForTimeout(200); continue; }
        const close = p.locator('.sheet-close');
        if (!(await close.count())) return true;
        await close.first().click().catch(() => {}); await p.waitForTimeout(200);
      }
      return (await p.locator('.sheet-close').count()) === 0;
    };
    const unblock = async () => {
      const refuse = p.locator('.sheet button:has-text("Refuser"), .sheet button:has-text("Ne recruter personne")');
      if (await refuse.count()) { await refuse.first().click().catch(() => {}); await p.waitForTimeout(300); }
      const opt = p.locator('.sheet .option, .sheet button[data-option]');
      if (await opt.count()) { await opt.first().click().catch(() => {}); await p.waitForTimeout(300); }
      return closeSheets();
    };
    const goPlace = async (id) => {
      if (MOBILE_MAIN.includes(id)) await p.click(`.p5-nav button[data-place="${id}"]`);
      else {
        await p.click('.p5-nav button[data-place="club"]');
        await p.waitForSelector('.p5-more');
        const label = await p.locator(`.p5-nav button[data-place="${id}"] em`).textContent();
        await p.click(`.p5-more-grid button:has-text("${label}")`);
      }
      await p.waitForTimeout(250);
    };

    // 1. Nouvelle partie depuis zéro.
    await p.goto(`${BASE}?classique`);
    await p.waitForSelector('[data-testid=wizard-steps]', { timeout: 30000 });
    check(await overflowFree(), '1. assistant de nouvelle partie sans défilement horizontal');
    await shot('nouvelle-partie');
    await p.click('[data-testid=wizard-steps] button:has-text("Club")');
    await p.waitForTimeout(200);
    await p.click('text=Standard de Liège');
    await p.click('text=Continuer avec Standard de Liège');
    await p.waitForSelector('[data-testid=recap]');
    await p.locator('[data-testid=recap] ~ * button.primary, button:has-text("Présider"), button:has-text("Reprendre")').first().click();
    await p.waitForSelector('.p5-nav', { timeout: 30000 });
    await p.waitForTimeout(500);
    check(await closeSheets(), '1. la partie démarre, l’accueil se ferme');
    check(await p.locator('.p5-nav').count() === 1, '1. nouvelle interface par défaut');
    await shot('accueil');

    // 2. Chaque lieu, chaque espace : contenu, navigation, pas de débordement.
    const dead = [];
    for (const [place, sections] of PLACES) {
      await closeSheets();
      await goPlace(place);
      for (const s of sections) {
        const tab = p.locator(`.p5-sections button[data-section="${s}"]`);
        if (await tab.count()) { await tab.click(); await p.waitForTimeout(250); }
        const text = (await p.locator('main').first().innerText().catch(() => '')).trim();
        const navOk = await p.locator('.p5-nav').isVisible();
        const ok = text.length > 80 && navOk && (await overflowFree());
        if (!ok) dead.push(`${place}/${s} (${text.length} caractères, nav ${navOk})`);
        await shot(`${place}-${s}`);
      }
    }
    check(dead.length === 0, `2. ${PLACES.reduce((a, [, s]) => a + s.length, 0)} espaces visités, aucun écran mort${dead.length ? ` : ${dead.join(', ')}` : ''}`);

    // 3. Jouer des semaines ; trancher le premier dossier né de la simulation.
    await goPlace('bureau');
    let decided = false, weeks = 0, maxPostmatch = 0;
    const d0 = (await p.locator('.tb-id .muted.small').first().textContent())?.trim();
    for (let i = 0; i < 40 && (weeks < 6 || !decided); i++) {
      await unblock();
      await p.click('.p5-nav button[data-place="bureau"]').catch(() => {});
      const dossier = p.locator('.p5-dossiers li:has(.p5-tag:text-is("Dossier")) button');
      if (!decided && (await dossier.count())) {
        await dossier.first().click();
        await p.waitForSelector('[data-testid=sim-dossier]');
        const visible = await p.locator('[data-testid=sim-dossier] button[data-option]').first().isVisible();
        check(visible, '3. dossier : les options sont accessibles sur téléphone');
        check(await overflowFree(), '3. dossier sans défilement horizontal');
        await shot('dossier');
        await p.locator('[data-testid=sim-dossier] button[data-option]').last().scrollIntoViewIfNeeded();
        await p.locator('[data-testid=sim-dossier] button[data-option]').last().click();
        await p.waitForTimeout(400);
        decided = true;
        continue;
      }
      // Pas de doublon sur le bureau : la réaction d'après-match n'apparaît qu'une fois.
      const pm = await p.locator('[data-testid=postmatch]').count();
      if (pm > maxPostmatch) maxPostmatch = pm;
      const week = p.locator('.p5-advance button:has-text("Semaine")');
      if (await week.count()) { await week.click().catch(() => {}); weeks++; }
      await p.waitForTimeout(400);
    }
    const d1 = (await p.locator('.tb-id .muted.small').first().textContent())?.trim();
    check(d0 !== d1, `3. le temps avance (${d0} → ${d1})`);
    check(decided, '3. un dossier a été tranché');
    check(maxPostmatch <= 1, `3. réaction d’après-match affichée une seule fois sur le bureau (${maxPostmatch})`);
    await closeSheets();
    check(await p.locator('[data-testid=sim-journal] .rc-entries li').count() > 0, '3. « Pendant ce temps » se remplit');
    await shot('journal');

    // 3 bis. Lot 2 : fiche d'un joueur (portrait, carrière, agent) et d'une personne du club (ce qu'elle veut).
    await closeSheets();
    await goPlace('sport');
    const sqTab = p.locator('.p5-sections button[data-section="squad"]');
    if (await sqTab.count()) { await sqTab.click(); await p.waitForTimeout(250); }
    await p.locator('[data-testid=sq-card]').first().click();
    await p.waitForSelector('[data-testid=player-sheet]');
    check(await p.locator('[data-testid=player-sheet] [data-testid=player-career]').count() === 1, '3 bis. fiche joueur : statut, préférences, agent, historique');
    check(await p.locator('[data-testid=player-sheet] svg.p5-avatar').count() >= 1, '3 bis. fiche joueur : portrait illustré');
    check(await overflowFree(), '3 bis. fiche joueur sans défilement horizontal');
    await shot('fiche-joueur');
    await closeSheets();
    await goPlace('bureau');
    const people = p.locator('button[data-agent]');
    if (await people.count()) {
      await people.first().click();
      await p.waitForSelector('[data-testid=agent-sheet]');
      check(await overflowFree(), '3 bis. fiche personnage sans défilement horizontal');
      await shot('fiche-personnage');
      await closeSheets();
    }

    // 3 ter. Lot 3 : organisations de supporters (responsables, revendications, gestes du président).
    await closeSheets();
    await goPlace('vie');
    const imTab = p.locator('.p5-sections button[data-section="image"]');
    if (await imTab.count()) { await imTab.click(); await p.waitForTimeout(250); }
    await p.waitForSelector('[data-testid=association-panel]');
    check(await p.locator('[data-testid=org-card]').count() >= 6, '3 ter. six organisations de supporters au moins');
    check(await p.locator('[data-testid=org-card] svg.p5-avatar').count() >= 6, '3 ter. chaque responsable a un portrait');
    const memBefore = await p.locator('[data-testid=org-card]').first().locator('details').count();
    await p.locator('[data-testid=org-meet]').first().click();
    await p.waitForTimeout(400);
    const memAfter = await p.locator('[data-testid=org-card]').first().locator('details').count();
    const full = await p.locator('text=/Agenda plein|Plus aucun moment libre/').count();
    check((memAfter >= 1 && memAfter >= memBefore) || full > 0, '3 ter. rencontrer un responsable laisse une trace dans sa mémoire');
    check(await overflowFree(), '3 ter. supporters sans défilement horizontal');
    await shot('supporters');

    // 3 quater. Lot 4 : tribunes par secteur, campus (fiche d'un bâtiment, étude), tenues, gazette.
    await closeSheets();
    await goPlace('vie');
    const section = async (id) => { const t = p.locator(`.p5-sections button[data-section="${id}"]`); if (await t.count()) { await t.click(); await p.waitForTimeout(250); } };
    await section('stadium');
    check(await p.locator('[data-testid=stadium-sectors] .sl-sectors li').count() === 4, '3 quater. stade : quatre tribunes avec remplissage et ambiance');
    await section('campus');
    await p.waitForSelector('[data-testid=campus-panel]');
    check(await p.locator('[data-testid=campus-panel] [data-building]').count() === 6, '3 quater. campus : six bâtiments dessinés');
    await p.locator('[data-testid=building-open]').nth(1).click();
    await p.waitForSelector('[data-testid=building-sheet]');
    check(await overflowFree(), '3 quater. fiche d’un bâtiment sans défilement horizontal');
    const study = p.locator('[data-testid=building-study]').first();
    if (await study.count()) {
      await study.click();
      await p.waitForTimeout(400);
      const funded = await p.locator('[data-testid=building-fund]').count();
      const full = await p.locator('text=/Agenda plein|Plus aucun moment libre/').count();
      check(funded > 0 || full > 0, '3 quater. une étude donne un devis à financer (ou l’agenda est plein)');
    }
    await shot('batiment');
    await closeSheets();
    check(await p.locator('[data-testid=kits-panel] .kit-svg').count() === 3, '3 quater. trois tenues de la saison');
    check(await overflowFree(), '3 quater. campus et maillots sans défilement horizontal');
    await shot('campus');
    await section('gazette');
    await p.waitForSelector('[data-testid=gazette]');
    check(await p.locator('[data-testid=gazette] .gz-art').count() > 0, '3 quater. la gazette a paru, avec des articles tirés du journal');
    check(await overflowFree(), '3 quater. gazette sans défilement horizontal');
    await shot('gazette');

    // 3 quinquies. Lot 5 : les clubs de la division et leur modèle économique.
    await closeSheets();
    await goPlace('monde');
    const st = p.locator('.p5-sections button[data-section="standings"]');
    if (await st.count()) { await st.click(); await p.waitForTimeout(250); }
    check(await p.locator('[data-testid=club-models] li').count() >= 10, '3 quinquies. modèle économique de chaque club de la division');
    await p.locator('[data-testid=club-models]').scrollIntoViewIfNeeded();
    await shot('clubs');

    // 3 sexies. Lot 6 : au clavier, une fiche s'ouvre avec le focus dedans, Échap la ferme et rend le focus ;
    // le journal distingue la nature de chaque entrée.
    await goPlace('sport');
    const sq2 = p.locator('.p5-sections button[data-section="squad"]');
    if (await sq2.count()) { await sq2.click(); await p.waitForTimeout(250); }
    const card = p.locator('[data-testid=sq-card]').first();
    await card.focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('[data-testid=player-sheet]');
    await p.waitForTimeout(150);
    check(await p.evaluate(() => !!document.activeElement && !!document.activeElement.closest('.sheet')), '3 sexies. au clavier : le focus entre dans la fiche ouverte');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(250);
    check(await p.locator('[data-testid=player-sheet]').count() === 0, '3 sexies. Échap ferme la fiche');
    check(await p.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'sq-card'), '3 sexies. le focus revient à la carte du joueur');
    await goPlace('bureau');
    const jr = p.locator('[data-testid=sim-journal]');
    if (await jr.count()) {
      check(await jr.locator('.rc-cert').count() >= 1, '3 sexies. le journal affiche la nature des entrées');
      await jr.scrollIntoViewIfNeeded();
      await shot('journal-nature');
    }

    // 4. Rechargement : la partie reprend au même jour.
    await p.waitForTimeout(1500);
    await p.reload();
    await p.waitForSelector('.p5-nav', { timeout: 30000 });
    await p.waitForTimeout(400);
    await closeSheets();
    const d2 = (await p.locator('.tb-id .muted.small').first().textContent())?.trim();
    check(d2 === d1, `4. reprise après rechargement (${d2})`);
    check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` : ${errors.slice(0, 2).join(' | ')}` : ''}`);
  } finally {
    await ctx?.close().catch(() => {});
    try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); }
  }
  console.log(failed ? `${failed} vérification(s) en échec` : 'Tout est vert');
  process.exit(failed ? 1 : 0);
})();
