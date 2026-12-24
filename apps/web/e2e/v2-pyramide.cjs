/**
 * Refonte pyramide (nouvelle interface) : création au choix du niveau, vrai club de P4, bouton Continuer,
 * feuille de match, cinq menus, reprise après rechargement, aucun débordement horizontal.
 * Usage : npm run build -w @president-fc/web && W=390 node apps/web/e2e/v2-pyramide.cjs
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 4323;
const BASE = `http://localhost:${PORT}/president-fc/`;
const OUT = process.env.OUT || path.join(__dirname, 'captures-v2');
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
let failed = 0, n = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: process.env.DARK ? 'dark' : 'light' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000); // les machines de GitHub calculent la 3D sans carte graphique
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    const shot = (name, full = false) => p.screenshot({ path: path.join(OUT, `v2-${W}-${String(++n).padStart(2, '0')}-${name}.png`), fullPage: full });
    // Les moments forts s'affichent en plein écran dès qu'ils se produisent : on les note et on les referme.
    const moments = [];
    const passerMoment = async () => {
      // Par evaluate : une action sur un « locator » relancerait ce même passage.
      const sur = await p.evaluate(() => document.querySelector('.relief-moment small')?.textContent ?? '');
      if (!sur) return;
      if (!moments.includes(sur)) { await p.waitForTimeout(1500); await shot(`moment-${sur.toLowerCase().replace(/ /g, '-')}`); }
      moments.push(sur);
      await p.evaluate(() => document.querySelector('.relief-moment .v2-primary')?.click());
    };
    await p.addLocatorHandler(p.getByRole('dialog', { name: 'Moment fort' }), passerMoment);
    // Sous une pièce en relief, les réglages détaillés sont repliés.
    const ouvrirPlis = () => p.evaluate(() => { for (const d of document.querySelectorAll('.v2-main details.v2-pli')) d.open = true; });
    const relief = () => p.locator('.relief-salle.pret').waitFor({ timeout: 8000 }).then(() => true, () => false);
    let directs = 0;
    const passerDirect = async () => {
      if (!(await p.getByRole('dialog', { name: 'Match en direct' }).count())) return;
      directs++;
      if (directs === 1) {
        check(await p.locator('.v2-main > *').count() === 0 && await p.locator('.v2-nav').count() === 0, 'rien n’est affiché derrière le direct (pas de score dévoilé)');
        await p.waitForTimeout(2500); await shot('direct');
        await p.getByRole('radio', { name: /À la barrière|Dans la tribune debout|Avec nos supporters/ }).click();
        check(await p.locator('.live-propos').waitFor({ timeout: 25000 }).then(() => true, () => false), 'match vu de sa place : le voisin parle');
        check(await noOverflow(), 'direct sans défilement horizontal'); await p.waitForTimeout(1500); await shot('direct-place');
      }
      if (await p.getByRole('button', { name: 'Aller à la mi-temps' }).count()) {
        if (mitemps === 0) {
          await p.getByRole('button', { name: 'Banc', exact: true }).click();
          const banc = p.getByRole('group', { name: 'Banc' });
          await banc.getByRole('button', { name: /Presser haut/ }).click();
          await banc.getByLabel('Sort').selectOption({ index: 5 });
          await banc.getByLabel('Entre').selectOption({ index: 1 });
          // Un blessé a pu sortir avant : on compte à partir de ce qui reste.
          const reste = Number((await banc.innerText()).match(/(\d) restant/i)?.[1]) - 1;
          await banc.getByRole('button', { name: 'Faire le changement' }).click();
          check(await banc.getByText(new RegExp(`${reste} restant`)).waitFor({ timeout: 15000 }).then(() => true, () => false), 'remplacement et consigne donnés en direct');
          check(await noOverflow(), 'banc sans défilement horizontal');
          await shot('banc');
          await banc.getByRole('button', { name: 'Reprendre le match' }).click();
        }
        await p.getByRole('button', { name: 'Aller à la mi-temps' }).click();
        if (mitemps === 0) await shot('mi-temps');
        await p.getByRole('group', { name: 'Mi-temps' }).getByRole('button').last().click();
        mitemps++;
      }
      await p.getByRole('button', { name: 'Aller au résultat' }).click();
      // Un joueur sonné, un cri dans la tribune ou des objets sur la pelouse peuvent arrêter le match en route.
      if (await p.locator('.v2-live .relief-balade, .v2-live-wrap .relief-balade').count()) {
        const c = (t) => p.getByRole('button', { name: t }).first().click();
        if (await p.getByRole('button', { name: 'Et le score ?' }).count()) { await c('Et le score ?'); await c(/^Il sort/); } else if (await p.getByRole('button', { name: /^Laisser jouer/ }).count()) await c(/^Laisser jouer/); else { await c(/^On arrête là/); await c('Rentrer au club'); return; }
        await c('Reprendre le match'); await c('Aller au résultat');
      }
      // Un match de coupe peut finir aux tirs au but.
      const tirs = p.getByRole('button', { name: 'Place aux tirs au but' });
      if (await tirs.count()) { await tirs.click(); await p.getByRole('button', { name: 'Passer' }).click(); }
      await p.getByRole('button', { name: 'Voir la feuille de match' }).click();
    };
    let mitemps = 0;
    const noOverflow = async () => {
      const r = await p.evaluate(() => {
        if (document.documentElement.scrollWidth <= window.innerWidth + 1) return null;
        const big = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(-3);
        return big.map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`).join(' | ');
      });
      if (r) console.log('  débordement :', r);
      return !r;
    };

    for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
    await p.goto(BASE);
    await p.getByRole('button', { name: 'Nouvelle partie' }).click();
    await p.fill('.v2-field input', 'Test');
    await p.getByRole('button', { name: 'Choisir le niveau' }).click();
    check(await p.locator('.v2-level').count() === 9, 'neuf niveaux proposés, de la P4 à la Pro League');
    // La carte des dix provinces : on touche, on cherche, et tout s'efface.
    await p.waitForSelector('.depart-carte svg');
    check(await p.locator('.v2-group').count() === 8, 'carte de départ : huit provinces ont une P4');
    { const b = await p.locator('.depart-carte > svg').boundingBox(); await p.locator('.depart-carte > svg').click({ position: { x: b.width * 0.82, y: b.height * 0.8 } }); }
    check(await p.locator('.depart-titre strong').innerText() === 'Luxembourg', 'carte de départ : la province touchée s’agrandit');
    { const b = await p.locator('.depart-carte > svg').boundingBox(); await p.locator('.depart-carte > svg').click({ position: { x: b.width * 0.5, y: b.height * 0.5 } }); }
    check(await p.locator('.depart-club').count() === 1, 'carte de départ : un club se touche');
    await shot('carte-depart');
    await p.getByLabel('Chercher un club ou un village').fill('Lissewege');
    check(await p.locator('.depart-carte .enfance li').count() === 1, 'carte de départ : on trouve un club par son nom');
    await p.getByRole('button', { name: 'Effacer' }).click();
    check(await p.locator('.depart-carte .enfance li').count() === 0, 'carte de départ : la croix efface la recherche');
    await p.getByRole('button', { name: 'Toute la Belgique' }).click();
    // De l'autre côté de la frontière : les mêmes gestes, avec les mots du football français.
    await p.getByRole('radio', { name: 'France' }).click(); await p.getByRole('button', { name: /^1\s*Ligue 1/ }).waitFor();
    check(!/Pro League|Provinciale/.test(await p.locator('.v2-levels').innerText()), 'France : les divisions portent leur nom français');
    { const b = await p.locator('.depart-carte > svg').boundingBox(); await p.locator('.depart-carte > svg').click({ position: { x: b.width * 0.53, y: b.height * 0.13 } }); }
    check(await p.locator('.depart-titre strong').innerText() === 'Hauts-de-France', 'France : la ligue touchée s’agrandit');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'France : sans défilement horizontal'); await shot('carte-france');
    await p.getByLabel('Chercher un club ou un village').fill('Ploufragan');
    check(await p.locator('.depart-carte .enfance li').count() === 1, 'France : un club de Régional breton se trouve par son nom');
    await p.getByRole('button', { name: 'Effacer' }).click();
    await p.getByRole('radio', { name: 'Belgique' }).click(); await p.getByRole('button', { name: /Provinciale 4/ }).waitFor();
    await p.locator('.v2-level').first().click();
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'carte de départ sans défilement horizontal');
    await p.locator('.v2-chips button', { hasText: 'Hainaut A' }).first().click();
    await shot('niveau');
    await p.getByRole('button', { name: 'Choisir le club' }).click();
    const clubs = await p.locator('.v2-clubs button').count();
    check(clubs >= 5, `vrais clubs de la série proposés (${clubs})`);
    check(await p.locator('.v2-clubs button', { hasText: / B$/ }).count() === 0, 'aucune équipe B à reprendre');
    await shot('club');
    const bers = p.locator('.v2-clubs button', { hasText: 'Bersillies' });
    await ((await bers.count()) ? bers.first() : p.locator('.v2-clubs button').first()).click();
    await p.locator('.v2-toggle', { hasText: 'bac à sable' }).click();
    check(await noOverflow(), 'réglages sans défilement horizontal');
    await shot('reglages', true);
    await p.getByRole('button', { name: 'Reprendre le club' }).click();
    await p.waitForSelector('.v2-top');
    check(await p.getByRole('region', { name: 'Premiers pas' }).count() === 1, 'guide des premières semaines sur l’accueil');
    check(await p.getByRole('region', { name: 'À décider maintenant' }).count() === 1, 'accueil : zone « À décider maintenant »');
    await shot('accueil-depart');
    let sheets = 0;
    for (let i = 0; i < 14; i++) {
      await p.locator('.v2-go').click();
      await p.waitForFunction(() => !!document.querySelector('.v2-live-wrap') || !document.querySelector('.v2-go')?.hasAttribute('disabled'));
      await passerDirect();
      if (await p.locator('.v2-sheet').count()) {
        sheets++;
        if (sheets === 2) await shot('feuille');
        await p.getByRole('button', { name: 'Fermer', exact: true }).click();
      }
    }
    check(sheets >= 3, `matchs joués avec feuille de match (${sheets})`);
    check(directs >= 3, `matchs suivis en direct (${directs})`);
    check(await noOverflow(), 'accueil sans défilement horizontal');
    check(await p.locator('.v2-gazette').count() <= 1, 'gazette du lundi (au plus une)');
    check(await p.locator('.v2-semaine li').count() >= 1, 'accueil : les rendez-vous de la semaine');
    await shot('accueil');
    const deplier = async () => { const b = p.locator('.v2-voir-suite'); if (await b.count() && await b.isVisible()) await b.click(); };
    // Vestiaire : une situation à trancher a pu apparaître ; sinon on avance jusqu'à la suivante.
    for (let k = 0; k < 8 && !(await p.locator('.v2-situation[aria-label="À trancher"]').count()); k++) {
      await p.locator('.v2-go').click();
      await p.waitForFunction(() => !!document.querySelector('.v2-live-wrap') || !document.querySelector('.v2-go')?.hasAttribute('disabled'));
      await passerDirect();
      if (await p.locator('.v2-sheet').count()) await p.getByRole('button', { name: 'Fermer', exact: true }).click();
    }
    if (await p.locator('.v2-situation[aria-label="À trancher"]').count()) {
      await deplier();
      await shot('situation', true);
      check(await p.locator('.v2-situation[aria-label="À trancher"] .v2-signe').count() >= 2, 'vestiaire : chaque choix annonce son enjeu');
      await p.locator('.v2-situation[aria-label="À trancher"] button').first().click();
      check(await p.locator('.v2-resultat').count() === 1, 'situation du vestiaire tranchée : résultat affiché');
      await shot('resultat', true);
      await p.getByRole('button', { name: 'Compris' }).click();
    } else check(true, 'pas de situation du vestiaire sur cette période');
    for (const m of ['Effectif', 'Compétition', 'Club', 'Président']) {
      await p.locator('.v2-nav button', { hasText: m }).click();
      check(await noOverflow(), `${m} sans défilement horizontal`);
      await shot(m.toLowerCase(), true);
    }
    // Vie du club : onglets, un réglage, une démarche.
    await p.locator('.v2-nav button', { hasText: 'Club' }).click();
    check(await p.locator('.v2-caisse').count() === 1, 'caisse du club affichée');
    check((await p.locator('.v2-caisse strong').innerText()) === 'Illimitée', 'bac à sable : caisse illimitée');
    check(await p.locator('.v2-bilan li').count() >= 4, 'bilan de la saison par catégorie');
    await p.getByRole('radio', { name: 'Finances' }).click(); await p.getByRole('tab', { name: 'Buvette' }).click();
    if (await relief()) {
      await p.locator('button.relief-pin').first().click();
      check(await p.locator('.relief-panneau').getByRole('button', { name: /^Livrer/ }).count() === 1, 'buvette en relief : un produit ouvre ses commandes');
      await p.waitForTimeout(1300); await shot('buvette-relief');
      await p.locator('.relief-panneau .x').click();
    } else console.log('  (pas de relief sur cet appareil)');
    await ouvrirPlis();
    const prix = await p.locator('.v2-stepper output').first().innerText();
    await p.getByRole('button', { name: 'Augmenter Prix', exact: true }).first().click();
    check((await p.locator('.v2-stepper output').first().innerText()) !== prix, 'prix de la bière réglable');
    check(await p.locator('.v2-carte li').count() >= 4, 'carte de la buvette');
    await p.locator('.v2-carte .v2-ghost').first().click();
    check(await p.getByText(/commandés pour/).count() >= 1, 'commande au brasseur');
    check(await noOverflow(), 'Club › Buvette sans défilement horizontal');
    await p.getByRole('radio', { name: 'Public' }).click();
    await relief(); await shot('boutique-relief'); await ouvrirPlis();
    check(await p.getByText(/^Cartes de saison ·/).count() === 1, 'supporters : cartes de saison');
    await p.getByRole('button', { name: /^Commander/ }).first().click();
    check(await p.getByText(/aux couleurs du club pour/).count() >= 1, 'boutique : commande');
    check(await noOverflow(), 'Club › Supporters sans défilement horizontal');
    await shot('club-supporters', true);
    await shot('club-buvette', true);
    // Stade illustré : installations, devis, dossier de travaux.
    await p.getByRole('radio', { name: 'Stade' }).click(); await p.getByRole('tab', { name: 'Installations' }).click(); await ouvrirPlis();
    // Le stade est en relief ; le dessin prend sa place sur un appareil sans 3D.
    check(await p.locator('.relief-cadre, svg.v2-stade').count() === 1, 'stade affiché');
    check(await p.locator('.v2-devis').count() >= 3, 'devis des installations');
    await p.getByRole('button', { name: 'Monter le dossier' }).first().click();
    check(await p.locator('.v2-toast').count() === 1, 'dossier de travaux : réponse affichée');
    await p.getByRole('button', { name: 'Installer' }).first().click();
    check(await p.getByText(/installé \(/).count() >= 1, 'équipement du stade installé');
    check(await noOverflow(), 'Club › Stade sans défilement horizontal');
    await p.locator('.v2-agrandir summary').click();
    check(await noOverflow(), 'agrandissement déplié sans défilement horizontal');
    await p.locator('.v2-agrandir button').first().click();
    check(await p.getByText(/^(Dossier déposé|Chantier) :/).count() >= 1, 'agrandissement : dossier ou chantier affiché');
    await p.locator('.v2-agrandir').scrollIntoViewIfNeeded(); await shot('agrandir');
    await shot('club-stade', true);
    await p.getByRole('radio', { name: 'Personnel' }).click(); await p.getByRole('tab', { name: 'Entraîneurs' }).click();
    check(await p.getByText('Entraîneur principal').count() >= 1, 'staff affiché');
    await p.getByRole('button', { name: /Chercher/ }).nth(1).click();
    check(await p.getByRole('button', { name: 'Engager' }).count() === 3, 'trois candidats pour le staff');
    check(await noOverflow(), 'Club › Staff sans défilement horizontal');
    await shot('club-staff', true);
    const croix = await p.locator('.v2-ecarter').first().boundingBox();
    check(!!croix && croix.width >= 44 && croix.height >= 44, 'croix assez grande pour le doigt');
    await p.getByRole('button', { name: /^Écarter / }).first().click();
    check(await p.getByRole('button', { name: 'Engager' }).count() === 2, 'staff : un candidat écarté par la croix');
    await p.getByRole('radio', { name: 'Personnel' }).click(); await p.getByRole('tab', { name: 'Bénévoles' }).click();
    check(await p.locator('.v2-benom').count() >= 5, 'liste des bénévoles');
    check(await p.getByText(/^Délégué du club :/).count() === 1, 'postes du jour de match');
    await p.locator('.v2-benom').first().click();
    await p.getByRole('button', { name: /^Former/ }).click();
    check(await p.getByText(/suit une formation/).count() >= 1, 'bénévole formé');
    check(await noOverflow(), 'Club › Bénévoles sans défilement horizontal');
    await shot('club-benevoles', true);
    await p.getByRole('radio', { name: 'Direction' }).click(); await p.getByRole('tab', { name: 'Responsables' }).click();
    check(await p.locator('.v2-deleg').count() === 5, 'responsables : cinq pôles en P4');
    check(await p.locator('.v2-situation-pole').count() === 5, 'responsables : chaque pôle dit où il en est');
    if (await p.getByRole('button', { name: 'Chercher un responsable' }).count()) {
      await p.getByRole('button', { name: 'Chercher un responsable' }).first().click(); // un poste vacant est déjà déplié
      await p.getByRole('button', { name: 'Nommer' }).first().click();
      check(await p.getByText(/devient /).count() >= 1, 'responsable nommé');
    } else console.log('  (les cinq pôles ont déjà un responsable)');
    // Chercher quelqu'un d'autre, puis vider la liste avec les croix.
    await ouvrirPlis();
    await p.getByRole('button', { name: 'Chercher quelqu’un d’autre' }).first().click();
    await ouvrirPlis();
    check(await p.getByRole('button', { name: /^Écarter / }).count() === 3, 'responsables : trois candidats avec une croix');
    await shot('responsables-candidats', true);
    for (let i = 0; i < 3; i++) await p.getByRole('button', { name: /^Écarter / }).first().click();
    check(await p.getByRole('button', { name: /^Écarter / }).count() === 0, 'responsables : liste vidée par les croix');
    const pole = p.locator('.v2-pli').first();
    if (!(await pole.evaluate((e) => e.open))) await pole.locator('summary').first().click();
    await p.locator('.v2-deleg').first().getByRole('radio', { name: 'Il gère seul' }).click();
    check(await p.locator('.v2-deleg').first().locator('[aria-checked="true"]').innerText() === 'Il gère seul', 'délégation réglée');
    check(await noOverflow(), 'Club › Responsables sans défilement horizontal');
    await shot('club-responsables', true);
    await p.getByRole('radio', { name: 'Stade' }).click(); await p.getByRole('tab', { name: 'Matériel' }).click();
    check(await p.locator('.v2-materiel li').count() === 7, 'sept objets de matériel');
    await p.getByRole('button', { name: /^Acheter 10 ballons/ }).click();
    check(await p.getByText(/Acheter 10 ballons : 280/).count() >= 1, 'ballons achetés');
    check(await noOverflow(), 'Club › Matériel sans défilement horizontal');
    await shot('club-materiel', true);
    await p.getByRole('radio', { name: 'Finances' }).click(); await p.getByRole('tab', { name: 'Sponsors' }).click(); await relief(); await shot('partenaires-relief');
    await p.getByRole('button', { name: 'Faire le tour des commerçants' }).click();
    check(await p.locator('.v2-toast').count() === 1, 'démarche des sponsors : réponse affichée');
    check(await noOverflow(), 'Club › Partenaires sans défilement horizontal');
    await shot('club-partenaires', true);
    // Comité : objectif de la saison, conseil d'administration.
    await p.getByRole('radio', { name: 'Direction' }).click(); await p.getByRole('tab', { name: 'Comité' }).click(); await relief(); await shot('comite-relief'); await ouvrirPlis();
    check(await p.getByText('Conseil d’administration', { exact: false }).count() >= 1, 'conseil d’administration affiché');
    const choix = p.locator('.v2-choix button');
    if (await choix.count()) {
      await choix.last().click();
      check(await p.getByText(/^Objectif :/).count() >= 1, 'objectif de la saison fixé');
    }
    check(await noOverflow(), 'Club › Comité sans défilement horizontal');
    await shot('club-comite', true);
    // Réserve : onglet de la compétition.
    await p.locator('.v2-nav button', { hasText: 'Compétition' }).click();
    await p.getByRole('tab', { name: 'Réserve' }).click();
    check(await p.getByText('Équipe réserve').count() >= 1, 'onglet réserve affiché');
    check(await noOverflow(), 'Compétition › Réserve sans défilement horizontal');
    // Coupes et amicaux.
    await p.getByRole('tab', { name: 'Coupes' }).click();
    check(await p.getByText('Matchs amicaux').count() >= 1, 'onglet coupes affiché');
    const amical = p.getByRole('button', { name: 'Programmer l’amical' });
    if (await amical.count()) {
      await amical.click();
      check(await p.getByText(/Amical prévu le samedi/).count() >= 1, 'amical programmé');
    }
    check(await noOverflow(), 'Compétition › Coupes sans défilement horizontal');
    await shot('competition-coupes', true);
    // Fiche joueur.
    await p.locator('.v2-nav button', { hasText: 'Effectif' }).click();
    if (await p.getByRole('tab', { name: 'Joueurs' }).count()) await p.getByRole('tab', { name: 'Joueurs' }).click();
    await p.locator('.v2-squad li.clic').first().click();
    check(await p.locator('.v2-carac > div').count() >= 5, 'fiche joueur : caractéristiques');
    await shot('fiche-joueur');
    await p.getByRole('button', { name: 'Fermer', exact: true }).click();
    // Progression du club.
    await p.locator('.v2-nav button', { hasText: 'Club' }).click();
    await p.getByRole('radio', { name: 'Direction' }).click(); await p.getByRole('tab', { name: 'Progression' }).click();
    check(await p.locator('.v2-paliers > li').count() === 9, 'progression : neuf paliers');
    await shot('club-progression', true);
    // Recrutement : prospection, essai, proposition.
    await p.locator('.v2-nav button', { hasText: 'Effectif' }).click();
    await p.getByRole('tab', { name: 'Recrutement' }).click();
    await p.getByRole('button', { name: 'Faire le tour des terrains' }).click();
    check(await p.locator('.v2-cands li').count() >= 3, 'joueurs repérés');
    const essai = p.getByRole('button', { name: 'Inviter à l’essai' }).first();
    if (await essai.count()) await essai.click();
    await p.getByRole('button', { name: /^Proposer/ }).first().click();
    check(await p.locator('.v2-toast').count() === 1, 'proposition : réponse du joueur');
    check(await noOverflow(), 'Effectif › Recrutement sans défilement horizontal');
    await shot('recrutement', true);
    const reperes = await p.getByRole('button', { name: /^Écarter / }).count();
    await p.getByRole('button', { name: /^Écarter / }).last().click();
    check(await p.getByRole('button', { name: /^Écarter / }).count() === reperes - 1, 'joueur repéré écarté par la croix');
    await p.getByRole('tab', { name: 'Jeunes' }).click();
    check(await p.getByText(/École des jeunes · \d+ enfants/).count() === 1, 'école des jeunes affichée');
    await p.getByRole('button', { name: 'Journée portes ouvertes' }).click();
    check(await p.locator('.v2-toast').count() === 1, 'journée portes ouvertes : réponse');
    check(await noOverflow(), 'Effectif › Jeunes sans défilement horizontal');
    await shot('jeunes', true);
    // Gestion totale : composition, entraînement, causeries.
    // La loupe : un mot, une touche, et on y est.
    await p.getByRole('button', { name: 'Chercher un nom ou un mot' }).click();
    await p.locator('.loupe input').fill('capitaine');
    await p.keyboard.press('Enter');
    check(await p.locator('.v2-trouve').waitFor({ timeout: 8000 }).then(() => true, () => false), 'loupe : la cible s’éclaire');
    await p.getByRole('button', { name: 'Chercher un nom ou un mot' }).click();
    await p.locator('.loupe input').fill('chez moi');
    check(await p.locator('.loupe li').count() >= 1, 'loupe : « chez moi » trouve la maison');
    await shot('loupe');
    await p.keyboard.press('Escape');
    check(await p.locator('.loupe').count() === 0, 'loupe refermée');
    await p.locator('.v2-nav button', { hasText: 'Président' }).click();
    await relief(); check(await p.locator('.relief-pin', { hasText: 'Photos' }).count() === 1, 'bureau du président en relief');
    check(await p.getByText(/^Compétences ·/).count() === 1, 'carrière : compétences affichées');
    await p.getByRole('button', { name: 'Améliorer' }).first().click();
    check(await p.getByText(/passe au niveau 1/).count() >= 1, 'compétence améliorée');
    await p.getByRole('tab', { name: 'Défis' }).click();
    check(await p.getByText(/^Défis · \d+ sur/).count() === 1, 'défis de carrière affichés');
    await p.getByRole('tab', { name: 'Communication' }).click();
    await p.getByRole('button', { name: /Le résultat du week-end/ }).click();
    check(await p.getByText(/abonnés\)/).count() >= 1, 'réseaux : publication');
    check(await noOverflow(), 'Président › Carrière sans défilement horizontal');
    await shot('carriere', true);
    await p.getByRole('tab', { name: 'Réglages' }).click();
    await p.getByRole('button', { name: /Gestion totale/ }).click();
    await p.locator('.v2-nav button', { hasText: 'Effectif' }).click();
    check(await p.locator('.v2-pitch:not(.tireurs) .v2-slot-j').count() === 11, 'composition : onze postes sur le terrain');
    check(await p.locator('.tireurs .v2-slot-j').count() === 3, 'composition : les trois tireurs à choisir');
    await p.locator('.v2-slot-j').nth(10).click();
    await p.locator('.v2-pick button:not([disabled])').nth(1).click();
    check(await noOverflow(), 'composition sans défilement horizontal');
    await shot('composition', true);
    await p.getByRole('tab', { name: 'Entraînement' }).click();
    await p.locator('.v2-soir').first().getByRole('button', { name: 'Repos' }).click();
    check((await p.locator('.v2-soir').first().locator('button.on').innerText()) === 'Repos', 'séance d’entraînement choisie');
    let vestiaire = false, apres = false, compoVerif = false;
    for (let i = 0; i < 10 && !apres; i++) {
      await p.locator('.v2-go').click();
      if (await p.getByRole('dialog', { name: 'Composition à vérifier' }).count()) {
        compoVerif = true;
        await shot('compo-a-verifier');
        await p.getByRole('button', { name: 'Jouer quand même' }).click();
      }
      if (await p.getByRole('dialog', { name: 'Causerie d’avant-match' }).count()) {
        vestiaire = true;
        if (await p.locator('.mots .relief-plein.pret').waitFor({ timeout: 8000 }).then(() => true, () => false)) {
          await p.locator('.mots .relief-pin').nth(1).evaluate((e) => e.click());
          const ton = p.getByRole('button', { name: 'Compter sur lui' });
          if (await ton.count()) { await ton.click(); check(await p.locator('.mots .dit b').count() === 1, 'un mot avant le match : le joueur réagit'); await p.locator('.mots .go').click(); }
        }
        await shot('vestiaire');
        await p.getByRole('button', { name: /Motiver/ }).click();
      }
      await p.waitForFunction(() => !!document.querySelector('.v2-live-wrap') || !document.querySelector('.v2-go')?.hasAttribute('disabled'));
      await passerDirect();
      if (await p.locator('.v2-sheet').count()) {
        if (await p.locator('.v2-apres').count()) { apres = true; await p.getByRole('button', { name: 'Féliciter' }).click(); }
        else await p.getByRole('button', { name: 'Fermer', exact: true }).click();
      }
    }
    check(vestiaire, 'causerie d’avant-match proposée le jour du match');
    console.log(`  (composition à vérifier affichée : ${compoVerif})`);
    check(apres, 'causerie d’après-match proposée sur la feuille');
    check(mitemps >= 1, `consigne de mi-temps donnée en direct (${mitemps})`);
    const avant = await p.locator('.v2-top-id small').innerText();
    await p.reload();
    await p.waitForSelector('.v2-top');
    check((await p.locator('.v2-top-id small').innerText()) === avant, 'reprise de la partie après rechargement');
    // Football professionnel : nouvelle partie en Pro League.
    await p.locator('.v2-nav button', { hasText: 'Président' }).click();
    await p.getByRole('tab', { name: 'Réglages' }).click();
    await p.getByRole('button', { name: 'Changer de partie' }).click();
    await p.getByRole('button', { name: 'Nouvelle partie' }).click();
    await p.fill('.v2-field input', 'Test pro');
    await p.getByRole('button', { name: 'Choisir le niveau' }).click();
    await p.locator('.v2-level').nth(8).click();
    await p.locator('.v2-chips button').first().click();
    await p.getByRole('button', { name: 'Choisir le club' }).click();
    await p.locator('.v2-clubs button').first().click();
    await p.getByRole('button', { name: 'Reprendre le club' }).click();
    await p.waitForSelector('.v2-top');
    await p.locator('.v2-nav button', { hasText: 'Club' }).click();
    await p.getByRole('radio', { name: 'Finances' }).click(); await p.getByRole('tab', { name: 'Pro' }).click();
    check(await p.getByText(/Salaires des joueurs :/).count() === 1, 'pro : masse salariale affichée');
    check(await p.locator('.v2-contrats li, .v2-contrats-longs li').count() >= 16, 'pro : contrats des joueurs');
    check(await noOverflow(), 'Club › Pro sans défilement horizontal');
    await shot('club-pro', true);
    await p.locator('.v2-nav button', { hasText: 'Accueil' }).click();
    // La presse ne réclame le président que lorsque le match fait du bruit : il faut parfois en jouer plusieurs.
    let presse = false;
    for (let i = 0; i < 40 && !presse; i++) {
      await p.locator('.v2-go').click();
      await p.waitForFunction(() => !!document.querySelector('.v2-live-wrap') || !document.querySelector('.v2-go')?.hasAttribute('disabled'));
      await passerDirect();
      if (await p.locator('.v2-sheet').count()) await p.getByRole('button', { name: 'Fermer', exact: true }).click();
      presse = (await p.locator('.v2-situation[aria-label="Conférence de presse"]').count()) > 0;
    }
    check(presse, 'pro : conférence de presse après le match');
    if (presse) {
      await shot('presse', true);
      await p.getByRole('button', { name: 'Défendre le groupe' }).click();
      check(await p.locator('.v2-situation[aria-label="Conférence de presse"]').count() === 0, 'pro : réponse à la presse');
    }
    // Saison complète en P4 (résultat direct, bac à sable) jusqu'au bilan de fin de saison.
    await p.locator('.v2-nav button', { hasText: 'Président' }).click();
    await p.getByRole('tab', { name: 'Réglages' }).click();
    await p.getByRole('button', { name: 'Changer de partie' }).click();
    await p.getByRole('button', { name: 'Nouvelle partie' }).click();
    await p.fill('.v2-field input', 'Test saison');
    await p.getByRole('button', { name: 'Choisir le niveau' }).click();
    await p.locator('.v2-chips button', { hasText: 'Hainaut A' }).first().click();
    await p.getByRole('button', { name: 'Choisir le club' }).click();
    await p.locator('.v2-clubs button').nth(1).click();
    await p.getByRole('button', { name: /Résultat direct/ }).click();
    await p.locator('.v2-toggle', { hasText: 'bac à sable' }).click();
    await p.getByRole('button', { name: 'Reprendre le club' }).click();
    await p.waitForSelector('.v2-top');
    check(await p.getByText(/^Préparer la saison/).count() === 1, 'intersaison : liste de préparation de la saison');
    await shot('preparation-saison', true);
    let bilan = false;
    for (let i = 0; i < 260 && !bilan; i++) {
      // Refermer un moment fort peut devancer la fin de la sauvegarde : le bouton revient ensuite. Sinon, le mandat est fini.
      const pret = await p.waitForFunction(() => document.querySelector('.v2-go') && !document.querySelector('.v2-go').hasAttribute('disabled'), null, { timeout: 10000 }).then(() => true, () => false);
      if (!pret) { console.log(`  arrêt après ${i} avances : ${(await p.locator('.v2-main').innerText()).slice(0, 200).replace(/\n/g, ' | ')}`); break; }
      // Un moment fort refermé pendant le clic laisse place à la soirée ou au bilan : on les traite plus bas.
      await p.locator('.v2-go').click({ timeout: 5000 }).catch(async (e) => {
        if (!await p.locator('[aria-label="Soirée de fin de saison"], [aria-label="Bilan de la saison"]').count()) throw e;
      });
      await p.waitForFunction(() => !document.querySelector('.v2-go')?.hasAttribute('disabled') || !!document.querySelector('.relief-moment') || !!document.querySelector('[aria-label="Bilan de la saison"]') || !!document.querySelector('[aria-label="Soirée de fin de saison"]'));
      await passerMoment(); // le titre ou la montée passe avant la soirée
      if (await p.getByRole('dialog', { name: 'Soirée de fin de saison' }).count()) {
        check(await p.getByText(/% des voix/).count() >= 1, 'soirée : joueur de l’année');
        await shot('soiree-saison', true);
        await p.getByRole('button', { name: 'Monter sur l’estrade' }).click();
        await p.getByRole('button', { name: 'Voir le bilan de la saison' }).click();
      }
      if (await p.getByRole('dialog', { name: 'Composition à vérifier' }).count()) await p.getByRole('button', { name: 'Jouer quand même' }).click();
      bilan = (await p.getByRole('dialog', { name: 'Bilan de la saison' }).count()) > 0;
      if (!bilan && await p.getByRole('button', { name: 'Fermer', exact: true }).count()) await p.getByRole('button', { name: 'Fermer', exact: true }).click();
    }
    check(bilan, 'bilan de fin de saison affiché');
    if (bilan) {
      check(await p.getByText(/sur \d+ en /).count() >= 1, 'bilan : classement final');
      check(await p.getByText(/Résultat de la saison/).count() === 1, 'bilan : résultat financier');
      check(await noOverflow(), 'bilan sans défilement horizontal');
      await shot('bilan-saison', true);
      await p.getByRole('button', { name: /^Préparer la saison/ }).click();
      check(await p.getByRole('dialog', { name: 'Bilan de la saison' }).count() === 0, 'bilan refermé');
      await p.locator('.v2-nav button', { hasText: 'Président' }).click();
      await p.getByRole('tab', { name: 'Défis' }).click();
      check(await p.getByText('Saisons passées').count() === 1, 'saisons passées dans Président');
    }
    console.log(`  (moments forts vus : ${moments.join(', ') || 'aucun'})`);
    check(errors.length === 0, `aucune erreur de page ${errors.join(' | ')}`);
  } catch (e) {
    console.error(e);
    failed++;
  } finally {
    await browser.close();
    try { process.kill(-server.pid); } catch {}
  }
  console.log(failed ? `${failed} échec(s)` : 'OK');
  process.exit(failed ? 1 : 0);
})();
