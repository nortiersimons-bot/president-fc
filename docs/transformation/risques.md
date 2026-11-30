# Risques

| Risque | Probabilité | Effet | Parade |
| --- | --- | --- | --- |
| Phaser alourdit la PWA : environ 340 Ko compressés de plus, pour un paquet actuel de 421 Ko | Certaine si on l'ajoute | Démarrage plus lent sur un téléphone d'entrée de gamme | Chargement à la demande (import dynamique) à l'entrée d'un lieu seulement ; mesure avant et après |
| Deux sources de vérité si la scène garde son propre état | Moyenne | Incohérences, triche involontaire | La scène ne reçoit que des vues du moteur et n'émet que des commandes (`runCommand`) |
| Le SVG dessiné en code reste « schématique » | Élevée | L'immersion n'est pas atteinte | Art bible avec règles de profondeur, lumière, matières ; planches revues en captures à plusieurs largeurs avant intégration |
| Pas de test sur Android réel (choix du 30/11 : j'enchaîne seul) | Certaine | Défauts tactiles ou de performance non vus | Émulation Playwright (Pixel, 4× ralentissement CPU), mesures de mémoire et d'images par seconde ; limites écrites dans chaque rapport |
| Passer au propriétaire-président partout casse les scénarios de président nommé | Moyenne | Équilibrage et grâce à revoir | Les scénarios gardent leur difficulté par la fortune, la dette et la structure ; tests du banc relancés |
| La vieille interface « classic » double le travail | Moyenne | Écrans à maintenir deux fois | Ne plus la faire évoluer ; la retirer après la tranche verticale si rien n'en dépend |
| Cadence trop rare (1,5 à 2 dossiers par mois en automatique) | Élevée | Lieux vides, rien à faire | Situations quotidiennes (rendez-vous, visites, demandes) tirées de l'état ; le budget d'attention règle la densité |
| Sauvegardes existantes | Faible | Perte de parties | Pas de nouveau champ obligatoire ; nouveaux états en `??=` ; sauvegarde témoin et test de migration à chaque lot |
| Recapitalisation pour la licence incomprise | Moyenne | Licence perdue malgré la fortune | Dossier du DAF explicite sur les fonds propres exigés, avec montant et date |
| Plusieurs lots ouverts à la fois | Moyenne | Rien de fini | Une tranche à la fois, chaque étape close par tests, captures et rapport |
