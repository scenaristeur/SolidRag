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
- **révéler** ce qui est déjà possible autour d’un sujet (ressources, personnes,
  envies, capacités et réalisations), sans classer les personnes ;
- **brainstormer**, avec du temps réel lorsque le serveur Solid le permet.

Toutes ces actions lisent et écrivent les mêmes ressources : documents,
besoins, pensées, intérêts, compétences, messages et sessions de travail. La
valeur de l’information ne dépend pas de l’interface qui l’affiche.

## Valeurs non marchandes

L’application est un espace de possibles, pas un marché de contributions. Les
règles suivantes sont des garde-fous de conception, pas des réglages :

1. **Pas de points, de karma, de score de contribution ni de registre de
   mérite.** Les signatures prouvent l’auteur d’un contenu, jamais sa valeur.
   Aucun `matchScore` n’est présenté comme la valeur d’une personne.
2. **Le carnet des possibles est une vue, pas un stockage parallèle.** Il
   agrège des sources qui restent chez leurs détenteurs : `needs.md`, les
   compétences du profil et les documents publiés. Un fichier léger
   `public/carnet.md` ne recueille que les possibles sans autre foyer.
3. **Le carnet est exportable et lisible en Markdown simple**, sans l’application
   ni Albert. Les données du Pod restent la seule source de vérité.
4. **La disponibilité est une information, pas une note.** On peut dire quand on
   est disponible sans transformer cette disponibilité en capital.
5. **L’application fonctionne sans Albert.** La révélation reste utile quand
   l’index est indisponible : personnes et carnet sont lus directement.
6. **Le territoire reste Pod-first.** Les Auberges et relais ne sont ni une
   plateforme centrale ni un annuaire national propriétaire : chaque personne
   publie son `public/auberges.md`, et l’application n’agrège que le Pod courant
   et les amis `foaf:knows`. Aucun Supabase, aucun points/karma, aucun
   classement des lieux ou des personnes.

## Plan territorial — Auberges et relais

La première brique du plan d’action territorial adapte l’ambition des
« Auberges du Château des Robots » à l’architecture Solid existante :

- un manifeste qui rappelle qu’une auberge est une fonction sociale avant
  d’être un bâtiment ;
- trois portes d’entrée (j’ai un lieu, je représente une organisation, je veux
  participer) ;
- un formulaire universel pour cinq types de contribution (`lieu`,
  `organisation`, `competence`, `idee`, `participation`) ;
- un annuaire agrégé des contributions du Pod courant et des amis déclarés.

Le plan source propose un annuaire centralisé et une base Supabase. Nous ne
reprenons pas cette partie : le Pod reste la source de vérité, Albert un index
dérivé, et l’annuaire une vue locale. Une campagne peut mobiliser des
collectivités sans déplacer la propriété des contributions.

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
| 5 | Valeurs non marchandes : question d’entrée, carnet des possibles, réalisations, verbe `reveal` | Terminé (tests unitaires et E2E inclus) |
| 6 | Plan territorial : manifeste, trois entrées, formulaire universel, annuaire Pod-first des Auberges et relais | Terminé pour la première brique (tests unitaires et E2E inclus) |
| 7 | Réévaluation d’une éventuelle séparation physique, uniquement sur besoin avéré | Conditionnel |

Le détail des tâches et leur état d’avancement sont dans [`BACKLOG.md`](./BACKLOG.md).
