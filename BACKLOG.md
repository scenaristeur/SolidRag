# Backlog

Légende : **P0** = critique, **P1** = forte valeur, **P2** = confort,
**P3** = conditionnel. La faisabilité est indiquée pour un déploiement Solid réel
(hors mock).

## Orientation roadmap — actions sur le Pod

Voir [`ROADMAP.md`](./ROADMAP.md) pour la vision complète. Les nouvelles
orientations sont des **verbes** appliqués aux mêmes données du Pod, pas des
applications séparées.

### Phase 1 — Socle et premiers verbes
- [x] Cadrer la vision dans `ROADMAP.md` et ce backlog.
- [x] Créer `src/actions/` avec un registre et des dépendances injectées.
- [x] Ajouter le namespace i18n `actions` en FR/EN/ES/DE.
- [x] Implémenter `publish` (écriture Pod + indexation Albert optionnelle).
- [x] Implémenter `discuss` (message inbox lié à la ressource, signé).
- [x] Implémenter `exploreTopic` (agrégation Pod/amis/Albert et actions suggérées).
- [x] Tests unitaires des trois verbes et du registre.

### Phase 2 — Composition
- [x] Implémenter `findPerson` (profils, compétences, ressources partagées).
- [x] Implémenter `learnFrom` par composition de `findPerson`, `exploreTopic` et `discuss`.
- [x] Tests unitaires de la composition.

### Phase 3 — Temps réel
- [x] Service `src/services/solidNotifications.js` : découverte `describedby`, abonnement, normalisation ActivityStreams.
- [x] Relecture de la ressource avec `cache: 'no-store'` et vérification de signature à chaque notification.
- [x] Polling en repli quand le serveur n’expose pas de canal.
- [x] Consommation réelle des canaux WebSocket/SSE (`createNotificationChannel`) avec fetch de session authentifié.
- [x] Filtrage strict `isResourceOrChild` : une notification ne peut faire relire qu’une ressource ou un enfant direct.
- [x] Démarrage explicite (`start()`/`stop()`) au lieu d’un polling automatique.
- [x] Verbe `brainstorm` et tests associés.

### Phase 4 — Interfaces
- [x] Barre d’actions contextuelle sur les ressources (visualiseur du recherche).
- [x] Palette de commandes « Que veux-tu faire ? » avec filtrage et navigation par verbe.
- [x] Encart « Que veux-tu faire ? » sur la page d’accueil, avec les huit verbes
  et leurs descriptions, partageant la même source de présentation que la palette.
- [x] Bouton d’en-tête avec libellé visible (cœur du système, accessible partout).
- [x] Exécution des verbes depuis l’UI : publication (Pod), réflexion et brainstorm (chat), trouver/apprendre (découverte).
- [x] Filtrage des verbes du visualiseur et pré-remplissage des vues cibles par query.
- [x] Piège de focus et restitution du focus dans la palette de commandes.
- [x] Tests E2E des parcours par verbe, de l’accueil, du focus et du libellé d’en-tête.

### Phase 5 — Valeurs non marchandes (« Autre Monde »)
- [x] **Lot 1 — Question d’entrée** : l’accueil pose « Qu’aimerais-tu voir
  exister ? » et reformule les verbes en langage de possibles, en FR/EN/ES/DE.
- [x] **Lot 2 — Carnet des possibles** : vue agrégée des envies/besoins, des
  capacités, des réalisations et des disponibilités, à partir de `needs.md`,
  des compétences du profil et des documents publiés. Le fichier
  `public/carnet.md` ne recueille que les possibles sans autre foyer.
- [x] **Lot 3 — Réalisation/expérience** : type de document dédié
  (question d’entrée, lieu, ressources, ce qui s’est passé, ce qui a été appris)
  publié sur le Pod et ajouté au carnet, avec carte sur l’accueil.
- [x] **Lot 4 — Verbe `reveal`** : composition de `exploreTopic`, `findPerson`
  et du carnet pour révéler les possibles autour d’un sujet, route `/carnet`,
  utilisable même sans Albert.
- [x] Garde-fous : aucun points/karma/score de contribution/registre ; les
  signatures prouvent l’auteur, pas le mérite ; aucun `matchScore` exposé comme
  valeur d’une personne ; carnet lisible et exportable en Markdown simple.
- [x] Tests unitaires (`reveal`, `carnet`, `document`, registre, routes,
  présentation) et E2E (carnet, accueil, palette, i18n FR/EN/ES/DE).

### Phase 6 — Plan territorial : Auberges et relais
- [x] **Première brique Pod-first** : manifeste, trois portes d’entrée (lieu,
  organisation, participation) et formulaire universel à cinq types de
  contribution.
- [x] `src/services/auberges.js` : modèle `AubergeCollection`, écriture d’un
  seul `public/auberges.md`, indexation sous `shared-auberges.md` et agrégation
  de l’annuaire.
- [x] Vue `/auberges` : consentement explicite, annuaire en cartes
  `.auberge-card`, source Pod affichée, suppression réservée à ses propres
  entrées. Section `home-territory` sur l’accueil avec liens `?entree=…`.
- [x] Découverte des `public/auberges.md` des amis, avec provenance
  (`sourceWebId`, `sourceName`, `sourceUrl`) et exclusion des ressources
  génériques.
- [x] Index : `auberges.md` → `shared-auberges.md`, état vide
  `no-auberge-entries` et réindexation ciblée.
- [x] Garde-fous : aucun Supabase ni plateforme centrale, aucun points/karma/
  score de contribution, annuaire limité au Pod courant et à `foaf:knows`.
- [x] Tests unitaires (collection, document, amis, index) et E2E (manifeste,
  formulaire, contributions des amis, navigation, accueil).

### Phase 7 — Conditionnel
- [ ] Réévaluer une séparation physique seulement si un besoin concret apparaît.

## Terminé récemment

### Auberges et relais du plan territorial
- [x] Manifeste « une fonction sociale avant d’être un bâtiment » et rappel
      qu’aucune auberge n’est notée, classée ni commissionnée.
- [x] Formulaire universel pour un lieu, une organisation, une compétence, une
      idée ou une participation, avec `public/auberges.md` sur le Pod.
- [x] Annuaire agrégé du Pod courant et des amis déclarés, sans classement ni
      score, avec lien vers la source et libellé « votre Pod ».
- [x] Carte territoriale sur l’accueil et entrée de navigation `Auberges`.
- [x] Index `shared-auberges.md` et état vide dédié.
- [x] Tests unitaires et E2E en français, avec libellés FR/EN/ES/DE.

### Carnet des possibles et valeurs non marchandes
- [x] Accueil reformulé en question d’entrée (« Qu’aimerais-tu voir exister ? »)
      avec un vocabulaire de possibles en FR/EN/ES/DE.
- [x] Vue `/carnet` agrégeant envies/besoins, capacités, réalisations et
      disponibilités depuis les sources existantes du Pod.
- [x] `public/carnet.md` pour les possibles sans autre foyer, lisible comme du
      Markdown simple et mappé vers `shared-carnet.md` dans Albert.
- [x] Type de document « Réalisation » (question, lieu, ressources, déroulé,
      apprentissages) et carte dédiée sur l’accueil.
- [x] Verbe `reveal` (icône 🌱, route `/carnet`) composant exploration,
      personnes et carnet, sans dépendance obligatoire à Albert.
- [x] Aucun points, karma, score de contribution ni registre de mérite ; les
      signatures prouvent l’auteur, jamais sa valeur.
- [x] Tests unitaires et E2E du carnet, de la révélation, des réalisations et
      des libellés d’accueil dans les quatre langues.

### Internationalisation FR/EN/ES/DE
- [x] `vue-i18n`, messages centralisés, sélecteur de langue persistant.
- [x] Détection de la langue du navigateur.
- [x] Dates et nombres localisés avec `Intl`.
- [x] Métadonnées, manifest PWA et messages d'erreur localisés.
- [x] Réponse du chat dans la langue de la question.
- [x] Tests E2E des vues principales en anglais, espagnol et allemand.

### Signature LD des messages
- [x] Service réutilisable `src/services/messageSignature.js` (ECDSA P-256 /
      ES256, preuve `JsonWebSignature2020` dans le frontmatter Markdown).
- [x] Clé privée conservée dans `localStorage` par WebID, clé publique JWK
      publiée dans le profil (`security#publicKeyJwk`) et lue en publique.
- [x] Signature automatique à l'envoi avec `senderWebId` ; échec explicite
      plutôt qu'un envoi silencieusement non signé.
- [x] Badge d'authenticité dans l'inbox : `verified`, `unsigned`, `invalid`,
      `unknownKey`, `unavailable` (FR/EN/ES/DE).
- [x] Tests unitaires de la preuve, des rotations et des statuts, et tests E2E
      du badge vérifié, non signé, à clé absente et à clé remplacée.

### Matching besoins ↔ compétences
- [x] Scoring pur et réutilisable dans `src/services/matching.js` (aucun i18n, réseau ou store).
- [x] Amis pertinents affichés dans la page **Découverte** avec contact direct.
- [x] Matching ajouté aux suggestions de contacts du chat quand un besoin est actif.
- [x] Suggestions Albert et correspondances de compétences fusionnées sans doublon.
- [x] Tests unitaires et E2E FR/EN du matching.

### Modération légère
- [x] Blocage local d'un expéditeur et filtrage de ses messages dans l'inbox.
- [x] Signalement local d'un message, sans écriture dans le Pod.
- [x] Limite de taille des messages (4000 caractères) à l'envoi.
- [x] Limite de 10 messages par fenêtre de 10 minutes, appliquée à l'envoi.
- [x] Plafond explicite de 50 messages traités par lecture d'inbox.
- [x] Tests unitaires et E2E du blocage, du signalement et des limites.

### Historique et réindexation planifiée
- [x] Historique local des exécutions (date, origine, périmètre, succès, échecs).
- [x] Affichage et effacement de l'historique dans la page **Index**.
- [x] Réindexation ciblée des seuls fichiers obsolètes ou non indexés.
- [x] Réindexation planifiée opt-in au chargement, avec intervalle configurable.
- [x] L'historique (y compris les exécutions manuelles) empêche deux réindexations trop proches.
- [x] Aucune écriture Albert tant que l'option n'est pas activée explicitement.

### Expérience utilisateur
- [x] Notifications non bloquantes à la place des `alert()`.
- [x] Confirmations accessibles à la place de `confirm()`.
- [x] Panneau de sources repliable dans le chat.
- [x] Visualiseur de document dans le chat (sources et liens cités).
- [x] Filtrage des sources réellement citées et remplacement des « Document N » par les titres.
- [x] Élargissement des candidats et re-ranking Albert (`openweight-rerank`).
- [x] Déduplication par document et filtre de pertinence LLM (`openweight-small`) pour corriger la domination des documents longs.
- [x] Suggestions de contacts à partir du besoin actif.
- [x] Messages d'erreur orientés utilisateur (`getUserFacingError`).
- [x] Mode clair / sombre avec préférence système et mémorisation.
- [x] Sélection de la collection Albert depuis le chat.

### Navigateur de Pod
- [x] Fil d'Ariane et navigation dans les sous-conteneurs.
- [x] Création de dossiers.
- [x] Déplacement vers n'importe quel dossier via un sélecteur de dossier.
- [x] Presse-papiers Couper / Copier / Coller (copier = fork).
- [x] Réindexation automatique après déplacement, ou signalement si l'index doit être mis à jour.
- [x] Upload binaire et aperçus (images, PDF, audio, vidéo).
- [x] Partage ciblé d'une ressource avec un WebID (WAC/ACP).
- [x] Filtre, tri par nom / date / taille / type (croissant ou décroissant) et métadonnées.
- [x] Multi-sélection et suppression groupée.
- [x] Glisser-déposer d'un fichier vers un dossier.
- [x] Renommage et suppression récursive de dossiers (copie/suppression, réindexation Albert best-effort).
- [x] Vue grille avec vignettes des images.
- [x] Visualiseur de document intégré.
- [x] Interface mobile-first : lignes tactiles, FAB, bottom sheets, modales.
- [x] Saisie du WebID dans l'interface.
- [x] Lecture des listes sans cache HTTP.

### Réseau d'échanges
- [x] Découverte de l'inbox Solid depuis le WebID.
- [x] Envoi de messages Markdown dans l'inbox d'un utilisateur.
- [x] Page **Messages** pour lire les messages reçus.
- [x] Bouton **Contacter** sur les besoins partagés.
- [x] Bouton **Contacter** sur les documents trouvés dans le chat.
- [x] Lien vers la ressource concernée dans le formulaire de contact et les messages.
- [x] Réponse à un message depuis l'inbox.
- [x] Fils de discussion.
- [x] Badge de messages non lus dans la navigation.
- [x] Rafraîchissement automatique et notification des nouveaux messages (polling).

### Découverte des amis
- [x] Lecture des amis déclarés avec `foaf:knows` dans le profil WebID.
- [x] Résolution du stockage Solid (`solid:storage`, `pim:storage`, `pim:space`).
- [x] Lecture des compétences (`schema:skills` / `schema:knowsAbout`, littérales ou via `solid:publicId`).
- [x] Lecture de `public/needs.md` et des ressources publiques de chaque ami.
- [x] Parcours récursif des sous-dossiers publics (profondeur 3, 100 ressources max).
- [x] Filtre, ouverture dans le visualiseur, contact et utilisation d'un besoin dans le chat.
- [x] Transmission des compétences de l'auteur au chat lors de l'utilisation d'un besoin.
- [x] Gestion des profils sans stockage, Pods inaccessibles et fichiers absents.
- [x] CRUD des amis (`foaf:knows`) et des compétences (`schema:skills`) dans le profil WebID.
- [x] Gestion des conflits d'écriture (nouvelle tentative sur ETag obsolète).

### État de l'index Albert
- [x] Liste des fichiers indexables du dossier public, y compris les sous-dossiers.
- [x] Statut à jour / obsolète / non indexé / vide / à vérifier.
- [x] Comparaison par hash du contenu (cache local), avec repli sur les dates Pod/Albert.
- [x] La taille Albert n'est pas comparable à la taille du fichier Pod.
- [x] Seuls les fichiers du dossier public sont affichés.
- [x] Réindexation individuelle, par sous-dossier ou complète du dossier public.
- [x] Option de vérification approfondie par hash, activée par défaut.
- [x] Progression et résumé des succès / échecs.

### Cohérence du Pod
- [x] Analyse des ressources texte du Pod.
- [x] Détection des doublons exacts, contenus proches et noms identiques.
- [x] Suggestions de réorganisation sans action automatique.
- [x] Aperçu du contenu des ressources signalées.

### Recherche globale
- [x] Recherche dans les noms de fichiers du Pod.
- [x] Recherche dans le contenu indexé Albert.
- [x] Historique des recherches.
- [x] Ouverture des résultats dans le visualiseur et contact des auteurs.

### Qualité
- [x] Tests unitaires, tests d'intégration du proxy, tests E2E.
- [x] CI GitHub Actions.
- [x] Découpage du bundle et chargement paresseux des vues.

### Documentation
- [x] README fonctionnel mis à jour (structure, services, tests, déploiement).
- [x] Architecture détaillée dans `docs/ARCHITECTURE.md` (flux, contrats, configuration).
- [x] Guide de réutilisation dans `docs/REUSE.md` (briques, exemples, checklist).

## Prochaines étapes

### P1 — Valeur immédiate (terminé)

#### 1. Matching compétences ↔ besoins — terminé
- [x] Calculer un score de correspondance entre le besoin actif et les compétences des amis.
- [x] Afficher les amis les plus pertinents dans la page **Découverte** et proposer de les contacter.
- [x] Proposer ce matching dans le chat lorsqu'un besoin actif est utilisé.
- [x] Extraire le scoring dans une fonction pure réutilisable (`src/services/matching.js`).
**Faisabilité : élevée. Complexité : faible. Risque : faible (lecture seule).**

#### 2. Historique des réindexations — terminé
- [x] Conserver les dernières exécutions (date, périmètre, succès, échecs).
- [x] Afficher l'historique dans la page **Index**.
- [x] Utiliser cet historique pour éviter deux réindexations trop rapprochées.
**Faisabilité : élevée. Complexité : faible.**

#### 3. Réindexation planifiée (opt-in) — terminé
- [x] Réindexer au chargement si l'index est obsolète depuis un délai configurable.
- [x] Ajouter un réglage explicite d'activation et de fréquence.
- [x] Respecter l'historique pour ne pas réindexer deux fois la même période.
**Faisabilité : élevée. Complexité : moyenne.** Écritures Albert : doit rester
désactivable.

### P2 — Ouverture et échelle

#### 4. Modération légère — terminé
- [x] Bloquer un expéditeur (filtre local des inbox).
- [x] Signaler un message.
- [x] Limiter la taille des messages et le nombre de messages par fenêtre.
**Faisabilité : moyenne. Complexité : moyenne.** Le filtrage reste local : un
blocage réel de l'écriture dépend des ACL et des politiques du fournisseur de Pod.

#### 5. Multi-Pod / multi-compte — terminé
- [x] Sélecteur de compte dans la page **Pod** pour changer de WebID.
- [x] Conservation des besoins personnels et du besoin actif (`localStorage`)
  lors d'un changement de compte.
- [x] Effacement uniquement de l'état lié au Pod (besoins partagés, URL de
  synchronisation, découverte, cache de profil).
- [x] Comparaison des dossiers publics de plusieurs Pods dans la page
  **Cohérence**, avec provenance affichée par document.
- [x] Résolution publique de la racine des Pods via le profil `foaf`/`solid`.
- [x] Tests unitaires et E2E FR/EN du changement de compte et de la comparaison.
**Faisabilité : élevée. Complexité : moyenne.** Le changement de compte réel
redemande une authentification OIDC ; le filtrage multi-Pod reste limité aux
dossiers publics.

### Quick wins

#### 6. Nouvelles langues — espagnol et allemand terminés
- [x] Ajout de l'espagnol dans `src/i18n/messages.es.js`, branché dans `messages.js`.
- [x] Ajout de l'allemand dans `src/i18n/messages.de.js`, branché dans `messages.js`.
- [x] Sélecteur de langue généré depuis `SUPPORTED_LOCALES` (FR, EN, ES, DE).
- [x] Détection `es` et `de` depuis le navigateur et dans les questions du chat.
- [x] Libellés du chat, manifest PWA et tests unitaires/E2E en espagnol et en allemand.
- [ ] Ajouter d'autres langues (italien, etc.) avec la même structure.
**Faisabilité : élevée. Complexité : faible.** Peu de valeur stratégique mais
très faible risque : il suffit de copier la structure des clés FR et de
fournir un manifest localisé.

### P3 — Conditionnel

#### 7. Mode hors ligne avancé — terminé (opt-in)
- [x] Cache local des listes et documents récents (`src/services/offline.js`).
- [x] Repli explicite sur le cache quand le réseau est coupé.
- [x] File d'attente des écritures Solid et rejeu manuel, avec conflits
      détectés par empreinte et arbitrage explicite (forcer ou conserver la
      version distante).
- [x] Contrôle opt-in dans la page **Pod**, état affiché en FR/EN/ES/DE.
- [x] Cache et file séparés par WebID, vidés lors d'un changement de compte.
- [x] Tests unitaires du cache/rejeu et tests E2E de lecture, rejeu et conflit.
**Faisabilité : moyenne. Complexité : élevée.** Le mode reste désactivé par
défaut : il n'est utile que si un usage mobile confirmé le justifie. Les
conflits sont signalés, jamais résolus automatiquement.

#### 8. Signature LD / authenticité des messages — terminé
- [x] Vérifier cryptographiquement l'expéditeur d'un message.
- [x] Publier la clé publique dans le profil WebID et détecter les rotations.
- [x] Afficher un statut d'authenticité explicite (jamais « vérifié » par défaut).
**Faisabilité : moyenne. Complexité : élevée.** La vérification reste
indépendante de l'interface et des services Solid pour être réutilisable.

### Hors périmètre

#### 9. Notifications email
Nécessite un service serveur avec consentement et stockage d'adresses email.
À éviter tant que le modèle reste 100 % Solid.

## Contraintes du réseau d'échanges

- **Écriture dans l'inbox** : le destinataire doit autoriser l'ajout public ou
  authentifié (`acl:Append`). Sinon l'envoi échoue avec une erreur de permission.
- **Pas d'accusé de lecture** : Solid ne fournit pas de statut « lu ». Le suivi
  des non-lus reste local.
- **Pas de temps réel garanti** : le polling est utilisé par défaut ; SSE dépend
  du support du serveur Solid.
- **Identité** : l'expéditeur est déclaré dans le message et authentifié par
  une signature ES256 vérifiée avec la clé publique de son profil. Les messages
  non signés, invalides ou dont la clé est absente sont signalés comme tels.
- **Anti-spam** : l'application fournit un filtre local (blocage, signalement,
  limites d'envoi) ; un vrai anti-spam reste à traiter côté Pod (rate limiting,
  listes de blocage) ou via un service de modération.
- **WAC/ACP** : le partage ciblé dépend du modèle de contrôle d'accès du Pod.
  Certains serveurs peuvent refuser ou nécessiter une configuration différente.
- **Annuaire global** : non implémenté. La découverte se limite aux WebID
  déclarés avec `foaf:knows` dans le profil de l'utilisateur ; les ressources
  doivent être publiées dans le conteneur `public/` de l'ami.

## Prochaines priorités recommandées

1. **Cartes personne/sujet** — étendre la barre contextuelle au-delà des
   ressources et brancher les verbes directement dans ces vues.
2. **Canaux Solid Notifications** — ajouter des implémentations de canaux
   (WebSocket/SSE) au-delà de la découverte, de l’abonnement et du polling.
3. **Carnet partagé** — relire les carnets publics des amis pour révéler des
   possibles à plusieurs, sans jamais agréger des personnes en classement.
4. **Autres langues** — uniquement si un besoin utilisateur est confirmé.
5. **Séparation physique** — uniquement si un besoin concret apparaît (voir
   phase 6 de la roadmap).

Le P1 (matching, historique et réindexation planifiée), la modération légère,
le multi-Pod du P2, l'espagnol, l'allemand, le mode hors ligne opt-in, la
signature LD et les valeurs non marchandes (carnet, réalisations, verbe
`reveal`) sont terminés et couverts par des tests unitaires et E2E. La nouvelle
orientation n’est pas une séparation en applis, mais une couche d’actions
composables au-dessus des mêmes données du Pod.
