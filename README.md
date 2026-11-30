# Président FC

Jeu mobile de gestion d'un club de football, du point de vue du **président** :
vous recrutez et dirigez le staff, fixez les budgets et validez les grandes
décisions. Vous ne jouez jamais les matchs : ils sont simulés automatiquement.

Les vrais clubs belges de la saison 2026-27 : Jupiler Pro League (18 clubs),
Challenger Pro League (15 dont 4 équipes U23), barrages de montée, Coupe de
Belgique. Stades, capacités, force des équipes et palmarès viennent de sources
publiques datées ; les joueurs sont générés. L'économie de 25 clubs part de leurs
derniers comptes annuels déposés à la Banque nationale (bilan, chiffre d'affaires,
salaires, frais, dettes), et les valeurs des joueurs suivent l'échelle Transfermarkt.

Vous pouvez aussi présider un club dans l'un des six autres vrais championnats, un par
confédération : Ligue 1 (France), Liga Profesional (Argentine), Liga MX (Mexique),
Botola Pro (Maroc), J1 League (Japon) et Northern League (Nouvelle-Zélande). Le jeu
couvre aussi les 211 associations de la FIFA et leurs devises. Par défaut, vous êtes
propriétaire du club, avec un patrimoine personnel séparé des comptes du club.

## Jouer sur votre téléphone Android

1. Ouvrez **https://nortiersimons-bot.github.io/president-fc/** dans Chrome.
2. Menu ⋮ puis **Ajouter à l'écran d'accueil** (ou **Installer l'application**).
3. Lancez le jeu depuis l'icône, comme une application.

Les parties sont enregistrées sur le téléphone, avec 5 points de restauration.
Effacer les données de Chrome efface aussi les parties : exportez-les de temps
en temps (menu ☰, « Exporter » ou « Envoyer… »).

## Vérifier le jeu (développeurs)

- `npm test` : tests du moteur, dont la recette V1 (`packages/engine/test/acceptance.test.ts`).
- `npm run build && npm run e2e -w @president-fc/web` : recette dans Chromium à 360 et 412 px
  (reprise après fermeture, restauration, export/import, sauvegarde endommagée, hors ligne).
- `node --experimental-strip-types packages/engine/scripts/equilibrage.ts 3 10` : mesures d'équilibrage.
- `node --experimental-strip-types packages/engine/scripts/comptes-reels.ts 4` : première saison simulée
  comparée, club par club, aux comptes publiés.
- `node --experimental-strip-types packages/engine/scripts/niveaux-resultats.ts 8` : niveau de chaque club
  (note « Skill » seule, niveau retenu, simulation) comparé aux classements réels.

## État d'avancement

| Jalon | Contenu | État |
| --- | --- | --- |
| J0 | Fondations : projet, tests, hasard reproductible, publication | Terminé |
| J1 | Monde et moteur de match, calibré sur la D1 belge | Terminé |
| J2 | Saison jouable : choix du club, calendrier, coupe nationale, bilan, saison suivante, sauvegarde sur l’appareil | Terminé |
| J3 | Staff et délégation : 5 responsables, mandats et seuils, dossiers à valider, licenciements, marché, historique | Terminé |
| J4 | Finances et transferts, vrais clubs belges 2026-27 (joueurs générés), barrages de montée | Terminé |
| J5 | Interface mobile et sauvegarde : plusieurs parties, points de restauration, export compressé, installation Android | Terminé |
| J6 | Recette de la V1 : 14 critères vérifiés (tests moteur + recette navigateur), mesures d’équilibrage, scénarios réels | Terminé |
| V1.1 | Économie réelle : 25 clubs calés sur leurs comptes publiés (BNB), valeurs Transfermarkt, écran « Comptes publiés » | Terminé |
| V1.2 | Niveau des clubs corrigé par leurs résultats réels : 3 saisons complètes (RSSSF) et la saison en cours | Terminé |
| V1.3 | Actionnaires réels (BNB, presse) qui fixent l’objectif, décident des apports et peuvent démettre le président ; licence belge (dettes, fonds propres, stade, sanctions, recours) ; liste des transferts | Terminé |
| V1.4 | Mêmes règles pour les actionnaires des clubs de l’ordinateur : enveloppe d’apports limitée, ventes forcées si la trésorerie ne tient pas jusqu’au 30 juin, licence refusée sinon (environ un club par saison) | Terminé |
| V1.5 | Implication réglable : Au quotidien, Avec seuils, Stratège (le staff tranche selon sa recommandation), puis réglage fin mandat par mandat | Terminé |
| V1.6 | Coupes d’Europe 2026-27 réelles : parcours réels des clubs belges (Brugge, Union, Anderlecht, Saint-Trond, Gent), plateau et coefficients UEFA, notes footballtransfers, phase de ligue, phase finale, primes de la circulaire UEFA 48/2026 ; places européennes des saisons suivantes ; moteur de match recalé (2,67 buts, 29 % de nuls) | Terminé |
| V1.7 | Partenariats réels : sponsor maillot, équipementier et nom du stade 2026-27 relevés et sourcés (montants publiés quand ils existent, sinon estimés et signalés), clauses de descente et primes, directeur commercial (6e fonction) qui apporte les offres et signe dans son mandat, nom du stade réservé au président, fin légale des sponsors de paris au 01/01/2028 | Terminé |
| V1.8 | Stade réel : propriétaire, mode d’occupation, pelouse et projets publiés de chaque club de D1 (sources datées) ; chantier réel du Club Brugge simulé (40 116 places, 200 M€, ouverture 2029-30) ; projets du président (tribune ou nouveau stade) avec coûts par place de chantiers belges réels, permis, recours, travaux, emprunt, participation de la commune, amortissement sur 30 ans | Terminé |
| V1.9 | Image du club : trois jauges (public, sponsors, médias) et humeur des ultras, des clubs de supporters et des abonnés, point de départ neutre faute d’indicateur publié ; effets sur l’affluence et les offres des sponsors ; réactions à la vente du nom du stade, aux sponsors sensibles, aux résultats, aux prix et aux trophées | Terminé |
| V1.10 | Refonte « tableau de bord » : icônes dessinées, pastilles aux couleurs des clubs, en-tête avec trésorerie, fil d’actualités, bureau du jour (tuiles, courbe de trésorerie, forme, prochain match, agenda, mini-classement), classement avec forme, effectif avec notes sur 100 ; carte de remplissage du stade | Terminé |
| V1.11 | Finances en graphiques, calendrier en grille du mois, fiche joueur avec radar du staff, bouton ⓘ méthode et sources, paysage avec onglets en rail | Terminé |
| V1.12 | Actionnariat : valeur du club par trois transactions belges réelles (comptes BNB), offres d’investisseurs anonymes (minoritaires ou rachat), avis du président, nouveau propriétaire qui juge le bilan, AG annuelle (comptes et décharge) | Terminé |
| V1.13 | Affluences réelles : public de chaque club de D1 réglé sur les moyennes 2026-27 publiées (moyenne simulée 9 974, réelle 9 970), liste d’attente d’abonnés, classement des affluences avec repère réel | Terminé |
| V1.14 | Formation : qualité réelle du centre (classement des licences jeunes de la Pro League), budget voté par le président, approches de grands clubs étrangers et indemnités de formation FIFA (circulaire 1936) | Terminé |
| V1.15 | Presse et relations : revue de presse tirée des faits de la partie (médias génériques, rumeurs issues des vraies offres), interviews imposées (présentation, crise, veille de derby, fin de saison) et libres, relations avec les autres présidents (anonymes, derbies réels) qui pèsent sur les transferts | Terminé |
| V1.16 | Agenda du président : créneaux libres par semaine selon l’implication (10, 6 ou 3), rendez-vous à effets (entraînement, vestiaire, supporters, partenaires, formation, staff), déjeuners et interviews comptés, rapport hebdomadaire du DG le lundi | Terminé |
| V1.17 | Tribune présidentielle : match du club suivi en direct par texte (rapide par défaut, normal, lent ou résultat direct, vitesse retenue), réactions de la loge, puis rapport complet | Terminé |
| V1.18 | Personnel du club : effectif réel du bilan social (BNB, 24 clubs), cinq services à renforcer ou réduire, coût moyen tiré des comptes, préavis du statut unique (18 semaines), effets sur l’image et la formation | Terminé |
| V1.19 | Panneaux solaires : installations réelles (Antwerp, OHL, Lierse, Genk, Union), accord avec une coopérative d’énergie sur le modèle belge réel (parts des supporters dès 250 €), production calée sur Ostende, prix professionnel CWaPE | Terminé |
| V1.20 | Vrais effectifs : import d’un fichier CSV privé (club, nom, poste, naissance, note, potentiel) qui remplace les joueurs inventés en gardant contrats et salaires ; le fichier reste sur le téléphone | Terminé |
| V1.21 | Équilibrage de la trésorerie : le DS refait le point toutes les deux semaines pendant le mercato, vise plus haut quand la masse salariale est sous-utilisée, privilégie les dossiers qui peuvent aboutir, et la moitié de chaque vente revient au budget transferts (Standard simulé sur 4 saisons : 24 M€ de trésorerie au lieu de 56 M€) | Terminé |
| V1.22 | Bureau du président : l’accueil s’ouvre sur les décisions du jour ; dilemmes de la semaine tirés de la partie (gros match et prime, joueur au moral en berne, ultras, tribunes vides, belle série, lourde défaite, jeune qui veut jouer, trésorerie dans le rouge, blessure longue), 3, 2 ou 1 par semaine selon l’implication, effet immédiat puis rappel « votre décision du … » ; méthodes et sources repliées derrière ⓘ | Terminé |
| V1.23 | Bilan animé de fin de mois (résultats, classement, trésorerie, jauges, décisions marquantes) ; les données réelles calibrent le jeu mais ne s’affichent plus (sources, propriétaires, colonnes « réel », méthodes) | Terminé |
| V1.24 | Agenda refait : chaque semaine, des demandes de rendez-vous arrivent d’elles-mêmes (sponsor, supporters, ultras, bourgmestre, agent, joueur, entraîneur, presse, actionnaire, présidents), plus nombreuses que les créneaux ; refuser ou ignorer a un prix ; initiatives refaites à moitié d’effet ; un dilemme lié à un match arrête l’avance rapide avant le coup d’envoi | Terminé |
| V1.25 | Imprévus à trancher sur le moment : appel d’un agent, fuite dans la presse, jeune supporter malade, sponsor inquiet, pelouse abîmée, stewards manquants ; la partie s’arrête et une fenêtre s’ouvre (environ un tous les 7, 10 ou 20 jours selon l’implication) | Terminé |
| V1.26 | Négociation de transfert à deux tables : le club (indemnité, bonus, pourcentage à la revente) puis l’agent (salaire, prime à la signature, commission, durée), 3 tours chacune, humeur visible, contre-propositions et rupture possible ; pourcentage à la revente versé lors d’une vente future | Terminé |
| V1.27 | Prolongations négociées avec l’agent (salaire, prime de prolongation, commission, durée) ; offres de partenariat négociables (montant demandé, 3 tours, humeur de l’entreprise, retrait possible) | Terminé |
| V1.28 | Plan du stade dessiné vu du dessus : tribunes colorées selon le remplissage, loges, panneaux solaires, travaux en cours | Terminé |
| V1.29 | Graphiques : courbe du parcours au classement journée après journée, produits et charges de la saison en barres ; l’accueil n’affiche plus le nom réel de l’actionnaire | Terminé |
| V1.30 | Tribune : terrain dessiné avec le ballon, occasions tirées des statistiques du match, « BUT ! » animé ; réaction du président après le match (féliciter, soutenir, recadrer, se taire, critiquer l’arbitrage avec amende du Comité disciplinaire deux semaines plus tard, plus lourde en récidive) | Terminé |
| V1.31 | Audit : la confiance de l’actionnaire dépend d’abord des résultats et des finances (gestes de bureau plafonnés à ±2 par mois et sans effet au-delà de 70), « se maintenir » = hors des places de relégation, finir relégable coûte 10 points ; ventes : avis argumenté du DS et du coach, effectif minimum de 18 joueurs, vendre un titulaire touche le vestiaire et relance le recrutement ; l’actionnaire n’est plus affiché sous son nom réel ; recette à 320, 390, 430 px, tablette et paysage | Terminé |
| V1.32 | Jauges d’image et moral avec rendement décroissant (fin des jauges bloquées à 95-100), moral qui revient vers la normale après chaque match ; sauvegarde témoin 0.31 testée à chaque version ; agenda compact (une demande détaillée, les autres sur une ligne) ; titres de dilemmes lisibles ; animations du terrain coupées si le téléphone demande moins de mouvement | Terminé |
| V1.33 | Recommandations argumentées du staff : liste du directeur sportif avec premier choix ★, risque et certitude du scouting ; avis du directeur financier (prudent, équilibré, ambitieux) en tête du budget. |
| V1.34 | Territoire : sept acteurs locaux (commune, riverains, commerçants, police, club amateur, écoles, média local) avec relation, attentes et mémoire ; nouvelles demandes dans l’agenda ; six projets communs (mobilité, écoles, terrain synthétique subsidié, espace supporters, inclusion, commerçants) avec coût partagé, délai, conditions, risque de retard et effets livrés (affluence, buvettes, formation, image). Un acteur fâché se manifeste chaque mois. |
| V1.35 | Registre des engagements : « viser haut » en conférence de presse, renforts promis, réaction promise au sponsor et remplacement d’un joueur vendu contre l’avis du coach sont vérifiés à l’échéance ; tenu = petit bonus, rompu = sanction plus forte ; carte « Vos engagements » dans Image et presse. |
| V1.36 | Phase 2, fiabilité et briefing : briefing du lundi classé par urgence (sport, finances, dossiers, gouvernance, territoire, vestiaire, échéances) avec accès direct à l’écran concerné, à la place du rapport du DG ; alerte « aucun profil abordable » une seule fois par poste et par fenêtre ; correction : recharger une partie recrutait un directeur commercial dans les clubs où le poste était vacant ; correction : un sponsor lâche toujours au moins 2 % et les petites offres s’arrondissent à 1 000 € ; sauvegarde témoin 0.35 et contrôle de cohérence des feuilles de match dans les tests. |
| V1.37 | Staff différencié : le directeur sportif recrute selon son profil (prudent, parieur, formateur, pragmatique, tiré de sa personnalité) ; ce profil change réellement son tri du marché et il explique pourquoi il écarte un joueur mieux noté ; journal « Ce que le staff a fait sous mandat » (action, auteur, mandat utilisé et plafonds). |
| V1.38 | Territoire vivant : interlocuteurs nommés (fictifs) avec un tempérament qui change la portée de chaque geste, intérêts contradictoires dès le lancement d’un projet, un seul dossier à la fois par acteur, effets des jours de match sur riverains et commerçants, entretien annuel des projets avec état et érosion si on le suspend, renouvellement des interlocuteurs et élections communales de 2030, schéma du réseau local. |
| V1.39 | Bilan de présidence en fin de saison : six volets notés selon le contexte (sport par rapport à l’objectif et au niveau de l’effectif, finances, actionnaire, formation, territoire, image et promesses), verdict pondéré et faits marquants. Livre du club dans Historique : bilans saison par saison, records (classement, victoire, affluence, vente, achat) et moments (montées, coupes, Europe). |
| V1.40 | Mode propriétaire (par défaut) : fortune personnelle séparée du club (actifs plus ou moins liquides, crédits, fiscalité belge), opérations explicites avec le club (capital, prêt d’actionnaire, garantie, dividende, rachat d’actions), offres d’investisseurs, détresse personnelle ; écrans Mon patrimoine et Propriété ; ADR 0001-0007 ; sauvegarde témoin 0.39. |
| V1.41 | Socle mondial : répertoire des 6 confédérations et des 211 associations de la FIFA avec leur devise ; montants multi-devises en unités mineures (décimales ISO, conversions datées, refus des devises mélangées) ; taux de change réels de départ, puis variation mensuelle selon la volatilité de chaque devise ; patrimoine du propriétaire consolidé dans sa devise ; carte des devises dans Mon patrimoine ; migration des sauvegardes (schéma 5, tout l’existant écrit en EUR). |
| V1.42 | Six vrais championnats hors Belgique, un par confédération : Ligue 1, Liga Profesional argentine, Liga MX, Botola Pro, J1 League et Northern League néo-zélandaise. Vrais clubs, stades et rang réel ; noms de joueurs du pays ; échelle économique de chaque ligue ; calendrier réel (saisons sur l’année civile affichées à leurs vraies dates) ; nouvelle partie en trois temps (confédération, pays, club) ; modules propres à la Belgique masqués ailleurs (ADR 0008). |
| V1.43 | Refonte graphique et ergonomique (phase 4) : thème sombre et clair, onglet Club en 4 familles puis sous-onglets, fil d’actualités fixe, accueil ordonné (décisions, temps, alertes, match, indicateurs), rail de navigation sur tablette et ordinateur, nouvelle partie en 4 étapes, effectif filtrable et triable, finances en 4 vues, messages par catégorie, légendes du calendrier et des classements, cibles tactiles de 44 px. |
| V1.44 | Agenda du président refondu : une vraie semaine de 7 jours (matin, après-midi, soirée) où le match bloque ses moments, des demandes qui naissent des événements de la partie avec un moment proposé et une date limite, la possibilité de confier un rendez-vous au staff, des initiatives posées sur un moment libre ; bandeau de la semaine sur l’accueil, agenda complet dans le Calendrier. |
| V1.45 | Fin de la phase 4 : fiche joueur réorganisée (statut, quatre chiffres clés, rapport du staff, contrat, avenir au club), en-têtes de tri de l’effectif sur toute la cellule, nœuds du territoire plus faciles à toucher, dernières petites cibles corrigées (stade, classements, lien « Tout »). |

## Pour les développeurs

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm test          # tests du moteur
npm run typecheck # vérification des types
npm run dev       # application en local
npm run build     # version de production (apps/web/dist)
```

Organisation :

- `packages/engine` : moteur de jeu en TypeScript pur, sans dépendance au navigateur.
- `apps/web` : application React + Vite, installable (PWA).
