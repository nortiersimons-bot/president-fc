# Président FC · Game design de référence (reconstruction)

Version 1, 30/11/2026. Remplace `docs/phase5-game-design.md` comme référence ; la phase 5 reste l'historique.

## 1. Promesse

Vous êtes le propriétaire-président d'un club de football. Vous dirigez une institution (des personnes, un budget, un
stade, une ville, une histoire), pas une équipe sur le terrain. Le monde vit sans vous. Votre pouvoir est réel mais
limité par l'argent, les contrats, les personnes, les règlements et le temps.

Principe fondateur de Simon : **le réel construit le jeu**. Règles, formats, montants, fréquences et comportements sont
calés sur des données réelles ; le joueur ne voit pas les sources. Les situations peuvent émerger de la simulation
(un rival racheté, un journaliste qui se trompe) si leurs règles et fréquences sont calées sur des cas réels. Aucune
histoire n'est écrite d'avance.

## 2. Les trois questions que le jeu doit toujours permettre de répondre

1. **Qu'est-ce qui m'attend ?** Les dossiers ouverts, classés par échéance et par enjeu.
2. **Qu'est-ce qui a changé sans moi ?** Le journal : qui a fait quoi, pourquoi, avec quelles suites.
3. **Qu'est-ce qui risque d'arriver ?** Les suites programmées (effets différés), les échéances, les projections, avec
   leur degré de certitude (fait, estimation, rumeur, projection).

## 3. Les ressources du président (rien n'est illimité)

| Ressource | Où elle se voit | Comment elle se dépense |
|---|---|---|
| **Attention** | budget mensuel de dossiers selon l'implication | chaque dossier tranché en personne en consomme une ; au-delà, le staff tranche à sa manière |
| **Temps** | créneaux de l'agenda (7 jours × 3 moments) | rencontrer, enquêter, négocier, présider |
| **Argent du club** | trésorerie, budget, masse salariale | comptes du club, écritures équilibrées |
| **Argent du propriétaire** | patrimoine, holding | apports, prêts, garanties : écritures distinctes |
| **Confiance** | relation avec chaque personne, confiance du conseil | désavouer, promettre, tenir ou rompre |
| **Capital politique** | supporters, commune, presse, sponsors (groupes distincts) | décisions de prix, d'identité, de stade |

Niveaux d'implication (choix de Simon, 30/11) : environ **10 dossiers difficiles par mois au quotidien, 5 avec seuils,
2 en stratège**. Le reste est tranché par le responsable concerné, selon sa personnalité, et apparaît dans le journal
avec la possibilité de **contrôle a posteriori** (désavouer coûte de la confiance, laisser faire aussi parfois).

## 4. La boucle

| Moment | Le président | Le monde |
|---|---|---|
| Jour | ouvre les dossiers urgents, voit qui veut le voir, avance | les personnes agissent selon leurs objectifs ; le marché, la presse, les rivaux bougent |
| Semaine | briefing du DG ; priorités ; agenda | initiatives du staff et des joueurs ; suites des décisions passées |
| Mois | comité de direction ; trésorerie ; objectifs | les effets différés tombent ; le conseil juge |
| Match | prime, protocole, message ; il regarde, il ne joue pas | l'entraîneur décide ; le résultat déclenche des effets réels |
| Mercato | besoins, enveloppes, arbitrages | concurrents, agents, occasions qui disparaissent |
| Fin de saison | mandat, comptes, licence, héritage | montées, descentes, contrats, stratégies des rivaux revues |
| Plusieurs saisons | croître, consolider, vendre, transmettre | générations, dettes, rivaux qui changent de dimension |

## 5. Le dossier : unité de décision

Toute décision importante est un **dossier**, jamais une notification. Un dossier contient :
- la **situation** et pourquoi elle arrive maintenant (sa cause, liée au journal) ;
- les **personnes impliquées** et leur **position** (chacune défend une option, avec son argument et sa confiance) ;
- ce qui est **connu** et ce qui reste **incertain** ;
- **2 à 4 options** viables mais incompatibles, chacune avec coût immédiat, effets attendus, effets différés,
  gagnants, perdants et risque ;
- une **échéance** : sans décision, le responsable tranche à sa manière ;
- la possibilité de **déléguer** explicitement à ce responsable.

Une fois tranché : écritures et effets immédiats appliqués, **effets différés programmés** (à 30, 90, 365 jours…),
**mémoire** des personnes mise à jour, **entrée de journal** reliée à sa cause. Une suite peut rouvrir un dossier
(un joueur à qui l'on a promis un rôle revient si la promesse n'est pas tenue).

Les dossiers naissent de **détecteurs** qui lisent l'état du jeu (minutes jouées, trésorerie prévue, besoins de
l'effectif, affluence refusée, offres reçues, résultats). Pas de tirage sans cause.

## 6. Personnes

Chaque personne importante a des **objectifs**, des **traits** (ambition, patience, loyauté, goût du risque, ego), une
**confiance** envers le président, une **mémoire bornée** de faits précis (avec renvoi au journal), des **liens** avec
les autres, et des **seuils d'initiative**. Les traits influencent les décisions, pas seulement le texte.
Les joueurs sont générés (vrais clubs, joueurs fictifs) : leurs caractères simulés ne visent aucune personne réelle.
Initiatives types : le DS ouvre une piste, l'agent réclame une hausse ou fait savoir qu'un club s'intéresse, l'entraîneur
se plaint en conférence de presse, le DAF gèle une dépense, un groupe de supporters lance une pétition, un journaliste
publie (vrai, faux ou incomplet).

## 7. Monde

Simulation par niveaux : clubs du championnat du joueur en détail ; clubs importants du pays et des coupes d'Europe en
intermédiaire ; reste du monde agrégé. Chaque club a un **profil de propriétaire**, une **stratégie** (achat-revente,
formation, ambition, consolidation, crise), un budget et un endettement. Les stratégies changent selon les résultats et
les rachats (fréquence calée sur les rachats réels de clubs belges 2018-2026). Les changements se diffusent : marché,
places européennes, valeur des joueurs, ambitions des supporters du joueur.

## 8. Finances

Le joueur doit distinguer résultat, trésorerie, dette, valeur d'actif, budget disponible et engagements. Prévision en
trois scénarios (central, optimiste, prudent) aux hypothèses visibles ; écart prévision/réel expliqué. Toute opération
du propriétaire est une écriture distincte (apport, prêt, garantie, achat de parts, dividende, cession).

## 9. Communauté

Plusieurs groupes (ultras, supporters officiels, abonnés, riverains, commune, médias, sponsors) avec attentes et moyens
d'action propres (pétition, communiqué, boycott, soutien, pression sur un sponsor, dialogue). Pas de jauge unique.

## 10. Styles de présidence (sans classes)

Bâtisseur, gestionnaire prudent, investisseur ambitieux, président populaire, formateur, conquérant, redresseur,
propriétaire discret. Le style **émerge** des décisions passées (journal) ; il ouvre des opportunités (un agent amène
ses jeunes à un club formateur) et crée des vulnérabilités (un président populaire paie cher une hausse de prix).

## 11. Progression, échec, raisons de continuer

Objectifs évolutifs (maintien → consolidation → qualification → titre ; ou stabilité, formation, vente). Succès
contextualisés (budget, point de départ). Échecs qui laissent des traces (dette, réputation, départs). Livre d'histoire
du club. Issues jouables : transmettre, vendre, se retirer, perdre le contrôle.

## 12. Règles absolues

Le président n'est pas l'entraîneur. Patrimoine séparé. Pas de mécanique déclarée sans chemin complet (déclenchement,
calcul, action, persistance, conséquence, affichage, test). Pas de jauge gratuite. Incertitudes honnêtes. Sauvegardes
toujours lisibles (migrations versionnées et testées).
