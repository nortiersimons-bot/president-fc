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
