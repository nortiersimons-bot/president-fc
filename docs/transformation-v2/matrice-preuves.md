# Matrice des preuves

Chaque critère d'acceptation du cahier (§ 15), avec ce qui le prouve aujourd'hui et ce qui le prouvera.
« Aujourd'hui » = HEAD f5fd10e. Mise à jour à la fin de chaque lot.

| Critère | Preuve aujourd'hui | Statut | Preuve attendue |
| --- | --- | --- | --- |
| Campus mobile entier à 320-430 px | Captures : campus tronqué | échec | e2e qui mesure que les 6 bâtiments et toutes les personnes sont dans le cadre visible, sans défilement horizontal, aux 4 largeurs |
| Qualité visuelle | Planches 1-3 | insuffisant | Planches avant/après, bibliothèque de pièces, captures de chaque lieu |
| Conversations | `scene.test.ts` (lien vers dossier) | insuffisant | Tests : chaque réponse change un état moteur différent ; promesse vérifiée à échéance ; refus mémorisé |
| Présence | Postes fixes | absent | Test : sur 14 jours, les présences suivent l'agenda, les matchs et les absences |
| Boucle quotidienne | Agenda hebdomadaire | partiel | Banc de 90 jours : occasions par semaine, jours calmes, aucune semaine vide en période active |
| Bureau / conseil / stade | Écrans de gestion | absent | e2e par lieu, décision prise dans le lieu, effet moteur vérifié |
| Jour de match | `Matchday.tsx` sur événements réels | partiel | e2e : chaque événement montré existe dans `MatchEvent[]` ; intervention du président enregistrée |
| Systèmes accessibles | Navigation par lieux | partiel | Carte de navigation ; e2e par système |
| Causalité | Journal relié à 97-99 % des faits du club (banc 5 saisons) | opérationnel | Conserver, mesurer à chaque lot |
| Économie | Banc 20 × 5 : licence perdue malgré la fortune (Lommel) | échec | Tests : trésorerie positive mais fonds propres insuffisants, trésorerie négative, dette échue, fonds propres négatifs |
| Monde | Banc 20 × 5 | partiel | Rapport d'anomalies par cause sur 20 graines |
| Robustesse | `saveCodec.test.ts`, tests de sauvegarde du lot 6 | partiel | Ancienne sauvegarde (0.74) chargée dans le navigateur ; export/import ; reprise |
| Test humain | — | non fait | Protocole fourni ; exécuté par une personne, jamais simulé |
| Android réel | — | non fait | Checklist fournie ; exécutée par Simon |

## Fin du mandat (0.84.0, lot H)

| Critère | Preuve à 0.84.0 | Statut |
| --- | --- | --- |
| Campus mobile entier à 320-430 px | `tr-campus.cjs` et `tr-images.cjs` : 6 bâtiments et toutes les personnes dans le cadre, zones de 44 px, aux 7 largeurs, à 430 px et en paysage (lots A et H) | prouvé dans Chromium |
| Qualité visuelle | Règles et avant/après 0.76 → 0.84 (`regles-graphiques.md`, `avant-apres/`), captures de chaque lot | fait ; aucun regard extérieur |
| Conversations | Tests moteur : chaque réponse change un état ; promesse suivie dans la journée (lots B et C) ; `tr-journee`, `tr-campus` | prouvé |
| Présence | Présences selon le moment de la journée et le jour de match (`tr-journee`) | partiel : plannings par métier, pas par personne (lot B) |
| Boucle quotidienne | Trois moments, rendez-vous, « Terminer la journée » (`tr-journee`), premiers pas (`tr-sauvegardes`) | prouvé |
| Bureau / conseil / stade | `tr-bureau`, `tr-stade`, `tr-lieux` : décision prise dans le lieu, effet moteur vérifié | prouvé |
| Jour de match | `tr-stade` : avant, mi-temps, après ; événements du moteur | prouvé ; match calculé au début de sa journée |
| Systèmes accessibles | `carte-navigation.md` ; un parcours par lieu ; `audit-h.cjs` passe par les 19 espaces | prouvé |
| Causalité | Journal causal ; « Ce qui a bougé » des rivaux (lot G) | prouvé |
| Économie | `licencePlan.test.ts` (4 scénarios du cahier + garde-fou du propriétaire), `tr-licence`, banc 20 × 5 | prouvé ; Lommel « serré » perd sa licence (documenté) |
| Monde | Banc 20 × 5 lot G : anomalies classées par cause, 3 corrigées ; `tr-monde` | prouvé |
| Robustesse | `tr-sauvegardes` : sauvegardes 0.39 et 0.42, partie récente, export/import, reprise ; `recette` : sauvegarde endommagée, hors ligne | prouvé dans Chromium |
| Accessibilité | `audit-h.cjs` : 0 défaut axe (WCAG 2.1 AA), 0 contrôle sans nom, 0 cible < 24 px, focus 24/24, à 390, 430, paysage, sombre et 1440 | prouvé par outil ; pas de lecteur d'écran réel |
| Performance | Processeur ÷ 4 : reprise 0,6-1,2 s, moment suivant 0,4-0,6 s, 18 Mo | mesuré dans Chromium ; pas sur téléphone |
| Test humain | `protocole-test-humain.md` | **non fait** |
| Android réel | `checklist-android.md` | **non fait** |
