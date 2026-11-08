/**
 * Messages de l'interface (français / anglais).
 *
 * Le chat conserve sa propre détection de langue pour répondre dans la langue
 * de la question ; cette configuration ne concerne que l'interface.
 */
export const messages = {
  fr: {
    app: {
      title: 'Solid-Albert Bridge',
      skipToContent: 'Aller au contenu principal',
      nav: {
        home: 'Accueil',
        pod: 'Mon Pod',
        chat: 'Chat RAG',
        needs: 'Mes Besoins',
        inbox: 'Messages',
        index: 'Index',
        coherence: 'Cohérence',
        search: 'Recherche',
        discover: 'Découverte',
        unread: '{count} message(s) non lu(s)',
        label: 'Navigation principale'
      },
      footer: 'Application combinant Solid Protocol et Albert RAG',
      description: 'Publier des documents sur Solid et les interroger avec Albert RAG',
      language: 'Langue',
      themeToggle: 'Changer de thème'
    },
    common: {
      cancel: 'Annuler',
      close: 'Fermer',
      confirm: 'Confirmer',
      delete: 'Supprimer',
      save: 'Enregistrer',
      refresh: 'Actualiser',
      loading: 'Chargement…',
      retry: 'Réessayer',
      anonymous: 'Anonyme'
    },
    errors: {
      proxyUnreachable: 'Proxy Albert injoignable sur {url}. Vérifiez que « npm run dev:proxy » est démarré. ({error})',
      searchFailed: 'Erreur de recherche ({status})',
      generationFailed: 'Erreur de génération ({status})',
      indexingFailed: 'Erreur d\'indexation ({status})',
      listDocumentsFailed: 'Erreur lors de la liste des documents ({status})',
      unpublishFailed: 'Erreur de dépublication ({status})',
      contentRequired: 'Le contenu du document est requis.',
      fileNameRequired: 'Le nom du fichier est requis.',
      invalidCollection: 'Identifiant de collection Albert invalide.',
      notConnected: 'Non connecté',
      noWebId: 'Aucun WebID : êtes-vous connecté ?',
      noStorage: 'Aucun stockage (storage) déclaré dans le WebID.',
      profileNotFound: 'WebID introuvable dans le document de profil.',
      noOidcIssuer: 'Aucun oidcIssuer déclaré dans le WebID fourni.',
      writeFailed: 'Écriture impossible ({status} {statusText})',
      deleteFailed: 'Suppression impossible ({status} {statusText})',
      loginRequired: 'Connectez-vous à votre Pod pour enregistrer un besoin.',
      needsPublishFailed: 'Publication Markdown impossible : {error}',
      needsIndexFailed: 'Indexation Albert impossible : {error}',
      inboxNotFound: 'Aucune inbox trouvée pour ce profil.',
      messageRequired: 'Le message ne peut pas être vide.',
      sharingInvalid: 'Renseignez une ressource et un WebID.',
      sharingForbidden: 'Vous n\'avez pas la permission de modifier les accès de cette ressource.',
      network: 'Le service est injoignable. Vérifiez votre connexion et que le proxy est démarré.',
      unauthorized: 'Vous n\'êtes pas autorisé. Reconnectez-vous à votre Pod.',
      forbidden: 'Accès refusé. Vérifiez les permissions de la ressource.',
      notFound: 'Ressource introuvable.',
      conflict: 'Un conflit existe déjà avec cette ressource.',
      albertUnavailable: 'Le service Albert n\'est pas disponible. Vérifiez la configuration du proxy.',
      unknown: 'Une erreur inattendue est survenue.'
    },
    home: {
      title: 'Bienvenue sur Solid-Albert Bridge',
      intro: 'Cette application combine les technologies Solid Protocol et Albert RAG pour vous permettre de publier vos documents sur des Pods décentralisés et de les interroger via une recherche sémantique.',
      features: {
        publishTitle: '✨ Publier sur Solid',
        publishText: 'Stockez vos documents dans des Pods personnels décentralisés',
        searchTitle: '🔍 Recherche Sémantique',
        searchText: 'Utilisez Albert RAG pour trouver des informations pertinentes',
        needsTitle: '🗣️ Vos Besoins',
        needsText: 'Exprimez vos besoins en vos propres mots et partagez-les'
      },
      cta: {
        pod: 'Accéder à mon Pod',
        chat: 'Commencer le chat RAG',
        needs: 'Mes besoins'
      }
    },
    pod: {
      title: 'Gestion de mon Pod Solid',
      login: {
        title: 'Connectez-vous à votre Pod',
        hint: 'L\'authentification est réalisée via Solid OIDC sur votre fournisseur de Pod.',
        webId: 'WebID',
        webIdPlaceholder: 'https://votre-pod.example/profile/card#me',
        webIdHint: 'Laissez vide pour utiliser le WebID configuré dans l\'application.',
        submit: 'Se connecter avec Solid',
        redirecting: 'Redirection vers l\'identité…'
      },
      connectedAs: 'Connecté en tant que :',
      logout: 'Déconnexion',
      actions: {
        title: 'Actions',
        create: 'Créer un nouveau document',
        refresh: 'Actualiser les conteneurs',
        more: 'Actions pour {name}',
        titleFor: 'Actions : {name}'
      },
      new: {
        action: 'Nouveau',
        title: 'Créer…'
      },
      error: {
        title: 'Impossible de charger votre Pod',
        hint: 'Vérifiez que vous êtes bien connecté et que votre Pod est accessible. Cliquez sur « Actualiser les conteneurs » pour réessayer.'
      },
      create: {
        title: 'Créer un nouveau document',
        documentTitle: 'Titre :',
        titlePlaceholder: 'Entrez le titre du document',
        content: 'Contenu :',
        contentPlaceholder: 'Entrez le contenu du document',
        share: 'Partager avec d\'autres utilisateurs',
        submit: 'Créer le document'
      },
      edit: {
        title: 'Modifier le document',
        documentTitle: 'Titre :',
        titlePlaceholder: 'Titre du document',
        content: 'Contenu :',
        contentPlaceholder: 'Contenu Markdown',
        uri: 'URI :',
        author: 'Auteur :',
        date: 'Date :',
        parent: 'Parent :',
        forks: 'Forks :'
      },
      fork: {
        title: 'Forker le document',
        source: 'Source :',
        forkTitle: 'Titre du fork :',
        forkTitlePlaceholder: 'Titre du fork',
        container: 'Conteneur cible :',
        currentContainer: 'Conteneur courant',
        podRoot: 'Racine du Pod',
        submit: 'Créer le fork'
      },
      containers: {
        title: 'Conteneurs',
        view: 'Voir les ressources',
        folder: 'Dossier'
      },
      breadcrumbs: {
        label: 'Fil d\'Ariane',
        root: 'Racine du Pod'
      },
      subcontainers: 'Sous-conteneurs',
      folders: {
        create: 'Créer un dossier',
        name: 'Nom du dossier :',
        placeholder: 'Exemple : projets',
        submit: 'Créer le dossier',
        actions: 'Actions pour le dossier {name}',
        open: 'Ouvrir',
        rename: 'Renommer le dossier',
        renameTitle: 'Renommer le dossier',
        renameLabel: 'Nouveau nom :',
        renameSubmit: 'Renommer',
        delete: 'Supprimer le dossier',
        deleteConfirmTitle: 'Supprimer le dossier',
        deleteConfirmMessage: 'Supprimer définitivement le dossier « {name} » et tout son contenu du Pod et d\'Albert ?',
        renamed: 'Dossier renommé : {url}',
        renameError: 'Impossible de renommer le dossier : {error}',
        exists: 'Un dossier portant ce nom existe déjà.',
        sameName: 'Le nouveau nom est identique au nom actuel.',
        deleted: 'Dossier supprimé : {name}',
        deleteError: 'Impossible de supprimer le dossier {name} : {error}',
        deleteUnpublishFailed: 'Certaines ressources du dossier n\'ont pas pu être retirées d\'Albert ({count}).',
        reindexWarning: 'Dossier renommé, mais la réindexation Albert de {count} fichier(s) a échoué : {error}',
        reindexUnknown: 'Dossier renommé, mais le statut d\'indexation Albert n\'a pas pu être vérifié : {error}. Réindexez les fichiers si nécessaire.',
        reindexed: 'Dossier renommé et {count} fichier(s) réindexé(s) dans Albert.',
        notIndexed: 'Dossier renommé. Aucun fichier du dossier n\'était indexé dans Albert.'
      },
      upload: {
        action: 'Importer un fichier',
        success: '{count} fichier(s) importé(s).',
        partial: '{imported} fichier(s) importé(s), {failed} échec(s).'
      },
      share: {
        action: 'Partager',
        title: 'Partager la ressource',
        webId: 'WebID du destinataire',
        webIdPlaceholder: 'https://pod.example/profile/card#me',
        read: 'Autoriser la lecture',
        hint: 'Le destinataire pourra lire cette ressource depuis son Pod.',
        submit: 'Partager',
        success: 'Ressource partagée avec {webId}.',
        error: 'Impossible de partager la ressource : {error}'
      },
      move: {
        action: 'Déplacer',
        title: 'Déplacer la ressource',
        target: 'Conteneur cible :',
        submit: 'Déplacer',
        reindex: 'Réindexer dans Albert après le déplacement',
        forkWarning: 'Les liens parent/fork existants ne sont pas réécrits.',
        exists: 'Une ressource portant ce nom existe déjà dans le conteneur cible.',
        same: 'La ressource est déjà dans ce conteneur.',
        moved: 'Ressource déplacée : {url}',
        error: 'Impossible de déplacer {name} : {error}',
        readError: 'Impossible de lire la ressource à déplacer : {error}'
      },
      view: {
        label: 'Affichage',
        list: 'Vue liste',
        grid: 'Vue grille'
      },
      sort: {
        label: 'Trier par',
        name: 'Nom',
        date: 'Date',
        size: 'Taille',
        type: 'Type',
        asc: 'Ordre croissant',
        desc: 'Ordre décroissant'
      },
      selection: {
        enter: 'Sélectionner des ressources',
        exit: 'Quitter la sélection',
        count: '{count} sélectionnée(s)',
        selectAll: 'Tout sélectionner',
        clear: 'Tout désélectionner',
        delete: 'Supprimer la sélection',
        confirmTitle: 'Supprimer la sélection',
        confirmMessage: 'Supprimer définitivement {count} ressource(s) du Pod et d\'Albert ?',
        deleted: '{count} ressource(s) supprimée(s).',
        partial: '{deleted} ressource(s) supprimée(s), {failed} échec(s).',
        indexWarning: 'Certaines ressources n\'ont pas pu être retirées d\'Albert ({count}).',
        select: 'Sélectionner {name}'
      },
      drag: {
        dropHere: 'Déposer dans {name}'
      },
      filter: {
        placeholder: 'Filtrer les ressources…',
        empty: 'Aucune ressource ne correspond au filtre.'
      },
      folderPicker: {
        title: 'Choisir un dossier',
        parent: 'Dossier parent',
        root: 'Racine du Pod',
        select: 'Déplacer ici',
        empty: 'Aucun sous-dossier.',
        loadError: 'Impossible de charger les dossiers : {error}'
      },
      clipboard: {
        cut: 'Couper',
        copy: 'Copier',
        paste: 'Coller ici',
        cancel: 'Annuler',
        cutNotice: 'À déplacer : {name}',
        copyNotice: 'À copier : {name}',
        sameContainer: 'Choisissez un autre dossier pour coller.',
        pasted: 'Ressource collée : {url}',
        pasteError: 'Impossible de coller la ressource : {error}',
        forkTitle: '{name} (fork)',
        copyTitle: '{name} (copie)'
      },
      meta: {
        modified: 'Modifié le {date}',
        size: '{size}'
      },
      resources: {
        title: 'Ressources dans {name}',
        refresh: 'Rafraîchir ce conteneur',
        empty: 'Ce conteneur est vide.',
        view: 'Voir le contenu',
        edit: 'Modifier',
        fork: 'Forker',
        reindex: 'Réindexer',
        unpublish: 'Dépublier',
        delete: 'Supprimer'
      },
      notifications: {
        selectContainer: 'Sélectionnez d\'abord un conteneur (via « Voir les ressources »).',
        noWebId: 'Impossible de déterminer votre WebID : reconnectez-vous à votre Pod.',
        createError: 'Impossible de créer le document sur le Pod : {error}',
        created: 'Document créé et indexé dans Albert : {url}',
        createdNotIndexed: 'Document créé sur le Pod : {url}',
        albertIndexFailed: 'Le document est bien enregistré sur le Pod, mais son indexation Albert a échoué : {error}',
        notShared: 'Document enregistré sur le Pod uniquement (non partagé dans Albert).',
        readError: 'Impossible de lire le fichier : {error}',
        reindexWarning: 'Document réindexé, mais les anciennes versions suivantes n\'ont pas pu être supprimées : {ids}',
        reindexed: 'Document réindexé dans Albert : {name}',
        reindexError: 'Impossible de réindexer {name} : {error}',
        editReadError: 'Impossible de lire le document : {error}',
        editError: 'Impossible de modifier le document sur le Pod : {error}',
        edited: 'Document modifié et réindexé dans Albert : {url}',
        editedNotIndexed: 'Document modifié sur le Pod : {url}',
        editReindexFailed: 'Le document est modifié sur le Pod, mais sa réindexation Albert a échoué : {error}',
        forkReadError: 'Impossible de lire le document à forker : {error}',
        forkError: 'Impossible de créer le fork sur le Pod : {error}',
        forked: 'Fork créé et indexé dans Albert : {url}',
        forkedNotIndexed: 'Fork créé sur le Pod : {url}',
        forkReindexFailed: 'Le fork est créé sur le Pod, mais sa réindexation Albert a échoué : {error}',
        unpublished: 'Document retiré d\'Albert ({count} version(s)) : {name}',
        notPublished: 'Aucune version Albert trouvée pour : {name}',
        unpublishError: 'Impossible de dépublier {name} : {error}',
        deleteConfirmTitle: 'Supprimer le document',
        deleteConfirmMessage: 'Supprimer définitivement « {name} » du Pod et d\'Albert ?',
        deleted: 'Document supprimé du Pod et d\'Albert : {url}',
        deletedNotUnpublished: 'Document supprimé du Pod : {url}',
        deleteUnpublishFailed: 'La suppression dans Albert a échoué : {error}',
        deleteError: 'Impossible de supprimer {name} : {error}',
        loadContainerError: 'Impossible de charger ce conteneur : {error}',
        folderNameRequired: 'Saisissez un nom de dossier.',
        folderCreated: 'Dossier créé : {url}',
        folderError: 'Impossible de créer le dossier : {error}',
        moveReindexFailed: 'La ressource a été déplacée, mais sa réindexation Albert a échoué : {error}',
        moveNotIndexed: 'Document déplacé. Il n\'est pas indexé dans Albert ; utilisez « Réindexer » pour l\'ajouter.',
        moveIndexUnknown: 'Document déplacé, mais son statut d\'indexation n\'a pas pu être vérifié : {error}. Utilisez « Réindexer » si nécessaire.'
      }
    },
    chat: {
      title: 'Chat RAG avec Albert',
      activeNeed: 'Besoin actif :',
      removeActiveNeed: 'Retirer',
      settings: {
        relevance: 'Pertinence',
        relevanceExtended: 'Étendue',
        relevanceDirect: 'Directe',
        method: 'Méthode',
        methodHybrid: 'Hybride',
        methodSemantic: 'Sémantique',
        methodLexical: 'Lexicale',
        documents: 'Documents',
        rerank: 'Reclasser les résultats',
        llmFilter: 'Filtrer par pertinence (LLM)',
        filters: 'Filtres',
        hideFilters: 'Masquer les filtres',
        author: 'Auteur (WebID)',
        uri: 'URI du document',
        date: 'Date',
        reset: 'Réinitialiser',
        collection: 'Collection Albert',
        collectionId: 'ID de collection',
        collectionPlaceholder: 'Ex. 347486',
        resolveCollection: 'Résoudre',
        saveCollection: 'Enregistrer',
        collectionResolved: 'Collection résolue : {name} ({id})',
        collectionSaved: 'Collection Albert enregistrée : {id}',
        collectionError: 'Impossible de résoudre la collection : {error}',
        collectionCurrent: 'Collection actuelle : {id}',
        collectionHint: 'L\'identifiant est mémorisé dans ce navigateur.',
        hint: 'Directe : réponses strictement liées. Étendue : inclut les documents connexes.'
      },
      conversation: 'Conversation',
      you: 'Vous',
      assistant: 'Assistant',
      processing: 'Traitement en cours…',
      sources: 'Sources utilisées ({count})',
      suggestions: {
        title: 'Suggestions de contacts',
        show: 'Suggérer des contacts',
        hide: 'Masquer',
        empty: 'Aucune suggestion pour ce besoin.',
        error: 'Impossible de charger les suggestions : {error}',
        reasonDocuments: 'Des documents en lien avec votre besoin.',
        reasonNeeds: 'Un besoin partagé en lien avec le vôtre.',
        reasonBoth: 'Des documents et un besoin en lien avec votre besoin.'
      },
      question: 'Votre question',
      questionPlaceholder: 'Posez votre question...',
      send: 'Envoyer',
      howItWorks: 'Comment ça marche ?',
      howItWorksIntro: 'Cette fonctionnalité utilise Albert RAG pour rechercher des informations dans vos documents publiés sur Solid et vous fournir des réponses pertinentes.',
      howItWorksItems: {
        indexed: 'Les documents sont indexés automatiquement',
        semantic: 'La recherche sémantique trouve les contenus les plus pertinents',
        generated: 'Un modèle d\'IA génère une réponse basée sur le contexte trouvé'
      },
      greeting: 'Bonjour ! Je suis votre assistant RAG. Posez-moi une question sur vos documents Solid pour commencer.',
      steps: {
        searching: 'Recherche dans la collection…',
        analyzing: 'Analyse des documents…',
        generating: 'Génération de la réponse…'
      },
      error: 'Erreur lors du chat : {error}'
    },
    needs: {
      title: 'Mes Besoins Utilisateurs',
      intro: 'Exprimez vos besoins en vos propres mots et partagez-les avec la communauté. Ces besoins peuvent être utilisés pour améliorer les résultats de recherche et personnaliser votre expérience.',
      loginNotice: 'Connectez-vous à votre Pod pour enregistrer et partager vos besoins.',
      login: 'Se connecter',
      addTitle: 'Ajouter un nouveau besoin',
      describe: 'Décrivez votre besoin :',
      placeholder: 'Exemple : Trouver des informations sur les protocoles décentralisés...',
      share: 'Partager ce besoin avec la communauté',
      submit: 'Ajouter le besoin',
      personalTitle: 'Mes besoins personnels',
      empty: 'Aucun besoin enregistré. Commencez par en ajouter un !',
      sharedTitle: 'Besoins partagés par la communauté',
      sharedHint: 'Les besoins partagés sont écrits dans {file}. Ce même fichier Markdown est indexé dans la collection Albert : une seule liste, pas de doublon JSON.',
      sync: 'Synchroniser les besoins partagés',
      syncing: 'Synchronisation…',
      syncStatus: '{count} besoin(s) partagé(s) synchronisé(s) avec Albert le {date}.',
      emptyShared: 'Aucun besoin partagé par la communauté pour le moment.',
      discoverLink: 'Découvrir les besoins de mes amis',
      by: 'Par',
      shareAction: 'Partager',
      sharedAction: 'Partagé',
      unshare: 'Ne plus partager',
      use: 'Utiliser ce besoin',
      delete: 'Supprimer',
      deleteConfirmTitle: 'Supprimer le besoin',
      deleteConfirmMessage: 'Supprimer définitivement ce besoin ?',
      notifications: {
        addedShared: 'Besoin ajouté et partagé avec la communauté.',
        added: 'Besoin ajouté.',
        addError: 'Impossible d\'enregistrer le besoin : {error}',
        deleted: 'Besoin supprimé.',
        deleteError: 'Impossible de supprimer le besoin : {error}',
        shareError: 'Impossible de modifier le partage : {error}',
        synced: 'Besoins partagés synchronisés avec Albert.',
        syncError: 'Impossible de réindexer les besoins : {error}'
      }
    },
    discover: {
      title: 'Découverte',
      subtitle: 'Besoins et ressources publiques partagés par les amis déclarés dans votre profil Solid (foaf:knows).',
      refresh: 'Actualiser la découverte',
      filterPlaceholder: 'Filtrer les besoins et ressources…',
      loginNotice: 'Connectez-vous à votre Pod pour découvrir les besoins et ressources de vos amis.',
      login: 'Se connecter',
      noFriends: 'Aucun ami déclaré dans votre profil Solid.',
      noFriendsHint: 'Ajoutez des WebID avec foaf:knows dans votre profil ({webId}) pour découvrir leurs besoins et ressources publiques.',
      friendsTitle: 'Amis ({count})',
      friendCounts: '{needs} besoin(s) · {resources} ressource(s)',
      friendNoStorage: 'Aucun stockage Solid déclaré dans ce profil.',
      friendUnreachable: 'Profil ou Pod inaccessible : {error}',
      friendNeedsError: 'Besoins inaccessibles : {error}',
      friendResourcesError: 'Ressources inaccessibles : {error}',
      needsTitle: 'Besoins partagés par vos amis ({count})',
      noNeeds: 'Aucun besoin partagé trouvé chez vos amis.',
      resourcesTitle: 'Ressources publiées par vos amis ({count})',
      noResources: 'Aucune ressource publique trouvée chez vos amis.',
      noResults: 'Aucun résultat pour ce filtre.',
      openSource: 'Ouvrir la source',
      sourcePod: 'Pod de {name}',
      loadError: 'Impossible de charger la découverte : {error}',
      loadedAt: 'Dernière découverte : {date}'
    },
    inbox: {
      title: 'Messages',
      subtitle: 'Messages reçus dans votre inbox Solid.',
      empty: 'Aucun message pour le moment.',
      refresh: 'Actualiser',
      from: 'De',
      subject: 'Objet',
      noSubject: 'Sans objet',
      openProfile: 'Voir le profil',
      reply: 'Répondre',
      messagesCount: '{count} message(s)',
      contact: 'Contacter',
      relatedResource: 'Ressource concernée :',
      contactTitle: 'Contacter {name}',
      contactSubject: 'Objet :',
      contactSubjectPlaceholder: 'Proposition de collaboration',
      contactMessage: 'Message :',
      contactMessagePlaceholder: 'Bonjour, ...',
      send: 'Envoyer le message',
      sending: 'Envoi…',
      sent: 'Message envoyé à {name}.',
      sendError: 'Impossible d\'envoyer le message : {error}',
      loadError: 'Impossible de charger les messages : {error}',
      loginRequired: 'Connectez-vous à votre Pod pour consulter vos messages.'
    },
    index: {
      title: 'État de l’index Albert',
      subtitle: 'Compare les fichiers du dossier public de votre Pod avec les documents indexés dans Albert.',
      refresh: 'Actualiser',
      reindexAll: 'Réindexer tout le dossier public',
      reindexing: 'Réindexation…',
      progress: 'Réindexation {current}/{total}…',
      lastRun: 'Dernière vérification : {date}',
      loadError: 'Impossible de charger l’état de l’index : {error}',
      reindexSuccess: '{count} fichier(s) réindexé(s).',
      reindexWarning: '{count} fichier(s) réindexé(s), {failed} échec(s).',
      reindexError: 'Impossible de réindexer : {error}',
      empty: 'Aucun fichier indexable dans le dossier public.',
      loginRequired: 'Connectez-vous à votre Pod pour vérifier l’index.',
      summary: {
        total: 'Fichiers',
        upToDate: 'À jour',
        outdated: 'Obsolètes',
        missing: 'Non indexés',
        orphans: 'Hors Pod'
      },
      files: {
        title: 'Fichiers du dossier public'
      },
      file: {
        podModified: 'Pod : {date}',
        albertCreated: 'Albert : {date}',
        indexedAs: 'Indexé comme {name}',
        reindex: 'Réindexer'
      },
      status: {
        'up-to-date': 'À jour',
        outdated: 'Obsolète',
        missing: 'Non indexé',
        empty: 'Vide',
        unknown: 'À vérifier',
        orphan: 'Hors Pod'
      },
      reason: {
        'pod-newer': 'Fichier Pod plus récent que l’index.',
        'not-indexed': 'Aucun document Albert pour ce fichier.',
        'no-metadata': 'Métadonnées insuffisantes pour comparer.',
        'in-sync': 'Index synchronisé.',
        'no-shared-needs': 'Aucun besoin partagé à indexer.'
      },
      orphans: {
        title: 'Présents dans Albert mais absents du dossier public',
        empty: 'Aucun document orphelin.',
        hint: 'Document indexé sans fichier correspondant dans le dossier public.'
      }
    },
    coherence: {
      title: 'Cohérence du Pod',
      subtitle: 'Détecte les doublons, quasi-doublons et noms identiques dans vos ressources.',
      analyze: 'Analyser mon Pod',
      analyzing: 'Analyse…',
      progress: 'Analyse {current}/{total}…',
      intro: 'Lancez une analyse pour obtenir des suggestions de réorganisation.',
      empty: 'Aucune incohérence détectée.',
      loginRequired: 'Connectez-vous à votre Pod pour analyser sa cohérence.',
      loadError: 'Impossible d’analyser le Pod : {error}',
      open: 'Voir',
      hint: 'Suggestion : fusionner, renommer, déplacer ou archiver l’une des ressources.',
      summary: {
        files: 'Fichiers analysés',
        duplicates: 'Doublons exacts',
        similar: 'Contenus proches',
        sameName: 'Noms identiques'
      },
      suggestions: {
        title: 'Suggestions de réorganisation'
      },
      type: {
        duplicate: 'Doublon',
        similar: 'Contenu proche',
        'same-name': 'Même nom'
      },
      reason: {
        'same-content': 'Contenu identique.',
        'same-filename': 'Même nom de fichier dans deux dossiers.',
        'similar-title': 'Titres très proches.',
        'similar-content': 'Contenus très proches.'
      }
    },
    search: {
      title: 'Recherche globale',
      subtitle: 'Recherchez dans les noms de fichiers de votre Pod et dans le contenu indexé Albert.',
      placeholder: 'Rechercher un fichier ou un contenu…',
      submit: 'Rechercher',
      history: 'Recherches récentes :',
      clearHistory: 'Effacer',
      loginHint: 'Connectez-vous à votre Pod pour rechercher dans les noms de fichiers. La recherche de contenu reste disponible.',
      filesTitle: 'Fichiers du Pod ({count})',
      contentTitle: 'Contenu indexé ({count})',
      noResults: 'Aucun résultat.',
      loadError: 'Impossible de lancer la recherche : {error}',
      view: 'Voir',
      contact: 'Contacter'
    },
    redirect: {
      title: 'Connexion en cours…',
      pending: 'Finalisation de l\'authentification Solid, veuillez patienter.',
      cancelled: 'Authentification annulée ou non reconnue.',
      error: 'Échec de l\'authentification Solid : {error}'
    },
    viewer: {
      document: 'Document',
      loading: 'Chargement du document…',
      loadError: 'Impossible de charger le document : {error}',
      openSource: 'Ouvrir la source',
      close: 'Fermer',
      closeLabel: 'Fermer le document'
    },
    toasts: {
      close: 'Fermer la notification : {message}'
    },
    confirm: {
      title: 'Confirmation',
      confirm: 'Confirmer',
      cancel: 'Annuler'
    }
  },

  en: {
    app: {
      title: 'Solid-Albert Bridge',
      skipToContent: 'Skip to main content',
      nav: {
        home: 'Home',
        pod: 'My Pod',
        chat: 'RAG Chat',
        needs: 'My Needs',
        inbox: 'Messages',
        index: 'Index',
        coherence: 'Coherence',
        search: 'Search',
        discover: 'Discover',
        unread: '{count} unread message(s)',
        label: 'Main navigation'
      },
      footer: 'Application combining Solid Protocol and Albert RAG',
      description: 'Publish documents on Solid and search them with Albert RAG',
      language: 'Language',
      themeToggle: 'Toggle theme'
    },
    common: {
      cancel: 'Cancel',
      close: 'Close',
      confirm: 'Confirm',
      delete: 'Delete',
      save: 'Save',
      refresh: 'Refresh',
      loading: 'Loading…',
      retry: 'Retry',
      anonymous: 'Anonymous'
    },
    errors: {
      proxyUnreachable: 'Albert proxy unreachable at {url}. Check that “npm run dev:proxy” is running. ({error})',
      searchFailed: 'Search error ({status})',
      generationFailed: 'Generation error ({status})',
      indexingFailed: 'Indexing error ({status})',
      listDocumentsFailed: 'Document list error ({status})',
      unpublishFailed: 'Unpublish error ({status})',
      contentRequired: 'Document content is required.',
      fileNameRequired: 'File name is required.',
      invalidCollection: 'Invalid Albert collection ID.',
      notConnected: 'Not signed in',
      noWebId: 'No WebID: are you signed in?',
      noStorage: 'No storage declared in the WebID.',
      profileNotFound: 'WebID not found in the profile document.',
      noOidcIssuer: 'No oidcIssuer declared in the provided WebID.',
      writeFailed: 'Write failed ({status} {statusText})',
      deleteFailed: 'Delete failed ({status} {statusText})',
      loginRequired: 'Sign in to your Pod to save a need.',
      needsPublishFailed: 'Markdown publication failed: {error}',
      needsIndexFailed: 'Albert indexing failed: {error}',
      inboxNotFound: 'No inbox found for this profile.',
      messageRequired: 'The message cannot be empty.',
      sharingInvalid: 'Provide a resource and a WebID.',
      sharingForbidden: 'You do not have permission to change access for this resource.',
      network: 'The service is unreachable. Check your connection and that the proxy is running.',
      unauthorized: 'You are not authorized. Please sign in to your Pod again.',
      forbidden: 'Access denied. Check the resource permissions.',
      notFound: 'Resource not found.',
      conflict: 'A conflict already exists with this resource.',
      albertUnavailable: 'The Albert service is not available. Check the proxy configuration.',
      unknown: 'An unexpected error occurred.'
    },
    home: {
      title: 'Welcome to Solid-Albert Bridge',
      intro: 'This application combines Solid Protocol and Albert RAG so you can publish documents on decentralized Pods and search them semantically.',
      features: {
        publishTitle: '✨ Publish on Solid',
        publishText: 'Store your documents in decentralized personal Pods',
        searchTitle: '🔍 Semantic Search',
        searchText: 'Use Albert RAG to find relevant information',
        needsTitle: '🗣️ Your Needs',
        needsText: 'Express your needs in your own words and share them'
      },
      cta: {
        pod: 'Open my Pod',
        chat: 'Start the RAG chat',
        needs: 'My needs'
      }
    },
    pod: {
      title: 'Manage my Solid Pod',
      login: {
        title: 'Sign in to your Pod',
        hint: 'Authentication is handled through Solid OIDC on your Pod provider.',
        webId: 'WebID',
        webIdPlaceholder: 'https://your-pod.example/profile/card#me',
        webIdHint: 'Leave empty to use the WebID configured in the application.',
        submit: 'Sign in with Solid',
        redirecting: 'Redirecting to your identity provider…'
      },
      connectedAs: 'Signed in as:',
      logout: 'Sign out',
      actions: {
        title: 'Actions',
        create: 'Create a new document',
        refresh: 'Refresh containers',
        more: 'Actions for {name}',
        titleFor: 'Actions: {name}'
      },
      new: {
        action: 'New',
        title: 'Create…'
      },
      error: {
        title: 'Unable to load your Pod',
        hint: 'Check that you are signed in and that your Pod is reachable. Click “Refresh containers” to try again.'
      },
      create: {
        title: 'Create a new document',
        documentTitle: 'Title:',
        titlePlaceholder: 'Enter the document title',
        content: 'Content:',
        contentPlaceholder: 'Enter the document content',
        share: 'Share with other users',
        submit: 'Create document'
      },
      edit: {
        title: 'Edit document',
        documentTitle: 'Title:',
        titlePlaceholder: 'Document title',
        content: 'Content:',
        contentPlaceholder: 'Markdown content',
        uri: 'URI:',
        author: 'Author:',
        date: 'Date:',
        parent: 'Parent:',
        forks: 'Forks:'
      },
      fork: {
        title: 'Fork document',
        source: 'Source:',
        forkTitle: 'Fork title:',
        forkTitlePlaceholder: 'Fork title',
        container: 'Target container:',
        currentContainer: 'Current container',
        podRoot: 'Pod root',
        submit: 'Create fork'
      },
      containers: {
        title: 'Containers',
        view: 'View resources',
        folder: 'Folder'
      },
      breadcrumbs: {
        label: 'Breadcrumb',
        root: 'Pod root'
      },
      subcontainers: 'Sub-containers',
      folders: {
        create: 'Create a folder',
        name: 'Folder name:',
        placeholder: 'Example: projects',
        submit: 'Create folder',
        actions: 'Actions for folder {name}',
        open: 'Open',
        rename: 'Rename folder',
        renameTitle: 'Rename folder',
        renameLabel: 'New name:',
        renameSubmit: 'Rename',
        delete: 'Delete folder',
        deleteConfirmTitle: 'Delete folder',
        deleteConfirmMessage: 'Permanently delete the folder “{name}” and all its contents from the Pod and Albert?',
        renamed: 'Folder renamed: {url}',
        renameError: 'Unable to rename the folder: {error}',
        exists: 'A folder with this name already exists.',
        sameName: 'The new name is the same as the current name.',
        deleted: 'Folder deleted: {name}',
        deleteError: 'Unable to delete the folder {name}: {error}',
        deleteUnpublishFailed: 'Some resources in the folder could not be removed from Albert ({count}).',
        reindexWarning: 'Folder renamed, but Albert reindexing failed for {count} file(s): {error}',
        reindexUnknown: 'Folder renamed, but the Albert indexing status could not be checked: {error}. Reindex the files if needed.',
        reindexed: 'Folder renamed and {count} file(s) reindexed in Albert.',
        notIndexed: 'Folder renamed. No file in the folder was indexed in Albert.'
      },
      upload: {
        action: 'Upload a file',
        success: '{count} file(s) uploaded.',
        partial: '{imported} file(s) uploaded, {failed} failed.'
      },
      share: {
        action: 'Share',
        title: 'Share resource',
        webId: 'Recipient WebID',
        webIdPlaceholder: 'https://pod.example/profile/card#me',
        read: 'Allow reading',
        hint: 'The recipient will be able to read this resource from their Pod.',
        submit: 'Share',
        success: 'Resource shared with {webId}.',
        error: 'Unable to share the resource: {error}'
      },
      move: {
        action: 'Move',
        title: 'Move resource',
        target: 'Target container:',
        submit: 'Move',
        reindex: 'Reindex in Albert after moving',
        forkWarning: 'Existing parent/fork links are not rewritten.',
        exists: 'A resource with this name already exists in the target container.',
        same: 'The resource is already in this container.',
        moved: 'Resource moved: {url}',
        error: 'Unable to move {name}: {error}',
        readError: 'Unable to read the resource to move: {error}'
      },
      view: {
        label: 'Display',
        list: 'List view',
        grid: 'Grid view'
      },
      sort: {
        label: 'Sort by',
        name: 'Name',
        date: 'Date',
        size: 'Size',
        type: 'Type',
        asc: 'Ascending order',
        desc: 'Descending order'
      },
      selection: {
        enter: 'Select resources',
        exit: 'Exit selection',
        count: '{count} selected',
        selectAll: 'Select all',
        clear: 'Clear selection',
        delete: 'Delete selection',
        confirmTitle: 'Delete selection',
        confirmMessage: 'Permanently delete {count} resource(s) from the Pod and Albert?',
        deleted: '{count} resource(s) deleted.',
        partial: '{deleted} resource(s) deleted, {failed} failed.',
        indexWarning: 'Some resources could not be removed from Albert ({count}).',
        select: 'Select {name}'
      },
      drag: {
        dropHere: 'Drop into {name}'
      },
      filter: {
        placeholder: 'Filter resources…',
        empty: 'No resource matches the filter.'
      },
      folderPicker: {
        title: 'Choose a folder',
        parent: 'Parent folder',
        root: 'Pod root',
        select: 'Move here',
        empty: 'No sub-folders.',
        loadError: 'Unable to load folders: {error}'
      },
      clipboard: {
        cut: 'Cut',
        copy: 'Copy',
        paste: 'Paste here',
        cancel: 'Cancel',
        cutNotice: 'To move: {name}',
        copyNotice: 'To copy: {name}',
        sameContainer: 'Choose another folder to paste into.',
        pasted: 'Resource pasted: {url}',
        pasteError: 'Unable to paste the resource: {error}',
        forkTitle: '{name} (fork)',
        copyTitle: '{name} (copy)'
      },
      meta: {
        modified: 'Modified on {date}',
        size: '{size}'
      },
      resources: {
        title: 'Resources in {name}',
        refresh: 'Refresh this container',
        empty: 'This container is empty.',
        view: 'View content',
        edit: 'Edit',
        fork: 'Fork',
        reindex: 'Reindex',
        unpublish: 'Unpublish',
        delete: 'Delete'
      },
      notifications: {
        selectContainer: 'Select a container first (via “View resources”).',
        noWebId: 'Unable to determine your WebID: please sign in again.',
        createError: 'Unable to create the document on the Pod: {error}',
        created: 'Document created and indexed in Albert: {url}',
        createdNotIndexed: 'Document created on the Pod: {url}',
        albertIndexFailed: 'The document was saved on the Pod, but its Albert indexing failed: {error}',
        notShared: 'Document saved on the Pod only (not shared in Albert).',
        readError: 'Unable to read the file: {error}',
        reindexWarning: 'Document reindexed, but the following old versions could not be deleted: {ids}',
        reindexed: 'Document reindexed in Albert: {name}',
        reindexError: 'Unable to reindex {name}: {error}',
        editReadError: 'Unable to read the document: {error}',
        editError: 'Unable to update the document on the Pod: {error}',
        edited: 'Document updated and reindexed in Albert: {url}',
        editedNotIndexed: 'Document updated on the Pod: {url}',
        editReindexFailed: 'The document was updated on the Pod, but its Albert reindexing failed: {error}',
        forkReadError: 'Unable to read the document to fork: {error}',
        forkError: 'Unable to create the fork on the Pod: {error}',
        forked: 'Fork created and indexed in Albert: {url}',
        forkedNotIndexed: 'Fork created on the Pod: {url}',
        forkReindexFailed: 'The fork was created on the Pod, but its Albert reindexing failed: {error}',
        unpublished: 'Document removed from Albert ({count} version(s)): {name}',
        notPublished: 'No Albert version found for: {name}',
        unpublishError: 'Unable to unpublish {name}: {error}',
        deleteConfirmTitle: 'Delete document',
        deleteConfirmMessage: 'Permanently delete “{name}” from the Pod and Albert?',
        deleted: 'Document deleted from the Pod and Albert: {url}',
        deletedNotUnpublished: 'Document deleted from the Pod: {url}',
        deleteUnpublishFailed: 'Deletion in Albert failed: {error}',
        deleteError: 'Unable to delete {name}: {error}',
        loadContainerError: 'Unable to load this container: {error}',
        folderNameRequired: 'Enter a folder name.',
        folderCreated: 'Folder created: {url}',
        folderError: 'Unable to create the folder: {error}',
        moveReindexFailed: 'The resource was moved, but its Albert reindexing failed: {error}',
        moveNotIndexed: 'Document moved. It is not indexed in Albert; use “Reindex” to add it.',
        moveIndexUnknown: 'Document moved, but its indexing status could not be checked: {error}. Use “Reindex” if needed.'
      }
    },
    chat: {
      title: 'RAG Chat with Albert',
      activeNeed: 'Active need:',
      removeActiveNeed: 'Remove',
      settings: {
        relevance: 'Relevance',
        relevanceExtended: 'Extended',
        relevanceDirect: 'Direct',
        method: 'Method',
        methodHybrid: 'Hybrid',
        methodSemantic: 'Semantic',
        methodLexical: 'Lexical',
        documents: 'Documents',
        rerank: 'Rerank results',
        llmFilter: 'Filter by relevance (LLM)',
        filters: 'Filters',
        hideFilters: 'Hide filters',
        author: 'Author (WebID)',
        uri: 'Document URI',
        date: 'Date',
        reset: 'Reset',
        collection: 'Albert collection',
        collectionId: 'Collection ID',
        collectionPlaceholder: 'E.g. 347486',
        resolveCollection: 'Resolve',
        saveCollection: 'Save',
        collectionResolved: 'Collection resolved: {name} ({id})',
        collectionSaved: 'Albert collection saved: {id}',
        collectionError: 'Unable to resolve the collection: {error}',
        collectionCurrent: 'Current collection: {id}',
        collectionHint: 'The identifier is stored in this browser.',
        hint: 'Direct: strictly related answers. Extended: includes related documents.'
      },
      conversation: 'Conversation',
      you: 'You',
      assistant: 'Assistant',
      processing: 'Processing…',
      sources: 'Sources used ({count})',
      suggestions: {
        title: 'Contact suggestions',
        show: 'Suggest contacts',
        hide: 'Hide',
        empty: 'No suggestion for this need.',
        error: 'Unable to load suggestions: {error}',
        reasonDocuments: 'Documents related to your need.',
        reasonNeeds: 'A shared need related to yours.',
        reasonBoth: 'Documents and a need related to yours.'
      },
      question: 'Your question',
      questionPlaceholder: 'Ask your question...',
      send: 'Send',
      howItWorks: 'How does it work?',
      howItWorksIntro: 'This feature uses Albert RAG to search information in your documents published on Solid and provide relevant answers.',
      howItWorksItems: {
        indexed: 'Documents are indexed automatically',
        semantic: 'Semantic search finds the most relevant content',
        generated: 'An AI model generates an answer based on the retrieved context'
      },
      greeting: 'Hello! I am your RAG assistant. Ask me a question about your Solid documents to get started.',
      steps: {
        searching: 'Searching the collection…',
        analyzing: 'Analyzing documents…',
        generating: 'Generating the answer…'
      },
      error: 'Chat error: {error}'
    },
    needs: {
      title: 'My User Needs',
      intro: 'Express your needs in your own words and share them with the community. These needs can improve search results and personalize your experience.',
      loginNotice: 'Sign in to your Pod to save and share your needs.',
      login: 'Sign in',
      addTitle: 'Add a new need',
      describe: 'Describe your need:',
      placeholder: 'Example: Find information about decentralized protocols...',
      share: 'Share this need with the community',
      submit: 'Add need',
      personalTitle: 'My personal needs',
      empty: 'No needs saved yet. Start by adding one!',
      sharedTitle: 'Needs shared by the community',
      sharedHint: 'Shared needs are written to {file}. The same Markdown file is indexed in the Albert collection: a single list, no JSON duplicate.',
      sync: 'Sync shared needs',
      syncing: 'Syncing…',
      syncStatus: '{count} shared need(s) synced with Albert on {date}.',
      emptyShared: 'No shared needs from the community yet.',
      discoverLink: 'Discover my friends\' needs',
      by: 'By',
      shareAction: 'Share',
      sharedAction: 'Shared',
      unshare: 'Stop sharing',
      use: 'Use this need',
      delete: 'Delete',
      deleteConfirmTitle: 'Delete need',
      deleteConfirmMessage: 'Permanently delete this need?',
      notifications: {
        addedShared: 'Need added and shared with the community.',
        added: 'Need added.',
        addError: 'Unable to save the need: {error}',
        deleted: 'Need deleted.',
        deleteError: 'Unable to delete the need: {error}',
        shareError: 'Unable to change sharing: {error}',
        synced: 'Shared needs synced with Albert.',
        syncError: 'Unable to reindex needs: {error}'
      }
    },
    discover: {
      title: 'Discover',
      subtitle: 'Public needs and resources shared by friends declared in your Solid profile (foaf:knows).',
      refresh: 'Refresh discovery',
      filterPlaceholder: 'Filter needs and resources…',
      loginNotice: 'Sign in to your Pod to discover your friends\' needs and resources.',
      login: 'Sign in',
      noFriends: 'No friends declared in your Solid profile.',
      noFriendsHint: 'Add WebIDs with foaf:knows in your profile ({webId}) to discover their public needs and resources.',
      friendsTitle: 'Friends ({count})',
      friendCounts: '{needs} need(s) · {resources} resource(s)',
      friendNoStorage: 'No Solid storage declared in this profile.',
      friendUnreachable: 'Profile or Pod unreachable: {error}',
      friendNeedsError: 'Needs unavailable: {error}',
      friendResourcesError: 'Resources unavailable: {error}',
      needsTitle: 'Needs shared by your friends ({count})',
      noNeeds: 'No shared needs found among your friends.',
      resourcesTitle: 'Resources published by your friends ({count})',
      noResources: 'No public resource found among your friends.',
      noResults: 'No result for this filter.',
      openSource: 'Open source',
      sourcePod: 'Pod of {name}',
      loadError: 'Unable to load discovery: {error}',
      loadedAt: 'Last discovery: {date}'
    },
    inbox: {
      title: 'Messages',
      subtitle: 'Messages received in your Solid inbox.',
      empty: 'No messages yet.',
      refresh: 'Refresh',
      from: 'From',
      subject: 'Subject',
      noSubject: 'No subject',
      openProfile: 'View profile',
      reply: 'Reply',
      messagesCount: '{count} message(s)',
      contact: 'Contact',
      relatedResource: 'Related resource:',
      contactTitle: 'Contact {name}',
      contactSubject: 'Subject:',
      contactSubjectPlaceholder: 'Collaboration proposal',
      contactMessage: 'Message:',
      contactMessagePlaceholder: 'Hello, ...',
      send: 'Send message',
      sending: 'Sending…',
      sent: 'Message sent to {name}.',
      sendError: 'Unable to send the message: {error}',
      loadError: 'Unable to load messages: {error}',
      loginRequired: 'Sign in to your Pod to view your messages.'
    },
    index: {
      title: 'Albert index status',
      subtitle: 'Compare the files in your Pod public folder with the documents indexed in Albert.',
      refresh: 'Refresh',
      reindexAll: 'Reindex the whole public folder',
      reindexing: 'Reindexing…',
      progress: 'Reindexing {current}/{total}…',
      lastRun: 'Last check: {date}',
      loadError: 'Unable to load the index status: {error}',
      reindexSuccess: '{count} file(s) reindexed.',
      reindexWarning: '{count} file(s) reindexed, {failed} failed.',
      reindexError: 'Unable to reindex: {error}',
      empty: 'No indexable file in the public folder.',
      loginRequired: 'Sign in to your Pod to check the index.',
      summary: {
        total: 'Files',
        upToDate: 'Up to date',
        outdated: 'Outdated',
        missing: 'Not indexed',
        orphans: 'Outside Pod'
      },
      files: {
        title: 'Public folder files'
      },
      file: {
        podModified: 'Pod: {date}',
        albertCreated: 'Albert: {date}',
        indexedAs: 'Indexed as {name}',
        reindex: 'Reindex'
      },
      status: {
        'up-to-date': 'Up to date',
        outdated: 'Outdated',
        missing: 'Not indexed',
        empty: 'Empty',
        unknown: 'To check',
        orphan: 'Outside Pod'
      },
      reason: {
        'pod-newer': 'Pod file is newer than the index.',
        'not-indexed': 'No Albert document for this file.',
        'no-metadata': 'Not enough metadata to compare.',
        'in-sync': 'Index is in sync.',
        'no-shared-needs': 'No shared need to index.'
      },
      orphans: {
        title: 'Present in Albert but missing from the public folder',
        empty: 'No orphan document.',
        hint: 'Indexed document without a matching file in the public folder.'
      }
    },
    coherence: {
      title: 'Pod coherence',
      subtitle: 'Detect duplicates, near-duplicates and identical names in your resources.',
      analyze: 'Analyze my Pod',
      analyzing: 'Analyzing…',
      progress: 'Analyzing {current}/{total}…',
      intro: 'Run an analysis to get reorganization suggestions.',
      empty: 'No inconsistency detected.',
      loginRequired: 'Sign in to your Pod to analyze its coherence.',
      loadError: 'Unable to analyze the Pod: {error}',
      open: 'View',
      hint: 'Suggestion: merge, rename, move or archive one of the resources.',
      summary: {
        files: 'Files analyzed',
        duplicates: 'Exact duplicates',
        similar: 'Similar content',
        sameName: 'Identical names'
      },
      suggestions: {
        title: 'Reorganization suggestions'
      },
      type: {
        duplicate: 'Duplicate',
        similar: 'Similar content',
        'same-name': 'Same name'
      },
      reason: {
        'same-content': 'Identical content.',
        'same-filename': 'Same file name in two folders.',
        'similar-title': 'Very similar titles.',
        'similar-content': 'Very similar content.'
      }
    },
    search: {
      title: 'Global search',
      subtitle: 'Search your Pod file names and the content indexed in Albert.',
      placeholder: 'Search a file or content…',
      submit: 'Search',
      history: 'Recent searches:',
      clearHistory: 'Clear',
      loginHint: 'Sign in to your Pod to search file names. Content search remains available.',
      filesTitle: 'Pod files ({count})',
      contentTitle: 'Indexed content ({count})',
      noResults: 'No result.',
      loadError: 'Unable to run the search: {error}',
      view: 'View',
      contact: 'Contact'
    },
    redirect: {
      title: 'Signing in…',
      pending: 'Finalizing Solid authentication, please wait.',
      cancelled: 'Authentication cancelled or not recognized.',
      error: 'Solid authentication failed: {error}'
    },
    viewer: {
      document: 'Document',
      loading: 'Loading document…',
      loadError: 'Unable to load the document: {error}',
      openSource: 'Open source',
      close: 'Close',
      closeLabel: 'Close document'
    },
    toasts: {
      close: 'Close notification: {message}'
    },
    confirm: {
      title: 'Confirmation',
      confirm: 'Confirm',
      cancel: 'Cancel'
    }
  }
}

export default messages
