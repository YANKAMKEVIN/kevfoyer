# Partage en direct entre les téléphones du foyer

Les mêmes tâches sur le téléphone de chaque membre : une tâche cochée chez l'un est faite chez
tous, le tour passe à la bonne personne et l'équilibre des points est identique partout.
Hors ligne, l'appli continue normalement ; les changements partent dès le retour du réseau,
même si l'appli a été fermée entre-temps.

## Comment ça marche

- Les données partagées sont découpées en petits documents : nom du foyer, chaque membre,
  **chaque tâche**, **chaque réalisation**, chaque bien (maison, voiture et relevés kilométriques).
  Deux personnes qui cochent deux tâches différentes en même temps ne se gênent donc pas.
- Chaque écriture porte une révision (heure + appareil). À la réception, la plus récente gagne ;
  une suppression est une révision sans données, pour qu'un vieil écho ne ressuscite rien.
- Restent propres à chaque téléphone : « qui utilise ce téléphone » et le thème.
- Un téléphone neuf peut rejoindre un foyer dès l'accueil (« Rejoindre un foyer déjà créé » ou
  lien d'invitation) : il n'a rien à configurer, l'accueil se termine quand le foyer arrive.
- Le code (`src/sync/`) ne dépend d'aucun serveur : `engine.ts` est testé avec un serveur en
  mémoire (`transports/memoire.ts`) et un parcours Playwright relie deux navigateurs séparés.

## Le serveur : Firebase Realtime Database, offre gratuite

L'appli parle à la base directement (flux d'événements + requêtes PATCH), **sans le SDK Firebase** :
le partage ajoute quelques Ko au téléchargement, chargés seulement quand il est activé. L'offre
gratuite « Spark » (1 Go stocké, 10 Go échangés par mois, 100 connexions simultanées) suffit
largement pour un foyer, sans carte bancaire, et la base n'est jamais mise en pause.

### Mise en place (une fois, environ 5 minutes)

1. Sur https://console.firebase.google.com, créer un projet (par ex. « kevfamille »), sans Google Analytics.
2. *Build → Realtime Database → Créer une base*, région `europe-west1`, mode verrouillé.
3. Onglet **Règles** : coller le contenu de [`regles-realtime-database.json`](regles-realtime-database.json), puis *Publier*.
4. Copier l'adresse de la base (`https://….europe-west1.firebasedatabase.app`) dans
   `DATABASE_URL` de `src/sync/config.ts`. Le même projet sert à Foyer et à Panier
   (collections `foyer` et `panier`).

Tant que `DATABASE_URL` est vide, la section « Partage en direct » n'apparaît pas : l'appli
fonctionne comme avant, entièrement sur le téléphone.

### Sécurité

- Chaque foyer est rangé sous un code de 12 caractères tirés au hasard (~59 bits), comme une clé
  de maison : le connaître permet de voir et modifier ce foyer, et rien d'autre.
- Les règles refusent la lecture de la racine (impossible d'énumérer les foyers), imposent le format
  du code et la forme exacte de chaque document, et limitent leur taille.
- Le code s'affiche dans *Foyer → Partage en direct* ; « Inviter un membre » envoie un lien
  `#rejoindre=XXXX-XXXX-XXXX` qui ouvre directement la fenêtre pour rejoindre.
