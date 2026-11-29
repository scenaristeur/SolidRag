# Backlog

Légende : **P0** = critique, **P1** = forte valeur, **P2** = confort,
**P3** = conditionnel. La faisabilité est indiquée pour un déploiement Solid réel
(hors mock).

## Terminé récemment

### Internationalisation FR/EN
- [x] `vue-i18n`, messages centralisés, sélecteur de langue persistant.
- [x] Détection de la langue du navigateur.
- [x] Dates et nombres localisés avec `Intl`.
- [x] Métadonnées, manifest PWA et messages d'erreur localisés.
- [x] Réponse du chat dans la langue de la question.
- [x] Tests E2E des vues principales en anglais.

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

### P1 — Valeur immédiate

#### 1. Matching compétences ↔ besoins
- [ ] Calculer un score de correspondance entre le besoin actif et les compétences des amis.
- [ ] Afficher les amis les plus pertinents dans la page **Découverte** et proposer de les contacter.
- [ ] Proposer ce matching dans le chat lorsqu'un besoin actif est utilisé.
- [ ] Extraire le scoring dans une fonction pure réutilisable (`src/services/matching.js`).
**Faisabilité : élevée. Complexité : faible. Risque : faible (lecture seule).**

#### 2. Historique des réindexations
- [ ] Conserver les dernières exécutions (date, périmètre, succès, échecs).
- [ ] Afficher l'historique dans la page **Index**.
- [ ] Utiliser cet historique pour éviter deux réindexations trop rapprochées.
**Faisabilité : élevée. Complexité : faible.**

#### 3. Réindexation planifiée (opt-in)
- [ ] Réindexer au chargement si l'index est obsolète depuis un délai configurable.
- [ ] Ajouter un réglage explicite d'activation et de fréquence.
- [ ] Respecter l'historique pour ne pas réindexer deux fois la même période.
**Faisabilité : élevée. Complexité : moyenne.** Écritures Albert : doit rester
désactivable.

### P2 — Ouverture et échelle

#### 4. Modération légère
- [ ] Bloquer un expéditeur (filtre local des inbox).
- [ ] Signaler un message.
- [ ] Limiter la taille des messages et le nombre de messages par fenêtre.
**Faisabilité : moyenne. Complexité : moyenne.** Dépend des ACL et des
politiques du fournisseur de Pod.

#### 5. Multi-Pod / multi-compte
- [ ] Changer de Pod sans perdre les besoins locaux.
- [ ] Comparer les documents de plusieurs Pods.
**Faisabilité : élevée. Complexité : moyenne.**

### Quick wins

#### 6. Nouvelles langues
- [ ] Ajouter l'espagnol, l'allemand, etc. via `src/i18n/messages.js`.
**Faisabilité : élevée. Complexité : faible.** Peu de valeur stratégique mais
très faible risque.

### P3 — Conditionnel

#### 7. Mode hors ligne avancé
- [ ] Mise en cache des listes et documents récents.
- [ ] File d'attente des écritures hors ligne.
**Faisabilité : moyenne. Complexité : élevée.** Conflits d'écriture Solid à
gérer explicitement. À faire seulement si l'usage mobile le demande.

#### 8. Signature LD / authenticité des messages
- [ ] Vérifier cryptographiquement l'expéditeur d'un message.
**Faisabilité : moyenne. Complexité : élevée.** Utile surtout si le réseau
s'ouvre à des inconnus.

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
- **Identité** : l'expéditeur est déclaré dans le message, mais l'authenticité
  repose sur la signature/les ACL du Pod. Une vérification cryptographique
  (signature LD) serait une évolution P3.
- **Anti-spam** : à traiter côté Pod (rate limiting, listes de blocage) ou via
  un service de modération.
- **WAC/ACP** : le partage ciblé dépend du modèle de contrôle d'accès du Pod.
  Certains serveurs peuvent refuser ou nécessiter une configuration différente.
- **Annuaire global** : non implémenté. La découverte se limite aux WebID
  déclarés avec `foaf:knows` dans le profil de l'utilisateur ; les ressources
  doivent être publiées dans le conteneur `public/` de l'ami.

## Prochaines priorités recommandées

1. **Matching compétences ↔ besoins** — valeur immédiate, lecture seule, réutilisable.
2. **Historique des réindexations** — observabilité avant automatisation.
3. **Réindexation planifiée opt-in** — fraîcheur du RAG sans écriture surprise.
4. **Modération légère** — avant une ouverture plus large du réseau.
5. **Multi-Pod** — changer de Pod et comparer les corpus.
6. **Nouvelles langues** — quick win, à faire quand le cœur est stabilisé.
7. **Mode hors ligne avancé** — conditionnel à un usage mobile confirmé.
