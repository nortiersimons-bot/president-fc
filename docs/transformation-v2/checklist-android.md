# Checklist Android, à faire sur un vrai téléphone

**Statut : non exécutée.** Aucun test n'a été fait sur un vrai téléphone pendant la transformation. Tout ce qui est
vérifié l'a été dans Chromium (Playwright), en simulant des largeurs de téléphone et le toucher. Ça ne remplace pas
un vrai appareil : vrai processeur, vraie mémoire, clavier virtuel, gestes système, installation de la PWA, mise en
veille.

Notez pour chaque ligne : ✓, ✗ (avec une capture si possible) ou « pas vu ».

## 0. Avant de commencer

- Modèle du téléphone, version d'Android, navigateur (Chrome) et sa version.
- Adresse : `https://nortiersimons-bot.github.io/president-fc/`
- Version affichée dans le menu (☰) : doit être **0.84.0**.

## 1. Installation et reprise (PWA)

| # | Geste | Attendu |
| --- | --- | --- |
| 1.1 | Ouvrir l'adresse dans Chrome, menu ⋮ › « Ajouter à l'écran d'accueil » / « Installer l'application » | Une icône Président FC apparaît |
| 1.2 | Lancer depuis l'icône | Plein écran, sans barre d'adresse ; écran de nouvelle partie |
| 1.3 | Créer une partie (Belgique, un club au choix), jouer un moment | La carte « Premiers pas » est sur le bureau, 1/5 après le moment |
| 1.4 | Fermer l'application depuis les apps récentes, puis relancer | Même club, même date, même moment de la journée |
| 1.5 | Mode avion, relancer | Le jeu s'ouvre et se joue hors ligne |
| 1.6 | Laisser le téléphone en veille 10 minutes, rallumer | Le jeu reprend sans écran blanc ni perte |

## 2. Lecture et toucher

| # | Geste | Attendu |
| --- | --- | --- |
| 2.1 | Parcourir les 7 lieux (barre du bas, puis « Club » pour Finances, Stade, Propriété) | Aucun défilement horizontal ; rien de coupé à droite |
| 2.2 | Toucher les fanions (Monde › Rivaux), les personnes du bureau, les bâtiments du campus | Chaque cible se touche du premier coup, sans toucher la voisine |
| 2.3 | Cases à cocher et curseurs (Mandats, Stade, Propriété) | Faciles à toucher avec le pouce |
| 2.4 | Ouvrir une fiche (dossier, rival), la fermer par ✕ puis par le geste retour d'Android | ✕ ferme. Noter ce que fait le geste retour : fermer la fiche, ou quitter l'appli ? |
| 2.5 | Lire en plein soleil ou luminosité au minimum | Les petits textes gris restent lisibles |
| 2.6 | Paramètres Android › Taille de police au maximum | Rien ne se chevauche ; les boutons restent utilisables |
| 2.7 | Thème sombre du téléphone | Le jeu passe en sombre ; textes lisibles |

## 3. Orientation

| # | Geste | Attendu |
| --- | --- | --- |
| 3.1 | Tourner en paysage sur le bureau, le stade, le Monde | Mise en page sur deux colonnes, rien de coupé |
| 3.2 | Revenir en portrait au milieu d'une fiche ouverte | La fiche reste ouverte et lisible |

## 4. Clavier virtuel

| # | Geste | Attendu |
| --- | --- | --- |
| 4.1 | Plan de licence : modifier un montant | Le clavier numérique s'ouvre ; le champ reste visible au-dessus |
| 4.2 | « Choisir une date… » | Le sélecteur de date d'Android s'ouvre |

## 5. Performance ressentie

| # | Geste | Attendu |
| --- | --- | --- |
| 5.1 | Chronométrer le premier lancement (après installation) | Noter les secondes jusqu'au bureau |
| 5.2 | « Moment suivant » dix fois de suite | Chaque passage paraît immédiat (moins d'une seconde) |
| 5.3 | « Semaine », puis « Jusqu'au match » | Noter la durée ; l'écran ne doit pas se figer sans indication |
| 5.4 | Une saison entière jouée en avançant par semaine | Noter si le téléphone chauffe ou si le jeu ralentit en fin de saison |

## 6. Sauvegardes

| # | Geste | Attendu |
| --- | --- | --- |
| 6.1 | Menu › Exporter (fichier) | Un fichier `.json.gz` arrive dans Téléchargements |
| 6.2 | Menu › Importer › choisir ce fichier | La partie revient à l'identique |
| 6.3 | Si vous aviez une partie d'avant (0.7x ou 0.8x) : l'ouvrir | Elle s'ouvre, sans « Premiers pas », et se joue |

## 7. Accessibilité (si possible)

| # | Geste | Attendu |
| --- | --- | --- |
| 7.1 | Activer TalkBack, parcourir le bureau | Chaque bouton a un nom compréhensible ; les signaux disent « bon », « à surveiller » ou « alerte » |
| 7.2 | Paramètres › Accessibilité › Supprimer les animations | Plus d'animation du campus ni des fanions |

## À renvoyer

La liste des ✗ avec, pour chacun, le lieu et une capture. C'est l'entrée du prochain lot de corrections.
