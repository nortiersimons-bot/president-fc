/**
 * Le jour d'un match à domicile, dans un village, en gestion totale et en Pro League : préparer l'accueil, parler aux joueurs,
 * tenir le bar à la mi-temps. Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/jour-de-match.cjs
 */
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const PORT = 4324, BASE = `http://localhost:${PORT}/president-fc/`, W = Number(process.env.W || 390), H = Number(process.env.H || 844), OUT = process.env.OUT || path.join(os.tmpdir(), 'jour-de-match');
let failed = 0; const check = (ok, l) => { console.log(`${ok ? '✓' : '✗'} ${l}`); if (!ok) failed++; };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  execFileSync('node', ['--experimental-strip-types', '--no-warnings', path.join(__dirname, 'jour-de-match-parties.ts'), OUT], { stdio: 'inherit' });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  // Le serveur peut tarder sur une machine occupée : on attend qu'il réponde.
  for (let i = 0; i < 60; i++) { if (await fetch(BASE).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 500)); }
  // Six pages en relief à la fois : au-delà, elles s'attendent toutes et dépassent les délais.
  let libres = 6; const file = [], prendre = () => (libres > 0 ? (libres--, Promise.resolve()) : new Promise((r) => file.push(r))), rendre = () => { const r = file.shift(); if (r) r(); else libres++; };
  const ligneJeunes = (p, t) => p.locator('.v2-ecoles li').filter({ hasText: t }).locator('button').first();
  const versJeunes = async (p) => { await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.getByRole('tab', { name: 'Jeunes' }).or(p.locator('button', { hasText: /^Jeunes/ })).first().click(); await p.locator('.v2-ecoles').first().waitFor(); };
  const jouer = async (nom, f) => {
    if (process.env.SEUL && !process.env.SEUL.split(',').includes(nom)) return;
    await prendre();
    try { await etape(nom, f); } finally { rendre(); }
  };
  const etape = async (nom, f) => {
    const p = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage(), erreurs = []; p.setDefaultTimeout(30000); p.on('pageerror', (e) => erreurs.push(String(e)));
    const shot = (n) => p.screenshot({ path: path.join(OUT, `${nom}-${W}-${n}.png`), timeout: 60000 }), large = async (l) => check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nom} : ${l} sans défilement horizontal`);
    const pin = async (t) => { await p.waitForTimeout(1200); await p.locator('.relief-pin', { hasText: t }).evaluate((e) => e.click()); };
    try {
      await p.goto(BASE); await p.locator('input[type=file]').setInputFiles(path.join(OUT, `${nom}.json`)); await p.waitForSelector('.v2-top');
      await f(p, { shot, large, pin }); check(erreurs.length === 0, `${nom} : aucune erreur de page ${erreurs.slice(0, 2).join(' | ')}`);
    } catch (e) { check(false, `${nom} : ${String(e).slice(0, 300)}`); await shot('erreur'); }
    await p.close();
  };
  const accueil = async (p, { shot, large, pin }) => {
    await pin('L’accueil'); await p.getByRole('radio', { name: '2 h avant' }).click(); check(!/Rien/.test(await p.locator('.foule .prix').innerText()), 'accueil : ouvrir plus tôt a un coût'); await large('accueil'); await p.waitForTimeout(1500); await shot('accueil');
    await p.getByRole('button', { name: 'Ouvrir les portes' }).click(); await p.waitForTimeout(6000); await shot('foule'); await p.getByRole('button', { name: 'Passer' }).click();
    await p.getByRole('button', { name: 'C’est l’heure du match' }).click(); check(await p.locator('.relief-pin', { hasText: 'L’accueil' }).count() === 0, 'accueil : réglé une seule fois');
  };
  const bar = async (p, { shot, large }) => {
    await p.getByRole('button', { name: /Aider à la buvette/ }).click(); await p.getByRole('button', { name: 'Ouvrir le bar' }).click(); await p.waitForTimeout(5000);
    const bras = async () => Number((await p.getByRole('button', { name: /^Caisse :/ }).getAttribute('aria-label')).match(/(\d+) qui servent/)[1]), avant = await bras();
    await p.getByRole('button', { name: /^Caisse :/ }).click(); await p.waitForTimeout(600); check(await bras() === avant + 1, 'bar : quelqu’un court à la caisse'); await large('bar'); await shot('bar'); await p.locator('.mitemps').getByRole('button', { name: 'Quitter' }).click();
  };
  const arbitre = async (p, { shot, large, pin }) => {
    await pin('L’arbitre'); await p.getByRole('button', { name: /^Un café/ }).click(); await p.waitForTimeout(1500); await large('arbitre'); await shot('arbitre');
    const doute = p.getByRole('button', { name: 'Contrôler les feuilles' }); if (await doute.count()) { await doute.click(); await p.getByRole('button', { name: /signer/ }).click(); await p.getByRole('button', { name: 'Rendre les feuilles' }).click(); } else await p.getByRole('button', { name: /^Laisser/ }).click();
    await p.waitForTimeout(600); check(await p.locator('.relief-pin', { hasText: 'L’arbitre' }).count() === 0, 'arbitre : salué une seule fois');
  };
  const entree = async (p, { shot, large, pin }) => {
    await pin('L’entrée'); const volet = (t) => p.locator('.entree .live-places button', { hasText: t }).click(), choix = (i) => p.locator('.entree-choix button').nth(i).click();
    await volet('Enfants'); await choix(0); await volet('Ballon'); await choix(0); await volet('Speaker'); await choix(1); check(await p.locator('.entree-ok').count() === 3, 'entrée : trois choix cochés'); await large('entrée'); await shot('entree');
    await p.getByRole('button', { name: 'Faire entrer les équipes' }).click(); await p.locator('.entree-voix').waitFor(); await p.waitForTimeout(3000); await shot('entree-film'); await p.getByRole('button', { name: 'Passer' }).click(); await p.getByRole('button', { name: 'Au match', exact: true }).click();
    await p.waitForTimeout(600); check(await p.locator('.relief-pin', { hasText: 'L’entrée' }).count() === 0, 'entrée : une seule fois par match');
  };
  const president = async (p, { shot, large, pin }) => {
    await pin('Leur président'); await p.getByRole('button', { name: 'Lui faire visiter le club' }).click(); await p.waitForTimeout(1200); await large('président adverse'); await shot('president');
    await p.getByRole('button', { name: 'Rejoindre la tribune' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin', { hasText: 'Leur président' }).count() === 0, 'président adverse : reçu une seule fois');
  };
  const milieu = async (p, { shot, large }) => {
    await p.getByRole('button', { name: /Le tir du milieu/ }).click(); await p.locator('.milieu-gens button').first().click(); await large('tir du milieu'); await p.getByRole('button', { name: 'Donner le signal' }).click();
    await p.getByRole('button', { name: 'Retour au match' }).waitFor({ timeout: 60000 }); await shot('milieu'); await p.getByRole('button', { name: 'Retour au match' }).click(); check(/a tiré du milieu/.test(await p.locator('.v2-mitemps').innerText()), 'tir du milieu : le résultat reste affiché');
  };
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
    const parcours = [
      jouer('detection', async (p, { shot, large, pin }) => {
        const voir = async (l) => { for (const n of l) await p.locator(`.relief-pin[aria-label="Numéro ${n}"]`).evaluate((e) => e.click()); };
        await pin('Détection'); await p.getByRole('button', { name: /Ouvrir les inscriptions/ }).click(); await p.waitForTimeout(3000); await voir([1, 2, 3, 4, 5, 6]); check(/0 regard/.test(await p.locator('.mots-haut').innerText()), 'détection : cinq regards par exercice'); await large('détection'); await shot('detection');
        await p.getByRole('button', { name: 'Exercice suivant' }).click(); await p.waitForTimeout(1500); await voir([1]); await p.getByRole('button', { name: 'Exercice suivant' }).click(); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Rassembler tout le monde' }).click();
        await p.locator('.det-carnet button').first().click(); await p.getByRole('button', { name: /Proposer une place/ }).click(); check(/sign|autre club/.test(await p.locator('.detection h3').innerText()), 'détection : une réponse pour le joueur gardé'); await p.getByRole('button', { name: 'Rentrer au club' }).click();
      }),
      jouer('suivi', async (p, { shot, large }) => {
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.locator('button', { hasText: /^Recrute/ }).first().click(); check(await p.locator('.v2-suivi').count() === 1, 'recruteur : le rapport est affiché');
        await p.getByRole('button', { name: 'Voir trois actions' }).click(); await large('vidéo'); await p.getByRole('button', { name: 'Action suivante' }).click(); await p.getByRole('button', { name: 'Action suivante' }).click(); await p.waitForTimeout(1500); await shot('video'); await p.getByRole('button', { name: 'Refermer la vidéo' }).click();
      }),
      jouer('tuyau', async (p, { shot, large, pin }) => {
        await pin('Un tuyau'); await p.getByRole('button', { name: 'Noter le nom' }).click(); await large('tuyau'); await shot('tuyau'); await p.getByRole('button', { name: 'Finir son verre' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin', { hasText: 'Un tuyau' }).count() === 0, 'tuyau : une seule fois');
      }),
      jouer('mercato', async (p, { shot, large }) => {
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.locator('button', { hasText: /^Recrute/ }).first().click(); await p.getByRole('button', { name: 'Vendre', exact: true }).first().click(); await p.waitForTimeout(400); check(await p.locator('.vente-offre').count() === 0, 'vente : le joueur vendu quitte la liste');
        await p.locator('.v2-arguments summary').first().click(); await p.locator('.vente-bonus button').first().click(); check(await p.locator('.vente-bonus button[aria-pressed=true]').count() === 1, 'bonus : un bonus promis pendant la discussion'); await large('recrutement');
        await p.locator('.vente-table').first().click(); await p.getByRole('button', { name: /Un cran au-dessus/ }).click(); await large('table à trois'); await p.waitForTimeout(1500); await shot('table'); await p.getByRole('button', { name: /Lui demander de choisir|Le faire signer/ }).click(); await p.getByRole('button', { name: /Lui serrer la main|Finir son café/ }).click();
        await p.waitForTimeout(600); const retour = p.getByRole('button', { name: 'Retour au club' }); if (await retour.count()) await retour.click(); await p.locator('button', { hasText: /^Joueurs/ }).first().click(); await p.locator('[aria-label^="Fiche de"]').first().click(); check(await p.locator('.v2-sheet .vente-prix').count() === 1, 'fiche : le joueur peut être mis en vente'); await large('fiche'); await shot('fiche-vente');
      }),
      jouer('soir', async (p, { shot, large, pin }) => {
        await pin('Dernier soir'); await large('dernier soir'); for (let i = 0; i < 40 && !await p.getByRole('button', { name: 'Éteindre la lampe' }).count(); i++) { for (const n of [/^Attendre/, /^Non merci|pas à vendre/, /^Le fixe/]) if (await p.getByRole('button', { name: n }).count()) { await p.getByRole('button', { name: n }).first().click(); break; } if (i === 1) { await p.waitForTimeout(1500); await shot('soir'); } await p.waitForTimeout(120); }
        await p.getByRole('button', { name: 'Éteindre la lampe' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin', { hasText: 'Dernier soir' }).count() === 0, 'dernier soir : minuit ferme le mercato');
      }),
      jouer('recrues', async (p, { shot, large, pin }) => {
        await pin('Vos recrues'); await large('recrues'); await p.getByRole('button', { name: 'Passer devant eux' }).click(); await p.waitForTimeout(1500); await shot('recrues'); for (let i = 0; i < 9 && !await p.getByRole('button', { name: 'Rentrer au bureau' }).count(); i++) await p.getByRole('button', { name: 'Au suivant' }).click();
        await p.getByRole('button', { name: 'Rentrer au bureau' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin', { hasText: 'Vos recrues' }).count() === 0, 'recrues : passées en revue une seule fois');
      }),
      jouer('cabine', async (p, { shot, large }) => {
        await p.locator('.relief-pin[aria-label^="Deux joueurs veulent"]').evaluate((e) => e.click()); await large('numéros'); await p.locator('.cabine .entree-choix button').nth(1).click(); await p.locator('.relief-balade .relief-pin').nth(3).evaluate((e) => e.click()); await p.getByRole('button', { name: /^Le 77,/ }).click();
        check(await p.locator('.num-bande [aria-pressed=true] b').innerText() === '77', 'vestiaire : un joueur change de numéro'); await p.waitForTimeout(1200); await shot('numeros');
        await p.getByRole('tab', { name: 'Brassard' }).click(); await p.getByRole('button', { name: 'Les laisser voter' }).click(); await p.getByRole('button', { name: 'Tout dépouiller' }).click(); check(/est élu/.test(await p.locator('.cabine h3').innerText()), 'vestiaire : le capitaine est élu'); await p.waitForTimeout(800); await shot('vote'); await large('vote');
        await p.getByRole('tab', { name: 'Charte' }).click(); for (const i of [0, 1, 2]) await p.locator('.charte-choix button').nth(i).click(); check(await p.locator('.charte-choix button').nth(3).isDisabled(), 'charte : trois règles au plus'); await large('charte'); await p.getByRole('button', { name: 'Signer la charte' }).click();
        await p.getByRole('tab', { name: 'Les murs' }).click(); await p.locator('.murs button').first().click(); await p.getByLabel('La phrase au mur').fill('On ne lâche rien'); await p.getByRole('button', { name: 'Écrire' }).click(); await p.waitForTimeout(1500); await shot('murs'); await large('murs'); await p.getByRole('button', { name: 'Sortir' }).click();
        await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label^="Deux joueurs veulent"]').count() === 0, 'vestiaire : la dispute du numéro est réglée');
      }),
      jouer('souper', async (p, { shot, large, pin }) => {
        await pin('Le conseil'); await p.getByRole('button', { name: /^L’écouter/ }).click(); await large('conseil'); await shot('conseil'); await p.getByRole('button', { name: /^Avertir/ }).click(); await p.getByRole('button', { name: 'Lever la séance' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin', { hasText: 'Le conseil' }).count() === 0, 'conseil : jugé une seule fois');
        await pin('Le souper'); await p.getByRole('button', { name: /^Spaghetti/ }).click(); for (const i of [1, 1]) { await p.waitForTimeout(900); await p.locator('.relief-balade .relief-pin').nth(i).evaluate((e) => e.click()); await p.waitForTimeout(500); if (await p.getByRole('button', { name: 'Retourner à la table' }).count()) await p.getByRole('button', { name: 'Retourner à la table' }).click(); }
        await large('souper'); await shot('souper'); await p.getByRole('button', { name: /^(Rentrer|Faire la vaisselle)$/ }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin', { hasText: 'Le souper' }).count() === 0, 'souper : un vendredi sur deux');
      }),
      jouer('medical', async (p, { shot, large }) => {
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.getByRole('tab', { name: 'Recrutement' }).or(p.locator('button', { hasText: /^Recrute/ })).first().click(); await p.getByRole('button', { name: /^Visite médicale/ }).first().click();
        for (const i of [0, 1, 2]) await p.locator('.corps button').nth(i).click(); check(await p.locator('.corps button').nth(3).isDisabled(), 'visite médicale : trois examens, pas quatre'); await p.waitForTimeout(1200); await shot('medical'); await large('visite médicale');
        await p.getByRole('button', { name: /Montrer la radio/ }).click(); await p.getByRole('button', { name: 'Quitter le cabinet' }).click(); await p.getByRole('tab', { name: 'Recrutement' }).or(p.locator('button', { hasText: /^Recrute/ })).first().click(); check(/est fragile/.test(await p.locator('.v2-cands').first().innerText()), 'visite médicale : la faiblesse reste notée');
      }),
      jouer('soins', async (p, { shot, large }) => {
        const pin = (t) => p.locator(`.relief-pin[aria-label*="${t}"]`).first().evaluate((e) => e.click()); await p.waitForTimeout(1200); await pin('hôpital'); await p.locator('.entree-choix button').first().click(); await large('hôpital'); await p.locator('.tuyau-choix button').first().click(); await p.waitForTimeout(900); await shot('hopital'); await p.getByRole('button', { name: 'Le laisser dormir' }).click();
        await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="hôpital"]').count() === 0, 'hôpital : une visite suffit'); await pin('revient'); await p.locator('.entree-choix.trois button').first().click(); await large('retour'); await p.getByRole('button', { name: /D’abord la réserve/ }).click(); await p.getByRole('button', { name: 'Quitter le terrain' }).click();
        await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="revient"]').count() === 0, 'retour de blessure : décidé une fois');
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.getByRole('button', { name: 'Les gardiens' }).click(); await p.getByRole('button', { name: /L’annoncer/ }).click(); await large('gardiens'); await p.waitForTimeout(900); await shot('gardiens'); check(await p.getByRole('button', { name: 'C’est annoncé' }).isDisabled(), 'gardiens : la hiérarchie est annoncée'); await p.getByRole('button', { name: 'Fermer' }).click();
        await p.locator('.v2-squad li button').nth(7).click(); await p.locator('.v2-postes button:not([disabled])').first().click(); await p.getByRole('button', { name: /Lui apprendre|En faire/ }).click(); await shot('poste'); await large('fiche');
      }),
      jouer('adieu', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="dernier match"]').evaluate((e) => e.click()); await large('adieu'); await p.locator('.entree-choix button').first().click(); for (let i = 0; i < 4; i++) await p.getByRole('button', { name: 'Applaudir' }).click(); await shot('adieu'); await p.getByRole('button', { name: /poignée de main/ }).click({ timeout: 60000 }); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="dernier match"]').count() === 0, 'dernier match : on ne le joue qu’une fois');
      }),
      jouer('cote', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="Préparation"]').evaluate((e) => e.click()); await p.getByRole('button', { name: /Première montée/ }).click(); await p.getByRole('button', { name: /On rentre/ }).click({ timeout: 60000 }); await large('côte'); await shot('cote'); check(/Fond/.test(await p.locator('.zone-bilan').innerText()), 'côte : la séance laisse du fond'); await p.getByRole('button', { name: /Rentrer avec/ }).click();
        await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="Préparation"]').count() === 0, 'côte : une séance par semaine');
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.getByRole('tab', { name: 'Recrutement' }).or(p.locator('button', { hasText: /^Recrute/ })).first().click(); await p.getByRole('button', { name: 'Lui trouver un travail' }).first().click(); await p.getByRole('button', { name: 'Le présenter ici' }).click(); await large('emploi'); await p.waitForTimeout(900); await shot('emploi'); await p.getByRole('button', { name: /faire connaissance/ }).click(); check(/Embauché chez/.test(await p.locator('.v2-cands').first().innerText()), 'emploi : la promesse reste notée');
      }),
      jouer('parking', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="répartir"]').evaluate((e) => e.click()); for (const v of [0, 0]) await p.locator('.entree-choix button').nth(v).click(); await p.locator('.entree-choix button').nth(0).click(); check(/est pleine/.test(await p.locator('.entree h3').innerText()), 'voitures : deux places, pas trois');
        for (const v of [1, 1, 2]) await p.locator('.entree-choix button').nth(v).click(); await large('voitures'); await shot('parking'); await p.getByRole('button', { name: 'En route' }).click(); await p.getByRole('button', { name: 'Les suivre' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="répartir"]').count() === 0, 'voitures : on ne part qu’une fois');
      }),
      jouer('patron', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="son patron"]').first().evaluate((e) => e.click()); await p.getByRole('button', { name: /Prendre sa place/ }).click(); await large('patron'); await p.waitForTimeout(1500); await shot('patron'); for (let i = 0; i < 200 && await p.getByRole('button', { name: 'Attraper' }).count(); i++) { await p.locator('.patron-geste').dispatchEvent('pointerdown').catch(() => {}); await p.waitForTimeout(250); }
        check(await p.locator('.entree h3').innerText().then((t) => /libre pour le match|Merci quand même/.test(t)), 'patron : il répond après l’heure de travail');
      }),
      jouer('semipro', async (p, { shot, large }) => {
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.locator('.v2-squad li button').nth(9).click(); await p.locator('.v2-journees button').nth(3).click(); await p.getByRole('button', { name: 'Lui proposer ce contrat' }).click(); await large('semaine'); await shot('semaine'); check(await p.locator('.v2-journees .club').count() === 2, 'mi-temps : deux journées au club');
      }),
      jouer('racines', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="arrive de loin"]').evaluate((e) => e.click()); await p.locator('.entree-choix button').nth(1).click(); await large('logement'); await p.waitForTimeout(900); await shot('logement'); await p.getByRole('button', { name: 'Poser la valise ici' }).click(); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Les présenter' }).click();
        await large('mots appris'); for (const i of [0, 2, 4]) await p.locator('.phrases button').nth(i).click(); await p.getByRole('button', { name: /Ça suffira/ }).click(); await p.getByRole('button', { name: 'Lui laisser les clés' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="arrive de loin"]').count() === 0, 'accueil : il est installé');
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Public', { exact: true }).first().click(); await p.getByText('Supporters', { exact: true }).first().click(); await p.getByRole('button', { name: 'Passer dans leur rue' }).click(); await p.locator('.live-places.corps button').first().click(); await large('rue'); await p.waitForTimeout(1500); await shot('rue'); await p.getByRole('button', { name: /Les inviter/ }).click(); await p.getByRole('button', { name: 'Rentrer au club' }).click(); check(await p.getByRole('button', { name: /passé il y a peu/ }).isDisabled(), 'rue : une visite de temps en temps');
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.locator('.v2-squad li button').nth(6).click(); await p.getByRole('button', { name: 'Lui confier des enfants' }).click(); await p.getByRole('button', { name: /^Lui confier les/ }).click(); await p.getByRole('button', { name: 'Les laisser jouer' }).click(); check(await p.locator('.relief-balade').count() === 0, 'enfants : l’équipe a son entraîneur');
      }),
      jouer('mercredi', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label^="Mercredi"]').evaluate((e) => e.click()); await large('mercredi'); await p.locator('.entree-choix button').nth(1).click(); await p.waitForTimeout(2500); await shot('mercredi'); await p.getByRole('button', { name: 'Rendre le ballon' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label^="Mercredi"]').count() === 0, 'mercredi : une fois par semaine');
      }),
      jouer('mental', async (p, { shot, large }) => {
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Personnel', { exact: true }).first().click(); await p.getByRole('button', { name: /^L’engager/ }).click(); await p.getByRole('button', { name: 'Assister à une séance' }).click(); await large('mental'); await p.getByRole('button', { name: 'Respirer avec lui' }).click(); await p.waitForTimeout(1500); await shot('souffle');
        for (let i = 0; i < 200 && await p.getByRole('button', { name: 'Souffler' }).count(); i++) { await p.locator('.patron-geste').dispatchEvent('pointerdown').catch(() => {}); await p.waitForTimeout(250); } await p.getByRole('button', { name: /Refermer/ }).click(); check(await p.getByRole('button', { name: /semaine prochaine/ }).isDisabled(), 'mental : une séance par semaine');
      }),
      jouer('staff', async (p, { shot, large }) => {
        const nav = async (t) => { await p.locator('.v2-nav button, nav button').filter({ hasText: t }).first().click(); }; await nav('Club'); await p.getByText('Personnel', { exact: true }).first().click(); await p.getByRole('button', { name: 'Les recevoir dans votre bureau' }).click(); check(await p.getByRole('button', { name: 'Je le veux' }).isDisabled(), 'candidats : une question avant de signer');
        for (const i of [0, 1, 2]) await p.locator('.phrases button').nth(i).click(); check(await p.locator('.phrases button').count() === 0, 'candidats : trois questions, pas quatre'); await large('candidats'); await p.getByRole('button', { name: 'Je le veux' }).click(); await p.locator('.entree-choix button').nth(1).click(); await p.locator('.mots-bas .v2-primary').click(); check(/promesse/.test(await p.locator('.v2-cands').first().innerText()), 'candidats : la promesse est écrite');
        await p.getByRole('button', { name: 'Y peindre une phrase' }).click(); await p.getByRole('button', { name: 'Tremper le rouleau' }).click(); await large('mur'); for (let i = 0; i < 5; i++) await p.getByRole('button', { name: 'Un coup de rouleau' }).click(); await p.getByRole('button', { name: 'Rendre l’échelle' }).click(); check(/ICI ON ATTAQUE/.test(await p.locator('.v2-mur').innerText()), 'mur : la phrase reste');
        await p.getByRole('button', { name: /Acheter un défibrillateur/ }).click(); await p.getByRole('button', { name: /Suivre le cours/ }).click(); await p.getByRole('button', { name: /Commencer/ }).click(); await large('secours'); await p.waitForTimeout(1500); await shot('secours'); await p.getByRole('button', { name: 'Ranger le mannequin' }).click({ timeout: 60000 }); check(await p.getByRole('button', { name: /une fois par an/ }).isDisabled(), 'secours : le cours est suivi');
        await nav('Accueil'); await p.waitForTimeout(1500); await p.locator('.relief-pin[aria-label*="pas d’accord"]').evaluate((e) => e.click()); await p.getByRole('button', { name: /^Et vous/ }).click(); await large('dispute'); await p.locator('.entree-choix button').nth(2).click(); await p.getByRole('button', { name: 'Reprendre un café' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin[aria-label*="pas d’accord"]').count() === 0, 'dispute : tranchée');
        await p.locator('.relief-pin[aria-label*="stagiaire"]').evaluate((e) => e.click()); await large('stagiaire'); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Lui faire visiter' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="stagiaire"]').count() === 0, 'stagiaire : au travail');
      }),
      jouer('lundi', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="malaise"]').evaluate((e) => e.click()); await p.getByRole('button', { name: /S’agenouiller/ }).click(); await large('malaise'); await p.getByRole('button', { name: /S’asseoir un instant/ }).click({ timeout: 60000 }); await p.waitForTimeout(600); check(await p.locator('.relief-pin[aria-label*="malaise"]').count() === 0, 'malaise : il est pris en charge');
        await p.locator('.relief-pin[aria-label*="réunion du lundi"]').evaluate((e) => e.click()); await p.locator('.live-places.corps button').first().click(); await large('lundi'); await p.waitForTimeout(900); await shot('lundi'); await p.getByRole('button', { name: 'On commence par ça' }).click(); await p.getByRole('button', { name: 'Éteindre la lumière' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="réunion du lundi"]').count() === 0, 'lundi : une réunion par semaine');
      }),
      jouer('cellule', async (p, { shot, large }) => {
        await p.waitForTimeout(1500); await shot('club'); await p.locator('.relief-pin[aria-label*="cellule d’analyse"]').evaluate((e) => e.click()); await p.waitForTimeout(1800); await large('cellule'); await shot('salle'); check(await p.locator('.relief-pin.nom').count() === 3, 'cellule : trois ingénieurs, dans une partie déjà commencée');
        await p.getByRole('button', { name: /^Suivre les recrues/ }).click(); await p.waitForTimeout(1800); await shot('recrues'); check(await p.getByRole('button', { name: /^Suivre les recrues/ }).getAttribute('aria-pressed') === 'true', 'cellule : la mission change'); await p.getByRole('button', { name: /^Préparer les matchs/ }).click(); await p.waitForTimeout(900); await shot('match'); await p.getByRole('button', { name: 'Sortir' }).click();
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Direction', { exact: true }).first().click(); await p.getByRole('tab', { name: 'Nos projets' }).click(); await large('nos projets'); await shot('projets'); check(/cellule d’analyse/.test(await p.locator('.v2-acquis').innerText()), 'nos projets : la cellule y est');
        await p.getByRole('button', { name: /cellule d’analyse.*aller voir/ }).click(); await p.getByRole('button', { name: 'Fermer la cellule' }).click(); await p.getByRole('button', { name: /^Oui, fermer/ }).click(); await p.getByRole('button', { name: 'Éteindre les écrans' }).click(); await p.waitForTimeout(400); check(await p.locator('.v2-acquis li').count() === 0, 'cellule : fermée pour de bon');
      }),
      jouer('projets', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await shot('accueil'); await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Direction', { exact: true }).first().click(); await p.waitForTimeout(1500); await large('comité'); await shot('comite');
        await p.getByRole('tab', { name: 'Nos projets' }).click(); await large('projets'); const avant = await p.locator('.v2-acquis li').count(); await p.getByRole('button', { name: 'Voir la table de vos projets' }).click(); await p.waitForTimeout(1800); await large('table'); await shot('table'); await p.getByRole('button', { name: 'Regarder de près' }).click(); await p.getByRole('button', { name: 'Projet suivant' }).click(); await p.waitForTimeout(1500); await large('objet'); await shot('objet');
        await p.getByRole('button', { name: 'Y mettre fin' }).click(); await p.getByRole('button', { name: /^Oui, arrêter/ }).click(); await p.getByRole('button', { name: 'Revenir à la table' }).click(); await p.waitForTimeout(800); await p.locator('.mots-haut button').click(); await p.waitForTimeout(400); check(await p.locator('.v2-acquis li').count() === avant - 1, 'projets : on peut y mettre fin'); await shot('liste');
      }),
      jouer('samedi', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label^="Samedi"]').evaluate((e) => e.click()); await p.getByRole('button', { name: /S’approcher/ }).click(); await p.getByRole('button', { name: 'Y aller, vite' }).click(); await large('samedi'); await shot('samedi'); check(await p.locator('.travail-dix i.bon').count() === 1, 'samedi : un coup de main compté');
        await p.getByRole('button', { name: /Rentrer avec/ }).click({ timeout: 60000 }); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label^="Samedi"]').count() === 0, 'samedi : la matinée est passée');
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.getByRole('tab', { name: 'Jeunes' }).or(p.locator('button', { hasText: /^Jeunes/ })).first().click(); await p.locator('.v2-gamins summary').first().click(); await large('gamins'); check(await p.locator('.v2-gamins > li').count() === 4, 'gamins : quatre enfants que l’on connaît'); await p.getByRole('button', { name: 'Aller lui dire un mot' }).first().click(); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Lui rendre le ballon' }).click(); check(await p.locator('.v2-gamins').count() === 1, 'gamins : retour à l’école des jeunes');
      }),
      jouer('voitures', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="voitures pour"]').evaluate((e) => e.click()); await p.locator('.entree-choix button').first().click(); await large('voitures des petits'); await shot('voitures'); if (await p.locator('.entree-choix button').count()) await p.locator('.entree-choix button').nth(2).click(); else await p.getByRole('button', { name: 'En voiture !' }).click(); await p.getByRole('button', { name: 'Leur faire signe' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin[aria-label*="voitures pour"]').count() === 0, 'voitures des petits : le déplacement est réglé');
        await p.locator('.relief-pin[aria-label*="dire un mot"]').evaluate((e) => e.click()); await large('gamin'); await p.locator('.entree-choix button').nth(1).click(); await p.getByRole('button', { name: 'Lui rendre le ballon' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="dire un mot"]').count() === 0, 'gamin : écouté');
      }),
      jouer('nicolas', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="Saint-Nicolas"]').evaluate((e) => e.click()); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Remplir la table' }).click(); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Faire entrer les petits' }).click(); await large('nicolas'); await p.waitForTimeout(900); await shot('nicolas');
        for (let i = 0; i < 40 && !(await p.getByRole('button', { name: 'Balayer les pelures' }).count()); i++) { const b = p.locator('.patron-geste:enabled'); if (await b.count()) await b.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(500); } await p.getByRole('button', { name: 'Balayer les pelures' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="Saint-Nicolas"]').count() === 0, 'nicolas : fêté une fois');
      }),
      jouer('eveil', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await versJeunes(p); await large('écoles du club'); await p.locator('.v2-ecoles button').nth(0).click(); for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Tourner le dos' }).click(); await p.waitForTimeout([3700, 2950, 2350][i]); await p.getByRole('button', { name: 'Soleil !' }).click({ timeout: 1500 }).catch(() => {}); if (!i) { await large('éveil'); await shot('eveil'); } }
        await p.getByRole('button', { name: 'Aller boire un café' }).click({ timeout: 60000 }); check(await p.locator('.v2-ecoles button').nth(0).isDisabled(), 'éveil : une séance par samedi');
      }),
      jouer('mercredis', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await versJeunes(p); await p.locator('.v2-ecoles button').nth(1).click(); await p.getByRole('button', { name: 'Relever le défi' }).click(); await large('filles'); await shot('filles'); await p.getByRole('button', { name: /Leur demander/ }).click(); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Leur laisser le terrain' }).click();
        await p.locator('.v2-ecoles button').nth(2).click(); for (let i = 0; i < 5; i++) { const c = p.locator('.relief-balade .relief-pin'); await c.first().waitFor(); await c.nth(i).evaluate((e) => e.click()); await p.waitForTimeout(700); if (!i) { await large('gardiens'); await shot('gants'); } await p.waitForFunction((n) => document.querySelectorAll('.travail-dix i.bon, .travail-dix i.rate').length !== n || document.querySelectorAll('.relief-balade .relief-pin').length > 0 || /Rendre les gants/.test(document.body.textContent), i + 1); }
        await p.getByRole('button', { name: 'Rendre les gants' }).click({ timeout: 60000 }); check(await p.locator('.v2-ecoles button').nth(2).isDisabled(), 'gardiens : une séance par mercredi');
      }),
      jouer('album', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await versJeunes(p); await p.locator('.v2-ecoles button').nth(3).click(); await p.getByRole('button', { name: 'Choisir ce papier' }).click(); await p.getByRole('button', { name: 'Lancer l’impression' }).click(); await p.locator('.entree-choix button', { hasText: 'pochette' }).click(); await p.getByRole('button', { name: 'Déchirer' }).click(); await p.waitForTimeout(1500); await large('album'); await shot('album'); await p.getByRole('button', { name: 'Coller bien droit' }).click(); await p.locator('.entree-choix button', { hasText: 'pochette' }).waitFor(); check(/5 sur 18/.test(await p.locator('.mots-haut').innerText()), 'album : cinq vignettes collées'); await p.getByRole('button', { name: 'Ranger' }).click(); check(await p.locator('.v2-ecoles').count() === 2, 'album : retour à l’école des jeunes');
      }),
      jouer('devoirs', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await versJeunes(p); await ligneJeunes(p, 'devoirs').click(); for (let i = 0; i < 3; i++) { await p.locator('.entree-choix button:enabled').first().click(); if (!i) { await large('devoirs'); await shot('devoirs'); } await p.waitForTimeout(2300); } await p.getByRole('button', { name: 'Effacer le tableau' }).click(); check(await ligneJeunes(p, 'devoirs').isDisabled(), 'devoirs : une fois par jeudi');
        await ligneJeunes(p, 'charte').click(); for (const i of [0, 1, 4]) await p.locator('.regles button').nth(i).click(); await large('charte'); await shot('charte'); await p.getByRole('button', { name: 'Clouer la charte' }).click(); await p.getByRole('button', { name: 'Ranger le marteau' }).click();
        await ligneJeunes(p, 'sport-études').click(); await large('sport-études'); await shot('etudes'); for (const nom of ['Gym', 'Dessin', 'Étude']) await p.locator('.grille-ecole button', { hasText: nom }).click(); await p.getByRole('button', { name: 'Proposer cet horaire' }).click(); await p.getByRole('button', { name: 'Serrer la main du directeur' }).click(); check(await ligneJeunes(p, 'sport-études').isDisabled(), 'sport-études : horaire signé');
      }),
      jouer('parents', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="a crié"]').evaluate((e) => e.click()); await large('parent'); await p.locator('.entree-choix button').nth(1).click(); await shot('parent'); await p.getByRole('button', { name: 'Reprendre le match' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="a crié"]').count() === 0, 'parent : une sanction prise');
      }),
      jouer('paques', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await versJeunes(p); await ligneJeunes(p, 'Pâques').click(); await large('invitation'); await shot('invitation'); await p.getByRole('button', { name: /^Partir pour/ }).click(); await p.getByRole('button', { name: 'Inscrire l’équipe' }).click(); await p.getByRole('button', { name: /Trouver l’argent/ }).click(); await p.getByRole('button', { name: /tombola/ }).click(); check(await p.getByRole('button', { name: /tombola/ }).count() === 0, 'Pâques : inscrits, tombola lancée');
      }),
      jouer('lavage', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await versJeunes(p); await ligneJeunes(p, 'Pâques').click(); await p.getByRole('button', { name: 'Retrousser ses manches' }).click(); for (let i = 0; i < 5; i++) { await p.locator('.relief-balade .relief-pin').first().evaluate((e) => e.click()); await p.waitForTimeout(120); } await p.getByText(/1 lavée/).waitFor({ timeout: 8000 }); await large('lavage'); await shot('lavage'); await p.getByRole('button', { name: 'Vider les seaux' }).click({ timeout: 90000 }); check(await ligneJeunes(p, 'Pâques').isDisabled(), 'lavage : un samedi sur deux');
      }),
      jouer('tournoi', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await versJeunes(p); await ligneJeunes(p, 'Pâques').click(); await large('tournoi'); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Arriver enfin' }).click(); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: 'Dormir quatre heures' }).click(); await p.getByRole('button', { name: 'Choisir qui tire' }).click({ timeout: 30000 }); await shot('tournoi'); await p.locator('.entree-choix button').first().click(); await p.getByRole('button', { name: /Compter les enfants|Attacher la coupe/ }).click({ timeout: 30000 }); check(/sur 16/.test(await p.locator('.v2-ecoles').nth(1).innerText()), 'tournoi : le rang est gardé');
      }),
      jouer('tonte', async (p, { shot, large }) => {
        const club = async (t) => { await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText(t, { exact: true }).first().click(); await p.waitForTimeout(900); }, pin = (t) => p.locator(`.relief-pin[aria-label*="${t}"]`).first().evaluate((e) => e.click());
        await p.waitForTimeout(1200); await club('Stade'); await pin('Terrain'); await p.getByRole('button', { name: 'Tondre et tracer' }).click(); await p.getByRole('button', { name: 'Démarrer le moteur' }).click(); await p.waitForTimeout(900);
        await p.mouse.move(40, 90); await p.mouse.down(); for (let i = 0; i < 4; i++) { const x = 60 + i * 80; await p.mouse.move(x, i % 2 ? 560 : 90, { steps: 3 }); await p.waitForTimeout(500); await p.mouse.move(x, i % 2 ? 90 : 560, { steps: 8 }); await p.waitForTimeout(1700); } await p.mouse.up(); await large('tonte'); await shot('tonte');
        check(Number(await p.locator('.barre-tonte').getAttribute('aria-valuenow')) > 25, 'tonte : la tondeuse suit le doigt'); await p.getByRole('button', { name: /^Ça ira/ }).click(); check(await p.getByText('La première touche').isVisible(), 'tonte : place aux lignes'); await p.reload(); await p.waitForTimeout(1500);
        await club('Stade'); await p.getByRole('button', { name: 'Décor' }).click(); await p.waitForTimeout(800); await pin('Le plan'); await p.getByRole('button', { name: 'Face au terrain' }).click(); await large('plan'); await p.getByRole('button', { name: /^Déménager/ }).click(); await p.waitForTimeout(600); check(/déménage|fûts/.test(await p.locator('.relief-panneau').innerText()), 'plan : la buvette déménage'); await shot('plan');
        await club('Finances'); await p.getByText('Buvette', { exact: true }).first().click(); await p.getByRole('button', { name: 'Aménager la salle' }).click(); await p.locator('.entree-choix button', { hasText: 'Le coin' }).click(); await p.locator('.entree-choix button', { hasText: 'Kicker' }).click(); await p.getByRole('button', { name: /^Installer/ }).click(); await p.getByRole('button', { name: 'Voir toute la salle' }).click(); await large('salle'); check(/1 sur 4/.test(await p.locator('.relief-balade').innerText()), 'salle : le kicker est là');
      }),
      jouer('chantier', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="Samedi de chantier"]').evaluate((e) => e.click()); await p.getByRole('button', { name: 'Prendre une truelle' }).click(); for (let i = 0; i < 10; i++) { await p.getByRole('button', { name: 'Poser' }).click(); await p.waitForTimeout(260); if (i === 4) { await large('chantier'); await shot('chantier'); } } await p.getByRole('button', { name: 'Rentrer se laver' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="Samedi de chantier"]').count() === 0, 'chantier : un samedi à la fois');
      }),
      jouer('banquet', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="table en table"]').evaluate((e) => e.click()); await p.getByText('La salle se remplit').waitFor(); await large('souper');
        for (let i = 0; i < 4; i++) { await p.locator('.par-trois button:not([disabled])').first().click(); await p.locator('.entree-choix button').first().click(); await p.locator('.mots-bas .v2-primary').click(); }
        check(await p.locator('.bilan-tables li').count() === 4, 'souper : quatre tables, quatre conséquences'); await large('bilan du souper'); await shot('souper'); await p.getByRole('button', { name: 'Éteindre la salle' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="table en table"]').count() === 0, 'souper : une seule fois par soirée');
      }),
      jouer('cartons', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="assez de vendre"]').evaluate((e) => e.click());
        for (let i = 0; i < 3; i++) { await p.locator('.mots-bas .live-places button:not([disabled])').first().click(); if (i === 1) { check(await p.getByRole('button', { name: /^Les mettre dans mon coffre/ }).isDisabled(), 'gaufres : le coffre ne prend qu’un joueur'); await large('gaufres'); } await p.getByRole('button', { name: i ? /^Le laisser tranquille/ : /^Les mettre dans mon coffre/ }).click(); if (i < 2) await p.getByRole('button', { name: 'Le suivant' }).click(); }
        await shot('cartons'); await p.getByRole('button', { name: 'Fermer le coffre' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="assez de vendre"]').count() === 0, 'gaufres : les trois joueurs ont eu leur réponse');
      }),
      jouer('brocante', async (p, { shot, large }) => {
        const rdv = async (n) => { await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); const s = p.getByText('Sponsors', { exact: true }).first(); await s.click(); await p.locator('.v2-ecoles li', { hasText: n }).getByRole('button').click(); await p.waitForSelector('.relief-balade .relief-plein.pret, .relief-balade .relief-plein'); await p.waitForTimeout(1800); };
        await p.waitForTimeout(1200); await rdv('La brocante'); for (let y = 160; y < 480; y += 48) for (const x of [47, 106, 225, 284]) { await p.mouse.click(x, y); await p.waitForTimeout(60); }
        await p.waitForTimeout(500); check(/^Louer \d+ stands/.test(await p.locator('.mots-bas .v2-primary').innerText()), 'brocante : les stands se posent au doigt'); await large('brocante'); await shot('brocante'); await p.locator('.mots-bas .v2-primary').click(); await p.getByRole('button', { name: 'Tracer les emplacements à la craie' }).click();
        await rdv('La marche gourmande'); await large('marche'); await p.locator('.mots-bas .v2-primary').click(); await p.getByRole('button', { name: 'Compter les louches' }).click(); await p.waitForTimeout(600); check(/inscrits, le/.test(await p.locator('.v2-ecoles li', { hasText: 'La marche gourmande' }).innerText()), 'marche gourmande : les inscriptions sont ouvertes');
      }),
      jouer('gourmande', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="marche gourmande"]').evaluate((e) => e.click()); await p.getByRole('button', { name: 'Nouer son tablier' }).click(); await p.waitForTimeout(8000); await large('marche'); await shot('gourmande');
        for (let i = 0; i < 40 && await p.locator('.marche-tentes').count(); i++) { const n = (await p.locator('.marche-tentes small').allInnerTexts()).map(Number); if (n.length) await p.locator('.marche-tentes button').nth(n.indexOf(Math.max(...n))).click({ timeout: 1000 }).catch(() => {}); await p.waitForTimeout(900); }
        check(/€ pour le club/.test((await p.locator('.mots-bas h3').innerText()).replace(/\s/g, ' ')), 'marche gourmande : la journée se vit et rapporte'); await p.getByRole('button', { name: 'Enlever ses bottes' }).click();
      }),
      jouer('hiverplan', async (p, { shot, large }) => {
        const rdv = async (n) => { await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Sponsors', { exact: true }).first().click(); await p.locator('.v2-ecoles li', { hasText: n }).getByRole('button').click(); await p.waitForTimeout(1500); };
        await p.waitForTimeout(1200); await rdv('Les soirées d’hiver'); await large('veillée'); await p.getByRole('button', { name: /^Bingo/ }).click(); await p.getByRole('button', { name: 'Choisir les lots' }).click(); check(await p.getByRole('button', { name: 'Poser les lots sur la table' }).isDisabled(), 'bingo : il faut trois lots');
        for (const n of ['Un jambon', 'Six tartes', 'Un bouquet']) await p.getByRole('button', { name: new RegExp(`^${n}`) }).click(); await large('lots'); await shot('lots'); await p.getByRole('button', { name: 'Poser les lots sur la table' }).click(); await p.getByRole('button', { name: 'Aller coller l’affiche' }).click(); await p.waitForTimeout(500);
        check(/Le bingo, le/.test(await p.locator('.v2-ecoles li', { hasText: 'Les soirées d’hiver' }).innerText()), 'veillée : la soirée est annoncée au club');
      }),
      jouer('tapis', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="concours de cartes"]').evaluate((e) => e.click());
        for (let m = 0; m < 2; m++) { for (let i = 0; i < 5; i++) { await p.waitForSelector('.cartes-main button:not([disabled])'); if (!m && i === 1) { await large('cartes'); await shot('cartes'); } await p.locator('.cartes-main button:not([disabled])').first().click(); await p.waitForTimeout(150); } await p.getByRole('button', { name: m ? 'Compter les manches' : 'Redistribuer' }).click(); }
        check(/€ pour le club/.test((await p.locator('.mots-bas h3').innerText()).replace(/\s/g, ' ')), 'cartes : deux manches jouées, et la caisse compte'); await p.getByRole('button', { name: 'Rendre le paquet' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="concours de cartes"]').count() === 0, 'cartes : une seule fois par soirée');
      }),
      jouer('quizclub', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="quiz"]').evaluate((e) => e.click());
        for (let i = 0; i < 5; i++) { await p.locator('.quiz button').nth(i % 3).click(); if (!i) { await large('quiz'); await shot('quiz'); } await p.locator('.mots-bas .v2-primary').click(); }
        check(/sur 5/.test((await p.locator('.mots-bas h3').innerText()).replace(/\s/g, ' ')), 'quiz : cinq questions et un classement'); await p.getByRole('button', { name: 'Éteindre le micro' }).click();
      }),
      jouer('boulier', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="bingo"]').evaluate((e) => e.click()); await p.getByRole('button', { name: 'S’asseoir avec un carton' }).click(); await p.waitForTimeout(1500); await large('bingo'); await shot('bingo');
        for (let i = 0; i < 120; i++) { if (await p.getByRole('button', { name: 'Ranger les cartons' }).count()) break; if (await p.getByRole('button', { name: /^Crier/ }).count()) { await p.getByRole('button', { name: /^Crier/ }).click(); await p.getByRole('button', { name: /^Le remettre en jeu/ }).click(); break; } const x = /^Le (\d+)/.exec((await p.locator('.mots-bas h3').innerText()).replace(/\s/g, ' ')); if (x) await p.locator('.bingo-carton button').filter({ hasText: new RegExp(`^${x[1]}$`) }).click({ timeout: 250 }).catch(() => {}); await p.waitForTimeout(450); }
        check(/€ pour le club/.test((await p.locator('.mots-bas h3').innerText()).replace(/\s/g, ' ')), 'bingo : la soirée va au bout'); await p.getByRole('button', { name: 'Ranger les cartons' }).click();
      }),
      jouer('demandesalle', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="louer la salle"]').evaluate((e) => e.click()); await p.waitForTimeout(1200); await large('location'); await shot('location'); await p.getByRole('button', { name: /^150/ }).click(); await p.getByRole('button', { name: 'Donner la clé' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="louer la salle"]').count() === 0, 'location : la demande a sa réponse');
      }),
      jouer('lendemain', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="état des lieux"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.waitForTimeout(2500); await shot('lieux');
        for (let y = 180; y < 420 && !/Relevé : [1-9]/.test((await p.locator('.mots-bas').innerText()).replace(/\s/g, ' ')) && await p.getByRole('button', { name: /^Rien à signaler/ }).count(); y += 22) for (let x = 285; x < 372; x += 22) { await p.mouse.click(x, y); if (/[1-9]\d* € ·/.test((await p.locator('.mots-bas').innerText()).replace(/\s/g, ' '))) break; }
        check(/Relevé : [1-9]/.test((await p.locator('.mots-bas').innerText()).replace(/\s/g, ' ')), 'état des lieux : un dégât se touche dans la salle'); await large('état des lieux'); await p.getByRole('button', { name: 'C’est tout' }).click(); await p.getByRole('button', { name: 'Refermer la salle' }).click();
      }),
      jouer('foulees', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="jogging"]').evaluate((e) => e.click()); await p.getByRole('button', { name: 'Se placer sur la ligne' }).click(); await p.waitForTimeout(6000); await large('jogging'); await shot('jogging'); await p.getByRole('button', { name: 'Trottiner' }).click();
        await p.waitForSelector('.course-souffle', { state: 'detached', timeout: 90000 }); check(/€ pour le club/.test((await p.locator('.mots-bas h3').innerText()).replace(/\s/g, ' ')), 'jogging : couru, classé et payé');
      }),
      jouer('poser', async (p, { shot, large }) => {
        const poses = async (n) => { await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Stade', { exact: true }).first().click(); await p.locator('.v2-ecoles li', { hasText: n }).getByRole('button').click(); await p.waitForTimeout(1500); };
        await p.waitForTimeout(1200); await poses('Le padel'); await large('padel'); await p.getByRole('button', { name: /^Mur antibruit/ }).click(); await p.getByRole('button', { name: 'Choisir les heures' }).click(); await large('heures du padel'); await shot('padel'); await p.getByRole('button', { name: /puis/ }).click(); await p.getByRole('button', { name: 'Prévenir l’échevin' }).click(); await p.waitForTimeout(500);
        check(/En chantier/.test(await p.locator('.v2-ecoles li', { hasText: 'Le padel' }).innerText()), 'padel : le chantier commence');
        await poses('Le paiement au bar'); await p.getByRole('button', { name: /^Loué/ }).click(); await large('terminal'); await shot('terminal'); await p.getByRole('button', { name: 'Le poser sur le comptoir' }).click(); await p.getByRole('button', { name: /^Commander un café/ }).click(); await p.waitForTimeout(500); check(/Par carte/.test(await p.locator('.v2-ecoles li', { hasText: 'Le paiement au bar' }).innerText()), 'terminal : on paie par carte');
      }),
      jouer('controleur', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="contrôleur"]').evaluate((e) => e.click()); await p.getByRole('button', { name: 'Courir à la buvette' }).click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('contrôle'); const entrer = p.getByRole('button', { name: /^Le faire entrer/ });
        for (let y = 170; y < 430; y += 30) for (let x = 20; x < 380; x += 30) { if (!await entrer.isEnabled().catch(() => false) || /réglé/.test(await entrer.innerText().catch(() => 'réglé'))) break; await p.mouse.click(x, y); }
        check(/réglé|Il dit|frigo|amende/i.test(await p.locator('.mots-bas').innerText()), 'contrôle : on règle un défaut du doigt'); await shot('controleur'); await entrer.click({ timeout: 1500 }).catch(() => {}); await p.getByRole('button', { name: 'Refermer la porte' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="contrôleur"]').count() === 0, 'contrôle : une seule visite');
      }),
      jouer('arrosoir', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Stade', { exact: true }).first().click(); await p.locator('.v2-ecoles li', { hasText: 'L’eau du terrain' }).getByRole('button').click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('arrosage'); await p.getByRole('button', { name: /^Ouvrir le robinet/ }).click(); await p.waitForTimeout(400);
        await p.mouse.move(70, 150); await p.mouse.down(); /* comme un joueur : on continue de balayer tant qu'il reste de l'eau */ for (let k = 0; k < 6 && !(await p.getByRole('button', { name: 'Enrouler le tuyau' }).count()); k++) for (let y = 150 + (k % 2) * 17; y < 540; y += 34) { await p.mouse.move(70, y, { steps: 3 }); await p.mouse.move(325, y, { steps: 9 }); await p.waitForTimeout(30); } await p.mouse.up(); await shot('arrosage'); await p.getByRole('button', { name: 'Enrouler le tuyau' }).waitFor({ timeout: 60000 });
        check(!/surtout arrosé la ligne/.test(await p.locator('.mots-bas h3').innerText()), 'arrosage : le doigt reverdit le terrain'); await p.getByRole('button', { name: 'Enrouler le tuyau' }).click();
      }),
      jouer('padel', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="contre l’échevin"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.getByRole('button', { name: 'Prendre une raquette' }).click(); await large('ouverture du padel');
        const n = await p.evaluate(() => new Promise((ok) => { let vu = 0, frappes = 0; const debut = performance.now(), t = setInterval(() => { const g = document.querySelector('.padel-coups'); if (!g || performance.now() - debut > 60000) { clearInterval(t); ok(frappes); return; } const c = Number(g.dataset.cote), b = Number(g.dataset.balle); if (c && b !== vu) { vu = b; frappes++; setTimeout(() => g.children[c < 0 ? 0 : 1].click(), 1010); } }, 30); }));
        await shot('padel-jeu'); check(n > 1 && /réservations|balle/.test(await p.locator('.mots-bas h3').innerText()), 'padel : la balle revient du bon côté'); await p.getByRole('button', { name: 'Ranger la raquette' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="contre l’échevin"]').count() === 0, 'padel : une seule ouverture');
      }),
      jouer('proteger', async (p, { shot, large }) => {
        const ouvrir = async (n) => { await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Stade', { exact: true }).first().click(); await p.locator('.v2-ecoles li', { hasText: n }).getByRole('button').click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); }, ligne = (n) => p.locator('.v2-ecoles li', { hasText: n }).innerText();
        await p.waitForTimeout(1200); await ouvrir('Les assurances'); await large('courtier'); await p.getByRole('button', { name: /^La tempête/ }).click(); await p.getByRole('button', { name: /^Les blessures/ }).click(); await p.waitForTimeout(900); await shot('courtier'); await p.getByRole('button', { name: 'Signer' }).click(); await p.getByRole('button', { name: 'Reprendre votre stylo' }).click(); await p.waitForTimeout(400); check(/2 contrats/.test(await ligne('Les assurances')), 'assurances : deux contrats signés');
        await ouvrir('Le toit'); await large('toit'); await p.getByRole('button', { name: 'Midi' }).click(); const visser = p.getByRole('button', { name: /^Les faire visser/ }); for (const y of [350, 305, 262]) for (let x = 62; x < 350; x += 38) { if (await visser.isEnabled()) break; await p.mouse.click(x, y); await p.waitForTimeout(12); } check(await visser.isEnabled(), 'toit : douze panneaux posés du doigt'); await p.waitForTimeout(400); await shot('toit'); await visser.click(); await p.getByRole('button', { name: 'Descendre de l’échelle' }).click(); await p.waitForTimeout(400); check(/Douze panneaux/.test(await ligne('Le toit')), 'toit : les panneaux sont sur la buvette');
        await ouvrir('La nuit au club'); await p.getByRole('button', { name: /^Poser une alarme/ }).click(); await p.getByRole('button', { name: /^Ajouter quatre caméras/ }).click(); await large('caméras'); await p.getByRole('button', { name: 'Éteindre l’écran' }).click(); await p.waitForTimeout(400); check(/quatre caméras/.test(await ligne('La nuit au club')), 'nuit : alarme et caméras posées');
      }),
      jouer('veille', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="alarme sonne"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.getByRole('button', { name: 'Regarder les caméras' }).click(); await large('veille');
        await p.waitForSelector('[data-veille="voleur"]', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(700); const k = Number(await p.locator('[data-veille]').getAttribute('data-ecran')); await p.mouse.click([105, 285][k % 2], [210, 420][k >> 1]); await p.waitForTimeout(300); await shot('veille'); await p.getByRole('button', { name: 'Retourner au lit' }).waitFor();
        check(/lâche le fût/.test(await p.locator('.mots-bas h3').innerText()), 'veille : le voleur est surpris'); await p.getByRole('button', { name: 'Retourner au lit' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="alarme sonne"]').count() === 0, 'veille : une seule alerte');
      }),
      jouer('commerces', async (p, { shot, large }) => {
        const bouton = (n) => p.getByRole('button', { name: n, exact: true }), plein = () => p.waitForSelector('.relief-balade .relief-plein.pret');
        await p.waitForTimeout(1000); await p.getByText('Club', { exact: true }).last().click(); await p.getByText('Finances', { exact: true }).click(); await p.getByText('Sponsors', { exact: true }).first().click(); await p.getByText('La tournée').first().locator('xpath=ancestor::*[.//button][1]//button').first().click(); await plein(); await large('commerces');
        for (let v = 0; v < 3; v++) { await bouton('Pousser la porte').click(); await p.locator('.entree-choix button').first().click(); await p.waitForTimeout(500); if (await bouton('Un lot pour la tombola').count()) await bouton('Un lot pour la tombola').click(); await shot(`commerces-${v}`); await p.locator('.mots-bas .v2-primary').click(); if (v < 2) { await plein(); await bouton('Commerce suivant').click(); } }
        await bouton('Rentrer au club').click(); await p.locator('.relief-balade').waitFor({ state: 'detached' });
      }),
      jouer('cercle', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="attend sa table"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('cercle');
        await p.locator('.mots-bas .v2-primary').click(); await p.waitForTimeout(900); await shot('cercle'); await p.locator('.mots-bas .v2-primary').click(); await p.locator('.relief-balade').waitFor({ state: 'detached' });
      }),
      jouer('journeesponsors', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="garder le but"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('journeesponsors'); await p.locator('.mots-bas .v2-primary').click();
        for (let i = 0; i < 9 && await p.getByRole('button', { name: 'Taper dans vos gants' }).isVisible(); i++) { await p.getByRole('button', { name: 'Taper dans vos gants' }).click(); await p.locator('.gants-coups button:enabled').first().click({ timeout: 1000 }).catch(() => {}); /* machine chargée : le tir est déjà parti */ await p.waitForTimeout(500); if (!i) await shot('journeesponsors'); await p.locator('.mots-bas .v2-primary').waitFor({ timeout: 30000 }); }
        await p.getByRole('button', { name: 'Rejoindre le barbecue' }).click(); await p.locator('.relief-balade').waitFor({ state: 'detached' });
      }),
      jouer('exterieur', async (p, { shot, large }) => {
        const ouvrir = async (n) => { await p.locator('nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Public', { exact: true }).click(); await p.locator('.v2-ecoles li', { hasText: n }).getByRole('button').click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); };
        await p.waitForTimeout(1000); await ouvrir('Le maillot extérieur'); await large('exterieur'); await p.getByRole('button', { name: 'Motif suivant' }).click(); await p.waitForTimeout(600); await shot('exterieur'); await p.locator('.mots-bas .v2-primary').click(); await p.getByRole('button', { name: 'Rouler le mètre ruban' }).click();
        check(await p.locator('.v2-ecoles .v2-maillot').count() === 1, 'maillot extérieur : il apparaît dans la garde-robe'); await ouvrir('Le maillot d’époque'); await p.getByRole('button', { name: '1955' }).click(); await large('retro'); await p.locator('.mots-bas .v2-primary').click(); await p.getByRole('button', { name: 'Reposer l’album' }).click();
      }),
      jouer('colis', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="à préparer"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('colis'); await p.waitForTimeout(500);
        await p.mouse.click(80, 175); const ressortir = p.getByRole('button', { name: 'Tout ressortir' }); check(await ressortir.isEnabled(), 'colis : une écharpe est dans le carton'); await p.waitForTimeout(700); await shot('colis'); await p.getByRole('button', { name: 'Fermer et envoyer' }).click(); await p.waitForTimeout(500);
        check(await ressortir.isDisabled(), 'colis : le carton est fermé');
      }),
      jouer('venteretro', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="maillots d’époque"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('venteretro');
        for (let i = 0; i < 4; i++) { await p.locator('.encheres button:enabled').first().click({ timeout: 40000 }); await p.waitForTimeout(400); if (!i) await shot('venteretro'); await p.getByRole('button', { name: 'Adjugé !' }).click(); }
        await p.getByRole('button', { name: 'Ranger le marteau' }).click(); await p.locator('.relief-balade').waitFor({ state: 'detached' });
      }),
      jouer('kop', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="kop" i]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('kop'); await p.waitForTimeout(1500);
        const qui = (await p.locator('.mots-bas h3').innerText()).split(' ')[0], xs = W > 900 ? [705, 868, 1032] : [88, 195, 302], y = W > 900 ? 330 : 255;
        for (const x of xs) { await p.mouse.click(x, y); await p.waitForTimeout(500); if (await p.locator('.entree-choix button').count()) break; }
        check((await p.locator('.relief-balade').innerText()).includes(qui), 'kop : c’est bien la personne qui demande'); await p.locator('.entree-choix button').first().click(); await p.waitForTimeout(500); check(await p.locator('.entree-choix button').count() === 0, 'kop : la demande est réglée');
        await p.getByRole('button', { name: 'Regarder ailleurs' }).click(); await p.getByRole('button', { name: /Leur donner un local/ }).click(); await p.waitForTimeout(1200); await shot('kop'); check(await p.getByRole('button', { name: /Leur donner un local/ }).count() === 0, 'kop : le local est ouvert'); await p.getByRole('button', { name: 'Sortir' }).click();
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Public', { exact: true }).click(); await p.locator('.v2-ecoles li', { hasText: 'Le nom de la tribune' }).getByRole('button').click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('nom de la tribune');
        await p.getByRole('button', { name: 'Peindre la plaque' }).click(); for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Tirer la corde' }).click(); await p.waitForTimeout(400); }
        await p.getByRole('button', { name: 'Applaudir' }).click({ timeout: 20000 }); await p.locator('.relief-balade').waitFor({ state: 'detached' }); check(await p.locator('.v2-ecoles li', { hasText: 'Le nom de la tribune' }).getByRole('button', { name: 'Voir' }).count() === 1, 'kop : la tribune porte un nom');
      }),
      jouer('musee', async (p, { shot, large }) => {
        const public_ = async (x) => { await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Public', { exact: true }).click(); await p.getByText(x, { exact: true }).click(); };
        await p.waitForTimeout(1200); await public_('Histoire'); await p.locator('.v2-ecoles li', { hasText: 'Le petit musée' }).getByRole('button').click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('musee'); await p.getByRole('button', { name: /^Ouvrir le musée/ }).click(); await p.waitForTimeout(1200);
        for (const [x, y] of W > 900 ? [[640, 250]] : [[195, 255], [195, 235], [195, 275]]) { await p.mouse.click(x, y); await p.waitForTimeout(400); if (await p.getByRole('button', { name: 'Objet suivant' }).count()) break; }
        await p.getByRole('button', { name: 'Objet suivant' }).click(); await p.waitForTimeout(500); await shot('musee'); check(!/^0 visite/.test(await p.locator('.mots-haut, .relief-balade').first().innerText()) && /visites par mois/.test(await p.locator('.relief-balade').innerText()), 'musee : un objet exposé fait venir du monde'); await p.getByRole('button', { name: 'Sortir' }).click();
        await public_('Le village'); await p.locator('.v2-ecoles li', { hasText: 'La maison de repos' }).getByRole('button').click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('maison de repos'); await p.waitForTimeout(1200);
        for (const x of W > 900 ? [440, 860] : [80, 310]) { await p.mouse.click(x, 300); await p.locator('.entree-choix button').first().click(); await p.waitForTimeout(500); const lever = p.getByRole('button', { name: 'Se lever' }); if (await lever.count()) await lever.click(); await p.waitForTimeout(400); }
        await shot('repos'); await p.getByRole('button', { name: 'Prendre une part de tarte' }).click(); await p.getByRole('button', { name: 'Reprendre la voiture' }).click(); check(await p.locator('.v2-ecoles li', { hasText: 'La maison de repos' }).getByRole('button').isDisabled(), 'repos : la visite est faite, on laisse passer du temps');
      }),
      jouer('anniversaire', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="anniversaire du club"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('anniversaire'); await p.getByRole('button', { name: /^C’était en/ }).click();
        for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Souffler' }).click(); await p.waitForTimeout(400); } if (await p.locator('.entree-choix button').count()) await p.locator('.entree-choix button').first().click(); await p.waitForTimeout(900); await shot('anniversaire');
        await p.mouse.click(W > 900 ? 530 : 75, W > 900 ? 330 : 300); await p.getByRole('button', { name: 'Ranger les assiettes' }).click({ timeout: 20000 }); await p.waitForTimeout(600); check(await p.locator('.relief-pin[aria-label*="anniversaire du club"]').count() === 0, 'anniversaire : une fête par an');
      }),
      jouer('menage', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="nettoyage"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('nettoyage'); await p.waitForTimeout(1200);
        const fini = () => p.getByRole('button', { name: 'Merci, et à dimanche' }).count(); for (const [x, y] of W > 900 ? [[640, 250], [430, 360], [640, 470], [500, 580]] : [[195, 235], [60, 320], [195, 400], [95, 480]]) { if (await fini()) break; await p.mouse.click(x, y); await p.waitForTimeout(2900); }
        await shot('menage'); await p.getByRole('button', { name: /^Une tournée/ }).click(); await p.getByRole('button', { name: 'Rentrer les outils' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin[aria-label*="nettoyage"]').count() === 0, 'nettoyage : fait pour cette année');
      }),
      jouer('sang', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="collecte"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('collecte de sang'); await p.getByRole('button', { name: 'Nouer le tablier' }).click(); const xs = W > 900 ? [455, 590, 700, 840] : [70, 150, 240, 325]; let vu = false;
        for (const f = Date.now(); Date.now() - f < 70000 && !(await p.getByRole('button', { name: 'Empiler les chaises' }).count());) { const v = ((await p.locator('.don-chaises').getAttribute('data-chaises', { timeout: 500 }).catch(() => '')) || '').split(',').map(Number); for (let i = 0; i < 4; i++) if (v[i] > .15 && v[i] < 1) { await p.mouse.click(xs[i], 370); if (!vu) { vu = true; await shot('sang'); } } await p.waitForTimeout(120); }
        check(/\d+ poches/.test(await p.locator('.mots-bas h3').innerText()), 'sang : la collecte se termine et se compte'); await p.getByRole('button', { name: 'Empiler les chaises' }).click();
      }),
      jouer('crue', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="rivière"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('crue'); await p.locator('.entree-choix button').nth(1).click(); await p.waitForTimeout(1500);
        for (const [x, y] of W > 900 ? [[420, 400], [480, 200]] : [[60, 390], [80, 215]]) { await p.mouse.click(x, y); await p.getByRole('button', { name: 'Y aller' }).click(); await p.waitForTimeout(5200); }
        await shot('crue'); await p.getByRole('button', { name: 'Regarder l’eau descendre' }).click(); await p.getByRole('button', { name: 'Rincer les bottes' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin[aria-label*="rivière"]').count() === 0, 'crue : le village est aidé, une seule fois');
      }),
      jouer('gazettelundi', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.getByRole('button', { name: 'Feuilleter le journal' }).first().evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.getByRole('button', { name: /Choisir la photo/ }).click(); await large('journal'); await p.locator('.entree-choix.quatre button').first().click();
        check(await p.locator('.relief-balade h3[role=status]').count() === 1, 'journal : la photo de lundi prochain est choisie'); for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Page suivante' }).click(); await p.waitForTimeout(700); } await shot('journal');
        check(/4 \/ 4/.test(await p.locator('.relief-balade').innerText()), 'journal : les quatre pages se tournent'); await p.getByRole('button', { name: 'Replier' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-balade').count() === 0, 'journal : replié, retour à l’accueil');
      }),
      jouer('coachrival', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="ancien entraîneur"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.getByRole('button', { name: /S’approcher/ }).click(); await p.locator('.entree-choix.trois button').first().waitFor({ timeout: 15000 }); await large('ancien entraîneur');
        await p.locator('.entree-choix.trois button').first().click(); await shot('coachrival'); await p.getByRole('button', { name: 'Prévenir l’équipe' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="ancien entraîneur"]').count() === 0, 'ancien entraîneur : son tableau se lit une seule fois');
      }),
      jouer('passage', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="de passage"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('ancien de passage'); await p.locator('.entree-choix.trois button').first().click(); await p.getByRole('button', { name: 'Regagner sa place' }).click({ timeout: 20000 }); await shot('passage');
        await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="de passage"]').count() === 0, 'ancien de passage : accueilli une seule fois');
      }),
      jouer('casier', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="casier"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('casier'); await p.locator('.entree-choix.trois button').first().click(); await shot('casier'); await p.getByRole('button', { name: 'Refermer la grille' }).click({ timeout: 20000 });
        await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="casier"]').count() === 0, 'casier : la réponse est donnée une fois');
      }),
      ...['cap', 'film'].map((nom) => jouer(nom, async (p, { shot, large }) => {
        const pret = () => p.waitForSelector('.relief-balade .relief-plein.pret'), carte = (t) => p.locator('li', { hasText: t }).getByRole('button').first().click(), cx = W / 2; await p.waitForTimeout(1200);
        await p.locator('.v2-nav button, nav button').filter({ hasText: /^Club/ }).first().click(); await p.getByRole('radio', { name: 'Direction' }).click(); await p.getByRole('tab', { name: 'Comité' }).click(); await carte('Le cap à cinq ans'); await pret();
        if (nom === 'cap') {
          await p.waitForTimeout(700); for (const y of W > 900 ? [330, 300, 360, 270] : [420, 370, 320, 270]) if (!await p.getByRole('button', { name: 'Suivre ce panneau' }).count()) { await p.mouse.click(cx - 90, y); await p.waitForTimeout(300); }
          await large('cap'); await p.getByRole('button', { name: 'Suivre ce panneau' }).click(); await p.waitForTimeout(1500); await shot('cap'); await p.getByRole('button', { name: 'Se mettre en route' }).click();
          await carte('Les dix jetons'); await pret(); await p.waitForTimeout(700); for (const x of [-60, -60, 50]) { await p.mouse.click(cx + x, W > 900 ? 300 : 285); await p.waitForTimeout(250); } await large('budget'); check(/7 à placer/.test(await p.locator('.relief-balade').innerText()), 'budget : trois jetons tombent dans les bocaux');
          await p.getByRole('button', { name: 'Un jeton de moins pour les jeunes' }).or(p.locator('.bocaux-reglage button:not([disabled])').first()).first().click(); check(/8 à placer/.test(await p.locator('.relief-balade').innerText()), 'budget : un jeton se reprend');
          await p.getByRole('button', { name: 'Fermer les bocaux' }).click(); await shot('budget'); await p.getByRole('button', { name: 'Ranger les bocaux' }).click(); check(await p.locator('li', { hasText: 'Les dix jetons' }).getByRole('button', { name: 'Rouvrir' }).count() === 1, 'budget : gardé pour la saison');
        } else {
          check(await p.getByRole('button', { name: 'Changer de sentier' }).count() === 1, 'cap : le sentier choisi est gardé'); await p.getByRole('button', { name: 'Plus tard' }).click(); await carte('mur aux ficelles'); await pret(); await p.waitForTimeout(900); await p.mouse.click(cx - 60, W > 900 ? 330 : 300); await p.waitForTimeout(900); await large('ficelles'); await shot('ficelles');
          check(await p.getByRole('button', { name: 'Après' }).count() === 1, 'ficelles : une fiche se suit du doigt'); await p.getByRole('button', { name: 'Sortir' }).click(); await carte('Le film du club'); await pret(); await large('film'); await p.getByRole('button', { name: 'Lancer' }).click(); await p.waitForTimeout(3500); await shot('film'); check(await p.locator('.film-bande i.vu').count() >= 2, 'film : les images défilent'); await p.getByRole('button', { name: 'Rallumer' }).click();
        }
      })),
      jouer('orphelins', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="ferme"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); const b = p.locator('.entree-choix.trois button'); for (const i of [0, 2, 1]) await b.nth(i).click(); await large('club qui ferme'); check(await p.locator('.motif-choisi').count() === 2, 'club qui ferme : deux groupes au plus');
        await p.getByRole('button', { name: /Les emmener/ }).click(); await p.waitForTimeout(900); await shot('orphelins'); await p.getByRole('button', { name: 'Rentrer avec eux' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="ferme :"]').count() === 0, 'club qui ferme : on n’y va qu’une fois');
      }),
      jouer('sifflet', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="prendre le sifflet"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('sans arbitres');
        for (let i = 0; i < 3; i++) { await p.waitForTimeout(900); await p.getByRole('button', { name: 'Siffler', exact: true }).click(); if (!i) await shot('sifflet'); await p.getByRole('button', { name: i < 2 ? 'Action suivante' : 'Souffler un peu' }).click(); } await p.getByRole('button', { name: 'Rendre le sifflet' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="prendre le sifflet"]').count() === 0, 'sans arbitres : le sifflet est rendu');
      }),
      jouer('divisions', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="voir le tableau"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.getByRole('button', { name: 'Déplacer les aimants' }).click(); await p.waitForTimeout(2600); await large('divisions'); await shot('divisions'); check(/nouvelles têtes/.test(await p.locator('.relief-balade').innerText()), 'divisions : les aimants passent dans la nouvelle série');
        await p.getByRole('button', { name: 'Sortir' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="voir le tableau"]').count() === 0, 'divisions : tableau vu');
      }),
      jouer('voisin', async (p, { shot, large }) => {
        await p.locator('.relief-lieux button', { hasText: 'Région' }).click(); await p.waitForSelector('.relief-region'); await p.waitForTimeout(2500); const pins = p.locator('.relief-region .relief-pin'), aller = p.getByRole('button', { name: 'Aller voir leur stade' });
        for (let i = 0; i < await pins.count() && !(await aller.count()); i++) { await pins.nth(i).evaluate((e) => e.click()); await p.waitForTimeout(150); } await aller.click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('chez le voisin'); await shot('voisin'); await p.locator('.entree-choix button').first().click(); await p.waitForTimeout(700); await p.getByRole('button', { name: /Le nom du fournisseur/ }).click(); await p.getByRole('button', { name: 'Rentrer avec l’idée' }).click(); await p.waitForTimeout(400); check(await aller.count() === 0, 'chez le voisin : une visite par saison');
        await p.getByRole('tab', { name: 'Le village' }).or(p.getByRole('radio', { name: 'Le village' })).or(p.getByRole('button', { name: 'Le village' })).first().click(); await p.waitForTimeout(400); check(/comme à/.test(await p.locator('main').innerText()), 'chez le voisin : l’idée est notée au club');
      }),
      jouer('curieux', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="collectionne les stades"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('collectionneur'); await p.locator('.entree-choix button').first().click(); await p.waitForTimeout(2500); await shot('curieux'); await p.getByRole('button', { name: 'Lui souhaiter bonne route' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="collectionne les stades"]').count() === 0, 'collectionneur : il repart content');
      }),
      jouer('valise', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="valise est ouverte"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('valise'); const b = p.locator('.entree-choix.trois button'); await b.nth(0).click(); await b.nth(1).click(); check(await p.locator('.motif-choisi').count() === 1, 'valise : un seul objet'); await p.getByRole('button', { name: 'Fermer la valise' }).click(); await p.waitForTimeout(1500); await shot('valise'); await p.getByRole('button', { name: 'Bon voyage' }).click(); await p.waitForTimeout(500);
      }),
      jouer('trophee', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="meilleur joueur"]').evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); const b = p.locator('.entree-choix.trois button'); await b.nth(0).click(); await p.getByRole('button', { name: 'Glisser le bulletin' }).click(); check(/Pas pour les vôtres/.test(await p.locator('.relief-balade').innerText()), 'trophée : pas de vote pour soi'); await b.nth(1).click(); await large('trophée'); await p.getByRole('button', { name: 'Glisser le bulletin' }).click(); await p.waitForTimeout(4800); await large('trophée, le résultat'); await shot('trophee');
        const f = p.getByRole('button', { name: 'Finir le dessert' }); if (await f.count()) await f.click(); else { await p.getByRole('button', { name: /Il reste chez nous/ }).click(); await p.getByRole('button', { name: 'Rentrer se coucher' }).click(); } await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="soirée du meilleur joueur"]').count() === 0, 'trophée : la soirée est finie');
      }),
      ...['election', 'texte'].map((nom) => jouer(nom, async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator(`.relief-pin[aria-label*="${nom === 'texte' ? 'proposer un texte' : 'fédération vote'}"]`).evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); if (nom === 'texte') { await large('fédération, les textes'); await p.getByRole('button', { name: /La prime aux jeunes/ }).click(); await p.waitForTimeout(600); }
        await large(`fédération, ${nom}`); for (let i = 0; i < 4; i++) { const b = p.locator('.salle-voix button:not([disabled])').first(); if (!(await b.count())) break; await b.click(); await p.locator('.entree-choix.deux button').first().click(); } await shot(nom); await p.getByRole('button', { name: 'Passer au vote' }).click(); await p.waitForTimeout(3300); await shot(`${nom}-vote`); check(/voix/.test(await p.locator('.relief-balade h3').innerText()), `fédération, ${nom} : le compte tombe`);
        await p.getByRole('button', { name: 'Ranger les cartons' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="fédération vote"], .relief-pin[aria-label*="proposer un texte"]').count() === 0, `fédération, ${nom} : un vote par an`);
      })),
      jouer('releve', async (p, { shot, large }) => {
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Direction', { exact: true }).first().click(); await p.getByRole('button', { name: 'Y penser' }).click(); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.locator('.entree-choix button').nth(1).click(); await large('relève'); await p.getByRole('button', { name: 'Lui en parler' }).click(); await p.waitForTimeout(900);
        for (const i of [0, 1, 2, 3]) { await p.locator('.entree-choix button').nth(i).click(); await p.getByRole('button', { name: 'Donner la clé' }).click(); await p.waitForTimeout(200); } await p.waitForTimeout(900); await large('relève, les clés'); await shot('releve'); check(await p.locator('.entree-choix button[disabled]').count() === 4, 'relève : quatre clés, sans attendre l’une pour donner l’autre'); await p.getByRole('button', { name: 'Sortir' }).click();
      }),
      jouer('echarpe', async (p, { shot, large }) => {
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Club' }).first().click(); await p.getByText('Direction', { exact: true }).first().click(); await p.getByRole('button', { name: 'Les clés' }).click(); await p.getByRole('button', { name: 'Lui passer l’écharpe' }).click(); await p.waitForTimeout(700); await p.waitForSelector('.relief-balade .relief-plein.pret'); await large('écharpe'); await p.locator('.entree-choix.trois button').nth(1).click(); await p.getByRole('button', { name: 'Entrer sur le terrain' }).click(); await p.waitForTimeout(1200);
        const y = 330, x = W / 2 - 75; await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 14; i++) { await p.mouse.move(x + i * (W > 900 ? 26 : 17), y); await p.waitForTimeout(30); } await p.mouse.up(); await p.waitForTimeout(1200); await shot('echarpe'); await p.getByRole('button', { name: 'Au travail' }).click(); await p.waitForTimeout(400); await p.locator('.v2-nav button, nav button').filter({ hasText: 'Président' }).first().click(); await p.waitForTimeout(1500); await shot('bureau'); check(!/PRÉSIDENT TEST/i.test(await p.locator('main').innerText()), 'écharpe : quelqu’un d’autre préside');
      }),
      jouer('equipe', async (p, { shot, large }) => {
        await p.waitForTimeout(1200); await p.locator('.relief-pin[aria-label*="perdu son ami"]').evaluate((e) => e.click()); await p.getByRole('tab', { name: 'L’avenir' }).click(); await large('entretien'); await p.getByRole('button', { name: /Je vous vois ici/ }).click(); await p.waitForTimeout(1500); await shot('entretien');
        check(/Moral/.test(await p.locator('.convocation .zone-bilan').innerText()), 'entretien : le moral du joueur réagit'); await p.getByRole('button', { name: 'Le raccompagner' }).click(); await p.waitForTimeout(500); check(await p.locator('.relief-pin[aria-label*="perdu son ami"]').count() === 0, 'entretien : reçu une seule fois');
        await p.locator('.v2-nav button, nav button').filter({ hasText: 'Effectif' }).first().click(); await p.getByRole('button', { name: /Travail en plus/ }).click(); await p.locator('.exos button').nth(1).click(); await large('travail en plus'); await p.getByRole('button', { name: 'Le garder après chaque séance' }).click();
        await p.waitForTimeout(600); await shot('travail'); await p.getByRole('button', { name: 'Fermer' }).click(); check(/1 sur/.test(await p.getByRole('button', { name: /Travail en plus/ }).innerText()), 'travail en plus : un joueur gardé');
        await p.getByRole('tab', { name: 'Vestiaire' }).or(p.locator('button', { hasText: /^Vestiaire$/ })).first().click(); await p.getByRole('button', { name: 'Qui s’entend ?' }).click(); await large('vestiaire'); await shot('liens');
      }),
      jouer('village', async (p, x) => {
        await accueil(p, x); await arbitre(p, x); await entree(p, x); await president(p, x); await p.locator('.v2-go').click(); await p.getByRole('radio', { name: '×4' }).click();
        await p.getByRole('button', { name: 'Reprendre le match' }).waitFor({ timeout: 120000 }); await x.shot('pause'); await bar(p, x); check(await p.locator('.bar-fait').count() === 1, 'village : le bilan du bar reste affiché'); await milieu(p, x);
        await p.getByRole('button', { name: 'Reprendre le match' }).click(); await p.getByRole('button', { name: 'Aller au résultat' }).click(); await p.getByRole('button', { name: 'Voir la feuille de match' }).click(); check(/Mi-temps : \d+ commande/.test(await p.locator('body').innerText()), 'village : les ventes du bar sont annoncées');
        await p.getByRole('button', { name: 'Voir qui est au bar' }).click(); await p.getByRole('button', { name: /^Payer une tournée/ }).click(); await p.waitForTimeout(3500); await x.large('équipe adverse au bar'); await x.shot('visiteurs'); await p.getByRole('button', { name: 'Fermer le bar' }).click();
        await p.waitForTimeout(600); check(await p.locator('.relief-pin', { hasText: 'Au bar' }).count() === 0, 'équipe adverse : reçue une seule fois');
      }),
      jouer('total', async (p, x) => {
        await p.locator('.v2-go').click(); const q = p.getByRole('button', { name: 'Jouer quand même' }); await p.waitForTimeout(800); if (await q.count()) await q.click();
        await p.getByRole('button', { name: /^Rien/ }).click(); await p.getByRole('button', { name: 'Aller à la mi-temps' }).click(); await p.waitForTimeout(800); await x.shot('vestiaire'); await bar(p, x);
        await p.locator('.v2-mitemps .v2-choice button').first().click(); await p.getByRole('button', { name: 'Aller au résultat' }).click(); check(await p.getByRole('button', { name: 'Voir la feuille de match' }).waitFor().then(() => true, () => false), 'total : le match va au bout');
      }),
    ];
    await Promise.all(parcours);
    await jouer('coupe', async (p, x) => {
      await p.locator('.v2-go').click(); await p.getByRole('button', { name: /^Rien/ }).click({ timeout: 4000 }).catch(() => {}); await p.getByRole('button', { name: 'Aller au résultat' }).click(); await p.getByRole('button', { name: 'Place aux tirs au but' }).click();
      await p.locator('.tab-rang li.oui, .tab-rang li.non').first().waitFor({ timeout: 60000 }); await x.large('tirs au but'); await x.shot('tirs'); await p.getByRole('button', { name: 'Passer' }).click(); await p.getByRole('button', { name: 'Voir la feuille de match' }).click();
      check(/aux tirs au but/.test(await p.locator('.v2-feuille').innerText()), 'coupe : la feuille donne le score des tirs au but');
    });
    await jouer('feuille', async (p, x) => {
      await x.pin(/L’arbitre|Les feuilles/); if (await p.getByRole('button', { name: 'Une poignée de main' }).count()) { await p.getByRole('button', { name: 'Une poignée de main' }).click(); await p.getByRole('button', { name: 'Contrôler les feuilles' }).click(); }
      await p.locator('.feuille-papier button').nth(2).click(); check(await p.locator('.licence').count() === 1, 'feuille : la licence s’ouvre à côté de la ligne'); await x.large('feuille'); await x.shot('feuille'); await p.locator('.feuille-papier button').nth(2).click();
      await p.getByRole('button', { name: /signer/ }).click(); await p.getByRole('button', { name: 'Rendre les feuilles' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin', { hasText: 'Les feuilles' }).count() === 0, 'feuille : signée une seule fois');
    });
    await jouer('horaire', async (p, x) => {
      await p.getByRole('button', { name: 'Changer l’heure du match' }).click(); await p.getByRole('radio', { name: /Samedi/ }).click(); await p.waitForTimeout(1500); await x.large('horaire'); await x.shot('horaire');
      const appel = p.getByRole('button', { name: /^Appeler/ }); if (!(await appel.count())) await p.getByRole('radio', { name: /Dimanche/ }).click(); await appel.click(); await p.getByRole('button', { name: 'Raccrocher' }).click(); check(await p.getByRole('button', { name: 'Changer l’heure du match' }).count() === 0, 'horaire : une seule demande par match');
    });
    const partir = async (p) => { await p.locator('.v2-go').click(); await p.waitForTimeout(900); for (const n of ['Jouer quand même', /^Rien/]) { const b = p.getByRole('button', { name: n }); if (await b.count()) { await b.first().click(); await p.waitForTimeout(500); } } };
    await jouer('panne', async (p, x) => {
      await partir(p); await p.getByRole('button', { name: 'Aller au résultat' }).click(); await p.getByRole('button', { name: /Aller au tableau/ }).click(); await p.waitForTimeout(1500);
      await p.getByRole('button', { name: 'Relever le disjoncteur général' }).click(); await p.getByRole('button', { name: 'Changer le fusible' }).click(); await x.large('panne'); await x.shot('tableau');
      await p.getByRole('switch', { name: /Eau chaude/ }).click(); await p.getByRole('switch', { name: /Percolateurs/ }).click(); await p.getByRole('button', { name: 'Relever le disjoncteur général' }).click();
      await p.getByRole('button', { name: 'Reprendre le match' }).click(); await p.getByRole('button', { name: 'Aller au résultat' }).click(); check(await p.getByRole('button', { name: 'Voir la feuille de match' }).waitFor().then(() => true), 'panne : les mâts rallumés, le match va au bout');
    });
    await jouer('panne', async (p, x) => {
      await partir(p); await p.getByRole('button', { name: 'Aller au résultat' }).click(); await p.getByRole('button', { name: /Remettre le match/ }).click(); await p.getByRole('button', { name: 'Rentrer au club' }).click(); await p.waitForTimeout(1500);
      check(await p.getByText(/se rejouera en entier/).count() > 0 && await p.locator('.v2-feuille').count() === 0, 'panne : le match remis n’a pas de résultat'); await x.shot('remis');
    });
    await jouer('radio', async (p, x) => {
      await x.pin('La webradio'); await p.locator('.radio-voix button').nth(1).click(); await p.waitForTimeout(800); await x.large('webradio'); await x.shot('antenne'); await p.getByRole('button', { name: /prend le micro/ }).click();
      await p.getByRole('button', { name: 'Retour au club' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin', { hasText: 'La webradio' }).count() === 0, 'webradio : lancée une seule fois');
    });
    await jouer('huis', async (p, x) => {
      await x.pin('Huis clos'); await p.getByRole('button', { name: /On assume/ }).click(); await x.large('huis clos'); await x.shot('huisclos'); await p.getByRole('button', { name: 'Fermer le dossier' }).click(); await p.waitForTimeout(600);
      check(await p.locator('.relief-pin', { hasText: 'Huis clos' }).count() === 0, 'huis clos : tranché une seule fois');
    });
    await jouer('huisjour', async (p, x) => { await partir(p); check(await p.getByRole('button', { name: 'Buvette' }).count() === 0, 'huis clos : pas de buvette pendant le match'); await x.shot('vide'); });
    await jouer('derniere', async (p, x) => {
      await partir(p); await p.locator('.ailleurs > button').click(); check(await p.locator('.ailleurs li').count() > 9, 'dernière journée : le classement en direct'); await x.large('dernière journée'); await x.shot('direct');
      await p.getByRole('button', { name: 'Aller au résultat' }).click(); check(await p.getByRole('button', { name: 'Voir la feuille de match' }).waitFor().then(() => true), 'dernière journée : jouée');
    });
    await Promise.all([jouer('fanzone', async (p, x) => {
      await x.pin('Fan-zone'); const stand = (t) => p.locator('.zone-stands button', { hasText: t }).click(); await stand('Notre bar'); await stand('fanfare'); await stand('frites');
      check(await p.locator('.relief-balade .relief-pin b').count() === 2, 'fan-zone : trois emplacements pris, deux libres'); await x.large('fan-zone'); await x.shot('fanzone');
      await p.getByRole('button', { name: /Réserver la place|Ouvrir la place/ }).click(); await p.waitForTimeout(6000); await x.shot('place'); await p.getByRole('button', { name: 'Passer' }).click(); await p.getByRole('button', { name: 'Retour au club' }).click(); await p.waitForTimeout(600);
      check(await p.locator('.relief-pin', { hasText: 'Fan-zone' }).count() === 0, 'fan-zone : préparée une seule fois');
    }), jouer('gobelets', async (p, x) => {
      await x.pin('Les gobelets'); await p.getByRole('button', { name: 'Voir les gobelets' }).click(); await p.getByRole('tab', { name: 'Caution' }).click(); await p.getByRole('radio', { name: /2 €/ }).click(); await x.large('gobelets'); await x.shot('gobelets');
      await p.getByRole('button', { name: /Commander pour/ }).click(); await p.getByRole('button', { name: 'Retour au club' }).click(); await p.waitForTimeout(600); check(await p.locator('.relief-pin', { hasText: 'Les gobelets' }).count() === 0, 'gobelets : choisis une seule fois');
    }), jouer('grandecoupe', async (p, x) => {
      await x.pin('Grand match'); await p.locator('.feuille-cotes button').nth(1).click(); await p.waitForTimeout(2500); await x.large('stade à louer'); await x.shot('stade'); await p.getByRole('button', { name: /Louer pour/ }).click(); await p.getByRole('button', { name: 'Retour au club' }).click(); await p.waitForTimeout(600);
      check(await p.locator('.relief-pin', { hasText: 'Grand match' }).count() === 0, 'grande coupe : stade choisi une seule fois');
    })]);
    await Promise.all([jouer('devant', async (p, x) => {
      const pin = p.locator('.relief-pin[aria-label*="devant les marches"]'); await pin.evaluate((e) => e.click()); await p.waitForSelector('.relief-balade .relief-plein.pret'); await x.large('accès'); await x.shot('acces');
      await p.getByRole('button', { name: /aide publique/ }).click(); await p.getByText('Aide publique :').waitFor(); await p.getByRole('tab', { name: 'Venir' }).click(); await p.getByRole('radio', { name: /Chaque match/ }).click(); await p.getByRole('button', { name: 'Lancer la navette' }).click();
      await p.getByRole('tab', { name: 'Familles' }).click(); await p.getByRole('radio', { name: /Un coin/ }).click(); await p.getByRole('button', { name: 'Ouvrir la tribune des familles' }).click(); check(await p.getByRole('button', { name: 'Ouvrir la tribune des familles' }).count() === 0, 'devant : tribune des familles ouverte'); await x.large('familles'); await x.shot('familles');
      await p.getByRole('button', { name: 'Fermer', exact: true }).click(); await p.waitForTimeout(600); check(await pin.count() === 0, 'devant : proposé une seule fois');
    }), jouer('retour', async (p, x) => {
      const pin = p.locator('.relief-pin[aria-label*="revient au stade"]'); await pin.evaluate((e) => e.click()); await p.getByRole('button', { name: 'Passer' }).click(); await x.shot('retour'); await p.getByRole('button', { name: 'Lui serrer la main' }).click(); await p.getByRole('button', { name: 'Retour au club' }).click(); await p.waitForTimeout(600); check(await pin.count() === 0, 'devant : le vieux fidèle est salué une seule fois');
    }), jouer('video', async (p, x) => {
      await p.locator('.v2-go').click(); await p.waitForTimeout(900); for (const n of ['Jouer quand même', /^Rien/]) { const l = p.getByRole('button', { name: n }); if (await l.count()) { await l.first().click(); await p.waitForTimeout(400); } }
      await p.waitForSelector('.ralenti', { timeout: 90000 }); await p.waitForSelector('.relief-balade .relief-plein.pret'); await p.locator('.ralenti-barre input').fill('500'); await x.large('vidéo'); await x.shot('video'); await p.locator('.ralenti .entree-choix button').first().click();
      check(/vu juste|parié/.test(await p.locator('.ralenti').innerText()), 'vidéo : la décision répond à l’avis'); await p.getByRole('button', { name: 'Reprendre le match' }).click(); await p.waitForTimeout(1500); check(await p.locator('.ralenti').count() === 0 && await p.locator('.v2-live').count() === 1, 'vidéo : le match reprend');
    })]);
    await jouer('pro', async (p, x) => { await accueil(p, x); await entree(p, x); await president(p, x); await p.locator('.v2-go').click(); await p.getByRole('button', { name: 'Aller au résultat' }).click(); check(await p.getByRole('button', { name: /Aider à la buvette/ }).count() === 0, 'pro : le traiteur tient le bar'); });
  } finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
  console.log(failed ? `${failed} échec(s)` : 'OK'); process.exit(failed ? 1 : 0);
})();
