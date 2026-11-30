# Foyer — les tâches de la maison, partagées

> La maison tourne. Personne ne porte tout.

Foyer est une appli web installable (PWA, hors ligne) pour répartir équitablement les tâches ménagères d'un foyer.

## Ce qu'elle fait

- **Aujourd'hui** : ce qui est à faire (et en retard), pour tout le foyer ou une personne ; cocher crédite des points, avec annulation.
- **Rotation équitable** : quatre modes par tâche — tour de rôle, *équilibre* (la personne la moins chargée ces 4 semaines, rapportée à sa disponibilité), toujours la même personne, qui veut.
- **Récurrence** : tous les n jours, certains jours de la semaine (une semaine sur deux…), tous les n mois à jour fixe, ou une fois ; calée sur le calendrier ou « après réalisation ». Reporter, sauter une occurrence.
- **Semaine** : projection jour par jour et charge prévue de chacun (simulation du mode équilibre).
- **Équilibre** : parts réelles vs parts visées, **charge mentale visible** (anticiper, prévoir, prendre rendez-vous), historique sur 8 semaines.
- **Entretien** : maison et voiture avec jauges de santé ; échéances au jour **et au kilomètre** (vidange tous les 15 000 km ou 12 mois), kilométrage estimé à partir des relevés.
- **Partage en direct** : les mêmes tâches sur le téléphone de chaque membre, cochées partout à la fois, même après un passage hors ligne ; un téléphone neuf rejoint le foyer par lien ou code, sans refaire l'accueil ([docs/PARTAGE.md](docs/PARTAGE.md)).
- **Foyer** : membres (rôle adulte/ado/enfant, disponibilité), bibliothèque de ~50 tâches prêtes, export/import JSON, thème clair/sombre.

## Qualité

| | |
|---|---|
| Code | TypeScript strict, Preact, domaine pur (`src/domain`) séparé de l'interface, aucun fichier > 450 lignes (règle ESLint) |
| Tests | 95 tests Vitest (domaine, sauvegarde, partage, interface) + 10 parcours Playwright (mobile et bureau, hors ligne, export/import, deux téléphones en direct) |
| CI | `.github/workflows/ci.yml` : types, lint, tests, build, parcours ; publication GitHub Pages après CI verte |
| Sauvegarde | `localStorage` versionné avec migrations, copie de secours automatique, validation ligne par ligne |
| Perf mobile | budget vérifié au build : JS ≈ 37 Ko gzip (budget 75), CSS ≈ 7 Ko (budget 14) ; polices variables, illustrations SVG |

## Commandes

```bash
npm ci
npm run dev        # développement
npm run check      # types + lint + tests + build + parcours Playwright
node scripts/captures.mjs captures   # captures d'écran (serveur preview lancé)
```
