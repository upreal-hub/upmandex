# Administration V0.7

## Accès et données

Le panneau `/admin/workspace` regroupe les 17 sections V30. Les gestionnaires historiques restent accessibles pour les Upmans, les soumissions, Garticdle, les profils et collections, les cosmétiques historiques, les commandes Twitch et le journal d’activité.

La migration additive `20261211160000_admin_v07` crée `AdminRecord`, `AdminOperation` et `AdminUpmanArtwork`. Elle ne modifie aucune ligne historique. Appliquer sur une base isolée après les migrations Cloud Upman existantes avant d’utiliser cette version.

## Opérations

- Le tableau de bord et System Health lisent les effectifs et incohérences en base à la demande. Les services externes non interrogés sont signalés comme tels.
- Les réparations People demandent l’identifiant Twitch stable et l’identifiant interne User. Le serveur confirme ces deux valeurs, vérifie le rôle ADMIN et refuse toute réparation ambiguë. Les associations et équipements existants restent consultables dans les managers historiques.
- Le remplacement d’illustration affiche un aperçu, contrôle le type et les dimensions, conserve le fichier d’origine et enregistre un rendu PNG recadré. Seule la révision active est servie. Sa route applique la visibilité de l’Upman.
- Les réglages Home et les annonces site utilisent un aperçu et un rendu communs. Les annonces programmées apparaissent pendant leur période de validité, avec les annonces épinglées en premier.
- Les réglages Discord sont lus par Cloud Upman au démarrage. Redémarrer le bot après un changement de salons. Les seuils et montants sont relus par le serveur. Le diffuseur Discord est facultatif et s’active au lancement du bot avec `CLOUD_UPMAN_ANNOUNCEMENTS_ENABLED=1`. Il vérifie le serveur et les permissions, réserve un seul envoi, puis enregistre son résultat. Un envoi dont le résultat est inconnu reste réservé pour revue humaine. Le bot traite les annonces expirées en les désépinglant et en remplaçant le contenu par un avis d’expiration.
- Les capsules utilisent le registre transactionnel existant. Les retraits et distributions passent par un aperçu et une confirmation unique. Les listes sont limitées à 40 profils et les interventions manuelles à 10 capsules par personne. Un retrait collectif échoue intégralement si un solde est insuffisant.
- Les événements conservent leurs participants par identifiant Person. L’attribution après la fin de l’événement utilise une clé stable par événement et par profil.
- La pause Cloud Breach ferme les nouvelles ouvertures sans permettre de forcer une ouverture Twitch. Le journal accepte l’édition des seuils et montants des niveaux existants, les métadonnées des cosmétiques Quest et la création de familles préfixées `custom-` à partir de compteurs existants. Une famille personnalisée conserve son compteur et ses niveaux déjà créés. Les identifiants, paliers déjà enregistrés et réclamations historiques restent inchangés.

## Contrats pour le Lot 3

`GET /api/admin/workspace` expose les vues et enregistrements à un ADMIN. Un `POST` fournit un aperçu et un jeton de confirmation lié à la commande et à l’acteur. Le second `POST` transmet `{ confirmation }`. Le serveur revalide l’autorisation, la révision et les contraintes avant de journaliser la mutation. Le jeton expire après deux minutes. Le formulaire d’illustration utilise le même principe, en multipart via `/api/admin/workspace/artwork`.

La V0.7 comprend un éditeur technique pour les nouveaux enregistrements. Le Lot 3 doit le raccorder aux formulaires V30 et conserver les gestionnaires historiques. Le titre d’accueil et le message d’aide sont utilisés directement par l’accueil. Les intégrations existantes gardent leurs propres réglages. Restent à valider en conditions réelles la lecture OBS des nouvelles révisions, la diffusion Discord et les diagnostics en direct des services externes. Le bot Discord doit être validé sur un salon de test avant activation réelle du diffuseur. La V0.7 ne réinitialise aucun Daily et ne touche ni au Release ni aux secrets.
