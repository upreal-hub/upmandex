# Cloud Upman V0.4 — Community Activity

## Test local

1. Dans `C:\workspace\Cloud-Upman\activity.config.json`, remplissez les listes `chatChannels`, `voiceChannels` et `announcements` avec les identifiants Discord entre guillemets. `announcements` attend des identifiants de messages. `excludedChannels` prend le dessus sur les autres listes. Les listes sont vides au départ.
2. Lancez `C:\workspace\Cloud-Upman-OAuth-Test\Start-UPMANDEX-Discord-Test.cmd` puis, si le bot distant est arrêté, le bot local avec `CLOUD_UPMAN_ACTIVITY_ENABLED=1`. Le site de test utilise le PostgreSQL isolé sur la boucle locale. Ne pas lancer deux instances sur la même application Discord. Redémarrez le bot après avoir modifié la configuration locale.
3. Associez un profil de test, puis ouvrez `/activity`. Envoyez un message normal dans un salon autorisé. Attendez l'envoi du lot, environ 20 secondes. Essayez ensuite une commande, un doublon ou un message dans un salon exclu.
4. Rejoignez un salon vocal autorisé seul et vérifiez que le temps reste stable. Invitez un autre membre humain, attendez 30 secondes environ et vérifiez la hausse du temps. Quittez le salon, ou déplacez-vous vers le salon AFK, puis vérifiez que le compteur cesse d'augmenter. Le seuil d'une journée reste fixé à 30 minutes.
5. Réagissez à un message d'annonce configuré. Ajoutez un second emoji, puis retirez et remettez la première réaction. Le total doit augmenter d'une seule unité.
6. Arrêtez temporairement le site local, envoyez un message éligible, puis relancez le site. Le bot doit transmettre le lot au prochain essai. Après redémarrage du bot, seul le temps vocal effectivement observé est compté.
7. Dissociez et réassociez le même profil. Les compteurs acquis doivent être conservés. Une activité antérieure à la nouvelle association n'est pas attribuée rétroactivement.

## Configuration et données

Le serveur utilise le secret API existant et `CLOUD_UPMAN_ACTIVITY_GUILD_ID` pour autoriser l'enregistrement. Le lanceur isolé transmet l'identifiant de serveur du bot automatiquement. `CLOUD_UPMAN_ACTIVITY_TIMEZONE` est facultatif et vaut `Europe/Paris` par défaut. Garder le fuseau stable après le début de la collecte, car les jours sont attribués à l'écriture.

- Chat éligible dans les salons explicitement autorisés. Bots, webhooks, MP et commandes courantes sont écartés. Les messages brefs, les doublons normalisés sur dix minutes et les rafales à moins de 20 secondes sont filtrés. Les empreintes de texte restent en mémoire, bornées, et ne sont jamais transmises.
- Journée de chat validée à partir de dix messages éligibles répartis sur au moins quinze minutes dans la même journée. Journée vocale validée à trente minutes cumulées dans des salons autorisés avec au moins deux humains. Le salon AFK est exclu. Seuls les états vocaux Discord sont utilisés.
- Le bot soumet des lots de 60 événements au maximum, toutes les vingt secondes, et espace les retries jusqu'à cinq minutes. La file locale conserve les événements non confirmés, y compris après redémarrage. Les événements de plus de 24 heures restent conservés pour diagnostic mais ne sont pas rejoués ; un bot hors ligne ne crédite aucune présence. Lancer une seule instance du bot par dossier de queue. Protéger ce dossier local comme tout fichier de données utilisateur. Le suivi exige `CLOUD_UPMAN_ACTIVITY_ENABLED=1` et une origine/clé API valides ; les annonces disposent de leur propre opt-in. La configuration administrative est relue au démarrage puis toutes les cinq minutes (dix en cas d'échec).
- UPMANDEX conserve le profil Person, les catégories de participation, les journées, les horodatages, les durées et des empreintes techniques de déduplication. Les agrégats historiques et clés de déduplication sont conservés pour permettre la progression cumulative. Une future politique de compactage doit préserver les deux. La relation empêche la suppression d'un profil qui possède de la progression communautaire.
- Les liaisons Discord déjà actives sont initialisées à la date de migration. La date de première liaison antérieure et les anciennes liaisons déjà supprimées ne peuvent pas être reconstituées. Les événements communautaires disposent d'une fondation serveur réservée aux administrateurs et sans interface dans cette version.

## Contrat pour Sites V29

Les compteurs de référence sont liés à `Person`. Cloud Chatter utilise `messages`, Cloud Regular `chatDays`, Voice Voyager `voiceMs`, Cloud Supporter `announcements`, Party Cloud `events` et Connected to the Clouds `linkedOnce`. `voiceDays` est également disponible. Convertir les millisecondes en heures pour l'affichage du Quest Journal. Les seuils de niveaux, le déblocage et les récompenses restent à définir séparément. La progression acquise reste sur le profil après dissociation.
