# Cloud Upman V0.5 — Pull Capsules

## Test local

Si le fichier de configuration local a déjà été préparé, fermez les anciens processus du site et du bot. Dans deux fenêtres PowerShell, utilisez le lanceur V0.5.

```powershell
node C:\workspace\Cloud-Upman-OAuth-Test\Start-Capsules-Test.mjs site open
$env:CLOUD_UPMAN_ACTIVITY_ENABLED = '1'
node C:\workspace\Cloud-Upman-OAuth-Test\Start-Capsules-Test.mjs bot
```

La première commande lance le site et le PostgreSQL isolé. Pour simuler la fermeture ou l’indisponibilité, arrêtez le site avec Ctrl+C puis relancez sa commande avec `closed` ou `unavailable`. Le bot peut rester ouvert.

Le flag d'activité doit être défini dans la fenêtre du bot local. Ne pas lancer le bot local tant que l'instance Sparked Host tourne sur la même application Discord. L'instance hébergée reste désactivée pour les nouvelles API jusqu'à la publication.

### Configuration manuelle de secours

Fermez puis relancez les deux lanceurs de test à partir de la même fenêtre PowerShell pour qu’ils héritent de la même configuration.

```powershell
$env:CLOUD_BREACH_LOCAL_TEST = 'open'
$env:CAPSULE_DAILY_ACTIVATED_AT = (Get-Date).ToUniversalTime().ToString('o')
$env:CAPSULE_ADMIN_DISCORD_IDS = '<identifiant Discord du compte ADMIN de test>'
$env:CLOUD_UPMAN_ACTIVITY_ENABLED = '1'
Start-Process 'C:\workspace\Cloud-Upman-OAuth-Test\Start-UPMANDEX-Discord-Test.cmd'
Start-Process 'C:\workspace\Cloud-Upman\Start-Cloud-Upman.cmd'
```

Le compte Discord administrateur doit être associé à un profil UPMANDEX avec le rôle ADMIN sur la base de test et disposer de Manage Server sur Discord. Le bot lui-même n’a besoin d’aucune permission Administrator. Gardez cet instant d’activation stable pendant les essais de récompense quotidienne.

1. Utilisez `/capsules` depuis un compte associé. Comparez le solde avec celui de [Cloud Breach local](http://localhost:3000/cloud-breach), après une connexion Twitch.
2. Créditez un membre de test avec `/give-capsules`. Essayez `/remove-capsules` avec un montant supérieur au solde. Confirmez le refus et vérifiez le résultat avec `/capsule-history`.
3. Essayez `/reward-voice` et `/reward-role` avec des comptes de test dont au moins un est lié. Vérifiez le montant affiché, confirmez une fois, puis laissez expirer une seconde confirmation.
4. Ouvrez une capsule puis dix sur le site. Vérifiez les résultats, le solde et la collection. Redémarrez le site avec `CLOUD_BREACH_LOCAL_TEST=closed`, puis avec `unavailable`. Les deux états bloquent les nouvelles dépenses.
5. Pour simuler la récompense quotidienne, utilisez le scénario PostgreSQL jetable `site/cloud-capsules-real-db-check.mts` livré dans l’environnement de test. Pour la validation Discord, les seuils réels restent dix messages sur quinze minutes et quinze minutes de vocal.

La simulation live est limitée à Next.js en développement, hors Vercel, avec l’origine locale et l’URL exacte du PostgreSQL de test. Un redémarrage du site est nécessaire pour changer le statut simulé.

## Configuration et règles

| Paramètre serveur | Défaut ou comportement |
| --- | --- |
| `CAPSULE_CHAT_MESSAGES`, `CAPSULE_CHAT_MINUTES` | 10 messages sur au moins 15 minutes. |
| `CAPSULE_VOICE_MINUTES` | 15 minutes éligibles. Les durées V0.4 restent intactes. |
| `CAPSULE_DAILY_ACTIVATED_AT` | Récompense désactivée si absent. Donner une date ISO avec fuseau pour fixer le premier jour admissible. |
| `CAPSULE_DAILY_AMOUNT` | 1 Pull Capsule par jour crédité. L’unicité par profil et par jour est garantie dans le registre. |
| `CAPSULE_ANNOUNCEMENT_IDS` | Liste d’identifiants explicites de messages séparés par des virgules. Le lanceur local la lit dans la configuration V0.4 du bot. |
| `CAPSULE_SKIP_ANNOUNCEMENT` | À `1`, seule la progression chat et vocal est requise. |
| `CAPSULE_FIRST_ENABLED`, `CAPSULE_FIRST_AMOUNT` | Désactivé sans activation explicite. Quantité par défaut de 1. |
| `CAPSULE_ADMIN_DISCORD_IDS` | Liste explicite côté bot et site. Vide par défaut. |
| `CAPSULE_ADMIN_MEMBER_LIMIT`, `CAPSULE_ADMIN_AMOUNT_LIMIT` | 40 destinataires proposés et 10 capsules par personne par opération. |
| `CLOUD_UPMAN_ACTIVITY_TIMEZONE` | Europe/Paris. Changer ce fuseau peut affecter les regroupements historiques. |

Une annonce éligible publiée le jour considéré devient une condition pour les crédits encore à émettre. Une réaction doit viser une annonce de cette même journée. Lorsqu’une annonce est ajoutée après un crédit, le solde acquis reste inchangé et une deuxième capsule ne peut pas être accordée. Le bot et le serveur doivent connaître l'identifiant de l'annonce pour appliquer cette condition. La désignation et la publication automatiques d'annonces restent à intégrer.

## Contrats pour Sites

- `GET /api/cloud-breach` utilise la session Twitch. Retourne `available` et `status` avec `open`, `closed` ou `unavailable`.
- `POST /api/cloud-breach` exige la même origine et la session Twitch. Envoyer un UUID stable dans `operationId` et `count: 1` ou `count: 10`. Après une erreur réseau, réutiliser le même UUID et le même nombre. Une réponse résolue contient `available`, `replayed` et `pulls` ordonnés. Un résultat masqué contient `upman: null`.
- `POST /api/cloud-upman/activity` utilise le secret API existant. L'opération `capsules` retourne la réserve, les progrès et le statut du Breach. Les opérations `capsule-preview`, `capsule-confirm` et `capsule-history` sont réservées au bot administrateur autorisé. Une confirmation expire après 60 secondes et ne peut être consommée qu’une fois.
- L’historique central fournit les événements de notification pour les sources `daily`, `first`, `admin`, `breach` et le futur `quest`. Le Quest Journal pourra créditer avec une clé dérivée d’un identifiant stable de niveau et de profil, dans la transaction de récupération de la récompense. L’interface d’administration future pourra s’appuyer sur la configuration validée dans `lib/pull-capsule-rules.ts`.

## Raccordement futur de First!

Conserver l’appel Streamer.bot authentifié existant à `/api/twitch-achievement-events` avec `kind: "FIRST"`, l’identifiant stable du redeem et celui du compte Twitch. Une fois la migration et l’intégration validées, activer côté site `CAPSULE_FIRST_ENABLED=1`. Rejouer la même requête sur un environnement de test vérifie l’idempotence. L’attribution de la capsule et l’enregistrement de First! partagent la même transaction. CHECK_IN et Uppy-Pull conservent leurs traitements.
