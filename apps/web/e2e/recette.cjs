/**
 * Recette dans un vrai navigateur (Chromium, Playwright) — critères 12 et 13 du cahier, et hors ligne.
 * Usage : npm run build -w @president-fc/web && npm run e2e -w @president-fc/web
 * Vérifie : création de partie, reprise après fermeture du navigateur, points de restauration,
 * export/import, plusieurs parties, sauvegarde endommagée, fonctionnement hors ligne,
 * absence de défilement horizontal sur tous les écrans à 360 et 412 px de large.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 4179;
const URL = `http://localhost:${PORT}/president-fc/?ui=classic`;
let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? '✓' : '✗'} ${label}`);
  if (!ok) failures++;
};

/** Phase 4 : le Club se parcourt par familles puis sous-onglets. */
const CLUB_IDS = { Effectif: 'squad', Mercato: 'mercato', Finances: 'finances', Stade: 'stadium', Image: 'image', Actionnaire: 'owner', Propriété: 'owner', 'Mon patrimoine': 'wealth', Territoire: 'territory', Staff: 'staff', Mandats: 'mandates', Historique: 'audit' };
const hasClubSection = async (p, label) => (await p.locator(`.club-families [data-fam-ids~="${CLUB_IDS[label]}"]`).count()) > 0;
/** Phase 4 : la nouvelle partie est un assistant en 4 étapes (Monde, Scénario, Club, Démarrage). */
const wizStep = async (p, label) => { await p.click(`[data-testid=wizard-steps] button:has-text("${label}")`); await p.waitForTimeout(150); };
async function clubSection(p, label) {
  const id = CLUB_IDS[label];
  await p.click(`.club-families [data-fam-ids~="${id}"]`);
  const sub = p.locator(`.subtabs [data-tab="${id}"]`);
  if (await sub.count()) await sub.click();
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(URL);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Serveur de prévisualisation injoignable');
}

async function overflowFree(p) {
  const ok = await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  if (!ok && process.env.E2E_DEBUG) {
    const wide = await p.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1).slice(-6).map((e) => `${e.tagName}.${e.className} « ${(e.textContent || '').slice(0, 60)} »`);
    });
    console.log('  débordement :', wide.join(' | '));
  }
  return ok;
}

let sawMonthly = false;
let sawSurprise = false;
async function closeSheets(p) {
  for (let i = 0; i < 8; i++) {
    if (!sawMonthly && (await p.locator('[data-testid=monthly]').count())) {
      sawMonthly = true;
      await p.waitForTimeout(1300);
      if (process.env.SHOTS) await p.locator('[data-testid=monthly]').screenshot({ path: path.join(process.env.SHOTS, `bilan-mois-${p.viewportSize().width}.png`) });
    }
    const sur = p.locator('[data-testid=surprise] .choice').first();
    if (await sur.count()) {
      if (!sawSurprise) { sawSurprise = true; await p.waitForTimeout(600); if (process.env.SHOTS) await p.locator('[data-testid=surprise]').screenshot({ path: path.join(process.env.SHOTS, `imprevu-${p.viewportSize().width}.png`) }); }
      await sur.click(); await p.waitForTimeout(250); continue;
    }
    const opt = p.locator('.sheet .option').first();
    if (await opt.count()) { await opt.click(); await p.waitForTimeout(250); continue; }
    const close = p.locator('.sheet-close').first();
    if (await close.count()) { await close.click(); await p.waitForTimeout(200); continue; }
    break;
  }
}

async function run(width, height = 760) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-e2e-'));
  const open = async () => {
    const ctx = await chromium.launchPersistentContext(dir, { viewport: { width, height }, acceptDownloads: true });
    const p = ctx.pages()[0] || (await ctx.newPage());
    p.on('pageerror', (e) => check(false, `erreur JavaScript : ${e}`));
    p.on('dialog', (d) => d.accept());
    return { ctx, p };
  };
  console.log(`\n— Largeur ${width} px${height !== 760 ? ` × ${height}` : ''} —`);
  let { ctx, p } = await open();
  await p.goto(URL);
  await p.waitForSelector('[data-testid=wizard-steps]');
  check(await p.locator('[data-testid=wizard-steps] button').count() === 4, 'nouvelle partie : assistant en 4 étapes');
  check(await overflowFree(p), 'écran de nouvelle partie sans défilement horizontal');
  await p.setInputFiles('[data-testid=squad-import] input[type=file]', { name: 'effectifs.csv', mimeType: 'text/csv', buffer: Buffer.from('club;prenom;nom;poste;naissance;note;potentiel\nstandard;Jean;Importé;G;1998-04-03;70;75\n') });
  await p.waitForTimeout(300);
  check((await p.locator('[data-testid=squad-import-report]').textContent()).includes('1 joueur(s) importé(s)'), 'vrais effectifs : import d’un fichier CSV privé');
  await wizStep(p, 'Scénario');
  check(await p.locator('[data-testid=mode-pick] button.on:has-text("Propriétaire")').count() === 1, 'nouvelle partie : propriétaire par défaut');
  await p.click('[data-testid=mode-pick] >> text=Président mandaté');
  await wizStep(p, 'Club');
  check((await p.locator('text=Club fortement endetté').count()) > 0, 'scénario réel affiché (club fortement endetté)');
  check(await overflowFree(p), 'nouvelle partie / Club sans défilement horizontal');
  await p.click('text=Standard de Liège');
  await p.click('text=Continuer avec Standard de Liège');
  check(await p.locator('[data-testid=recap] >> text=Président mandaté').count() > 0, 'nouvelle partie : récapitulatif avant démarrage');
  await p.click('text=Présider Standard de Liège');
  await p.waitForSelector('.tabbar');
  // Avance jusqu'à ce que le club ait joué au moins un match (les décisions arrêtent le temps).
  let sawTribune = false;
  for (let k = 0; k < 12 && !(await p.locator('text=Dernier résultat').count()); k++) {
    await p.click('.tabbar >> text=Accueil');
    await p.click('text=Jusqu’au prochain match');
    await p.waitForSelector('.busy', { state: 'detached', timeout: 60000 });
    if (!sawTribune && (await p.locator('[data-testid=tribune]').count())) {
      sawTribune = true;
      await p.waitForTimeout(1500);
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `tribune-${width}.png`) });
      check(await p.locator('[data-testid=live-pitch]').count() > 0, 'tribune : terrain animé avec le ballon');
      await p.click('[data-testid=tribune] button:has-text("Résultat")');
      await p.waitForTimeout(200);
      check(await p.locator('[data-testid=tribune]').count() === 0 && await p.locator('.sheet .stats').count() > 0, 'tribune : match en direct, puis résultat complet');
      const pm = p.locator('.sheet [data-testid=postmatch] .choice');
      check(await pm.count() >= 2, 'après le match : le président choisit sa réaction');
      if (await pm.count()) {
        if (process.env.SHOTS) await p.locator('.sheet').screenshot({ path: path.join(process.env.SHOTS, `apres-match-${width}.png`) });
        await pm.first().click();
        await p.waitForTimeout(250);
        check(await p.locator('.sheet .impact').count() > 0, 'après le match : effet de la réaction affiché');
      }
    }
    await closeSheets(p);
  }
  check(sawTribune, 'tribune : le match du club se suit en direct');
  let before = await p.locator('.topbar .small').textContent();
  await p.waitForTimeout(800);
  await ctx.close();
  ({ ctx, p } = await open());
  await p.goto(URL);
  await p.waitForSelector('.tabbar', { timeout: 15000 });
  check((await p.locator('.topbar .small').textContent()) === before, `partie restaurée après fermeture (${before})`);

  for (const t of ['Accueil', 'Messages', 'Calendrier', 'Classements']) {
    await p.click(`.tabbar >> text=${t}`);
    await p.waitForTimeout(250);
    check(await overflowFree(p), `${t} sans défilement horizontal`);
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `onglet-${t}-${width}.png`), fullPage: true });
    if (t === 'Accueil') {
      check(await p.locator('[data-testid=agenda-strip] .ws-day').count() === 7, 'agenda : la semaine en 7 jours sur l’accueil');
      await p.click('[data-testid=agenda-strip] .week-strip');
      await p.waitForSelector('[data-testid=agenda]');
      check(await p.locator('[data-testid=agenda] .wg-row:not(.wg-head)').count() === 7, 'agenda : 7 jours × matin, après-midi, soirée dans le Calendrier');
      const booked = () => p.locator('[data-testid=agenda] .wg-cell.booked').count();
      const before = await booked();
      const req = p.locator('[data-testid=request] .req-actions button.choice:not([disabled])').first();
      const requests = () => p.locator('[data-testid=request]').count();
      const reqBefore = await requests();
      if (await req.count()) {
        check(await p.locator('[data-testid=request] >> text=Propose').count() > 0, 'agenda : chaque demande propose un moment et une date limite');
        await req.click();
      } else {
        await p.locator('[data-testid=agenda] .wg-cell.free:not([disabled])').first().click();
        await p.locator('.sheet .option:not([disabled])').first().click();
      }
      await p.waitForTimeout(300);
      // Le moment proposé par une demande peut tomber au-delà des 7 jours affichés : la demande disparaît alors de la liste.
      check((await booked()) === before + 1 || (reqBefore > 0 && (await requests()) === reqBefore - 1), 'agenda : un rendez-vous s’inscrit sur un jour et un moment');
      check(await overflowFree(p), 'Calendrier / Mon agenda sans défilement horizontal');
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `agenda-${width}.png`), fullPage: true });
      await p.click('.tabbar >> text=Accueil');
    }
  }
  // Bureau du président : un dilemme de la semaine se tranche depuis l'accueil.
  await p.click('.tabbar >> text=Accueil');
  for (let k = 0; k < 8 && !(await p.locator('[data-testid=dilemma]').count()); k++) {
    if (await p.locator('.todo').count()) break;
    await p.click('text=Une semaine');
    await p.waitForSelector('.busy', { state: 'detached', timeout: 60000 });
    await closeSheets(p);
  }
  if (await p.locator('[data-testid=dilemma]').count()) {
    if (process.env.SHOTS) await p.locator('[data-testid=today]').screenshot({ path: path.join(process.env.SHOTS, `bureau-${width}.png`) });
    await p.locator('[data-testid=dilemma] .choice:not([disabled])').first().click();
    await p.waitForTimeout(300);
    check(await p.locator('.impact').count() > 0, 'bureau : un dilemme tranché montre son effet immédiat');
    if (process.env.SHOTS) await p.locator('[data-testid=today]').screenshot({ path: path.join(process.env.SHOTS, `bureau-apres-${width}.png`) });
  } else check(await p.locator('[data-testid=today]').count() > 0, 'bureau : décisions du jour en haut de l’accueil');
  for (let k = 0; k < 6 && !sawMonthly; k++) {
    await p.click('text=Une semaine');
    await p.waitForSelector('.busy', { state: 'detached', timeout: 60000 });
    await closeSheets(p);
  }
  check(sawMonthly, 'bilan animé de fin de mois affiché');
  sawMonthly = false;
  await p.click('.tabbar >> text=Accueil');
  await p.waitForTimeout(200);
  check(await p.locator('[data-testid=briefing] .brief').count() > 0, 'briefing de la semaine classé par urgence');
  if (process.env.SHOTS) await p.locator('[data-testid=briefing]').screenshot({ path: path.join(process.env.SHOTS, `briefing-${width}.png`) });
  const go = p.locator('[data-testid=briefing] .brief-go').first();
  if (await go.count()) { await go.click(); await p.waitForTimeout(200); check(await p.locator('[data-testid=briefing]').count() === 0, 'briefing : un point ouvre l’écran où agir'); await p.click('.tabbar >> text=Accueil'); }
  before = await p.locator('.topbar .small').textContent();
  await p.click('.tabbar >> text=Classements');
  await p.waitForTimeout(250);
  // La courbe demande deux matchs de championnat joués : avancer d'une semaine si besoin.
  // Une avance peut s'arrêter tôt (dilemme, décision) : jusqu'à huit essais.
  for (let k = 0; k < 8 && !(await p.locator('[data-testid=position-chart]').count()); k++) {
    await p.click('.tabbar >> text=Accueil');
    await p.click('text=Une semaine');
    await p.waitForSelector('.busy', { state: 'detached', timeout: 60000 });
    await closeSheets(p);
    await p.click('.tabbar >> text=Classements');
    await p.waitForTimeout(250);
  }
  before = await p.locator('.topbar .small').textContent();
  if (!(await p.locator('[data-testid=position-chart]').count())) console.log(`  (date de la partie : ${await p.locator('.topbar .small').textContent()})`);
  check(await p.locator('[data-testid=position-chart]').count() > 0, 'classement : courbe du parcours du club');
  if (process.env.SHOTS) await p.locator('[data-testid=position-chart]').screenshot({ path: path.join(process.env.SHOTS, `parcours-${width}.png`) });
  await p.click('.segmented >> text=Europe');
  await p.waitForTimeout(250);
  check(await p.locator('text=Clubs belges en Europe').count() > 0, 'coupes d’Europe : parcours des clubs belges');
  check(/Belgique est \d+e du classement des associations/.test(await p.locator('[data-testid=uefa-standing]').innerText()), 'coupes d’Europe : indice UEFA et rang de la Belgique');
  check(await overflowFree(p), 'Classements / Europe sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `europe-${width}.png`), fullPage: true });
  await p.click('.tabbar >> text=Club');
  for (const t of ['Effectif', 'Mercato', 'Finances', 'Stade', 'Image', 'Actionnaire', 'Territoire', 'Staff', 'Mandats', 'Historique']) {
    await clubSection(p, t);
    await p.waitForTimeout(250);
    check(await overflowFree(p), `Club / ${t} sans défilement horizontal`);
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `club-${t}-${width}.png`), fullPage: true });
    if (t === 'Effectif') {
      check(await p.locator('[data-testid=academy] >> text=Qualité du centre').count() > 0, 'formation : qualité réelle du centre affichée');
      await p.locator('tr.tap').first().click();
      await p.waitForTimeout(250);
      check(await p.locator('[data-testid=player-radar] svg.radar').count() > 0, 'fiche joueur : radar du staff affiché');
      check(await p.locator('.info-btn').count() === 0, 'sources et méthodes masquées (le réel calibre, il ne s’affiche pas)');
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `joueur-${width}.png`) });
      await p.click('.sheet-close');
    }
    if (t === 'Mercato') {
      const row = p.locator('[data-testid=market] li button').first();
      if (await row.count()) {
        await row.click();
        await p.waitForTimeout(250);
        await p.click('.sheet >> text=Ouvrir la négociation');
        await p.waitForTimeout(250);
        const n = p.locator('[data-testid=negotiation]');
        await n.locator('input[type=range]').first().fill('0');
        if (await n.locator('text=Envoyer l’offre au club').count()) await n.locator('text=Envoyer l’offre au club').click();
        else await n.locator('text=Envoyer l’offre à l’agent').click();
        await p.waitForTimeout(300);
        check(await n.locator('.bubble').count() >= 3, 'négociation : offre, réponse et contre-proposition à la table');
        if (process.env.SHOTS) await p.locator('.sheet').screenshot({ path: path.join(process.env.SHOTS, `negociation-${width}.png`) });
        await p.click('.sheet >> text=Quitter la table').catch(() => {});
        await closeSheets(p);
      } else check(false, 'négociation : aucun joueur au mercato');
    }
    if (t === 'Staff') check(await p.locator('text=Profil de recrutement').count() > 0 || await p.locator('.card:has-text("Directeur sportif") >> text=Poste vacant').count() > 0, 'staff : philosophie de recrutement du DS affichée (ou poste vacant)');
    if (t === 'Mandats') check(await p.locator('[data-testid=mandate-log]').count() > 0, 'mandats : journal des actions du staff sous mandat');
    if (t === 'Historique') check(await p.locator('[data-testid=club-book] >> text=Livre du club').count() === 1, 'historique : livre du club');
    if (t === 'Territoire') {
      check(await p.locator('[data-testid=territory] .actor').count() === 7, 'territoire : sept acteurs locaux avec leur relation');
      check(await p.locator('[data-testid=tproject]').count() === 6, 'territoire : projets avec coût, durée et conditions');
      check(await p.locator('[data-testid=territory] svg.terr-map .terr-node').count() === 7, 'territoire : schéma du réseau avec les sept acteurs');
      await p.locator('[data-testid=territory] .actor-head').first().click();
      check(await p.locator('[data-testid=territory] >> text=Tempérament').count() > 0, 'territoire : fiche d’un acteur (attentes, tempérament, mémoire)');
      const ok = p.locator('[data-testid=tproject] button:has-text("Lancer le projet"):not([disabled])').first();
      if (await ok.count()) { await ok.click(); await p.waitForTimeout(250); check(await p.locator('[data-testid=tproject] .pill').count() > 0, 'territoire : projet lancé, livraison datée'); }
    }
    if (t === 'Actionnaire') {
      check(await p.locator('[data-testid=valuation] >> text=Valeur du club').count() > 0, 'actionnariat : valeur du club par transactions réelles');
      check(await p.locator('[data-testid=ag] >> text=Assemblée générale').count() > 0, 'actionnariat : assemblée générale annuelle');
      check(await p.locator('[data-testid=supporter-coop] >> text=250').count() > 0, 'actionnariat : parts des supporters (modèle du Lierse)');
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `actionnaire-${width}.png`), fullPage: true });
    }
    if (t === 'Mandats') {
      check(await p.locator('text=Votre implication').count() > 0, 'niveau d’implication réglable en cours de partie');
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `mandats-${width}.png`), fullPage: true });
    }
    if (t === 'Finances') {
      check(await p.locator('[data-testid=finance-views] button').count() === 4, 'finances : quatre vues (ensemble, comptes, recettes, écritures)');
      await p.click('[data-testid=finance-views] >> text=Comptes');
      check(await p.locator('[data-testid=money-split]').count() > 0, 'finances : produits et charges en barres');
      await p.click('[data-testid=finance-views] >> text=Recettes');
      check(await p.locator('[data-testid=partners] >> text=Circus Daily').count() > 0, 'vrai sponsor maillot affiché (Circus Daily)');
      check(await p.locator('[data-testid=partners] >> text=Macron').count() > 0, 'vrai équipementier affiché (Macron)');
      if (process.env.SHOTS) await p.locator('[data-testid=partners]').screenshot({ path: path.join(process.env.SHOTS, `partenaires-${width}.png`) });
    }
    if (t === 'Stade') {
      check(await p.locator('[data-testid=stadium] >> text=Projet en cours').count() > 0, 'stade : projet en cours affiché');
      check(await p.locator('[data-testid=stadium-plan]').count() > 0, 'stade : plan dessiné vu du dessus');
      check(await p.locator('[data-testid=occupancy] >> text=Remplissage').count() > 0, 'stade : carte de remplissage affichée');
      check(await p.locator('[data-testid=waitlist]').count() > 0, 'stade : liste d’attente d’abonnés affichée');
      check(await p.locator('[data-testid=attendance-ranking] >> text=Club Brugge').count() > 0, 'stade : classement des affluences avec repère réel');
      await p.click('[data-testid=solar] button:has-text("Signer avec une coopérative")');
      await p.waitForTimeout(300);
      check(await p.locator('[data-testid=solar] >> text=Chantier en cours').count() > 0, 'stade : panneaux solaires avec une coopérative');
      check(await p.locator('text=Lancer le projet').count() > 0, 'stade : lancement d’un projet possible');
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `stade-${width}.png`), fullPage: true });
    }
    if (t === 'Staff') {
      check(await p.locator('[data-testid=admin-staff] >> text=employés hors joueurs').count() > 0, 'personnel du club : effectif par service');
    }
    if (t === 'Image') {
      check(await p.locator('[data-testid=image] >> text=Public et supporters').count() > 0, 'image du club : trois jauges');
      check(await p.locator('[data-testid=press] >> text=Revue de presse').count() > 0, 'presse : interviews et revue de presse');
      await p.locator('[data-testid=relations] button:has-text("Déjeuner")').first().click();
      await p.waitForTimeout(250);
      check(await p.locator('[data-testid=relations] button:has-text("dès le")').count() > 0, 'relations : déjeuner avec un autre président');
      check(await p.locator('[data-testid=commitments]').count() > 0, 'engagements : registre des promesses');
      const amb = p.locator('[data-testid=press] button:has-text("Viser haut")').first();
      if (await amb.count()) { await amb.click(); await p.waitForTimeout(250); check(await p.locator('[data-testid=commitments] >> text=Viser haut').count() > 0, 'engagements : la promesse d’interview est inscrite au registre'); }
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `image-${width}.png`), fullPage: true });
    }
    if (t === 'Actionnaire') {
      check(await p.locator('text=Actionnaire principal').count() > 0 && await p.locator('text=SDL Holding').count() === 0, 'actionnaire affiché sans son nom réel');
      check(await p.locator('text=Commission des licences').count() > 0, 'statut de licence affiché');
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `actionnaire-${width}.png`), fullPage: true });
    }
  }

  await p.click('button[aria-label=Menu]');
  await p.waitForTimeout(500);
  check(await overflowFree(p), 'menu sans défilement horizontal');
  check((await p.locator('.points li').count()) >= 2, 'points de restauration créés');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Exporter (fichier)')]);
  const exported = path.join(dir, 'export.json.gz');
  await dl.saveAs(exported);
  check(dl.suggestedFilename().endsWith('.json.gz'), `export ${dl.suggestedFilename()}`);
  await p.locator('.points li button').last().click();
  await p.waitForSelector('.busy', { state: 'detached' });
  check((await p.locator('.topbar .small').textContent()) !== before, 'retour à un point de restauration');

  await closeSheets(p);
  await p.click('button[aria-label=Menu]');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.sheet >> text=Importer')]);
  await fc.setFiles(exported);
  await p.waitForTimeout(1500);
  check((await p.locator('.topbar .small').textContent()) === before, 'import de la sauvegarde exportée');
  await p.click('button[aria-label=Menu]');
  await p.waitForTimeout(400);
  check((await p.locator('.slots-list li').count()) === 1, 'deux parties côte à côte');
  await p.click('.sheet-close');

  // Sauvegarde endommagée : reprise au dernier point valide.
  await p.evaluate(() => new Promise((res) => {
    const rq = indexedDB.open('president-fc', 2);
    rq.onsuccess = () => {
      const db = rq.result;
      const t = db.transaction(['data', 'settings'], 'readwrite');
      t.objectStore('settings').get('activeSlot').onsuccess = (e) => {
        const key = `${e.target.result}|current`;
        const s = t.objectStore('data');
        s.get(key).onsuccess = (ev) => { const r = ev.target.result; r.bytes = r.bytes.slice(0, 40); s.put(r, key); };
      };
      t.oncomplete = () => { db.close(); res(); };
    };
  }));
  await p.reload();
  await p.waitForSelector('.tabbar');
  check((await p.locator('.error').count()) === 1, 'sauvegarde endommagée détectée et reprise au dernier point');

  // Fin de saison : bilan du président en six volets, puis livre du club.
  await closeSheets(p);
  await p.click('button[aria-label=Menu]');
  const [fe] = await Promise.all([p.waitForEvent('filechooser'), p.click('.sheet >> text=Importer')]);
  await fe.setFiles(path.join(__dirname, 'fin-de-saison.json.gz'));
  await p.waitForTimeout(1500);
  await closeSheets(p);
  await p.click('button[aria-label=Menu]');
  await p.click('.sheet >> text=Bilan de saison');
  await p.waitForTimeout(300);
  check(await p.locator('[data-testid=presidency-review] .review-row').count() === 6, 'fin de saison : bilan du président en six volets');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `bilan-president-${width}.png`), fullPage: true });

  // Hors ligne : le jeu se lance et la partie se charge sans réseau.
  await p.waitForTimeout(1500);
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector('.tabbar', { timeout: 15000 }).catch(() => {});
  check((await p.locator('.tabbar').count()) === 1, 'lancement et partie disponibles hors ligne');
  await ctx.setOffline(false);
  await ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Reprise 0.67 · lot 1 : partie créée depuis un scénario, avec l'aperçu de difficulté. */
async function runScenario(width, height = 760) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-e2e-sc-'));
  const ctx = await chromium.launchPersistentContext(dir, { viewport: { width, height } });
  const p = ctx.pages()[0] || (await ctx.newPage());
  p.on('pageerror', (e) => check(false, `erreur JavaScript (scénario) : ${e}`));
  p.on('dialog', (d) => d.accept());
  console.log(`\n— Scénario, ${width} px —`);
  await p.goto(URL);
  await p.waitForSelector('[data-testid=wizard-steps]');
  await wizStep(p, 'Scénario');
  await p.waitForFunction(() => document.querySelectorAll('[data-testid=scenario-pick] [role=radio]').length >= 9, null, { timeout: 15000 }).catch(() => {});
  console.log(`  scénarios affichés : ${await p.locator('[data-testid=scenario-pick] [role=radio]').count()}`);
  check(await p.locator('[data-testid=scenario-pick] [role=radio]').count() >= 9, 'scénarios : au moins 8 archétypes et la partie libre');
  check(await p.locator('text=curseur').count() === 0 && await p.locator('text=Très aisé').count() === 0, 'scénarios : pas de curseur de difficulté');
  check(await overflowFree(p), 'scénarios sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `scenarios-${width}.png`), fullPage: true });
  await p.click('[data-testid=scenario-pick] >> text=Club riche sous pression');
  await wizStep(p, 'Club');
  const n = await p.locator('.club-pick').count();
  check(n >= 1 && n <= 6, `scénarios : clubs candidats filtrés (${n})`);
  await p.locator('.club-pick').first().click();
  await wizStep(p, 'Démarrage');
  await p.waitForSelector('[data-testid=difficulty-preview]');
  const prev = await p.locator('[data-testid=difficulty-preview]').textContent();
  check(prev.includes('Attentes') && prev.includes('Trésorerie'), 'scénarios : aperçu de ce qui sera dur');
  check(await p.locator('[data-testid=recap] >> text=Club riche sous pression').count() > 0, 'scénarios : scénario rappelé au récapitulatif');
  check(await overflowFree(p), 'scénarios : récapitulatif sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `scenario-apercu-${width}.png`), fullPage: true });
  await p.locator('.sticky-cta button.primary').click();
  await p.waitForSelector('.tabbar, .p5-nav', { timeout: 30000 });
  check(true, 'scénarios : la partie démarre');
  await ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Partie en mode propriétaire : opération d'acquisition, patrimoine séparé, prêt au club. */
async function runOwner(width, height = 760) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-e2e-own-'));
  const ctx = await chromium.launchPersistentContext(dir, { viewport: { width, height } });
  const p = ctx.pages()[0] || (await ctx.newPage());
  p.on('pageerror', (e) => check(false, `erreur JavaScript (propriétaire) : ${e}`));
  p.on('dialog', (d) => d.accept());
  console.log(`\n— Propriétaire, ${width} px —`);
  await p.goto(URL);
  await p.waitForSelector('[data-testid=wizard-steps]');
  await wizStep(p, 'Scénario');
  await p.click('[data-testid=mode-pick] >> text=Consortium');
  await wizStep(p, 'Club');
  await p.click('text=KV Mechelen');
  await wizStep(p, 'Démarrage');
  await p.waitForSelector('[data-testid=acquisition]');
  check((await p.locator('[data-testid=acquisition]').textContent()).includes('51 %'), 'propriétaire : opération d’acquisition chiffrée (51 % en consortium)');
  check(await overflowFree(p), 'propriétaire : nouvelle partie sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `proprio-depart-${width}.png`), fullPage: true });
  await p.click('text=Reprendre KV Mechelen');
  await p.waitForSelector('.tabbar');
  await closeSheets(p);
  await p.click('.tabbar >> text=Club');
  check(await p.locator('.club-families >> text=Actionnaire').count() === 0, 'propriétaire : pas d’actionnaire au-dessus de soi');
  await clubSection(p, 'Mon patrimoine');
  await p.waitForTimeout(250);
  check(await p.locator('[data-testid=wealth]').count() === 1 && await p.locator('[data-testid=assets] .asset-row').count() >= 3, 'propriétaire : patrimoine personnel et actifs');
  check(await overflowFree(p), 'Club / Mon patrimoine sans défilement horizontal');
  check(await p.locator('[data-testid=fx] li').count() === 7, 'propriétaire : devises des grands championnats face à l’euro');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `proprio-patrimoine-${width}.png`), fullPage: true });
  await clubSection(p, 'Propriété');
  await p.waitForTimeout(250);
  check(await p.locator('[data-testid=property] .captable li').count() === 3, 'propriétaire : table de capitalisation (vous et deux associés)');
  check(await overflowFree(p), 'Club / Propriété sans défilement horizontal');
  await p.click('[data-testid=owner-ops] .ops-tabs >> text=Prêt');
  await p.fill('[data-testid=owner-ops] input[type=number]', '50000');
  await p.click('[data-testid=owner-ops] >> text=Prêter au club');
  await p.waitForTimeout(300);
  check(await p.locator('text=Le club vous doit').count() > 0, 'propriétaire : prêt au club enregistré côté club');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `proprio-propriete-${width}.png`), fullPage: true });
  await clubSection(p, 'Mon patrimoine');
  await p.waitForTimeout(250);
  check((await p.locator('[data-testid=wealth-journal]').textContent()).includes('Prêt d’actionnaire au club'), 'propriétaire : prêt au club enregistré dans le journal personnel');
  await p.click('[data-testid=holding] >> text=Créer ma holding');
  await p.waitForTimeout(300);
  check((await p.locator('[data-testid=holding] h2').textContent()).includes('Participations'), 'propriétaire : holding créée en cours de partie');
  check(/\d+ ans/.test(await p.locator('[data-testid=family]').textContent()), 'propriétaire : âge et famille');
  const relay = p.locator('[data-testid=family] button:has-text("Transmettre")');
  if (await relay.count()) {
    await p.click('[data-testid=family] >> text=+ 100 % de la fortune');
    if (await relay.isEnabled()) {
      await relay.click();
      await p.waitForTimeout(400);
      check((await p.locator('[data-testid=family]').textContent()).includes('Avant vous'), 'propriétaire : passage de relais à un enfant, la partie continue');
    }
  }
  check(await overflowFree(p), 'Club / Mon patrimoine avec holding sans défilement horizontal');
  await clubSection(p, 'Propriété');
  await p.waitForTimeout(250);
  check((await p.locator('[data-testid=property]').textContent()).includes('via'), 'propriétaire : les actions du club sont détenues par la holding');
  check(await p.locator('[data-testid=for-sale]').count() === 1, 'propriétaire : le club peut être mis en vente');
  await ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

async function runPack(width, height = 760) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-e2e-pack-'));
  const ctx = await chromium.launchPersistentContext(dir, { viewport: { width, height } });
  const p = ctx.pages()[0] || (await ctx.newPage());
  p.on('pageerror', (e) => check(false, `erreur JavaScript (Argentine) : ${e}`));
  p.on('dialog', (d) => d.accept());
  console.log(`\n— Argentine, ${width} px —`);
  await p.goto(URL);
  await p.waitForSelector('[data-testid=country-pick]');
  await p.click('[data-testid=country-pick] >> text=CONMEBOL');
  await p.click('[data-testid=country-pick] >> text=Argentine');
  await wizStep(p, 'Club');
  await p.waitForSelector('text=River Plate');
  check((await p.locator('h2:has-text("Nouvelle partie")').textContent()).includes('2027'), 'Argentine : saison sur l’année civile (2027)');
  check(await p.locator('text=Liga Profesional').count() > 0, 'Argentine : Liga Profesional et ses vrais clubs');
  check(await overflowFree(p), 'nouvelle partie Pays → Club sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `pays-argentine-${width}.png`), fullPage: true });
  await wizStep(p, 'Scénario');
  await p.click('[data-testid=mode-pick] >> text=Président mandaté');
  await wizStep(p, 'Club');
  await p.click('text=Boca Juniors');
  await wizStep(p, 'Démarrage');
  await p.click('text=Présider Boca Juniors');
  await p.waitForSelector('.tabbar');
  await closeSheets(p);
  for (let k = 0; k < 16 && !(await p.locator('text=Dernier résultat').count()); k++) {
    await p.click('.tabbar >> text=Accueil');
    await p.click('text=Jusqu’au prochain match');
    await p.waitForSelector('.busy', { state: 'detached', timeout: 60000 });
    const res = p.locator('[data-testid=tribune] button:has-text("Résultat")');
    if (await res.count()) { await res.click(); await p.waitForTimeout(200); }
    const pm = p.locator('.sheet [data-testid=postmatch] .choice');
    if (await pm.count()) { await pm.first().click(); await p.waitForTimeout(200); }
    await closeSheets(p);
    await p.click('.tabbar >> text=Accueil');
  }
  check(await p.locator('text=Dernier résultat').count() > 0, 'Argentine : un match de championnat joué');
  check(/2027/.test(await p.locator('.topbar .tb-id .muted.small').first().textContent().catch(() => '')), 'Argentine : date réelle affichée (janvier 2027 et après)');
  await p.click('.tabbar >> text=Classements');
  await p.waitForTimeout(250);
  check(await p.locator('.segmented >> text=Coupe').count() === 1, 'Argentine : Copa Argentina simulée');
  check(await p.locator('table tr').count() >= 30, 'Argentine : classement des 30 clubs');
  check(await overflowFree(p), 'Argentine : classement sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `pays-argentine-classement-${width}.png`), fullPage: true });
  // 0.47 : format réel 2027 (Apertura, Clausura, phase finale à 16).
  check(await p.locator('.segmented >> text=Apertura').count() === 1 && await p.locator('.segmented >> text=Annuel').count() === 1, 'Argentine : onglets Annuel, Apertura et Clausura');
  await p.click('.segmented >> text=Apertura');
  await p.waitForTimeout(250);
  check(await p.locator('h2:has-text("Apertura : phase finale")').count() === 1 && await p.locator('h3:has-text("Huitièmes de finale")').count() === 1, 'Argentine : tableau de la phase finale de l’Apertura');
  check(await overflowFree(p), 'Argentine : Apertura sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `pays-argentine-apertura-${width}.png`), fullPage: true });
  // 0.52 : Copa Libertadores 2027, Boca engagé, groupes et matchs.
  await p.click('[data-testid=tab-continental]');
  await p.waitForTimeout(250);
  check(await p.locator('h2:text-is("Copa Libertadores")').count() === 1 && await p.locator('li.mine:has-text("Boca Juniors"):has-text("Phase de groupes")').count() === 1, 'Argentine : Copa Libertadores 2027, Boca engagé en phase de groupes');
  check(/Premier match le .*2027/.test(await p.locator('[data-testid=continental-next-LIB]').textContent().catch(() => '')), 'Argentine : tirage des groupes annoncé, premier match en 2027');
  check(await p.locator('h2:text-is("Copa Sudamericana")').count() === 1 && /Premier match le .*2027/.test(await p.locator('[data-testid=continental-next-SUD]').textContent().catch(() => '')), 'Argentine : Copa Sudamericana 2027 annoncée (six clubs argentins)');
  check(await overflowFree(p), 'Argentine : Libertadores sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `pays-argentine-libertadores-${width}.png`), fullPage: true });
  await p.click('.tabbar >> text=Club');
  check(!(await hasClubSection(p, 'Territoire')), 'Argentine : modules belges masqués (territoire)');
  // Phase 3D : comptes du club en pesos argentins.
  await clubSection(p, 'Finances');
  await p.waitForTimeout(200);
  const fin = await p.locator('main').textContent();
  check(/ARS/.test(fin) && !/\d\s?€/.test(fin), 'Argentine : comptes du club en pesos (ARS), aucun montant en euros');
  check(await overflowFree(p), 'Argentine : finances sans défilement horizontal');
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `pays-argentine-finances-${width}.png`), fullPage: true });
  await ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Phase 4 : une sauvegarde de la 0.39 et les sauvegardes actuelles s'ouvrent, avec les thèmes sombre et clair. */
async function runSaves(width, height = 760) {
  console.log(`\n— Sauvegardes et thèmes, ${width} px —`);
  const browser = await chromium.launch();
  const demo = path.join(__dirname, 'demo');
  for (const [file, theme] of [['v039-president.json', 'light'], ['bel-proprietaire.json', 'dark'], ['nzl-proprietaire.json', 'light']]) {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const p = await ctx.newPage();
    await p.addInitScript((t) => localStorage.setItem('pfc-theme', t), theme);
    let errors = 0;
    p.on('pageerror', (e) => { errors++; check(false, `erreur JavaScript (${file}) : ${e}`); });
    p.on('dialog', (d) => d.accept());
    await p.goto(URL);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(demo, file));
    await p.waitForSelector('.tabbar', { timeout: 30000 });
    check((await p.evaluate(() => document.documentElement.dataset.theme)) === theme, `${file} : thème ${theme === 'dark' ? 'sombre' : 'clair'} appliqué`);
    await closeSheets(p);
    await p.click('.tabbar >> text=Club');
    check(await p.locator('[data-testid=club-nav]').count() === 1, `${file} : la partie s’ouvre, Club en familles`);
    await p.click('.tabbar >> text=Accueil');
    const day = p.locator('button:has-text("Jour suivant")');
    if (await day.count()) { const before = await p.locator('.topbar .small').textContent(); await day.click(); await p.waitForTimeout(800); await closeSheets(p); check((await p.locator('.topbar .small').textContent()) !== before || (await p.locator('[data-testid=today] .todo').count()) > 0, `${file} : le temps avance`); }
    check(await overflowFree(p), `${file} : sans défilement horizontal`);
    check(errors === 0, `${file} : aucune erreur`);
    await ctx.close();
  }
  {
    // 0.53 : Kashima en Coupe intercontinentale et en ACL Élite (onglet Continent).
    const ctx = await browser.newContext({ viewport: { width, height } });
    const p = await ctx.newPage();
    let errors = 0;
    p.on('pageerror', (e) => { errors++; check(false, `erreur JavaScript (intercontinentale) : ${e}`); });
    p.on('dialog', (d) => d.accept());
    await p.goto(URL);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(demo, 'jpn-intercontinentale.json'));
    await p.waitForSelector('.tabbar', { timeout: 30000 });
    await closeSheets(p);
    await p.click('.tabbar >> text=Classements');
    await p.click('[data-testid=tab-continental]');
    await p.waitForTimeout(300);
    const ic = await p.locator('[data-testid=intercontinental]').textContent().catch(() => '');
    check(/Coupe intercontinentale/.test(ic) && /Premier tour/.test(ic) && /Derby des Amériques/.test(ic), 'Japon : Coupe intercontinentale, premier tour et Derby des Amériques');
    check(await p.locator('h2:text-is("Ligue des champions de l’AFC Élite")').count() === 1, 'Japon : ACL Élite dans l’onglet Continent');
    check(await overflowFree(p), 'Japon : onglet Continent sans défilement horizontal');
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `intercontinentale-${width}.png`), fullPage: true });
    check(errors === 0, 'intercontinentale : aucune erreur');
    await ctx.close();
  }
  {
    // 0.54 : RC Lens en Ligue des champions (clubs français en Europe).
    const ctx = await browser.newContext({ viewport: { width, height } });
    const p = await ctx.newPage();
    let errors = 0;
    p.on('pageerror', (e) => { errors++; check(false, `erreur JavaScript (Europe France) : ${e}`); });
    p.on('dialog', (d) => d.accept());
    await p.goto(URL);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(demo, 'fra-europe.json'));
    await p.waitForSelector('.tabbar', { timeout: 30000 });
    await closeSheets(p);
    await p.click('.tabbar >> text=Classements');
    await p.click('.segmented >> text=Europe');
    await p.waitForTimeout(300);
    const txt = await p.locator('main').textContent();
    check(/Clubs français en Europe/.test(txt) && /RC Lens/.test(txt) && /Paris Saint-Germain/.test(txt), 'France : clubs français en coupes d’Europe (Lens, PSG)');
    check(/France est \d+e du classement/.test(txt), 'France : indice UEFA de la France');
    check(await overflowFree(p), 'France : Europe sans défilement horizontal');
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `europe-france-${width}.png`), fullPage: true });
    check(errors === 0, 'Europe France : aucune erreur');
    await ctx.close();
  }
  {
    // Club vendu : on garde sa fortune et on rachète un autre club du pays.
    const ctx = await browser.newContext({ viewport: { width, height } });
    const p = await ctx.newPage();
    let errors = 0;
    p.on('pageerror', (e) => { errors++; check(false, `erreur JavaScript (club vendu) : ${e}`); });
    p.on('dialog', (d) => d.accept());
    await p.goto(URL);
    await p.waitForSelector('input[type=file][accept*=json]', { state: 'attached' });
    await p.setInputFiles('input[type=file][accept*=json]', path.join(demo, 'mar-vendu.json'));
    await p.waitForSelector('[data-testid=buy-club]', { timeout: 30000 });
    check(await p.locator('[data-testid=buy-club] li').count() > 5, 'club vendu : liste des clubs du pays à racheter');
    check(await overflowFree(p), 'club vendu : sans défilement horizontal');
    await p.locator('[data-testid=buy-club] button:has-text("Racheter"):not([disabled])').first().click();
    await p.waitForTimeout(600);
    await closeSheets(p);
    check(await p.locator('[data-testid=buy-club]').count() === 0 && await p.locator('button:has-text("Jour suivant")').count() > 0, 'club vendu : rachat d’un autre club, la partie reprend');
    check(errors === 0, 'club vendu : aucune erreur');
    await ctx.close();
  }
  await browser.close();
}

(async () => {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  try {
    await waitForServer();
    const sizes = (process.env.E2E_SIZES || '360,412').split(',').map((x) => x.split('x').map(Number));
    const only = process.env.E2E_ONLY ? process.env.E2E_ONLY.split(',') : null;
    const want = (k) => !only || only.includes(k);
    for (const [w, h] of sizes) {
      if (want('base')) await run(w, h || 760);
      if (want('scenario')) await runScenario(w, h || 760);
      if (want('owner')) await runOwner(w, h || 760);
      if (want('pack')) await runPack(w, h || 760);
      if (want('saves')) await runSaves(w, h || 760);
    }
  } finally {
    try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); }
  }
  console.log(failures ? `\n${failures} vérification(s) en échec` : '\nToutes les vérifications sont passées');
  process.exit(failures ? 1 : 0);
})();
