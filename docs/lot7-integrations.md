# Lot 7 — Activation des intégrations finales

**Préparation locale uniquement.** Ne pas exécuter la partie activation avant autorisation de publication. Ne pas changer l'état SitePublication. Aucun secret réel, identifiant de compte ou contenu de file d'activité n'est inclus ici.

## 1. Contrats vérifiés

| Action Streamer.bot (configuration locale) | Redeem associé | Coût enregistré | Endpoint/authentification |
|---|---|---:|---|
| First | First ! | 1 | POST /api/twitch-achievement-events, FIRST, upmandexStreamBearer |
| check in | Daily check-in | 2 | Même endpoint, CHECK_IN, même bearer |
| uppy pull code | Uppy-Pull | 20 | POST /api/pulls, UPMANDEX_PULL_API_SECRET |
| UPMANDEX - TTS | Text to speech with upman | 750 | POST /api/stream-profile, upmandexStreamBearer |
| UPMANDEX — Show My Card | Show My Card | 1 000 | POST /api/stream-card, upmandexStreamBearer |

Les cinq actions et leurs déclencheurs sont actifs dans **la configuration locale inspectée**, et les identifiants de récompense correspondent. L'état Twitch distant n'a pas été interrogé. First et check in ciblent encore l'ancien alias Preview : les copies corrigées ne changent que la destination (https://upmandex.com), pas les coûts, déclencheurs ou messages. Uppy-Pull utilise déjà le domaine officiel ; conserver son code et son secret Windows. La commande BRB drop utilise également l'ancien alias et son validateur C# rejetait les nouveaux chemins d'illustrations ; sa copie corrige uniquement ces deux points.

Le serveur First! enregistre le redeem et crédite la capsule dans la même transaction, avec unicité du redeem et du véritable stream Twitch. Les anciens First! ne sont pas recrédités. Un stream hors ligne ou un service Twitch indisponible bloque First! et les nouvelles ouvertures du Breach, sans débiter le solde. Le badge de navigation peut avoir jusqu'à 30 secondes de retard ; l'ouverture vérifie le statut en direct.

## 2. Variables à vérifier lors de l'activation

### UPMANDEX — serveur Vercel Production (ne rien modifier maintenant)

| Nom | Valeur / règle |
|---|---|
| AUTH_URL | https://upmandex.com ; conserver la configuration OAuth Twitch actuelle |
| AUTH_TWITCH_ID, AUTH_TWITCH_SECRET, TWITCH_BROADCASTER_ID | Identifiants existants ; le broadcaster doit être celui de la chaîne |
| STREAM_CHAT_SECRET | Valeur existante, identique au global Streamer.bot upmandexStreamBearer |
| STREAMERBOT_SECRET | Valeur existante, identique à la variable Windows UPMANDEX_PULL_API_SECRET |
| DISCORD_CLIENT_ID | Application Cloud Upman existante |
| DISCORD_CLIENT_SECRET | Secret OAuth2 de cette application, uniquement côté site |
| DISCORD_REDIRECT_URI | https://upmandex.com/api/discord/link/callback |
| CLOUD_UPMAN_API_SECRET | Secret dédié, aléatoire cryptographiquement, au moins 32 caractères, identique sur le site et le bot |
| CLOUD_UPMAN_ACTIVITY_GUILD_ID | Même serveur Discord que DISCORD_GUILD_ID sur le bot |
| CLOUD_UPMAN_ACTIVITY_TIMEZONE | Europe/Paris |
| CAPSULE_FIRST_ENABLED | 1 au moment autorisé de l'activation |
| CAPSULE_FIRST_AMOUNT | 1 |
| CAPSULE_DAILY_ACTIVATED_AT | Date/heure ISO avec fuseau, choisie pour le démarrage effectif ; absent avant activation |
| CAPSULE_DAILY_AMOUNT | 1 |
| CAPSULE_CHAT_MESSAGES, CAPSULE_CHAT_MINUTES, CAPSULE_VOICE_MINUTES | 10, 15, 15 (défauts ; confirmer les réglages administratifs) |
| CAPSULE_ANNOUNCEMENT_IDS | Facultatif : annonces manuelles éligibles ; le manager fournit aussi les annonces publiées |
| CAPSULE_SKIP_ANNOUNCEMENT | Absent ou 0 pour conserver la condition de réaction lorsqu'une annonce éligible existe |
| CAPSULE_ADMIN_DISCORD_IDS | Liste explicite des identifiants des administrateurs autorisés, identique côté bot |
| CAPSULE_ADMIN_MEMBER_LIMIT, CAPSULE_ADMIN_AMOUNT_LIMIT | Limites approuvées, défauts 40 et 10 ; ne pas augmenter arbitrairement |

**Priorité de configuration :** les enregistrements administratifs Discord et Reward Rules sur le site remplacent les paramètres de règles correspondants. Vérifier explicitement First enabled = true, First amount = 1 et Daily amount = 1 dans l'ADMIN avant le premier redeem ; ne pas supposer que l'environnement suffit. Ne pas utiliser CLOUD_BREACH_LOCAL_TEST en Production. Conserver les secrets, modes et autres paramètres de publication existants. Le token Discord du bot ne doit jamais être placé dans Vercel.

### Sparked Host (préparer sans activer)

| Nom | Valeur future |
|---|---|
| DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID | Configuration existante ; ne pas régénérer |
| UPMANDEX_API_ORIGIN | https://upmandex.com (sans chemin API) |
| CLOUD_UPMAN_API_SECRET | Même secret dédié que le site |
| CAPSULE_ADMIN_DISCORD_IDS | Mêmes administrateurs autorisés que côté site |
| CLOUD_UPMAN_ACTIVITY_ENABLED | 0 jusqu'à validation des commandes de lecture ; puis 1 sur autorisation |
| CLOUD_UPMAN_ANNOUNCEMENTS_ENABLED | 0 jusqu'à validation des annonces ; puis 1 sur autorisation |

Sur Sparked Host conserver pour l'instant l'origine localhost, le secret vide et les listes désactivées. La nouvelle garde d'activation empêche le suivi sans opt-in et sans configuration API valide. Les annonces ont une garde indépendante. Le bot ne doit jamais recevoir DATABASE_URL ni le secret OAuth Discord.

## 3. Ordre d'activation (validation nécessaire)

1. Avant la future publication : vérifier sauvegarde, migrations additives et candidat du site, sans appliquer quoi que ce soit dans le cadre du Lot 7. Migrations locales présentes depuis la liaison Discord : `20261209120000_discord_account_link`, `20261210120000_cloud_community_activity`, `20261210150000_pull_capsules`, `20261211120000_quest_journal`, `20261211160000_admin_v07`, `20261211170000_notification_reads`, `20261212120000_person_appearance`, `20261213120000_quest_capsule_three`. **L'état Production n'a pas été consulté.**
2. Dans Discord Developer Portal → OAuth2 → Redirects, ajouter exactement https://upmandex.com/api/discord/link/callback. Conserver le redirect local et les intents Guild Members/Message Content existants. Ne pas ajouter Discord comme méthode de connexion au site.
3. Une fois le site publié et vérifié : renseigner l'origine et le secret partagé côté hébergeur, avec les deux flags à 0. Compiler localement (npm run build), arrêter le bot hébergé pour remplacer uniquement le code/dist et les fichiers de dépendances nécessaires, puis redémarrer une seule instance via dist/bot.js. Préserver le fichier .env hébergé, activity.config.json, community-queue.json et les sauvegardes ; ne jamais transférer les données de test ni le .env local.
4. Tester /ping, /link et /profile sur un vrai compte de test, puis /collection, /stats, /achievements, /garticdle, /creations, /capsules. Vérifier le lien Twitch → Person stable et la confidentialité. Pas de récompense de test en Production sans accord.
5. Configurer dans l'ADMIN les salons texte/vocaux éligibles, exclusions et règles de récompense. Configurer le flag activité à 1 et redémarrer le bot quand autorisé. Tester un message autorisé, un doublon, un salon exclu, deux humains en vocal et le redémarrage de la file. La configuration distante est relue au démarrage puis toutes les cinq minutes, dix minutes en cas d'échec. Les événements sont envoyés par lots de 60, toutes les 20 secondes ; aucun contenu de message n'est transmis.
6. Tester les permissions de publication Discord (View Channel, Send Messages, Embed Links, Read Message History et, si épinglage demandé, Manage Messages). Ne pas donner Administrator au bot. Activer les annonces seulement après validation séparée ; tester publication, épinglage, expiration et réaction sur une annonce autorisée. Une livraison incertaine reste réservée pour vérification manuelle (ne pas republier aveuglément). Les crédits quotidiens et admin sont dédupliqués côté site.
7. Installer les correctifs OBS/Streamer.bot ci-dessous, après sauvegarde et hors stream, puis activer First! et les récompenses quotidiennes selon les règles validées. Vérifier la date d'activation. Confirmer le statut live/offline depuis Twitch et les nouveaux crédits dans l'historique. Ne pas déclencher de test payant, de pull réel ou d'attribution de capsule en Production sans autorisation appropriée.

## 4. Correctifs OBS/Streamer.bot prêts à installer

Depuis le dépôt UPMANDEX, exécuter `python tools/prepare-lot7-integrations.py` pour produire les copies dans `.next/lot7-integrations` (ignoré par Git). Ne pas copier ce dossier dans le déploiement Vercel. L'outil vérifie les structures attendues, ne modifie aucune source active et ne lit pas la base de globals/secrets Streamer.bot.

**Streamer.bot** : sauvegarder/exporter d'abord les cinq actions. Dans chaque premier Execute Code, remplacer le texte par la copie correspondante et compiler dans Streamer.bot avant enregistrement. Ne pas recréer les déclencheurs ou les récompenses.

| Action | Copie préparée |
|---|---|
| First | streamerbot/First.cs |
| check in | streamerbot/check-in.cs |
| UPMANDEX - TTS | streamerbot/tts.cs |
| UPMANDEX - Chat Identity | streamerbot/chat-identity.cs |
| drop | streamerbot/drop.cs |

**OBS** : sauvegarder les six fichiers d'origine puis remplacer uniquement les fichiers listés, à leurs emplacements existants. Les chemins relatifs et les noms ne changent pas.

| Copie préparée | Destination (sous C:\Users\uprea) |
|---|---|
| chat/upmandex-chat.html | Documents\UPMANDEX-Chat\upmandex-chat.html |
| chat/upmandex-gartic-chat.html | Documents\UPMANDEX-Chat\upmandex-gartic-chat.html |
| chat/upmandex-tts.html | Documents\UPMANDEX-Chat\upmandex-tts.html |
| obs/shared/obs-sprites.js | Desktop\UPMANDEX-OBS\shared\obs-sprites.js |
| obs/overlays/upmandex-effects.js | Desktop\UPMANDEX-OBS\overlays\upmandex-effects.js |
| obs/scenes/brb.html | Desktop\UPMANDEX-OBS\scenes\brb.html |

Les corrections ajoutent le chemin strict des illustrations versionnées `/api/upman-art/revision-<64 hex>?stream=1`, sans ouvrir de nouvelles routes ni modifier les protections serveur. Les anciens liens compris par les overlays sont normalisés vers le domaine canonique ; aucun appel vers le Preview n'est ajouté. Le chat transmet maintenant les réglages de recadrage/glow existants, et la carte les applique sans changer sa composition ni ses timings ; vérifier visuellement les valeurs non standard. Les couleurs de rôle du chat restent prioritaires. Le cache de profil Streamer.bot peut conserver un ancien résultat pendant 10 minutes : redémarrer Streamer.bot hors stream pour renouveler ce cache non persistant.

Sources OBS à rafraîchir : **Chat box Website**, **Gartic Twitch Chat**, **UPMANDEX - TTS Upman**, **effects html**, **Browser 8** (alertes) et **Browser 6** (BRB). Ne pas modifier les scènes dans OBS. Vérifier le sprite normal, un sprite public, une image approuvée, une image versionnée et un profil privé. Tester les effets via les outils HTML existants plutôt qu'un pull réel.

Rollback opérationnel : remettre les fichiers OBS et actions sauvegardés ; mettre les deux flags Sparked à 0 et redémarrer sans effacer la file. Ne jamais redéployer ou restaurer la base pour corriger un simple overlay.

## 5. Tests locaux

`node --import tsx tools/test-lot7-first.mts` utilise une base PostgreSQL jetable sur 127.0.0.1:55439 et un Twitch simulé (aucun appel externe). Il vérifie First!, Check-in, Breach, permissions, déduplication, override admin et zéro possession de test persistante.

`node tools/test-lot7-obs.mjs` vérifie les copies préparées sans démarrer OBS : syntaxe JavaScript, validation des chemins, sélection du catalogue et contrats C#. Compilation C# et rendu réel OBS restent à vérifier manuellement au moment autorisé de l'installation.
