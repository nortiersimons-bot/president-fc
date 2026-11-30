# ADR 0009 · Agenda du président en jours et en moments

Date : 30/11/2026. Statut : accepté (choix de Simon sur cartes, 13 h 16).

## Contexte
L'ancien agenda (0.31) donnait 2 à 5 « créneaux » abstraits par semaine et tirait chaque lundi 4 à 7 demandes au hasard dans une quinzaine de modèles. Simon ne l'aimait pas : pas de jours, demandes répétitives (bourgmestre ou sponsor chaque semaine), refus forcés et pénalisés chaque semaine, bloc de 900 px sur l'accueil.

## Décision
- La semaine est un vrai agenda : 7 jours × matin, après-midi, soirée. Un match à domicile occupe la soirée, un déplacement l'après-midi et la soirée. Le nombre de rendez-vous possibles par semaine reste lié à l'implication (5, 3, 2).
- Les demandes naissent de faits de la partie (trois défaites de suite, trois matchs sans victoire, derby à domicile dans les 10 jours, joueur au moral < 45, contrat qui finit dans les 400 jours, stade plein, début de mois pour l'actionnaire) ou d'une cadence réaliste par interlocuteur (sponsor principal tous les trimestres, souper annuel des supporters…). Chaque interlocuteur a un délai minimal avant de redemander. Au plus 4 demandes en attente.
- Chaque demande arrive avec un moment proposé et une date limite (la veille). Réponses : recevoir au moment proposé, proposer un autre moment, confier au staff (moitié de l'effet, sans créneau ; directeur commercial, directeur général ou directeur sportif selon le sujet ; le DG remplace un poste vacant), décliner.
- Sans réponse à la date limite : le staff reçoit à votre place si c'est possible, sinon la demande est déclinée (moitié de la pénalité, sans perte de confiance, comme avant). L'actionnaire veut voir le président lui-même.
- Les initiatives se posent sur un moment libre de la grille. Déjeuners, interviews et dilemmes qui prennent un créneau sont inscrits au premier moment libre.
- Affichage : bandeau de la semaine sur l'accueil, agenda complet dans Calendrier › Mon agenda.

## Conséquences
- Sauvegardes : champs ajoutés et optionnels (`bookings`, `lastAsked`, `proposed`, `deadline`, `received`, `booked`, `delegate`). Une ancienne demande sans date limite expire en fin de semaine, comme avant.
- Tout est règle du jeu ; les cadences sont des estimations, pas des données publiées.
