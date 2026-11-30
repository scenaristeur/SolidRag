# Roadmap — Solid-Rag comme espace d’actions sur le Pod

Cette roadmap remplace l’idée de séparer l’application en plusieurs frontends.
Les orientations envisagées (publication de pensées, rencontres par centres
d’intérêts, brainstorming) ne sont pas des applications distinctes : ce sont
**des actions que l’utilisateur veut accomplir sur les mêmes informations**,
stockées au même endroit, sur son Pod Solid.

## Vision

L’interface doit faciliter des verbes, pas cloisonner des modules :

- **publier** une ressource sur le Pod et l’indexer dans Albert ;
- **réfléchir** à partir d’un sujet ou d’une ressource ;
- **discuter** avec l’auteur d’une ressource, depuis l’inbox Solid ;
- **trouver** une personne à partir d’un sujet, de compétences ou d’intérêts ;
- **apprendre** une notion auprès de quelqu’un qui a partagé une information ;
- **explorer** un sujet à travers les publications propres et celles des amis ;
- **brainstormer**, avec du temps réel lorsque le serveur Solid le permet.

Toutes ces actions lisent et écrivent les mêmes ressources : documents,
besoins, pensées, intérêts, compétences, messages et sessions de travail. La
valeur de l’information ne dépend pas de l’interface qui l’affiche.

## Principes d’architecture

1. **Un seul socle applicatif** : pas de workspaces, pas de PWA multiples, pas
   de `.env` par application dans un premier temps.
2. **Une seule source de vérité** : le Pod de l’utilisateur. L’index Albert est
   un moyen de recherche, pas un stockage concurrent.
3. **Couches orientées actions** :
   `UI → actions → domaine/services → Pod + Albert`.
4. **Composition autorisée entre actions** : `learnFrom` peut appeler
   `findPerson`, `exploreTopic` et `discuss`. C’est le comportement attendu,
   pas un couplage à interdire.
5. **Services sans UI** : les actions reçoivent leurs dépendances injectées et
   n’importent ni vues ni store.
6. **Temps réel prudent** : Solid Notifications est un *Community Group Draft*.
   On découvre les capacités du serveur, on s’abonne quand c’est possible, on
   garde le polling en repli. Un `Update` déclenche une relecture de la
   ressource avec `cache: 'no-store'` et une vérification de signature ; le
   contenu de la notification n’est jamais considéré comme une preuve et
   n’autorise la lecture que de la ressource observée ou de ses enfants
   directs. Les canaux WebSocket/SSE sont consommés avec le fetch authentifié
   de la session, le polling restant le repli.
7. **Pas d’extraction physique prématurée** : une séparation en applications
   ne sera envisagée que si un besoin concret apparaît (déploiement distinct,
   identité PWA propre, configuration incompatible, rythme de release différent).

## Phases

| Phase | Objectif | Statut |
|---|---|---|
| 0 | Cadrer la vision actions/verbes dans `ROADMAP.md` et `BACKLOG.md` | Terminé |
| 1 | Socle `src/actions/`, registre, i18n des verbes, premiers verbes `publish`, `discuss`, `exploreTopic` | Terminé (tests unitaires inclus) |
| 2 | Verbes `findPerson` et `learnFrom`, avec composition explicite | Terminé (tests unitaires inclus) |
| 3 | Service `solidNotifications.js` et verbe `brainstorm`, avec canaux WebSocket/SSE et polling en repli | Terminé (tests unitaires inclus) |
| 4 | Interfaces contextuelles : barre d’actions, palette de commandes, cartes ressource/personne/sujet | Terminé pour la palette, l’encart d’accueil et les ressources ; verbes exécutés depuis Pod, découverte et chat (tests E2E inclus) |
| 5 | Réévaluation d’une éventuelle séparation physique, uniquement sur besoin avéré | Conditionnel |

Le détail des tâches et leur état d’avancement sont dans [`BACKLOG.md`](./BACKLOG.md).
