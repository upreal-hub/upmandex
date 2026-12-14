# UPMANDEX V0.6 — Quest Journal

## Catalogue provisoire

Le [catalogue central](../lib/quest-catalog.ts) contient les seuils, les clés historiques exactes, les IDs et les métadonnées des récompenses. Chaque niveau vaut une capsule aux niveaux I et II, cinq aux niveaux III et IV et dix au niveau V. Chaque niveau donne aussi accès à un background provisoire, un glow et un titre. Les IDs de ces objets dérivent de la clé stable du niveau. Changer les illustrations, les noms ou les dégradés conservera les droits correspondants. Ne jamais réutiliser ni renuméroter une clé publiée.

| Catégorie | Famille | Seuils et unité |
|---|---|---|
| Collection | Cloud Collector | 10 / 50 / 100 % du Dex classique |
| Collection | Common, Rare, Epic, Mythic et Legendary Collector | 100 % de chacune des cinq raretés |
| Pulls | Cloud Explorer | 10 / 50 / 100 / 250 / 500 tirages historiques |
| Pulls | Lucky One | 1 tirage Legendary, doublon admissible comme historiquement |
| Pulls | Duplicate Magnet | 10 / 50 / 100 doublons |
| Pulls | Discoveries pour Common, Rare, Epic et Mythic | 1 / 3 / 5 Upmans distincts découverts |
| Pulls | Legendary Discoveries | 1 / 2 / 3 Upmans distincts découverts |
| Pulls | Echoes pour Common, Rare, Epic et Mythic | 3 / 10 / 25 doublons par rareté |
| Pulls | Legendary Echoes | 1 / 3 / 10 doublons |
| Creations | Published Upmans | 1 / 5 / 10 / 50 fiches publiques hors Secret |
| Creations | Upman Submittor | 1 / 10 / 25 soumissions |
| Creations | Artist | 1 / 10 / 100 œuvres |
| Creations | Garticdle OC Creator | 1 / 5 / 10 OCs actifs |
| Stream | First! | 1 / 5 / 10 / 15 / 25 redeems |
| Stream | Daily Check-in | 1 / 10 / 50 / 100 redeems, selon la règle historique |
| Community | Cloud Chatter | 50 / 250 / 1 000 / 2 500 / 10 000 messages éligibles |
| Community | Cloud Regular | 5 / 15 / 30 / 100 / 365 jours de chat éligible |
| Community | Voice Voyager | 1 / 10 / 50 / 100 / 500 heures vocales |
| Community | Cloud Supporter | 5 / 15 / 30 / 75 / 150 annonces |
| Community | Party Cloud | 1 / 5 / 15 / 30 / 50 événements validés |
| Community | Connected to the Clouds | 1 première liaison Discord observée |
| Community | Community Regular | 1 / 5 / 15 / 30 / 100 récompenses quotidiennes reçues |
| Events | Event Veteran | 1 / 10 / 50 événements avec preuve de redeem |
| Events | Event Collector | 1 / 10 / 25 Upmans d’événements distincts |
| Cloud Breach | Breach Traveller | 1 / 5 / 15 capsules débitées. Une ouverture x10 compte pour dix. |
| Garticdle | Classic Daily et Pixel Daily | 1 / 7 / 30 victoires pour chaque mode |
| Garticdle | Classic Streak et Pixel Streak | 3 / 7 / 30 victoires sur des jours consécutifs pour chaque mode |

Les clés retirées Upman Artist, Gartic Regular et Gartic Gallery restent dans l’historique et n’ouvrent aucun nouveau droit par elles-mêmes. Les correspondances du catalogue apportent une preuve de niveau atteint pour les clés connues. Les cosmétiques historiques restent équipables si le profil possède la clé d’origine. Un palier correspondant permet de réclamer le nouveau lot une fois. Le déblocage historique ne consomme aucun droit sur le nouveau lot, et une réclamation ne change jamais l’équipement.

## Contrats Sites

- `GET /api/quest-journal?view=catalog` retourne la configuration publique et les récompenses, sans progression d’un joueur.
- `GET /api/quest-journal?view=public&profile=<personId>` retourne uniquement les clés Collection déjà enregistrées des profils publics. Les profils privés et inconnus retournent le même 404.
- `GET /api/quest-journal` retourne le journal du compte connecté et enregistre ses nouveaux paliers atteints. `current: null` représente une mesure indisponible. `state` vaut `Locked`, `Claimable` ou `Claimed`. `max` est indépendant d’une éventuelle baisse du compteur courant. `awardedCapsules` conserve le montant historique versé.
- `POST /api/quest-journal` accepte `{ "action": "claim", "levelId": "collector:1" }` ou `{ "action": "claim-all" }`. La session Twitch et l’origine de la page sont requises. Le profil est choisi côté serveur. Un rejeu renvoie l’état courant sans crédit supplémentaire.
- Les droits sur les trois nouveaux cosmétiques découlent du niveau **Claimed**. Le futur Cosmetics Manager pourra joindre les métadonnées via les IDs stables. La V0.6 ne remplace pas l’interface d’équipement historique.
- Le service retourne les nouveaux événements `quest-level-reached` durant l’évaluation. `levelKey`, `reachedAt` et `claimedAt` restent persistants et permettent à un futur diffuseur de retrouver l’état, y compris si une réponse est perdue. Aucun envoi de notification n’est activé.
- Cloud Upman utilise la même projection via son endpoint existant et répond en privé. La réclamation et le solde de référence restent sur le site.

## Test local et limites historiques

Relancer les lanceurs OAuth et Cloud Upman existants, se connecter via Twitch sur le site local, puis ouvrir [Quest Journal](http://localhost:3000/quest-journal). Vérifier que le solde ne change pas à l’ouverture. Réclamer un niveau, actualiser la page, puis vérifier le solde et l’état **Claimed**. Répéter avec **Claim All**. Dans Discord, vérifier le résumé privé via `/achievements`.

Le script `tools/simulate-quest-capsules.mts` utilise le socket PostgreSQL local isolé et agrège les droits potentiels sans persister les paliers ni créditer les profils. Une fois le serveur local arrêté, lancer `node C:\workspace\Cloud-Upman-OAuth-Test\db\start-test.mjs --quest-simulate`. Les totaux d’une base de test ne sont pas une estimation de l’économie Production.

Le journal a besoin des migrations Discord, activité communautaire, Pull Capsules, puis Quest Journal. Il recalcule les métriques lorsque le journal ou la commande est consulté, sans cache persistant de compteurs. Les niveaux de collection déjà saisis par le système historique ou le nouveau journal sont préservés après agrandissement du catalogue. Un maximum historique jamais enregistré ou une activité antérieure à la journalisation ne peut pas être retrouvé. Les nouvelles réclamations en production, les seuils et le périmètre des victoires classées restent à valider avant publication.
